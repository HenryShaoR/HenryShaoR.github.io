import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoSocket } from './demoSocket';

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static last: FakeWebSocket;

  readyState = FakeWebSocket.CONNECTING;
  sent: string[] = [];
  closeCalls = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  readonly url: string;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.last = this;
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closeCalls += 1;
    this.readyState = FakeWebSocket.CLOSED;
  }

  // Test helpers
  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }

  receive(data: unknown) {
    this.onmessage?.({ data });
  }

  drop() {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.();
  }
}

type In = { type: 'output'; data: string };
type Out = { type: 'input'; data: string };

function connect() {
  const handlers = { onOpen: vi.fn(), onMessage: vi.fn(), onError: vi.fn(), onClose: vi.fn() };
  const socket = new DemoSocket<In, Out>('/ws/test', handlers, 1000);
  return { socket, ws: FakeWebSocket.last, handlers };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeWebSocket);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost:5173' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DemoSocket', () => {
  it('connects to the same host, using wss on https', () => {
    expect(connect().ws.url).toBe('ws://localhost:5173/ws/test');
    vi.stubGlobal('location', { protocol: 'https:', host: 'example.com' });
    expect(DemoSocket.urlFor('/ws/x')).toBe('wss://example.com/ws/x');
  });

  it('only sends while open', () => {
    const { socket, ws, handlers } = connect();
    expect(socket.isOpen).toBe(false);
    expect(socket.send({ type: 'input', data: 'a' })).toBe(false);
    ws.open();
    expect(handlers.onOpen).toHaveBeenCalledOnce();
    expect(socket.send({ type: 'input', data: 'b' })).toBe(true);
    expect(ws.sent).toEqual(['{"type":"input","data":"b"}']);
  });

  it('pings on an interval once open and stops after close', () => {
    const { ws } = connect();
    vi.advanceTimersByTime(5000);
    expect(ws.sent).toEqual([]);
    ws.open();
    vi.advanceTimersByTime(2500);
    expect(ws.sent).toEqual(['{"type":"ping"}', '{"type":"ping"}']);
    ws.drop();
    vi.advanceTimersByTime(5000);
    expect(ws.sent).toHaveLength(2);
  });

  it('parses JSON messages and ignores malformed or binary frames', () => {
    const { ws, handlers } = connect();
    ws.open();
    ws.receive('{"type":"output","data":"hi"}');
    ws.receive('not json');
    ws.receive(new ArrayBuffer(4));
    expect(handlers.onMessage).toHaveBeenCalledTimes(1);
    expect(handlers.onMessage).toHaveBeenCalledWith({ type: 'output', data: 'hi' });
  });

  it('swallows exceptions thrown by the message handler', () => {
    const socket = new DemoSocket<In, Out>('/ws/test', {
      onMessage: () => {
        throw new Error('handler bug');
      },
    });
    const ws = FakeWebSocket.last;
    ws.open();
    expect(() => ws.receive('{"type":"output","data":"x"}')).not.toThrow();
    socket.dispose();
  });

  it('reports errors and closes while active', () => {
    const { ws, handlers } = connect();
    ws.onerror?.();
    ws.drop();
    expect(handlers.onError).toHaveBeenCalledOnce();
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });

  it('dispose closes the socket, stops pings and silences late events', () => {
    const { socket, ws, handlers } = connect();
    ws.open();
    socket.dispose();
    expect(ws.closeCalls).toBe(1);

    ws.onopen?.();
    ws.receive('{"type":"output","data":"late"}');
    ws.onerror?.();
    ws.onclose?.();
    vi.advanceTimersByTime(5000);

    expect(handlers.onOpen).toHaveBeenCalledOnce();
    expect(handlers.onMessage).not.toHaveBeenCalled();
    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onClose).not.toHaveBeenCalled();
    expect(ws.sent).toEqual([]);
  });

  it('dispose while connecting closes; dispose after close does not', () => {
    const connecting = connect();
    connecting.socket.dispose();
    expect(connecting.ws.closeCalls).toBe(1);

    const closed = connect();
    closed.ws.drop();
    closed.socket.dispose();
    expect(closed.ws.closeCalls).toBe(0);
  });
});
