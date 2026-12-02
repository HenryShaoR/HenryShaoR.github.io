import * as ort from 'onnxruntime-web';
import { FUNGI_MODEL_BASE_URL, MODEL_CACHE_NAME } from './constants';

export type ExecutionProvider = 'webgpu' | 'wasm';

export interface FungiLiteSessions {
  detSession: ort.InferenceSession;
  clsSession: ort.InferenceSession;
  labels: Record<string, string>;
  provider: ExecutionProvider;
}

let cachedSessionsPromise: Promise<FungiLiteSessions> | null = null;

/** CDN folder holding the WASM binaries that match an onnxruntime-web `version` exactly. */
export function ortWasmBaseUrl(version: string): string {
  return `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/`;
}

export function configureOrtEnv(): void {
  // Single-threaded WASM works reliably without SharedArrayBuffer / COOP+COEP headers.
  ort.env.wasm.numThreads = 1;
  // Pin the CDN to the bundled JS version: an unversioned URL serves the *latest* release,
  // whose WASM can be incompatible with the glue code we ship.
  ort.env.wasm.wasmPaths = ortWasmBaseUrl(ort.env.versions.web ?? ort.env.versions.common);
}

/** Create both sessions on WebGPU when available, falling back to WASM. */
async function createLiteSessions(
  detBuf: ArrayBuffer,
  clsBuf: ArrayBuffer,
): Promise<Omit<FungiLiteSessions, 'labels'>> {
  const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;

  if (hasWebGpu) {
    try {
      const gpuOptions: ort.InferenceSession.SessionOptions = {
        executionProviders: ['webgpu', 'wasm'],
        graphOptimizationLevel: 'all',
      };
      const [detSession, clsSession] = await Promise.all([
        ort.InferenceSession.create(detBuf.slice(0), gpuOptions),
        ort.InferenceSession.create(clsBuf.slice(0), gpuOptions),
      ]);
      return { detSession, clsSession, provider: 'webgpu' };
    } catch {
      // Fall back to pure WASM if WebGPU initialization fails on this device.
    }
  }

  const wasmOptions: ort.InferenceSession.SessionOptions = {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  };
  const [detSession, clsSession] = await Promise.all([
    ort.InferenceSession.create(detBuf, wasmOptions),
    ort.InferenceSession.create(clsBuf, wasmOptions),
  ]);
  return { detSession, clsSession, provider: 'wasm' };
}

/** Fetch through CacheStorage so the ~18 MB of models download only once. */
async function fetchCachedModelResponse(url: string): Promise<Response> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        return cached;
      }
      const fresh = await fetch(url, { mode: 'cors', cache: 'force-cache' });
      if (fresh.ok) {
        await cache.put(url, fresh.clone());
      }
      return fresh;
    } catch {
      // Fall back to standard fetch if CacheStorage is blocked (e.g., private browsing).
    }
  }
  return fetch(url, { mode: 'cors', cache: 'force-cache' });
}

/** Load (once per page load) the Lite detector, classifier and labels. Failed loads may be retried. */
export function loadLiteModels(): Promise<FungiLiteSessions> {
  if (cachedSessionsPromise) {
    return cachedSessionsPromise;
  }

  cachedSessionsPromise = (async () => {
    configureOrtEnv();

    const [detRes, clsRes, labelsRes] = await Promise.all([
      fetchCachedModelResponse(`${FUNGI_MODEL_BASE_URL}/det-lite.onnx`),
      fetchCachedModelResponse(`${FUNGI_MODEL_BASE_URL}/cls-lite.onnx`),
      fetchCachedModelResponse(`${FUNGI_MODEL_BASE_URL}/cls-labels.json`),
    ]);

    if (!detRes.ok || !clsRes.ok || !labelsRes.ok) {
      throw new Error(
        `Failed to fetch Lite models (det=${detRes.status}, cls=${clsRes.status}, labels=${labelsRes.status})`,
      );
    }

    const [detBuf, clsBuf, labels] = await Promise.all([
      detRes.arrayBuffer(),
      clsRes.arrayBuffer(),
      labelsRes.json() as Promise<Record<string, string>>,
    ]);

    const { detSession, clsSession, provider } = await createLiteSessions(detBuf, clsBuf);

    return { detSession, clsSession, labels, provider };
  })().catch((err) => {
    cachedSessionsPromise = null;
    throw err;
  });

  return cachedSessionsPromise;
}
