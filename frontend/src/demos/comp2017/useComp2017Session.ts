import { useCallback, useEffect, useReducer, useRef } from 'react';
import { DemoSocket } from '../../lib/demoSocket';
import {
  DEFAULT_POOL_SIZE,
  MAX_POOL_SIZE,
  type Comp2017ClientMessage,
  type Comp2017ServerMessage,
} from './protocol';
import { initialSessionState, sessionReducer, type SessionAction } from './sessionReducer';
import type { PaneController } from './TerminalPane';

type Comp2017Socket = DemoSocket<Comp2017ServerMessage, Comp2017ClientMessage>;

/** Map a server message to a reducer action (output is handled separately). */
function toAction(msg: Comp2017ServerMessage): SessionAction | null {
  switch (msg.type) {
    case 'session_ready':
      return msg.sessionId ? { type: 'sessionReady', sessionId: msg.sessionId } : null;
    case 'tab_opened':
      return msg.tabId && msg.kind && msg.title
        ? { type: 'tabOpened', tab: { tabId: msg.tabId, kind: msg.kind, title: msg.title } }
        : null;
    case 'server_started':
      return typeof msg.pid === 'number' ? { type: 'serverStarted', pid: msg.pid } : null;
    case 'tab_exited':
      return msg.tabId ? { type: 'tabExited', tabId: msg.tabId } : null;
    case 'error':
      return msg.message ? { type: 'error', message: msg.message } : null;
    default:
      return null;
  }
}

/**
 * Multiplexed `/ws/comp2017` session: tracks server/client tabs and buffers each
 * tab's output so a terminal pane can replay it when it (re)mounts.
 */
export function useComp2017Session() {
  const [state, dispatch] = useReducer(sessionReducer, initialSessionState);
  const socketRef = useRef<Comp2017Socket | null>(null);
  const paneControllersRef = useRef<Map<string, PaneController>>(new Map());
  const tabHistoryRef = useRef<Map<string, string[]>>(new Map());

  const appendOutput = useCallback((tabId: string, data: string) => {
    const history = tabHistoryRef.current.get(tabId) ?? [];
    history.push(data);
    tabHistoryRef.current.set(tabId, history);
    paneControllersRef.current.get(tabId)?.write(data);
  }, []);

  const registerPane = useCallback((tabId: string, controller: PaneController | null) => {
    if (controller) {
      paneControllersRef.current.set(tabId, controller);
      tabHistoryRef.current.get(tabId)?.forEach((chunk) => controller.write(chunk));
    } else {
      paneControllersRef.current.delete(tabId);
    }
  }, []);

  const send = useCallback((msg: Comp2017ClientMessage) => {
    socketRef.current?.send(msg);
  }, []);

  const sendInput = useCallback(
    (tabId: string, data: string) => send({ type: 'input', tabId, data }),
    [send],
  );
  const sendResize = useCallback(
    (cols: number, rows: number) => send({ type: 'resize', cols, rows }),
    [send],
  );

  /** Clear tabs and ask the backend to (re)start `animate_server`. Returns false if offline. */
  const startServer = useCallback(
    (poolSize: number, usersTxt: string): boolean => {
      if (!state.wsConnected) return false;
      dispatch({ type: 'startServer' });
      tabHistoryRef.current.clear();
      send({
        type: 'start_server',
        poolSize: Math.max(1, Math.min(MAX_POOL_SIZE, Number(poolSize) || DEFAULT_POOL_SIZE)),
        usersTxt,
      });
      return true;
    },
    [send, state.wsConnected],
  );

  const newClient = useCallback(() => send({ type: 'new_client' }), [send]);

  const closeClientTab = useCallback(
    (tabId: string) => {
      send({ type: 'close_tab', tabId });
      tabHistoryRef.current.delete(tabId);
      dispatch({ type: 'closeTab', tabId });
    },
    [send],
  );

  const selectTab = useCallback((tabId: string) => dispatch({ type: 'selectTab', tabId }), []);

  useEffect(() => {
    const socket: Comp2017Socket = new DemoSocket('/ws/comp2017', {
      onOpen: () => dispatch({ type: 'connected' }),
      onMessage: (msg) => {
        if (msg.type === 'output') {
          if (msg.tabId && typeof msg.data === 'string') appendOutput(msg.tabId, msg.data);
          return;
        }
        const action = toAction(msg);
        if (action) dispatch(action);
      },
      onError: () => dispatch({ type: 'connectionError', message: 'WebSocket connection error.' }),
      onClose: () => dispatch({ type: 'disconnected' }),
    });
    socketRef.current = socket;

    return () => {
      socket.dispose();
      socketRef.current = null;
    };
  }, [appendOutput]);

  return {
    ...state,
    registerPane,
    sendInput,
    sendResize,
    startServer,
    newClient,
    closeClientTab,
    selectTab,
  };
}
