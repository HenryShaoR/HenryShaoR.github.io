import { useEffect, useRef, useState } from 'react';
import { LiteFungiDetector } from '../../lib/fungi/LiteFungiDetector';

export type ModelStatus = 'loading' | 'ready' | 'error';

/** Load the browser Lite models on mount; the detector is exposed via a ref for the render loop. */
export function useLiteDetector() {
  const detectorRef = useRef<LiteFungiDetector | null>(null);
  const [status, setStatus] = useState<ModelStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    LiteFungiDetector.load()
      .then((detector) => {
        if (cancelled) return;
        detectorRef.current = detector;
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Failed to load Lite ONNX models.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { detectorRef, status, error };
}
