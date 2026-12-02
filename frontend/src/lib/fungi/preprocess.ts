import { CLS_INPUT_SIZE, DET_INPUT_SIZE } from './constants';
import type { BBox } from './types';

const LETTERBOX_FILL = 'rgb(114, 114, 114)';
const CROP_MARGIN = 0.08;

export interface Letterbox {
  scale: number;
  padX: number;
  padY: number;
}

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }
  return ctx;
}

/** Copy RGBA pixels into a planar (CHW) float tensor normalised to [0, 1]. */
function writeChw(data: Uint8ClampedArray, size: number, out: Float32Array): void {
  const area = size * size;
  for (let i = 0; i < area; i += 1) {
    const px = i * 4;
    out[i] = data[px] / 255;
    out[area + i] = data[px + 1] / 255;
    out[2 * area + i] = data[px + 2] / 255;
  }
}

/** Resize `source` into a grey-padded square detector input, written into `out`. */
export function letterbox(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  canvas: HTMLCanvasElement,
  out: Float32Array,
): Letterbox {
  const scale = Math.min(DET_INPUT_SIZE / srcWidth, DET_INPUT_SIZE / srcHeight);
  const newW = Math.round(srcWidth * scale);
  const newH = Math.round(srcHeight * scale);
  const padX = Math.floor((DET_INPUT_SIZE - newW) / 2);
  const padY = Math.floor((DET_INPUT_SIZE - newH) / 2);

  canvas.width = DET_INPUT_SIZE;
  canvas.height = DET_INPUT_SIZE;
  const ctx = context2d(canvas);
  ctx.fillStyle = LETTERBOX_FILL;
  ctx.fillRect(0, 0, DET_INPUT_SIZE, DET_INPUT_SIZE);
  ctx.drawImage(source, 0, 0, srcWidth, srcHeight, padX, padY, newW, newH);

  writeChw(ctx.getImageData(0, 0, DET_INPUT_SIZE, DET_INPUT_SIZE).data, DET_INPUT_SIZE, out);
  return { scale, padX, padY };
}

/** Crop `bbox` (plus an 8% margin) and resize it into the classifier input `out`. */
export function cropForClassifier(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  bbox: BBox,
  canvas: HTMLCanvasElement,
  out: Float32Array,
): void {
  const [x1, y1, x2, y2] = bbox;
  const bw = Math.max(1, x2 - x1);
  const bh = Math.max(1, y2 - y1);
  const marginX = bw * CROP_MARGIN;
  const marginY = bh * CROP_MARGIN;

  const sx = Math.max(0, x1 - marginX);
  const sy = Math.max(0, y1 - marginY);
  const sw = Math.min(srcWidth - sx, bw + 2 * marginX);
  const sh = Math.min(srcHeight - sy, bh + 2 * marginY);

  canvas.width = CLS_INPUT_SIZE;
  canvas.height = CLS_INPUT_SIZE;
  const ctx = context2d(canvas);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, CLS_INPUT_SIZE, CLS_INPUT_SIZE);
  writeChw(ctx.getImageData(0, 0, CLS_INPUT_SIZE, CLS_INPUT_SIZE).data, CLS_INPUT_SIZE, out);
}
