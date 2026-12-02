/** WebSocket protocol for `/ws/citadels` (mirrors backend app/demos/citadels/session.py). */

export type CitadelsServerMessage =
  | { type: 'output'; data: string }
  | { type: 'status'; status: 'running' | 'exited'; container: string }
  | { type: 'pong' }
  | { type: 'saves_list'; files: string[] }
  | { type: 'save_content'; filename: string; content: string }
  | { type: 'save_uploaded'; filename: string; files: string[] }
  | { type: 'save_error'; message: string };

export type CitadelsClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number }
  | { type: 'list_saves' }
  | { type: 'download_save'; filename: string }
  | { type: 'upload_save'; filename: string; content: string };
