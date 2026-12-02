import type { Letterbox } from './preprocess';

export interface RawBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  conf: number;
}

const MIN_BOX_SIDE_PX = 8;
const DEFAULT_ANCHORS = 6069;
/** Same IoU cut-off as the backend (parity-tested); the Lite path keeps fewer boxes than XL. */
export const NMS_IOU_THRESHOLD = 0.45;
export const LITE_MAX_DETECTIONS = 12;

export function iou(a: RawBox, b: RawBox): number {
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

/** Greedy NMS: keep the most confident boxes that don't overlap a kept box above `iouThreshold`. */
export function nonMaxSuppression(
  boxes: RawBox[],
  iouThreshold = NMS_IOU_THRESHOLD,
  maxDetections = LITE_MAX_DETECTIONS,
): RawBox[] {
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

/**
 * Decode a `[1, 5, anchors]` detector output (cx, cy, w, h, conf rows) into boxes in
 * source-image coordinates, dropping low-confidence and tiny boxes.
 */
export function decodeDetections(
  data: Float32Array,
  dims: readonly number[],
  confThreshold: number,
  srcWidth: number,
  srcHeight: number,
  { scale, padX, padY }: Letterbox,
): RawBox[] {
  const numAnchors = dims[2] ?? DEFAULT_ANCHORS;
  const candidates: RawBox[] = [];
  for (let i = 0; i < numAnchors; i += 1) {
    const conf = data[4 * numAnchors + i];
    if (conf < confThreshold) continue;

    const cx = data[i];
    const cy = data[numAnchors + i];
    const w = data[2 * numAnchors + i];
    const h = data[3 * numAnchors + i];

    const x1 = Math.max(0, Math.min(srcWidth, (cx - w / 2 - padX) / scale));
    const y1 = Math.max(0, Math.min(srcHeight, (cy - h / 2 - padY) / scale));
    const x2 = Math.max(0, Math.min(srcWidth, (cx + w / 2 - padX) / scale));
    const y2 = Math.max(0, Math.min(srcHeight, (cy + h / 2 - padY) / scale));

    if (x2 - x1 >= MIN_BOX_SIDE_PX && y2 - y1 >= MIN_BOX_SIDE_PX) {
      candidates.push({ x1, y1, x2, y2, conf });
    }
  }
  return candidates;
}
