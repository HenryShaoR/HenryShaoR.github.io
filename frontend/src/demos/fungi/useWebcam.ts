import { type RefObject, useCallback, useRef, useState } from 'react';

const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
  audio: false,
};

/** Rear-facing camera stream attached to `videoRef`. */
export function useWebcam(videoRef: RefObject<HTMLVideoElement | null>) {
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setReady(false);
  }, [videoRef]);

  /** (Re)start the camera; `onStarting` runs once support is confirmed, before the permission prompt. */
  const start = useCallback(
    async (onStarting?: () => void) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Live camera access is unavailable in this browser. Upload an image to analyze.');
        return;
      }

      stop();
      onStarting?.();
      setError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setReady(true);
      } catch (err) {
        setReady(false);
        setError(
          err instanceof Error
            ? `Camera unavailable (${err.message}). Upload an image instead.`
            : 'Camera unavailable. Upload an image instead.',
        );
      }
    },
    [stop, videoRef],
  );

  return { ready, error, setError, start, stop };
}
