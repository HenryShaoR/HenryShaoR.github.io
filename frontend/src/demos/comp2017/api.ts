import type { SpriteUploadResponse, WorkspaceFiles } from './protocol';

const base = (sessionId: string) => `/api/comp2017/${sessionId}`;

/** List the `.mp4` and `.bmp` files in the session's sandbox workspace. */
export async function listWorkspaceFiles(sessionId: string): Promise<WorkspaceFiles> {
  const res = await fetch(`${base(sessionId)}/files`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as WorkspaceFiles;
}

/** Upload an image; the backend converts it to an ARGB32 BMPv5 sprite. */
export async function uploadSprite(sessionId: string, file: File): Promise<SpriteUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${base(sessionId)}/sprites`, {
    method: 'POST',
    body: formData,
  });
  const payload = (await res.json()) as SpriteUploadResponse;
  if (!res.ok) {
    throw new Error(payload.detail || `Upload failed (HTTP ${res.status})`);
  }
  return payload;
}

/** Streaming URL for inline playback (`bust` defeats caching after re-renders). */
export function videoStreamUrl(sessionId: string, filename: string, bust: number): string {
  return `${base(sessionId)}/videos/${encodeURIComponent(filename)}?v=${bust}`;
}

export function videoDownloadUrl(sessionId: string, filename: string): string {
  return `${base(sessionId)}/videos/${encodeURIComponent(filename)}?download=1`;
}
