import { SERVER_TAB_ID, type TabKind } from './protocol';

export interface TerminalTab {
  tabId: string;
  kind: TabKind;
  title: string;
  alive: boolean;
}

/** Connection, server and tab state for one COMP2017 demo session. */
export interface SessionState {
  sessionId: string | null;
  wsConnected: boolean;
  wsError: string | null;
  serverPid: number | null;
  startingServer: boolean;
  tabs: TerminalTab[];
  activeTabId: string;
}

export const initialSessionState: SessionState = {
  sessionId: null,
  wsConnected: false,
  wsError: null,
  serverPid: null,
  startingServer: false,
  tabs: [],
  activeTabId: SERVER_TAB_ID,
};

export type SessionAction =
  | { type: 'connected' }
  | { type: 'disconnected' }
  | { type: 'connectionError'; message: string }
  | { type: 'error'; message: string }
  | { type: 'sessionReady'; sessionId: string }
  | { type: 'tabOpened'; tab: Omit<TerminalTab, 'alive'> }
  | { type: 'serverStarted'; pid: number }
  | { type: 'tabExited'; tabId: string }
  | { type: 'startServer' }
  | { type: 'closeTab'; tabId: string }
  | { type: 'selectTab'; tabId: string };

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'connected':
      return { ...state, wsConnected: true, wsError: null };
    case 'disconnected':
      return { ...state, wsConnected: false };
    case 'connectionError':
      return { ...state, wsError: action.message };
    case 'error':
      return { ...state, wsError: action.message, startingServer: false };
    case 'sessionReady':
      return { ...state, sessionId: action.sessionId };
    case 'tabOpened': {
      const exists = state.tabs.some((t) => t.tabId === action.tab.tabId);
      return {
        ...state,
        tabs: exists ? state.tabs : [...state.tabs, { ...action.tab, alive: true }],
        activeTabId: action.tab.tabId,
        startingServer: false,
      };
    }
    case 'serverStarted':
      return { ...state, serverPid: action.pid, startingServer: false };
    case 'tabExited':
      return {
        ...state,
        tabs: state.tabs.map((t) => (t.tabId === action.tabId ? { ...t, alive: false } : t)),
        serverPid: action.tabId === SERVER_TAB_ID ? null : state.serverPid,
      };
    case 'startServer':
      return { ...state, startingServer: true, wsError: null, serverPid: null, tabs: [] };
    case 'closeTab': {
      const remaining = state.tabs.filter((t) => t.tabId !== action.tabId);
      const activeTabId =
        state.activeTabId === action.tabId
          ? (remaining[remaining.length - 1]?.tabId ?? SERVER_TAB_ID)
          : state.activeTabId;
      return { ...state, tabs: remaining, activeTabId };
    }
    case 'selectTab':
      return { ...state, activeTabId: action.tabId };
  }
}
