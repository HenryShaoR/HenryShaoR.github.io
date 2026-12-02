export type BBox = [number, number, number, number];

export interface SpeciesPrediction {
  classId: number;
  label: string;
  probability: number;
  poisonous: boolean;
}

export interface FungiDetection {
  id: number;
  /** [x1, y1, x2, y2] in original image pixel coordinates */
  bbox: BBox;
  confidence: number;
  poisonousProbability: number;
  topSpecies: SpeciesPrediction[];
}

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

export interface DetectionRun {
  detections: FungiDetection[];
  inferenceMs: number;
}

/** A detection counts as toxic if its top species is poisonous (or, with no species, if the score ≥ 50%). */
export function isToxic(det: FungiDetection): boolean {
  const top = det.topSpecies[0];
  return top ? top.poisonous : det.poisonousProbability >= 0.5;
}
