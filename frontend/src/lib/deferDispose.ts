export interface Disposable {
  dispose(): void;
}

/**
 * Dispose after the timers already queued by the current task have run.
 *
 * xterm 5.5's Viewport schedules `setTimeout(syncScrollArea)` when a terminal opens; disposing
 * before that fires makes it read `dimensions` of a torn-down renderer and throw. React
 * StrictMode's mount → unmount → mount (and closing a tab right after it opens) hits exactly
 * that window. A zero-delay timeout queued now runs after xterm's, so the renderer is still
 * alive when xterm's callback executes.
 */
export function disposeAfterPendingTimers(target: Disposable): void {
  setTimeout(() => target.dispose(), 0);
}
