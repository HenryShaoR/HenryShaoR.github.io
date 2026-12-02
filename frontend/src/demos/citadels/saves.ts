export const MAX_SAVE_BYTES = 512 * 1024;
const SIZE_ERROR = 'Save file exceeds the 512 KB size limit.';

/** Turn an arbitrary local filename into one the backend accepts: `[A-Za-z0-9][A-Za-z0-9._-]*.json`. */
export function sanitizeSaveFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'save.json';
  const withoutExt = base.replace(/\.json$/i, '');
  const cleaned = withoutExt
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 64);
  const stem = cleaned || 'uploaded_save';
  return `${stem}.json`;
}

export type SaveFileReadResult = { ok: true; text: string } | { ok: false; error: string };

/** Read a local save file and check it is a ≤512 KB JSON object. */
export async function readSaveFile(file: File): Promise<SaveFileReadResult> {
  if (file.size > MAX_SAVE_BYTES) {
    return { ok: false, error: SIZE_ERROR };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: 'Failed to read the selected file.' };
  }

  if (new TextEncoder().encode(text).length > MAX_SAVE_BYTES) {
    return { ok: false, error: SIZE_ERROR };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please select a valid Citadels save (.json).' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'Save file must contain a JSON object.' };
  }
  return { ok: true, text };
}
