import { describe, expect, it } from 'vitest';
import { MAX_SAVE_BYTES, readSaveFile, sanitizeSaveFilename } from './saves';

const BACKEND_SAVE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.json$/;

describe('sanitizeSaveFilename', () => {
  it.each([
    ['game.json', 'game.json'],
    ['My Game (2).JSON', 'My_Game__2_.json'],
    ['C:\\Users\\me\\save.json', 'save.json'],
    ['/tmp/a/b.json', 'b.json'],
    ['...hidden.json', 'hidden.json'],
    ['.json', 'uploaded_save.json'],
    ['日本.json', 'uploaded_save.json'],
    ['a'.repeat(100) + '.json', 'a'.repeat(64) + '.json'],
  ])('%s -> %s', (raw, expected) => {
    expect(sanitizeSaveFilename(raw)).toBe(expected);
  });

  it('always produces a name the backend accepts', () => {
    for (const raw of ['', '-x.json', '___', 'a'.repeat(200), 'x;rm -rf /.json', 'ok']) {
      expect(sanitizeSaveFilename(raw), raw).toMatch(BACKEND_SAVE_NAME);
    }
  });
});

const file = (content: string, name = 'save.json') => new File([content], name, { type: 'application/json' });

describe('readSaveFile', () => {
  it('accepts a JSON object', async () => {
    await expect(readSaveFile(file('{"round": 1}'))).resolves.toEqual({ ok: true, text: '{"round": 1}' });
  });

  it.each([
    ['[1, 2]', 'Save file must contain a JSON object.'],
    ['null', 'Save file must contain a JSON object.'],
    ['"text"', 'Save file must contain a JSON object.'],
    ['{bad', 'Invalid JSON file. Please select a valid Citadels save (.json).'],
  ])('rejects %s', async (content, error) => {
    await expect(readSaveFile(file(content))).resolves.toEqual({ ok: false, error });
  });

  it('rejects oversized files before reading them', async () => {
    const big = file('x'.repeat(MAX_SAVE_BYTES + 1));
    await expect(readSaveFile(big)).resolves.toEqual({
      ok: false,
      error: 'Save file exceeds the 512 KB size limit.',
    });
  });
});
