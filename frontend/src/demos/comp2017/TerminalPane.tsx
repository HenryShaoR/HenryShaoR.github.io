import { useEffect, useRef } from 'react';
import type { FitAddon } from '@xterm/addon-fit';
import type { Terminal } from '@xterm/xterm';
import { createTerminal, disposeTerminal } from '../../lib/terminal';

/** Imperative handle a pane registers so output can be written while it is mounted. */
export interface PaneController {
  write: (data: string) => void;
  fit: () => { cols: number; rows: number } | null;
}

export interface TerminalPaneProps {
  tabId: string;
  isActive: boolean;
  isReadOnly: boolean;
  registerPane: (tabId: string, controller: PaneController | null) => void;
  onInput: (tabId: string, data: string) => void;
  onResize: (cols: number, rows: number) => void;
}

/** One xterm instance per terminal tab; hidden (not unmounted) while inactive. */
export function TerminalPane({
  tabId,
  isActive,
  isReadOnly,
  registerPane,
  onInput,
  onResize,
}: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const readOnlyRef = useRef(isReadOnly);
  const isActiveRef = useRef(isActive);
  const onInputRef = useRef(onInput);
  const onResizeRef = useRef(onResize);

  useEffect(() => {
    readOnlyRef.current = isReadOnly;
    if (termRef.current) {
      termRef.current.options.disableStdin = isReadOnly;
      termRef.current.options.cursorBlink = !isReadOnly;
    }
  }, [isReadOnly]);

  useEffect(() => {
    isActiveRef.current = isActive;
    if (isActive && fitAddonRef.current && termRef.current) {
      const raf = window.requestAnimationFrame(() => {
        if (fitAddonRef.current && termRef.current) {
          fitAddonRef.current.fit();
          onResizeRef.current(termRef.current.cols, termRef.current.rows);
          if (!readOnlyRef.current) {
            termRef.current.focus();
          }
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [isActive]);

  useEffect(() => {
    onInputRef.current = onInput;
    onResizeRef.current = onResize;
  }, [onInput, onResize]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { term, fit: fitAddon } = createTerminal(container, {
      cursorBlink: !readOnlyRef.current,
      disableStdin: readOnlyRef.current,
    });

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    const dataSub = term.onData((data) => {
      if (!readOnlyRef.current) {
        onInputRef.current(tabId, data);
      }
    });

    const controller: PaneController = {
      write: (text: string) => term.write(text),
      fit: () => {
        if (!containerRef.current || !fitAddonRef.current || !termRef.current) return null;
        fitAddonRef.current.fit();
        return { cols: termRef.current.cols, rows: termRef.current.rows };
      },
    };
    registerPane(tabId, controller);

    const observer = new ResizeObserver(() => {
      if (!isActiveRef.current || !fitAddonRef.current || !termRef.current) return;
      fitAddonRef.current.fit();
      onResizeRef.current(termRef.current.cols, termRef.current.rows);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      dataSub.dispose();
      registerPane(tabId, null);
      disposeTerminal(term);
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, [registerPane, tabId]);

  return (
    <div
      ref={containerRef}
      className={isActive ? 'min-h-0 w-full flex-1 p-3' : 'hidden'}
    />
  );
}
