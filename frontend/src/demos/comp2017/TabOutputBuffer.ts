/** Imperative handle a mounted terminal pane registers to receive output. */
export interface OutputSink {
  write: (data: string) => void;
}

/**
 * Per-tab terminal output history. Output is buffered so a pane can replay it when it
 * (re)mounts, and is forwarded live to the pane while it is attached.
 *
 * Closed tabs are remembered so late output for them (e.g. the backend's exit notice that
 * follows a close) is dropped instead of re-creating a buffer nobody will ever read.
 */
export class TabOutputBuffer {
  private readonly history = new Map<string, string[]>();
  private readonly sinks = new Map<string, OutputSink>();
  private readonly closed = new Set<string>();

  append(tabId: string, data: string): void {
    if (this.closed.has(tabId)) return;
    const chunks = this.history.get(tabId) ?? [];
    chunks.push(data);
    this.history.set(tabId, chunks);
    this.sinks.get(tabId)?.write(data);
  }

  /** Attach a pane (replaying everything buffered so far), or detach it with `null`. */
  attach(tabId: string, sink: OutputSink | null): void {
    if (!sink) {
      this.sinks.delete(tabId);
      return;
    }
    this.sinks.set(tabId, sink);
    this.history.get(tabId)?.forEach((chunk) => sink.write(chunk));
  }

  /** A tab id is (re)opened by the backend: accept output for it again. */
  open(tabId: string): void {
    this.closed.delete(tabId);
  }

  /** Forget a closed tab and ignore any output that still arrives for it. */
  close(tabId: string): void {
    this.history.delete(tabId);
    this.closed.add(tabId);
  }

  /** Drop all history (the server is restarting and tab ids will be reused). */
  reset(): void {
    this.history.clear();
    this.closed.clear();
  }

  /** Number of chunks buffered for a tab (for diagnostics and tests). */
  size(tabId: string): number {
    return this.history.get(tabId)?.length ?? 0;
  }
}
