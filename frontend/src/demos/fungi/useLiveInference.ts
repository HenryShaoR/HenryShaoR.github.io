import { type RefObject, useCallback, useEffect, useRef } from 'react';
import { drawAnnotatedFrame } from '../../lib/fungi/annotate';
import { DEFAULT_CONF_THRESHOLD } from '../../lib/fungi/constants';
import type { LiteFungiDetector } from '../../lib/fungi/LiteFungiDetector';
import type { DetectionRun, FungiDetection } from '../../lib/fungi/types';

/** Run Lite inference at most this often (~3 FPS); frames are still drawn at display rate. */
const LIVE_INFERENCE_INTERVAL_MS = 350;

interface LiveInferenceOptions {
  enabled: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  detectorRef: RefObject<LiteFungiDetector | null>;
  onResult: (run: DetectionRun) => void;
}

/**
 * Decoupled live camera loop: render every animation frame with the latest boxes,
 * run Lite inference at a throttled rate, and pause while the tab is hidden.
 */
export function useLiveInference({ enabled, videoRef, canvasRef, detectorRef, onResult }: LiveInferenceOptions) {
  const isInferringRef = useRef(false);
  const lastInferenceAtRef = useRef(0);
  const liveDetectionsRef = useRef<FungiDetection[]>([]);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  /** Forget boxes from a previous stream. */
  const reset = useCallback(() => {
    liveDetectionsRef.current = [];
    lastInferenceAtRef.current = 0;
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let rafId: number | null = null;

    const tick = (now: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const detector = detectorRef.current;

      if (
        !document.hidden &&
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        drawAnnotatedFrame(canvas, video, video.videoWidth, video.videoHeight, liveDetectionsRef.current);

        if (
          detector &&
          !isInferringRef.current &&
          now - lastInferenceAtRef.current >= LIVE_INFERENCE_INTERVAL_MS
        ) {
          isInferringRef.current = true;
          lastInferenceAtRef.current = now;
          detector
            .detect(video, video.videoWidth, video.videoHeight, DEFAULT_CONF_THRESHOLD)
            .then((result) => {
              if (cancelled) return;
              liveDetectionsRef.current = result.detections;
              onResultRef.current(result);
            })
            .catch(() => {
              // Keep stream alive even if a single frame fails.
            })
            .finally(() => {
              isInferringRef.current = false;
            });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [canvasRef, detectorRef, enabled, videoRef]);

  return { reset };
}
