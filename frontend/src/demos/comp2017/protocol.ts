/** WebSocket + HTTP protocol for the COMP2017 demo (mirrors backend app/demos/comp2017). */

export type TabKind = 'server' | 'client';

export const SERVER_TAB_ID = 'server';
export const MAX_POOL_SIZE = 16;
export const DEFAULT_POOL_SIZE = 4;

export type Comp2017ServerMessage =
  | { type: 'session_ready'; sessionId: string }
  | { type: 'tab_opened'; tabId: string; kind: TabKind; title: string }
  | { type: 'server_started'; pid: number; poolSize: number }
  | { type: 'output'; tabId: string; data: string }
  | { type: 'tab_exited'; tabId: string; exitCode: number }
  | { type: 'error'; message: string };

export type Comp2017ClientMessage =
  | { type: 'start_server'; poolSize: number; usersTxt: string }
  | { type: 'new_client' }
  | { type: 'input'; tabId: string; data: string }
  | { type: 'resize'; cols: number; rows: number }
  | { type: 'close_tab'; tabId: string };

export interface WorkspaceFileItem {
  name: string;
  size: number;
}

export interface WorkspaceFiles {
  mp4Files: WorkspaceFileItem[];
  bmpFiles: WorkspaceFileItem[];
}

export interface SpriteUploadResponse {
  filename?: string;
  width?: number;
  height?: number;
  bmpFiles?: WorkspaceFileItem[];
  detail?: string;
}
