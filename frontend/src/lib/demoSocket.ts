/** Every JSON message exchanged with a demo backend has a string `type`. */
export interface DemoMessage {
  type: string;
}

export interface DemoSocketHandlers<In> {
  onOpen?: () => void;
  /** Called with each parsed JSON message; malformed or throwing messages are ignored. */
  onMessage: (msg: In) => void;
  onError?: () => void;
  onClose?: () => void;
}

const DEFAULT_PING_INTERVAL_MS = 25_000;

/**
 * JSON WebSocket to a same-origin demo endpoint (e.g. `/ws/citadels`) with a
 * keep-alive ping. Handlers stop firing once {@link dispose} is called, so a
 * React effect can tear it down without racing late events.
 */
export class DemoSocket<In extends Partial<DemoMessage>, Out extends DemoMessage> {
  private readonly ws: WebSocket;
  private readonly handlers: DemoSocketHandlers<In>;
  private pingTimer: number | undefined;
  private disposed = false;

  constructor(path: string, handlers: DemoSocketHandlers<In>, pingIntervalMs = DEFAULT_PING_INTERVAL_MS) {
    this.handlers = handlers;
    this.ws = new WebSocket(DemoSocket.urlFor(path));

    this.ws.onopen = () => {
      if (this.disposed) return;
      this.handlers.onOpen?.();
      this.pingTimer = window.setInterval(() => this.sendRaw({ type: 'ping' }), pingIntervalMs);
    };
    this.ws.onmessage = (event) => {
      if (this.disposed || typeof event.data !== 'string') return;
      try {
        this.handlers.onMessage(JSON.parse(event.data) as In);
      } catch {
        // Ignore malformed non-JSON messages.
      }
    };
    this.ws.onerror = () => {
      if (!this.disposed) this.handlers.onError?.();
    };
    this.ws.onclose = () => {
      this.stopPing();
      if (!this.disposed) this.handlers.onClose?.();
    };
  }

  /** ws:// or wss:// URL for `path` on the current host. */
  static urlFor(path: string): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${path}`;
  }

  get isOpen(): boolean {
    return this.ws.readyState === WebSocket.OPEN;
  }

  /** Send a message if connected; returns whether it was sent. */
  send(msg: Out): boolean {
    return this.sendRaw(msg);
  }

  private sendRaw(msg: DemoMessage): boolean {
    if (!this.isOpen) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private stopPing(): void {
    if (this.pingTimer !== undefined) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = undefined;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stopPing();
    if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
      this.ws.close();
    }
  }
}
