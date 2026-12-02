import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeAttributes, attributesSignature, UCI_ATTRIBUTES } from './attributes';
import { DEFAULT_CONF_THRESHOLD, POISONOUS_BY_CLASS_ID } from './constants';
import { decodeDetections, iou, nonMaxSuppression, type RawBox } from './postprocess';
import { isToxic, type FungiDetection } from './types';
import { analyzeWithXl } from './xlClient';

const box = (x1: number, y1: number, x2: number, y2: number, conf = 1): RawBox => ({ x1, y1, x2, y2, conf });

describe('iou / nonMaxSuppression', () => {
  it('computes intersection over union', () => {
    expect(iou(box(0, 0, 10, 10), box(0, 0, 10, 10))).toBeCloseTo(1);
    expect(iou(box(0, 0, 10, 10), box(20, 20, 30, 30))).toBe(0);
    expect(iou(box(0, 0, 10, 10), box(5, 0, 15, 10))).toBeCloseTo(50 / 150);
  });

  it('keeps the most confident of overlapping boxes', () => {
    const kept = nonMaxSuppression([box(0, 0, 10, 10, 0.5), box(1, 1, 11, 11, 0.9), box(50, 50, 60, 60, 0.7)]);
    expect(kept.map((b) => b.conf)).toEqual([0.9, 0.7]);
  });

  it('caps the number of detections', () => {
    const many = Array.from({ length: 30 }, (_, i) => box(i * 20, 0, i * 20 + 10, 10, 1 - i / 100));
    expect(nonMaxSuppression(many)).toHaveLength(12);
  });
});

describe('decodeDetections', () => {
  /** Build a planar [5, N] output from (cx, cy, w, h, conf) tuples. */
  const planar = (...rows: number[][]) => {
    const n = rows.length;
    const data = new Float32Array(5 * n);
    rows.forEach((r, i) => r.forEach((v, k) => (data[k * n + i] = v)));
    return { data, dims: [1, 5, n] };
  };

  it('undoes letterboxing and drops weak or tiny boxes', () => {
    const { data, dims } = planar([272, 272, 100, 100, 0.9], [10, 10, 4, 40, 0.95], [300, 300, 50, 50, 0.1]);
    const boxes = decodeDetections(data, dims, 0.5, 1088, 544, { scale: 0.5, padX: 0, padY: 136 });
    expect(boxes).toHaveLength(1);
    expect(boxes[0].x1).toBeCloseTo(444);
    expect(boxes[0].y1).toBeCloseTo(172);
    expect(boxes[0].x2).toBeCloseTo(644);
    expect(boxes[0].y2).toBeCloseTo(372);
    expect(boxes[0].conf).toBeCloseTo(0.9);
  });

  it('clamps to the image bounds', () => {
    const { data, dims } = planar([5, 5, 40, 40, 0.9]);
    const [b] = decodeDetections(data, dims, 0.5, 544, 544, { scale: 1, padX: 0, padY: 0 });
    expect([b.x1, b.y1, b.x2, b.y2]).toEqual([0, 0, 25, 25]);
  });
});

describe('attributes', () => {
  it('defines unique keys with unique option values', () => {
    expect(new Set(UCI_ATTRIBUTES.map((a) => a.key)).size).toBe(UCI_ATTRIBUTES.length);
    for (const attr of UCI_ATTRIBUTES) {
      expect(new Set(attr.options.map((o) => o.value)).size, attr.key).toBe(attr.options.length);
    }
  });

  it('drops unset values and builds an order-independent signature', () => {
    expect(activeAttributes({ odor: 'f', habitat: '' })).toEqual({ odor: 'f' });
    expect(attributesSignature({ odor: 'f', habitat: 'd', bruises: '' })).toBe(
      attributesSignature({ habitat: 'd', odor: 'f' }),
    );
    expect(attributesSignature({})).toBe('[]');
  });
});

describe('isToxic', () => {
  const det = (topPoisonous: boolean | null, score: number): FungiDetection => ({
    id: 1,
    bbox: [0, 0, 1, 1],
    confidence: 1,
    poisonousProbability: score,
    topSpecies:
      topPoisonous === null ? [] : [{ classId: 0, label: 'x', probability: 1, poisonous: topPoisonous }],
  });

  it('trusts the top species, falling back to the toxicity score', () => {
    expect(isToxic(det(true, 0))).toBe(true);
    expect(isToxic(det(false, 0.99))).toBe(false);
    expect(isToxic(det(null, 0.5))).toBe(true);
    expect(isToxic(det(null, 0.49))).toBe(false);
  });

  it('has a toxicity flag for class 0 onwards (parity with the backend is checked in pytest)', () => {
    expect(POISONOUS_BY_CLASS_ID.length).toBeGreaterThan(100);
    expect(POISONOUS_BY_CLASS_ID.every((v) => typeof v === 'boolean')).toBe(true);
  });
});

describe('analyzeWithXl', () => {
  afterEach(() => vi.unstubAllGlobals());

  const ok = { model: 'xl', inferenceMs: 5, imageWidth: 1, imageHeight: 1, detections: [], lrm: null };

  it('sends image and threshold, and features only when at least 3 are set', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => Response.json(ok));
    vi.stubGlobal('fetch', fetchMock);
    const image = new Blob(['x'], { type: 'image/jpeg' });

    await analyzeWithXl(image, { odor: 'f', habitat: 'd', bruises: '' });
    let form = fetchMock.mock.calls[0][1].body as FormData;
    expect(fetchMock.mock.calls[0][0]).toBe('/api/fungi/analyze');
    expect(form.get('conf_threshold')).toBe(String(DEFAULT_CONF_THRESHOLD));
    expect((form.get('image') as File).name).toBe('capture.jpg');
    expect(form.has('features')).toBe(false);

    await analyzeWithXl(image, { odor: 'f', habitat: 'd', bruises: 't' });
    form = fetchMock.mock.calls[1][1].body as FormData;
    expect(JSON.parse(form.get('features') as string)).toEqual({ odor: 'f', habitat: 'd', bruises: 't' });
  });

  it('uses the backend detail on errors, or the status when there is none', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn()
        .mockResolvedValueOnce(Response.json({ detail: 'Image exceeds 20 MB limit.' }, { status: 413 }))
        .mockResolvedValueOnce(new Response('<html>', { status: 502 })),
    );
    const image = new Blob(['x']);
    await expect(analyzeWithXl(image, {})).rejects.toThrow('Image exceeds 20 MB limit.');
    await expect(analyzeWithXl(image, {})).rejects.toThrow('Server returned HTTP 502');
  });
});
