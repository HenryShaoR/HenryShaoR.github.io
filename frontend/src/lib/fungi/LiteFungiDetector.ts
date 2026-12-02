import * as ort from 'onnxruntime-web';
import { CLS_INPUT_SIZE, DET_INPUT_SIZE, POISONOUS_BY_CLASS_ID } from './constants';
import { loadLiteModels, type ExecutionProvider, type FungiLiteSessions } from './modelLoader';
import { decodeDetections, nonMaxSuppression } from './postprocess';
import { cropForClassifier, letterbox } from './preprocess';
import type { BBox, DetectionRun, FungiDetection, SpeciesPrediction } from './types';

const TOP_K_SPECIES = 3;

/**
 * In-browser mushroom detector + species classifier (Lite ONNX models).
 * Owns its scratch canvases and tensor buffers, so callers just pass a frame.
 */
export class LiteFungiDetector {
  private readonly detCanvas = document.createElement('canvas');
  private readonly clsCanvas = document.createElement('canvas');
  private readonly detBuffer = new Float32Array(3 * DET_INPUT_SIZE * DET_INPUT_SIZE);
  private readonly clsBuffer = new Float32Array(3 * CLS_INPUT_SIZE * CLS_INPUT_SIZE);
  private readonly sessions: FungiLiteSessions;

  private constructor(sessions: FungiLiteSessions) {
    this.sessions = sessions;
  }

  /** Load the (cached) Lite models and create a detector. */
  static async load(): Promise<LiteFungiDetector> {
    return new LiteFungiDetector(await loadLiteModels());
  }

  get provider(): ExecutionProvider {
    return this.sessions.provider;
  }

  /** Detect caps in `source` and classify each one. */
  async detect(
    source: CanvasImageSource,
    srcWidth: number,
    srcHeight: number,
    confThreshold: number,
  ): Promise<DetectionRun> {
    const startedAt = performance.now();
    const { detSession } = this.sessions;

    const box = letterbox(source, srcWidth, srcHeight, this.detCanvas, this.detBuffer);
    const detTensor = new ort.Tensor('float32', this.detBuffer, [1, 3, DET_INPUT_SIZE, DET_INPUT_SIZE]);
    const detOutputs = await detSession.run({ [detSession.inputNames[0]]: detTensor });
    const detOut = detOutputs[detSession.outputNames[0]];

    const candidates = decodeDetections(
      detOut.data as Float32Array,
      detOut.dims,
      confThreshold,
      srcWidth,
      srcHeight,
      box,
    );
    const kept = nonMaxSuppression(candidates);

    const detections: FungiDetection[] = [];
    for (let idx = 0; idx < kept.length; idx += 1) {
      const { x1, y1, x2, y2, conf } = kept[idx];
      const bbox: BBox = [x1, y1, x2, y2];
      detections.push(await this.classify(source, srcWidth, srcHeight, bbox, idx + 1, conf));
    }

    return {
      detections,
      inferenceMs: Math.round(performance.now() - startedAt),
    };
  }

  private async classify(
    source: CanvasImageSource,
    srcWidth: number,
    srcHeight: number,
    bbox: BBox,
    id: number,
    confidence: number,
  ): Promise<FungiDetection> {
    const { clsSession, labels } = this.sessions;
    cropForClassifier(source, srcWidth, srcHeight, bbox, this.clsCanvas, this.clsBuffer);
    const clsTensor = new ort.Tensor('float32', this.clsBuffer, [1, 3, CLS_INPUT_SIZE, CLS_INPUT_SIZE]);
    const clsOutputs = await clsSession.run({ [clsSession.inputNames[0]]: clsTensor });
    const probs = clsOutputs[clsSession.outputNames[0]].data as Float32Array;

    let poisonousProbability = 0;
    const indexed: SpeciesPrediction[] = Array.from(probs, (probability, classId) => {
      const poisonous = POISONOUS_BY_CLASS_ID[classId] ?? false;
      if (poisonous) {
        poisonousProbability += probability;
      }
      return {
        classId,
        label: labels[String(classId)] ?? `Species #${classId}`,
        probability,
        poisonous,
      };
    });
    indexed.sort((a, b) => b.probability - a.probability);

    return {
      id,
      bbox,
      confidence,
      poisonousProbability,
      topSpecies: indexed.slice(0, TOP_K_SPECIES),
    };
  }
}
