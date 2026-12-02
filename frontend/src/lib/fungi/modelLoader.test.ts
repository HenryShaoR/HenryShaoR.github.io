import { describe, expect, it, vi } from 'vitest';

vi.mock('onnxruntime-web', () => ({
  env: { wasm: {} as Record<string, unknown>, versions: { common: '9.9.9', web: '1.2.3' } },
  InferenceSession: {},
  Tensor: class {},
}));

const ort = await import('onnxruntime-web');
const { configureOrtEnv, ortWasmBaseUrl } = await import('./modelLoader');

describe('ORT environment (B8)', () => {
  it('pins the WASM CDN to the onnxruntime-web version in use', () => {
    configureOrtEnv();
    expect(ort.env.wasm.wasmPaths).toBe('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.2.3/dist/');
    expect(ort.env.wasm.numThreads).toBe(1);
  });

  it('falls back to the common version when the web version is not reported', () => {
    const versions = ort.env.versions as { web?: string };
    versions.web = undefined;
    configureOrtEnv();
    expect(ort.env.wasm.wasmPaths).toBe(ortWasmBaseUrl('9.9.9'));
  });
});
