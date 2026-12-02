import { useCallback, useEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import { DemoSocket } from '../../lib/demoSocket';
import { downloadTextFile } from '../../lib/download';
import { ansi, createTerminal, disposeTerminal } from '../../lib/terminal';
import type { CitadelsClientMessage, CitadelsServerMessage } from './protocol';
import { readSaveFile, sanitizeSaveFilename } from './saves';

type CitadelsSocket = DemoSocket<CitadelsServerMessage, CitadelsClientMessage>;

const NOT_CONNECTED = 'Terminal session is not connected.';

export interface SaveFilesState {
  files: string[];
  loading: boolean;
  notice: string | null;
  error: string | null;
}

/**
 * Owns the xterm terminal and the `/ws/citadels` socket for the page's lifetime,
 * plus the save-file state shown in the Saves modal.
 */
export function useCitadelsSession() {
  const terminalHostRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const socketRef = useRef<CitadelsSocket | null>(null);

  const [saveFiles, setSaveFiles] = useState<string[]>([]);
  const [loadingSaves, setLoadingSaves] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const focusTerminal = useCallback(() => termRef.current?.focus(), []);
  const clearNotice = useCallback(() => setSaveNotice(null), []);

  const requestSaveList = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || !socket.isOpen) {
      setLoadingSaves(false);
      setSaveError(NOT_CONNECTED);
      return;
    }
    setLoadingSaves(true);
    setSaveError(null);
    socket.send({ type: 'list_saves' });
  }, []);

  const downloadSave = useCallback((filename: string) => {
    const socket = socketRef.current;
    if (!socket || !socket.isOpen) {
      setSaveError(NOT_CONNECTED);
      return;
    }
    setSaveError(null);
    socket.send({ type: 'download_save', filename });
  }, []);

  const uploadSave = useCallback(async (file: File) => {
    setSaveError(null);
    setSaveNotice(null);

    const result = await readSaveFile(file);
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }

    const socket = socketRef.current;
    if (!socket || !socket.isOpen) {
      setSaveError(NOT_CONNECTED);
      return;
    }

    setLoadingSaves(true);
    socket.send({ type: 'upload_save', filename: sanitizeSaveFilename(file.name), content: result.text });
  }, []);

  useEffect(() => {
    const hostEl = terminalHostRef.current;
    if (!hostEl) return;

    const { term, fit } = createTerminal(hostEl);
    term.focus();
    termRef.current = term;
    term.writeln(ansi.info('[Starting isolated Citadels Java 17 sandbox...]'));

    let disposed = false;
    const syncResize = () => {
      if (disposed) return;
      try {
        fit.fit();
        socket.send({ type: 'resize', cols: term.cols, rows: term.rows });
      } catch {
        // Ignore fit errors during unmount.
      }
    };

    const handleMessage = (msg: CitadelsServerMessage) => {
      switch (msg.type) {
        case 'output':
          if (typeof msg.data === 'string') term.write(msg.data);
          break;
        case 'status':
          if (msg.status === 'exited') {
            term.writeln(`\r\n${ansi.warn('[Game session ended. Refresh the page to start a new game.]')}`);
          }
          break;
        case 'saves_list':
          if (Array.isArray(msg.files)) {
            setSaveFiles(msg.files);
            setLoadingSaves(false);
          }
          break;
        case 'save_content':
          if (typeof msg.filename === 'string' && typeof msg.content === 'string') {
            downloadTextFile(msg.filename, msg.content, 'application/json');
            setSaveNotice(`Downloaded ${msg.filename}.`);
          }
          break;
        case 'save_uploaded':
          if (typeof msg.filename === 'string') {
            if (Array.isArray(msg.files)) setSaveFiles(msg.files);
            setLoadingSaves(false);
            setSaveNotice(
              `Uploaded ${msg.filename} — type "load ${msg.filename}" in the terminal to resume it.`,
            );
          }
          break;
        case 'save_error':
          if (typeof msg.message === 'string') {
            setLoadingSaves(false);
            setSaveError(msg.message);
          }
          break;
      }
    };

    const socket: CitadelsSocket = new DemoSocket('/ws/citadels', {
      onOpen: syncResize,
      onMessage: handleMessage,
      onError: () => term.writeln(`\r\n${ansi.error('[WebSocket connection error.]')}`),
    });
    socketRef.current = socket;

    const dataDisposable = term.onData((data) => {
      socket.send({ type: 'input', data });
    });
    const resizeObserver = new ResizeObserver(syncResize);
    resizeObserver.observe(hostEl);

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      dataDisposable.dispose();
      socket.dispose();
      socketRef.current = null;
      disposeTerminal(term);
      termRef.current = null;
    };
  }, []);

  const saves: SaveFilesState = { files: saveFiles, loading: loadingSaves, notice: saveNotice, error: saveError };

  return {
    terminalHostRef,
    saves,
    focusTerminal,
    clearNotice,
    requestSaveList,
    downloadSave,
    uploadSave,
  };
}
