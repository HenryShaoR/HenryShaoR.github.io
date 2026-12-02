import { isToxic, type FungiDetection } from './types';

export const TOXIC_BOX_COLOR = '#ef4444';
export const SAFE_BOX_COLOR = '#10b981';

/** Draw `source` onto `canvas` with a labelled, colour-coded box per detection. */
export function drawAnnotatedFrame(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number,
  detections: FungiDetection[],
): void {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);

  const scaleFactor = Math.max(1, Math.min(width, height) / 640);
  const lineWidth = Math.max(2, Math.round(2.5 * scaleFactor));
  const fontSize = Math.max(13, Math.round(14 * scaleFactor));
  ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;

  detections.forEach((det) => {
    const [x1, y1, x2, y2] = det.bbox;
    const top = det.topSpecies[0];
    const toxic = isToxic(det);
    const color = toxic ? TOXIC_BOX_COLOR : SAFE_BOX_COLOR;
    const toxicityTag = toxic ? 'POISONOUS' : 'NON-TOXIC';
    const label = top
      ? `#${det.id} ${top.label} (${Math.round(top.probability * 100)}%) · ${toxicityTag}`
      : `#${det.id} Mushroom (${Math.round(det.confidence * 100)}%)`;

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

    const padX = 8 * scaleFactor;
    const padY = 4 * scaleFactor;
    const textWidth = ctx.measureText(label).width;
    const boxH = fontSize + padY * 2;
    const boxY = y1 - boxH >= 0 ? y1 - boxH : y1;

    ctx.fillStyle = color;
    ctx.fillRect(x1, boxY, textWidth + padX * 2, boxH);

    ctx.fillStyle = toxic ? '#ffffff' : '#09090b';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x1 + padX, boxY + boxH / 2);
  });
}
