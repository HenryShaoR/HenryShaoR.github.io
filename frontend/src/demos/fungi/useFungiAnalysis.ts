import { useCallback, useState } from 'react';
import { attributesSignature } from '../../lib/fungi/attributes';
import type { DetectionRun, FungiDetection, LrmPrediction, XlAnalyzeResponse } from '../../lib/fungi/types';
import { analyzeWithXl } from '../../lib/fungi/xlClient';

export type ResultEngine = 'lite' | 'xl';

interface DetectionResults {
  detections: FungiDetection[];
  engine: ResultEngine;
  inferenceMs: number | null;
}

const EMPTY_RESULTS: DetectionResults = { detections: [], engine: 'lite', inferenceMs: null };

/**
 * Detection results from whichever engine ran last (browser Lite or server XL),
 * plus the XL request lifecycle and the tabular LRM verdict.
 */
export function useFungiAnalysis() {
  const [results, setResults] = useState<DetectionResults>(EMPTY_RESULTS);
  const [lrmResult, setLrmResult] = useState<LrmPrediction | null>(null);
  const [analyzingXl, setAnalyzingXl] = useState(false);
  const [xlError, setXlError] = useState<string | null>(null);
  const [lastAnalyzedSignature, setLastAnalyzedSignature] = useState<string | null>(null);

  /** Clear everything before switching back to the live camera. */
  const resetForCamera = useCallback(() => {
    setXlError(null);
    setLrmResult(null);
    setResults(EMPTY_RESULTS);
    setLastAnalyzedSignature(null);
  }, []);

  /** Clear results before analysing a newly chosen image (the engine label is kept). */
  const resetForImage = useCallback(() => {
    setXlError(null);
    setResults((prev) => ({ ...prev, detections: [], inferenceMs: null }));
    setLrmResult(null);
  }, []);

  const applyLiveRun = useCallback((run: DetectionRun) => {
    setResults({ detections: run.detections, engine: 'lite', inferenceMs: run.inferenceMs });
  }, []);

  /** Analyse `image` on the server; resolves to the response, or null on failure (error is stored). */
  const runXl = useCallback(
    async (image: Blob, attributes: Record<string, string>): Promise<XlAnalyzeResponse | null> => {
      setAnalyzingXl(true);
      setXlError(null);
      setResults((prev) => ({ ...prev, engine: 'xl' }));
      const requestSignature = attributesSignature(attributes);

      try {
        const data = await analyzeWithXl(image, attributes);
        setResults({ detections: data.detections, engine: 'xl', inferenceMs: data.inferenceMs });
        setLrmResult(data.lrm ?? null);
        setLastAnalyzedSignature(requestSignature);
        return data;
      } catch (err) {
        setLastAnalyzedSignature(null);
        setXlError(err instanceof Error ? err.message : 'XL backend analysis failed.');
        return null;
      } finally {
        setAnalyzingXl(false);
      }
    },
    [],
  );

  return {
    ...results,
    lrmResult,
    analyzingXl,
    xlError,
    setXlError,
    lastAnalyzedSignature,
    resetForCamera,
    resetForImage,
    applyLiveRun,
    runXl,
  };
}
