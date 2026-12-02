import { FitAddon } from '@xterm/addon-fit';
import { Terminal, type ITerminalOptions } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { disposeAfterPendingTimers } from './deferDispose';

export const TERMINAL_THEME = {
  background: '#09090b',
  foreground: '#e4e4e7',
  cursor: '#10b981',
  selectionBackground: '#3f3f46',
};

/** Create an xterm instance with the shared look, attached to `host` and fitted. */
export function createTerminal(host: HTMLElement, options: ITerminalOptions = {}) {
  const term = new Terminal({
    cursorBlink: true,
    convertEol: false,
    fontFamily: '"Geist Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: 13.5,
    lineHeight: 1.35,
    scrollback: 3000,
    ...options,
    theme: TERMINAL_THEME,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(host);
  fit.fit();
  return { term, fit };
}

/**
 * Dispose a terminal created by {@link createTerminal} without racing xterm's own deferred
 * viewport sync (which otherwise throws "Cannot read properties of undefined (reading 'dimensions')").
 * Detach every listener/observer feeding the terminal *before* calling this.
 */
export function disposeTerminal(term: Terminal): void {
  disposeAfterPendingTimers(term);
}

/** ANSI helpers for status lines written to the terminal. */
export const ansi = {
  info: (s: string) => `\x1b[36m${s}\x1b[0m`,
  warn: (s: string) => `\x1b[33m${s}\x1b[0m`,
  error: (s: string) => `\x1b[31m${s}\x1b[0m`,
};