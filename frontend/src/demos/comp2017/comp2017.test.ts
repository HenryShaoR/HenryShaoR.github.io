import { afterEach, describe, expect, it, vi } from 'vitest';
import { listWorkspaceFiles, uploadSprite, videoDownloadUrl, videoStreamUrl } from './api';
import { toArgbUint32 } from './argb';
import { initialSessionState, sessionReducer, type SessionAction, type SessionState } from './sessionReducer';
import { splitVisibleTabs } from './tabLayout';
import { TabOutputBuffer } from './TabOutputBuffer';

const reduce = (actions: SessionAction[], state: SessionState = initialSessionState) =>
  actions.reduce(sessionReducer, state);

const server = { tabId: 'server', kind: 'server' as const, title: 'Server' };
const client = (n: number) => ({ tabId: `client-${n}`, kind: 'client' as const, title: `Client ${n}` });

describe('toArgbUint32', () => {
  it.each([
    ['#ef4444', 255, 4293870660],
    ['#ef4444', 128, 2163164228],
    ['#000000', 0, 0],
    ['#ffffff', 255, 0xffffffff],
    ['#ffffff', 300, 0xffffffff], // alpha clamped
    ['#ffffff', -5, 0x00ffffff],
    ['#abc', 255, 0xff000000], // invalid hex -> black
  ])('%s alpha %i -> %i', (hex, alpha, expected) => {
    expect(toArgbUint32(hex, alpha)).toBe(expected);
  });
});

describe('sessionReducer', () => {
  it('tracks the connection', () => {
    let s = reduce([{ type: 'connected' }]);
    expect(s.wsConnected).toBe(true);
    s = reduce([{ type: 'connectionError', message: 'boom' }, { type: 'disconnected' }], s);
    expect(s).toMatchObject({ wsConnected: false, wsError: 'boom' });
    expect(reduce([{ type: 'connected' }], s).wsError).toBeNull();
  });

  it('opens tabs once, activates the newest and clears the starting flag', () => {
    const s = reduce([
      { type: 'startServer' },
      { type: 'tabOpened', tab: server },
      { type: 'serverStarted', pid: 42 },
      { type: 'tabOpened', tab: client(1) },
      { type: 'tabOpened', tab: client(1) }, // duplicate ignored
    ]);
    expect(s.tabs.map((t) => t.tabId)).toEqual(['server', 'client-1']);
    expect(s).toMatchObject({ activeTabId: 'client-1', serverPid: 42, startingServer: false });
    expect(s.tabs.every((t) => t.alive)).toBe(true);
  });

  it('marks exited tabs and forgets the pid when the server exits', () => {
    const started = reduce([{ type: 'tabOpened', tab: server }, { type: 'serverStarted', pid: 7 }, { type: 'tabOpened', tab: client(1) }]);
    const clientGone = reduce([{ type: 'tabExited', tabId: 'client-1' }], started);
    expect(clientGone.serverPid).toBe(7);
    expect(clientGone.tabs.find((t) => t.tabId === 'client-1')?.alive).toBe(false);
    expect(reduce([{ type: 'tabExited', tabId: 'server' }], started).serverPid).toBeNull();
  });

  it('closing the active tab activates the last remaining tab', () => {
    const s = reduce([
      { type: 'tabOpened', tab: server },
      { type: 'tabOpened', tab: client(1) },
      { type: 'tabOpened', tab: client(2) },
      { type: 'closeTab', tabId: 'client-2' },
    ]);
    expect(s.activeTabId).toBe('client-1');
    const other = reduce([{ type: 'selectTab', tabId: 'server' }, { type: 'closeTab', tabId: 'client-1' }], s);
    expect(other.activeTabId).toBe('server');
    expect(reduce([{ type: 'closeTab', tabId: 'server' }], reduce([{ type: 'tabOpened', tab: server }])).activeTabId).toBe(
      'server',
    );
  });

  it('restarting clears tabs and errors; server errors stop the spinner', () => {
    const s = reduce([
      { type: 'tabOpened', tab: server },
      { type: 'serverStarted', pid: 1 },
      { type: 'connectionError', message: 'x' },
      { type: 'startServer' },
    ]);
    expect(s).toMatchObject({ tabs: [], serverPid: null, wsError: null, startingServer: true });
    expect(reduce([{ type: 'error', message: 'nope' }], s)).toMatchObject({ wsError: 'nope', startingServer: false });
  });

  it('connection errors do not stop the starting spinner', () => {
    const s = reduce([{ type: 'startServer' }, { type: 'connectionError', message: 'x' }]);
    expect(s.startingServer).toBe(true);
  });
});

describe('TabOutputBuffer (B9)', () => {
  const sink = () => {
    const written: string[] = [];
    return { written, write: (d: string) => written.push(d) };
  };

  it('replays history to a pane that mounts later, then streams live', () => {
    const buf = new TabOutputBuffer();
    buf.append('server', 'a');
    buf.append('server', 'b');
    const pane = sink();
    buf.attach('server', pane);
    buf.append('server', 'c');
    expect(pane.written).toEqual(['a', 'b', 'c']);
    buf.attach('server', null);
    buf.append('server', 'd');
    expect(pane.written).toEqual(['a', 'b', 'c']);
    expect(buf.size('server')).toBe(4);
  });

  it('drops late output for a closed tab instead of resurrecting its buffer', () => {
    const buf = new TabOutputBuffer();
    buf.append('client-2', 'hello');
    buf.close('client-2');
    buf.append('client-2', '[Process exited with code -15 — terminal deactivated]');
    expect(buf.size('client-2')).toBe(0);
  });

  it('accepts output again when the id is reopened or after a reset', () => {
    const buf = new TabOutputBuffer();
    buf.close('client-1');
    buf.open('client-1');
    buf.append('client-1', 'x');
    expect(buf.size('client-1')).toBe(1);
    buf.close('client-1');
    buf.reset();
    buf.append('client-1', 'y');
    expect(buf.size('client-1')).toBe(1);
  });
});

describe('closing tabs in the overflow menu (B9)', () => {
  const many = reduce([server, client(1), client(2), client(3), client(4)].map((tab) => ({ type: 'tabOpened', tab }) as const));

  it('closing a hidden, inactive tab keeps the active tab', () => {
    const s = reduce([{ type: 'selectTab', tabId: 'client-1' }, { type: 'closeTab', tabId: 'client-3' }], many);
    expect(s.activeTabId).toBe('client-1');
    expect(s.tabs.map((t) => t.tabId)).toEqual(['server', 'client-1', 'client-2', 'client-4']);
  });

  it('closing the active tab keeps a valid tab active and visible', () => {
    const s = reduce([{ type: 'selectTab', tabId: 'client-4' }, { type: 'closeTab', tabId: 'client-4' }], many);
    expect(s.tabs.some((t) => t.tabId === s.activeTabId)).toBe(true);
    const { visibleTabs } = splitVisibleTabs(s.tabs, s.activeTabId, 3);
    expect(visibleTabs.map((t) => t.tabId)).toContain(s.activeTabId);
  });

  it('uses the latest state, not a stale snapshot, across consecutive closes', () => {
    const s = reduce(
      [
        { type: 'selectTab', tabId: 'client-4' },
        { type: 'closeTab', tabId: 'client-4' },
        { type: 'closeTab', tabId: 'client-3' },
        { type: 'closeTab', tabId: 'client-2' },
      ],
      many,
    );
    expect(s.tabs.map((t) => t.tabId)).toEqual(['server', 'client-1']);
    expect(s.activeTabId).toBe('client-1');
  });
});

describe('splitVisibleTabs', () => {
  const tabs = [server, client(1), client(2), client(3), client(4)].map((t) => ({ ...t, alive: true }));

  it('shows everything when it fits', () => {
    expect(splitVisibleTabs(tabs, 'server', 5)).toEqual({ visibleTabs: tabs, hiddenTabs: [] });
  });

  it('overflows the tail', () => {
    const { visibleTabs, hiddenTabs } = splitVisibleTabs(tabs, 'client-1', 3);
    expect(visibleTabs.map((t) => t.tabId)).toEqual(['server', 'client-1', 'client-2']);
    expect(hiddenTabs.map((t) => t.tabId)).toEqual(['client-3', 'client-4']);
  });

  it('keeps an overflowed active tab visible in the last slot', () => {
    const { visibleTabs, hiddenTabs } = splitVisibleTabs(tabs, 'client-4', 3);
    expect(visibleTabs.map((t) => t.tabId)).toEqual(['server', 'client-1', 'client-4']);
    expect(hiddenTabs.map((t) => t.tabId)).toEqual(['client-2', 'client-3']);
  });
});

describe('api client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('builds encoded video URLs', () => {
    expect(videoStreamUrl('s1', 'my demo.mp4', 5)).toBe('/api/comp2017/s1/videos/my%20demo.mp4?v=5');
    expect(videoDownloadUrl('s1', 'a.mp4')).toBe('/api/comp2017/s1/videos/a.mp4?download=1');
  });

  it('lists files and surfaces HTTP errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ mp4Files: [], bmpFiles: [] }))
      .mockResolvedValueOnce(new Response('', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(listWorkspaceFiles('s1')).resolves.toEqual({ mp4Files: [], bmpFiles: [] });
    expect(fetchMock).toHaveBeenCalledWith('/api/comp2017/s1/files');
    await expect(listWorkspaceFiles('s1')).rejects.toThrow('HTTP 404');
  });

  it('uploads sprites as multipart and uses the backend error detail', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ filename: 'a.bmp', width: 1, height: 1 }))
      .mockResolvedValueOnce(Response.json({ detail: 'Uploaded image exceeds 5 MB limit.' }, { status: 413 }))
      .mockResolvedValueOnce(Response.json({}, { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);
    const sprite = new File(['x'], 'a.png');

    await expect(uploadSprite('s1', sprite)).resolves.toMatchObject({ filename: 'a.bmp' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/comp2017/s1/sprites');
    expect(init.method).toBe('POST');
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);

    await expect(uploadSprite('s1', sprite)).rejects.toThrow('Uploaded image exceeds 5 MB limit.');
    await expect(uploadSprite('s1', sprite)).rejects.toThrow('Upload failed (HTTP 500)');
  });
});
