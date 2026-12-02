import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { disposeAfterPendingTimers } from './deferDispose';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('disposeAfterPendingTimers (B14)', () => {
  it('disposes asynchronously, exactly once', () => {
    const target = { dispose: vi.fn() };
    disposeAfterPendingTimers(target);
    expect(target.dispose).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(target.dispose).toHaveBeenCalledOnce();
  });

  it('runs after a zero-delay timer queued earlier (xterm Viewport sync)', () => {
    const order: string[] = [];
    let disposed = false;
    // What xterm does in Terminal.open(): queue a viewport sync that needs a live renderer.
    setTimeout(() => order.push(disposed ? 'sync-after-dispose (throws in xterm)' : 'sync'), 0);
    disposeAfterPendingTimers({
      dispose: () => {
        disposed = true;
        order.push('dispose');
      },
    });
    vi.runAllTimers();
    expect(order).toEqual(['sync', 'dispose']);
  });
});
