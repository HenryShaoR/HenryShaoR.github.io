import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Loader2,
  Microscope,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  type FungiDetection,
  type FungiLiteSessions,
  type LrmPrediction,
  type XlAnalyzeResponse,
  UCI_ATTRIBUTES,
  loadLiteModels,
  runLiteInference,
} from '../../lib/fungiInference';

type SourceMode = 'webcam' | 'image';
type ResultEngine = 'lite' | 'xl';

const TOXIC_BOX_COLOR = '#ef4444';
const SAFE_BOX_COLOR = '#10b981';

function drawAnnotatedFrame(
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
    const isToxic = top ? top.poisonous : det.poisonousProbability >= 0.5;
    const color = isToxic ? TOXIC_BOX_COLOR : SAFE_BOX_COLOR;
    const toxicityTag = isToxic ? 'POISONOUS' : 'NON-TOXIC';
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

    ctx.fillStyle = isToxic ? '#ffffff' : '#09090b';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x1 + padX, boxY + boxH / 2);
  });
}

export function FungiDemo() {
  useDocumentTitle('Mushroom Detection Live Demo');

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const uploadedImageRef = useRef<HTMLImageElement | null>(null);
  const uploadedBlobRef = useRef<Blob | null>(null);
  const detWorkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clsWorkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionsRef = useRef<FungiLiteSessions | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isInferringRef = useRef(false);
  const lastInferenceAtRef = useRef(0);
  const liveDetectionsRef = useRef<FungiDetection[]>([]);

  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelError, setModelError] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<SourceMode>('webcam');
  const [cameraReady, setCameraReady] = useState(false);
  const [detections, setDetections] = useState<FungiDetection[]>([]);
  const [resultEngine, setResultEngine] = useState<ResultEngine>('lite');
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [lrmResult, setLrmResult] = useState<LrmPrediction | null>(null);
  const [analyzingXl, setAnalyzingXl] = useState(false);
  const [xlError, setXlError] = useState<string | null>(null);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [attributesOpen, setAttributesOpen] = useState(false);
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [lastAnalyzedSignature, setLastAnalyzedSignature] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const currentAnalysisSignature = JSON.stringify(
    Object.entries(attributes)
      .filter(([, value]) => value !== '')
      .sort(([a], [b]) => a.localeCompare(b)),
  );

  const ensureWorkCanvases = useCallback(() => {
    if (!detWorkCanvasRef.current) {
      detWorkCanvasRef.current = document.createElement('canvas');
    }
    if (!clsWorkCanvasRef.current) {
      clsWorkCanvasRef.current = document.createElement('canvas');
    }
    return {
      detCanvas: detWorkCanvasRef.current,
      clsCanvas: clsWorkCanvasRef.current,
    };
  }, []);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startWebcam = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Live camera access is unavailable in this browser. Upload an image to analyze.');
      return;
    }

    stopWebcam();
    uploadedImageRef.current = null;
    uploadedBlobRef.current = null;
    liveDetectionsRef.current = [];
    lastInferenceAtRef.current = 0;
    setWebcamError(null);
    setXlError(null);
    setLrmResult(null);
    setDetections([]);
    setResultEngine('lite');
    setInferenceMs(null);
    setLastAnalyzedSignature(null);
    setSourceMode('webcam');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setCameraReady(true);
    } catch (err) {
      setCameraReady(false);
      setWebcamError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Upload an image instead.`
          : 'Camera unavailable. Upload an image instead.',
      );
    }
  }, [stopWebcam]);

  // Load browser Lite models and start live camera immediately on mount.
  useEffect(() => {
    let cancelled = false;
    loadLiteModels()
      .then((sessions) => {
        if (cancelled) return;
        sessionsRef.current = sessions;
        setModelStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setModelStatus('error');
        setModelError(err instanceof Error ? err.message : 'Failed to load Lite ONNX models.');
      });

    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void startWebcam();
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopWebcam();
    };
  }, [startWebcam, stopWebcam]);

  // Decoupled live camera loop: render at display FPS, run Lite inference at ~3 FPS, pause when tab hidden.
  useEffect(() => {
    if (sourceMode !== 'webcam' || !cameraReady) return;

    const LIVE_INFERENCE_INTERVAL_MS = 350;
    let cancelled = false;
    let rafId: number | null = null;

    const tick = (now: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = stageCanvasRef.current;
      const sessions = sessionsRef.current;

      if (
        !document.hidden &&
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        drawAnnotatedFrame(
          canvas,
          video,
          video.videoWidth,
          video.videoHeight,
          liveDetectionsRef.current,
        );

        if (
          sessions &&
          !isInferringRef.current &&
          now - lastInferenceAtRef.current >= LIVE_INFERENCE_INTERVAL_MS
        ) {
          isInferringRef.current = true;
          lastInferenceAtRef.current = now;
          const { detCanvas, clsCanvas } = ensureWorkCanvases();
          runLiteInference(
            sessions,
            video,
            video.videoWidth,
            video.videoHeight,
            0.85,
            detCanvas,
            clsCanvas,
          )
            .then((result) => {
              if (cancelled) return;
              liveDetectionsRef.current = result.detections;
              setDetections(result.detections);
              setResultEngine('lite');
              setInferenceMs(result.inferenceMs);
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
  }, [cameraReady, ensureWorkCanvases, sourceMode]);

  const sendToBackendXl = useCallback(
    async (imageBlob: Blob, displayImg: HTMLImageElement) => {
      setAnalyzingXl(true);
      setXlError(null);
      setResultEngine('xl');

      const requestSignature = JSON.stringify(
        Object.entries(attributes)
          .filter(([, value]) => value !== '')
          .sort(([a], [b]) => a.localeCompare(b)),
      );

      try {
        const activeFeatures = Object.fromEntries(
          Object.entries(attributes).filter(([, value]) => value !== ''),
        );

        const formData = new FormData();
        formData.append('image', imageBlob, 'capture.jpg');
        formData.append('conf_threshold', '0.85');
        if (Object.keys(activeFeatures).length >= 3) {
          formData.append('features', JSON.stringify(activeFeatures));
        }

        const response = await fetch('/api/fungi/analyze', {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          let detail = `Server returned HTTP ${response.status}`;
          try {
            const payload = (await response.json()) as { detail?: string };
            if (payload.detail) detail = payload.detail;
          } catch {
            // Ignore non-JSON error body.
          }
          throw new Error(detail);
        }

        const data = (await response.json()) as XlAnalyzeResponse;
        setDetections(data.detections);
        setResultEngine('xl');
        setInferenceMs(data.inferenceMs);
        setLrmResult(data.lrm ?? null);
        setLastAnalyzedSignature(requestSignature);

        if (stageCanvasRef.current) {
          drawAnnotatedFrame(
            stageCanvasRef.current,
            displayImg,
            displayImg.naturalWidth,
            displayImg.naturalHeight,
            data.detections,
          );
        }
      } catch (err) {
        setLastAnalyzedSignature(null);
        setXlError(err instanceof Error ? err.message : 'XL backend analysis failed.');
      } finally {
        setAnalyzingXl(false);
      }
    },
    [attributes],
  );

  const handleImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        setXlError('Please select a valid image file (JPEG, PNG, WebP).');
        return;
      }
      stopWebcam();
      setWebcamError(null);
      setXlError(null);
      setDetections([]);
      setLrmResult(null);
      setInferenceMs(null);

      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        uploadedImageRef.current = img;
        uploadedBlobRef.current = file;
        setSourceMode('image');
        if (stageCanvasRef.current) {
          drawAnnotatedFrame(
            stageCanvasRef.current,
            img,
            img.naturalWidth,
            img.naturalHeight,
            [],
          );
        }
        void sendToBackendXl(file, img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setXlError('Could not decode the selected image.');
      };
      img.src = url;
    },
    [sendToBackendXl, stopWebcam],
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  const handleAnalyzeXl = async () => {
    if (sourceMode === 'image' && uploadedBlobRef.current && uploadedImageRef.current) {
      await sendToBackendXl(uploadedBlobRef.current, uploadedImageRef.current);
      return;
    }

    if (sourceMode === 'webcam' && videoRef.current && videoRef.current.videoWidth > 0) {
      const video = videoRef.current;
      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = video.videoWidth;
      captureCanvas.height = video.videoHeight;
      const ctx = captureCanvas.getContext('2d');
      if (!ctx) {
        setXlError('Could not create capture canvas.');
        return;
      }
      ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

      const blob = await new Promise<Blob | null>((resolve) =>
        captureCanvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!blob) {
        setXlError('Failed to encode captured frame.');
        return;
      }

      const frozenImg = new Image();
      const frozenUrl = URL.createObjectURL(blob);
      await new Promise<void>((resolve, reject) => {
        frozenImg.onload = () => {
          URL.revokeObjectURL(frozenUrl);
          resolve();
        };
        frozenImg.onerror = () => {
          URL.revokeObjectURL(frozenUrl);
          reject(new Error('Failed to decode captured frame.'));
        };
        frozenImg.src = frozenUrl;
      });

      stopWebcam();
      uploadedImageRef.current = frozenImg;
      uploadedBlobRef.current = blob;
      setSourceMode('image');
      if (stageCanvasRef.current) {
        drawAnnotatedFrame(
          stageCanvasRef.current,
          frozenImg,
          frozenImg.naturalWidth,
          frozenImg.naturalHeight,
          [],
        );
      }
      await sendToBackendXl(blob, frozenImg);
    }
  };

  const filledAttrCount = Object.values(attributes).filter(Boolean).length;
  const hasPendingImageChanges =
    lastAnalyzedSignature === null || currentAnalysisSignature !== lastAnalyzedSignature;
  const canAnalyze =
    !analyzingXl &&
    ((sourceMode === 'webcam' && cameraReady) ||
      (sourceMode === 'image' && hasPendingImageChanges));

  return (
    <section className="w-full max-w-6xl mx-auto flex min-h-0 flex-1 flex-col px-6 pt-22 pb-5">
      <video
        ref={videoRef}
        className="pointer-events-none absolute h-px w-px opacity-0"
        playsInline
        muted
        autoPlay
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Bar */}
      <div className="shrink-0">
        <Link
          to="/projects/mushroom-detection"
          className="group inline-flex items-center gap-1.5 text-sm text-text-tertiary hover:text-text transition-colors duration-200"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          Back to Mushroom Detection
        </Link>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary border border-border">
              <Microscope className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-text">
                Mushroom Detection — Hybrid AI Demo
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary">
                Browser Lite (Live Camera) · Server XL (Uploaded / Captured) · Tabular LRM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-text hover:border-border-hover hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={!canAnalyze}
              onClick={() => void handleAnalyzeXl()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer disabled:cursor-not-allowed"
            >
              {analyzingXl ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {analyzingXl
                ? 'Analyzing XL...'
                : sourceMode === 'webcam'
                  ? 'Capture & Analyze'
                  : 'Re-Analyze'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Visual Stage */}
        <div className="flex min-h-0 flex-col gap-2.5 lg:col-span-8">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border bg-zinc-950 transition-colors ${
              isDragging ? 'border-primary bg-primary/5' : 'border-border'
            }`}
          >
            {/* Status HUD */}
            <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur-sm">
                <Cpu className="h-3 w-3 text-emerald-400" />
                {sourceMode === 'image'
                  ? analyzingXl
                    ? 'Running Server XL...'
                    : 'Server XL (ONNX)'
                  : modelStatus === 'loading'
                    ? 'Loading Lite ONNX (~18 MB)...'
                    : modelStatus === 'error'
                      ? 'Lite Model Error'
                      : 'Live Camera · Browser Lite'}
              </span>
              {inferenceMs !== null && (
                <span className="rounded-full border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-mono text-zinc-200 backdrop-blur-sm">
                  {inferenceMs} ms
                </span>
              )}
            </div>

            {sourceMode === 'image' && (
              <button
                type="button"
                onClick={() => void startWebcam()}
                className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur-sm hover:bg-black/90 transition-colors cursor-pointer"
              >
                <Camera className="h-3 w-3 text-emerald-400" />
                Resume Live Camera
              </button>
            )}

            {sourceMode === 'webcam' && webcamError ? (
              <div className="flex max-w-md flex-col items-center px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-amber-400">
                  <Camera className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-zinc-300">{webcamError}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startWebcam()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Retry Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Image
                  </button>
                </div>
              </div>
            ) : (
              <canvas
                ref={stageCanvasRef}
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>

          {(modelError || xlError) && (
            <div className="shrink-0 rounded-xl border border-red-500/50 bg-red-950/90 px-3.5 py-2 text-xs font-medium text-red-100">
              {xlError || modelError}
            </div>
          )}

          <div className="shrink-0 flex items-center gap-2.5 rounded-xl border border-amber-500/60 bg-amber-950/90 px-3.5 py-2.5 text-xs font-medium text-amber-50 shadow-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Research &amp; portfolio demonstration only — never rely on automated predictions to
              decide whether a wild mushroom is safe to eat.
            </span>
          </div>
        </div>

        {/* Right: Results & Morphological Attributes */}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1 lg:col-span-4">
          {/* Detections Card */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-semibold text-text">
                Detections ({detections.length})
              </h2>
              <span className="text-[11px] font-medium uppercase tracking-wider text-text-tertiary">
                {resultEngine === 'xl' ? 'XL Server' : 'Lite Browser'}
              </span>
            </div>

            {detections.length === 0 ? (
              <p className="mt-2.5 text-xs text-text-tertiary">
                {analyzingXl
                  ? 'Running XL detection & classification on the server...'
                  : 'No mushroom caps detected above the current confidence threshold.'}
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {detections.map((det) => {
                  const top = det.topSpecies[0];
                  const isToxic = top ? top.poisonous : det.poisonousProbability >= 0.5;
                  return (
                    <div
                      key={det.id}
                      className="rounded-xl border border-border bg-bg/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: isToxic ? TOXIC_BOX_COLOR : SAFE_BOX_COLOR }}
                          />
                          Cap #{det.id}
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              isToxic
                                ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            }`}
                          >
                            {isToxic ? 'Poisonous' : 'Non-Toxic'}
                          </span>
                          <span className="font-mono text-text-secondary">
                            det {Math.round(det.confidence * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-text-tertiary">
                        <span>Vision toxicity score</span>
                        <span className="font-mono text-text-secondary">
                          {(det.poisonousProbability * 100).toFixed(1)}%
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {det.topSpecies.map((sp) => (
                          <div key={sp.classId} className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    sp.poisonous ? 'bg-red-400' : 'bg-emerald-400'
                                  }`}
                                  title={sp.poisonous ? 'Poisonous species' : 'Non-toxic species'}
                                />
                                <span className="truncate text-text-secondary" title={sp.label}>
                                  {sp.label}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-text">
                                {(sp.probability * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-surface-hover">
                              <div
                                className={`h-full ${sp.poisonous ? 'bg-red-500' : 'bg-primary'}`}
                                style={{ width: `${Math.max(2, Math.round(sp.probability * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Morphological Attributes */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <button
              type="button"
              onClick={() => setAttributesOpen((prev) => !prev)}
              className="flex w-full items-center justify-between text-left cursor-pointer"
            >
              <div>
                <h2 className="font-heading text-sm font-semibold text-text">
                  Morphological Attributes
                </h2>
                <p className="text-[11px] text-text-tertiary">
                  Set at least 3 attributes for XL LRM ({filledAttrCount}/13 set)
                </p>
              </div>
              {attributesOpen ? (
                <ChevronUp className="h-4 w-4 text-text-tertiary" />
              ) : (
                <ChevronDown className="h-4 w-4 text-text-tertiary" />
              )}
            </button>

            {lrmResult && lrmResult.providedFeatureCount >= 3 && (
              <div className="mt-3 rounded-xl border border-border bg-bg/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-text">
                    Tabular Edibility (LRM)
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                      lrmResult.verdict === 'poisonous'
                        ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                        : lrmResult.verdict === 'edible'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {lrmResult.verdict}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5 text-xs text-text-secondary">
                  <div className="flex justify-between">
                    <span>Poisonous probability</span>
                    <span className="font-mono font-semibold text-text">
                      {(lrmResult.poisonousProbability * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
                    <div
                      className="h-full bg-red-500 transition-all"
                      style={{ width: `${Math.round(lrmResult.poisonousProbability * 100)}%` }}
                    />
                  </div>
                  <p className="pt-1 text-[11px] text-text-tertiary">
                    Monte Carlo estimate across {lrmResult.providedFeatureCount}/13 provided
                    attributes.
                  </p>
                </div>
              </div>
            )}

            {attributesOpen && (
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-text-tertiary">
                    Used for XL backend LRM edibility scoring
                  </span>
                  {filledAttrCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setAttributes({})}
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {UCI_ATTRIBUTES.map((attr) => (
                    <label key={attr.key} className="block space-y-1">
                      <span className="text-[11px] font-medium text-text-secondary">
                        {attr.label}
                      </span>
                      <select
                        value={attributes[attr.key] ?? ''}
                        onChange={(e) =>
                          setAttributes((prev) => ({
                            ...prev,
                            [attr.key]: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-text focus:border-primary focus:outline-none"
                      >
                        <option value="">Unspecified (marginalize)</option>
                        {attr.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
