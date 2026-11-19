import * as ort from 'onnxruntime-web';

export const FUNGI_MODEL_BASE_URL = 'https://models.ruihengshao.com/fungi/v1';
export const DET_INPUT_SIZE = 544;
export const CLS_INPUT_SIZE = 224;

export interface SpeciesPrediction {
  classId: number;
  label: string;
  probability: number;
  poisonous: boolean;
}

export interface FungiDetection {
  id: number;
  /** [x1, y1, x2, y2] in original image pixel coordinates */
  bbox: [number, number, number, number];
  confidence: number;
  poisonousProbability: number;
  topSpecies: SpeciesPrediction[];
}

export const POISONOUS_BY_CLASS_ID: readonly boolean[] = [
  false, true, false, true, true, true, true, true, true, true, true, true, false, true, false,
  false, false, false, false, false, false, false, false, false, false, false, true, false, false,
  false, false, false, false, true, true, false, false, false, false, true, true, false, false,
  false, true, false, false, false, false, false, false, true, false, false, false, false, false,
  false, false, true, false, false, false, false, false, false, false, false, true, true, true,
  true, false, false, false, true, true, false, false, false, false, false, false, false, false,
  true, true, false, false, false, false, false, false, false, false, false, false, false, false,
  false, false, false, false, false, false, false, true, true, false, false, false, true, false,
  false, false, false, true, false, false, false, false, true, true, false, false, false, false,
  false, false, false, false, true, true, true, true, true, true, false, false, false, false,
  false, false, false, false, true, true, false, false, false, false, false, false, false, false,
  false, false, false, false, false, false, false, true, true, false, true, false, false, false,
];

export interface LrmPrediction {
  poisonousProbability: number;
  edibleProbability: number;
  verdict: 'edible' | 'poisonous' | 'uncertain';
  providedFeatureCount: number;
}

export interface XlAnalyzeResponse {
  model: 'xl';
  inferenceMs: number;
  imageWidth: number;
  imageHeight: number;
  detections: FungiDetection[];
  lrm?: LrmPrediction | null;
}

export interface UciAttributeOption {
  value: string;
  label: string;
}

export interface UciAttributeSpec {
  key: string;
  label: string;
  options: UciAttributeOption[];
}

export const UCI_ATTRIBUTES: UciAttributeSpec[] = [
  {
    key: 'odor',
    label: 'Odor',
    options: [
      { value: 'a', label: 'Almond' },
      { value: 'l', label: 'Anise' },
      { value: 'c', label: 'Creosote' },
      { value: 'y', label: 'Fishy' },
      { value: 'f', label: 'Foul' },
      { value: 'm', label: 'Musty' },
      { value: 'n', label: 'None' },
      { value: 'p', label: 'Pungent' },
      { value: 's', label: 'Spicy' },
    ],
  },
  {
    key: 'gill-color',
    label: 'Gill Color',
    options: [
      { value: 'k', label: 'Black' },
      { value: 'n', label: 'Brown' },
      { value: 'b', label: 'Buff' },
      { value: 'h', label: 'Chocolate' },
      { value: 'g', label: 'Gray' },
      { value: 'r', label: 'Green' },
      { value: 'o', label: 'Orange' },
      { value: 'p', label: 'Pink' },
      { value: 'u', label: 'Purple' },
      { value: 'e', label: 'Red' },
      { value: 'w', label: 'White' },
      { value: 'y', label: 'Yellow' },
    ],
  },
  {
    key: 'gill-size',
    label: 'Gill Size',
    options: [
      { value: 'b', label: 'Broad' },
      { value: 'n', label: 'Narrow' },
    ],
  },
  {
    key: 'spore-print-color',
    label: 'Spore Print Color',
    options: [
      { value: 'k', label: 'Black' },
      { value: 'n', label: 'Brown' },
      { value: 'b', label: 'Buff' },
      { value: 'h', label: 'Chocolate' },
      { value: 'r', label: 'Green' },
      { value: 'o', label: 'Orange' },
      { value: 'u', label: 'Purple' },
      { value: 'w', label: 'White' },
      { value: 'y', label: 'Yellow' },
    ],
  },
  {
    key: 'ring-type',
    label: 'Ring Type',
    options: [
      { value: 'e', label: 'Evanescent' },
      { value: 'f', label: 'Flaring' },
      { value: 'l', label: 'Large' },
      { value: 'n', label: 'None' },
      { value: 'p', label: 'Pendant' },
    ],
  },
  {
    key: 'stalk-root',
    label: 'Stalk Root',
    options: [
      { value: 'b', label: 'Bulbous' },
      { value: 'c', label: 'Club' },
      { value: 'e', label: 'Equal' },
      { value: 'r', label: 'Rooted' },
      { value: '?', label: 'Missing' },
    ],
  },
  {
    key: 'population',
    label: 'Population',
    options: [
      { value: 'a', label: 'Abundant' },
      { value: 'c', label: 'Clustered' },
      { value: 'n', label: 'Numerous' },
      { value: 's', label: 'Scattered' },
      { value: 'v', label: 'Several' },
      { value: 'y', label: 'Solitary' },
    ],
  },
  {
    key: 'bruises',
    label: 'Bruises',
    options: [
      { value: 't', label: 'Bruises' },
      { value: 'f', label: 'No' },
    ],
  },
  {
    key: 'stalk-surface-above-ring',
    label: 'Stalk Surface Above Ring',
    options: [
      { value: 'f', label: 'Fibrous' },
      { value: 'y', label: 'Scaly' },
      { value: 'k', label: 'Silky' },
      { value: 's', label: 'Smooth' },
    ],
  },
  {
    key: 'gill-spacing',
    label: 'Gill Spacing',
    options: [
      { value: 'c', label: 'Close' },
      { value: 'w', label: 'Crowded' },
    ],
  },
  {
    key: 'stalk-surface-below-ring',
    label: 'Stalk Surface Below Ring',
    options: [
      { value: 'f', label: 'Fibrous' },
      { value: 'y', label: 'Scaly' },
      { value: 'k', label: 'Silky' },
      { value: 's', label: 'Smooth' },
    ],
  },
  {
    key: 'habitat',
    label: 'Habitat',
    options: [
      { value: 'g', label: 'Grasses' },
      { value: 'l', label: 'Leaves' },
      { value: 'm', label: 'Meadows' },
      { value: 'p', label: 'Paths' },
      { value: 'u', label: 'Urban' },
      { value: 'w', label: 'Waste' },
      { value: 'd', label: 'Woods' },
    ],
  },
  {
    key: 'stalk-shape',
    label: 'Stalk Shape',
    options: [
      { value: 'e', label: 'Enlarging' },
      { value: 't', label: 'Tapering' },
    ],
  },
];

export interface FungiLiteSessions {
  detSession: ort.InferenceSession;
  clsSession: ort.InferenceSession;
  labels: Record<string, string>;
  provider: 'webgpu' | 'wasm';
}

const DET_INPUT_BUFFER = new Float32Array(3 * DET_INPUT_SIZE * DET_INPUT_SIZE);
const CLS_INPUT_BUFFER = new Float32Array(3 * CLS_INPUT_SIZE * CLS_INPUT_SIZE);

let cachedSessionsPromise: Promise<FungiLiteSessions> | null = null;

function configureOrtEnv(): void {
  // Single-threaded WASM works reliably without SharedArrayBuffer / COOP+COEP headers.
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/';
}

async function createLiteSessions(
  detBuf: ArrayBuffer,
  clsBuf: ArrayBuffer,
): Promise<{ detSession: ort.InferenceSession; clsSession: ort.InferenceSession; provider: 'webgpu' | 'wasm' }> {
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

const MODEL_CACHE_NAME = 'fungi-models-v1';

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

export async function loadLiteModels(): Promise<FungiLiteSessions> {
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

interface LetterboxResult {
  tensorData: Float32Array;
  scale: number;
  padX: number;
  padY: number;
}

function preprocessLetterbox(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  workCanvas: HTMLCanvasElement,
): LetterboxResult {
  const scale = Math.min(DET_INPUT_SIZE / srcWidth, DET_INPUT_SIZE / srcHeight);
  const newW = Math.round(srcWidth * scale);
  const newH = Math.round(srcHeight * scale);
  const padX = Math.floor((DET_INPUT_SIZE - newW) / 2);
  const padY = Math.floor((DET_INPUT_SIZE - newH) / 2);

  workCanvas.width = DET_INPUT_SIZE;
  workCanvas.height = DET_INPUT_SIZE;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  ctx.fillStyle = 'rgb(114, 114, 114)';
  ctx.fillRect(0, 0, DET_INPUT_SIZE, DET_INPUT_SIZE);
  ctx.drawImage(source, 0, 0, srcWidth, srcHeight, padX, padY, newW, newH);

  const { data } = ctx.getImageData(0, 0, DET_INPUT_SIZE, DET_INPUT_SIZE);
  const area = DET_INPUT_SIZE * DET_INPUT_SIZE;
  const tensorData = DET_INPUT_BUFFER;

  for (let i = 0; i < area; i += 1) {
    const px = i * 4;
    tensorData[i] = data[px] / 255;
    tensorData[area + i] = data[px + 1] / 255;
    tensorData[2 * area + i] = data[px + 2] / 255;
  }

  return { tensorData, scale, padX, padY };
}

function preprocessCrop(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  bbox: [number, number, number, number],
  workCanvas: HTMLCanvasElement,
): Float32Array {
  const [x1, y1, x2, y2] = bbox;
  const bw = Math.max(1, x2 - x1);
  const bh = Math.max(1, y2 - y1);
  const marginX = bw * 0.08;
  const marginY = bh * 0.08;

  const sx = Math.max(0, x1 - marginX);
  const sy = Math.max(0, y1 - marginY);
  const sw = Math.min(srcWidth - sx, bw + 2 * marginX);
  const sh = Math.min(srcHeight - sy, bh + 2 * marginY);

  workCanvas.width = CLS_INPUT_SIZE;
  workCanvas.height = CLS_INPUT_SIZE;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, CLS_INPUT_SIZE, CLS_INPUT_SIZE);
  const { data } = ctx.getImageData(0, 0, CLS_INPUT_SIZE, CLS_INPUT_SIZE);
  const area = CLS_INPUT_SIZE * CLS_INPUT_SIZE;
  const tensorData = CLS_INPUT_BUFFER;

  for (let i = 0; i < area; i += 1) {
    const px = i * 4;
    tensorData[i] = data[px] / 255;
    tensorData[area + i] = data[px + 1] / 255;
    tensorData[2 * area + i] = data[px + 2] / 255;
  }

  return tensorData;
}

interface RawBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  conf: number;
}

function iou(a: RawBox, b: RawBox): number {
  const interX1 = Math.max(a.x1, b.x1);
  const interY1 = Math.max(a.y1, b.y1);
  const interX2 = Math.min(a.x2, b.x2);
  const interY2 = Math.min(a.y2, b.y2);
  const interW = Math.max(0, interX2 - interX1);
  const interH = Math.max(0, interY2 - interY1);
  const interArea = interW * interH;
  if (interArea <= 0) return 0;
  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  return interArea / Math.max(1e-6, areaA + areaB - interArea);
}

function nonMaxSuppression(boxes: RawBox[], iouThreshold = 0.45, maxDetections = 12): RawBox[] {
  const sorted = [...boxes].sort((a, b) => b.conf - a.conf);
  const kept: RawBox[] = [];

  for (const box of sorted) {
    let suppressed = false;
    for (const prev of kept) {
      if (iou(box, prev) > iouThreshold) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) {
      kept.push(box);
      if (kept.length >= maxDetections) break;
    }
  }

  return kept;
}

export async function runLiteInference(
  sessions: FungiLiteSessions,
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  confThreshold: number,
  detCanvas: HTMLCanvasElement,
  clsCanvas: HTMLCanvasElement,
): Promise<{ detections: FungiDetection[]; inferenceMs: number }> {
  const startedAt = performance.now();
  const { tensorData, scale, padX, padY } = preprocessLetterbox(source, srcWidth, srcHeight, detCanvas);

  const detInputName = sessions.detSession.inputNames[0];
  const detTensor = new ort.Tensor('float32', tensorData, [1, 3, DET_INPUT_SIZE, DET_INPUT_SIZE]);
  const detOutputs = await sessions.detSession.run({ [detInputName]: detTensor });
  const detOut = detOutputs[sessions.detSession.outputNames[0]];
  const detData = detOut.data as Float32Array;
  const numAnchors = detOut.dims[2] ?? 6069;

  const candidates: RawBox[] = [];
  for (let i = 0; i < numAnchors; i += 1) {
    const conf = detData[4 * numAnchors + i];
    if (conf < confThreshold) continue;

    const cx = detData[i];
    const cy = detData[numAnchors + i];
    const w = detData[2 * numAnchors + i];
    const h = detData[3 * numAnchors + i];

    const x1 = Math.max(0, Math.min(srcWidth, (cx - w / 2 - padX) / scale));
    const y1 = Math.max(0, Math.min(srcHeight, (cy - h / 2 - padY) / scale));
    const x2 = Math.max(0, Math.min(srcWidth, (cx + w / 2 - padX) / scale));
    const y2 = Math.max(0, Math.min(srcHeight, (cy + h / 2 - padY) / scale));

    if (x2 - x1 >= 8 && y2 - y1 >= 8) {
      candidates.push({ x1, y1, x2, y2, conf });
    }
  }

  const kept = nonMaxSuppression(candidates);
  const clsInputName = sessions.clsSession.inputNames[0];
  const detections: FungiDetection[] = [];

  for (let idx = 0; idx < kept.length; idx += 1) {
    const box = kept[idx];
    const bbox: [number, number, number, number] = [box.x1, box.y1, box.x2, box.y2];
    const clsData = preprocessCrop(source, srcWidth, srcHeight, bbox, clsCanvas);
    const clsTensor = new ort.Tensor('float32', clsData, [1, 3, CLS_INPUT_SIZE, CLS_INPUT_SIZE]);
    const clsOutputs = await sessions.clsSession.run({ [clsInputName]: clsTensor });
    const probs = clsOutputs[sessions.clsSession.outputNames[0]].data as Float32Array;

    let poisonousProbability = 0;
    const indexed: SpeciesPrediction[] = Array.from(probs, (probability, classId) => {
      const poisonous = POISONOUS_BY_CLASS_ID[classId] ?? false;
      if (poisonous) {
        poisonousProbability += probability;
      }
      return {
        classId,
        label: sessions.labels[String(classId)] ?? `Species #${classId}`,
        probability,
        poisonous,
      };
    });
    indexed.sort((a, b) => b.probability - a.probability);

    detections.push({
      id: idx + 1,
      bbox,
      confidence: box.conf,
      poisonousProbability,
      topSpecies: indexed.slice(0, 3),
    });
  }

  return {
    detections,
    inferenceMs: Math.round(performance.now() - startedAt),
  };
}
