import { type ChangeEvent, type DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Cpu, Loader2, Microscope, Sparkles, Upload } from 'lucide-react';
import { DemoPage } from '../../components/demo/DemoPage';
import { Button, IconButton } from '../../components/ui/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { drawAnnotatedFrame } from '../../lib/fungi/annotate';
import { attributesSignature } from '../../lib/fungi/attributes';
import type { FungiDetection } from '../../lib/fungi/types';
import { captureVideoFrame, loadImageFromBlob } from '../../lib/image';
import { AttributesPanel } from './AttributesPanel';
import { DetectionList } from './DetectionList';
import { useFungiAnalysis } from './useFungiAnalysis';
import { useLiteDetector, type ModelStatus } from './useLiteDetector';
import { useLiveInference } from './useLiveInference';
import { useWebcam } from './useWebcam';

type SourceMode = 'webcam' | 'image';

function hudLabel(sourceMode: SourceMode, analyzingXl: boolean, modelStatus: ModelStatus): string {
  if (sourceMode === 'image') {
    return analyzingXl ? 'Running Server XL...' : 'Server XL (ONNX)';
  }
  if (modelStatus === 'loading') return 'Loading Lite ONNX (~18 MB)...';
  if (modelStatus === 'error') return 'Lite Model Error';
  return 'Live Camera · Browser Lite';
}

function CameraError({ message, onRetry, onUpload }: { message: string; onRetry: () => void; onUpload: () => void }) {
  return (
    <div className="flex max-w-md flex-col items-center px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-amber-400">
        <Camera className="h-5 w-5" />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-zinc-300">{message}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-white/15 transition-colors cursor-pointer"
        >
          <Camera className="h-3.5 w-3.5" />
          Retry Camera
        </button>
        <button
          type="button"
          onClick={onUpload}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Image
        </button>
      </div>
    </div>
  );
}

export function FungiDemo() {
  useDocumentTitle('Mushroom Detection Live Demo');

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  /** The still image currently analysed by the XL server (upload or captured frame). */
  const stillRef = useRef<{ blob: Blob; img: HTMLImageElement } | null>(null);

  const [sourceMode, setSourceMode] = useState<SourceMode>('webcam');
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);

  const lite = useLiteDetector();
  const webcam = useWebcam(videoRef);
  const analysis = useFungiAnalysis();
  const live = useLiveInference({
    enabled: sourceMode === 'webcam' && webcam.ready,
    videoRef,
    canvasRef: stageCanvasRef,
    detectorRef: lite.detectorRef,
    onResult: analysis.applyLiveRun,
  });

  const { start: startWebcam, stop: stopWebcam, setError: setWebcamError } = webcam;
  const { resetForCamera, resetForImage, runXl, setXlError } = analysis;
  const { reset: resetLive } = live;

  const drawStill = (img: HTMLImageElement, detections: FungiDetection[]) => {
    if (stageCanvasRef.current) {
      drawAnnotatedFrame(stageCanvasRef.current, img, img.naturalWidth, img.naturalHeight, detections);
    }
  };

  const resumeCamera = useCallback(
    () =>
      startWebcam(() => {
        stillRef.current = null;
        resetLive();
        resetForCamera();
        setSourceMode('webcam');
      }),
    [resetForCamera, resetLive, startWebcam],
  );

  // Start the live camera on mount; release it on unmount.
  useEffect(() => {
    const timer = window.setTimeout(() => void resumeCamera(), 0);
    return () => {
      window.clearTimeout(timer);
      stopWebcam();
    };
  }, [resumeCamera, stopWebcam]);

  const analyzeStill = async (blob: Blob, img: HTMLImageElement) => {
    const data = await runXl(blob, attributes);
    if (data) drawStill(img, data.detections);
  };

  /** Freeze `blob` as the analysed source and send it to the XL server. */
  const showStill = (blob: Blob, img: HTMLImageElement) => {
    stillRef.current = { blob, img };
    setSourceMode('image');
    drawStill(img, []);
    return analyzeStill(blob, img);
  };

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setXlError('Please select a valid image file (JPEG, PNG, WebP).');
      return;
    }
    stopWebcam();
    setWebcamError(null);
    resetForImage();

    loadImageFromBlob(file, 'Could not decode the selected image.')
      .then((img) => showStill(file, img))
      .catch((err: Error) => setXlError(err.message));
  };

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
    const still = stillRef.current;
    if (sourceMode === 'image' && still) {
      await analyzeStill(still.blob, still.img);
      return;
    }

    const video = videoRef.current;
    if (sourceMode === 'webcam' && video && video.videoWidth > 0) {
      let blob: Blob | null;
      try {
        blob = await captureVideoFrame(video);
      } catch (err) {
        setXlError((err as Error).message);
        return;
      }
      if (!blob) {
        setXlError('Failed to encode captured frame.');
        return;
      }

      const frozenImg = await loadImageFromBlob(blob, 'Failed to decode captured frame.');
      stopWebcam();
      await showStill(blob, frozenImg);
    }
  };

  const hasPendingImageChanges =
    analysis.lastAnalyzedSignature === null || attributesSignature(attributes) !== analysis.lastAnalyzedSignature;
  const canAnalyze =
    !analysis.analyzingXl &&
    ((sourceMode === 'webcam' && webcam.ready) || (sourceMode === 'image' && hasPendingImageChanges));
  const stageError = analysis.xlError || lite.error;

  return (
    <DemoPage
      backTo="/projects/mushroom-detection"
      backLabel="Back to Mushroom Detection"
      icon={Microscope}
      title="Mushroom Detection — Hybrid AI Demo"
      subtitle="Browser Lite (Live Camera) · Server XL (Uploaded / Captured) · Tabular LRM"
      actions={
        <>
          <IconButton label="Upload Image" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-5 w-5" />
          </IconButton>
          <Button
            variant="primary"
            disabled={!canAnalyze}
            onClick={() => void handleAnalyzeXl()}
            className="h-10 rounded-full! px-4"
          >
            {analysis.analyzingXl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {analysis.analyzingXl
              ? 'Analyzing XL...'
              : sourceMode === 'webcam'
                ? 'Capture & Analyze'
                : 'Re-Analyze'}
          </Button>
        </>
      }
    >
      <video ref={videoRef} className="pointer-events-none absolute h-px w-px opacity-0" playsInline muted autoPlay />
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />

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
                {hudLabel(sourceMode, analysis.analyzingXl, lite.status)}
              </span>
              {analysis.inferenceMs !== null && (
                <span className="rounded-full border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-mono text-zinc-200 backdrop-blur-sm">
                  {analysis.inferenceMs} ms
                </span>
              )}
            </div>

            {sourceMode === 'image' && (
              <button
                type="button"
                onClick={() => void resumeCamera()}
                className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur-sm hover:bg-black/90 transition-colors cursor-pointer"
              >
                <Camera className="h-3 w-3 text-emerald-400" />
                Resume Live Camera
              </button>
            )}

            {sourceMode === 'webcam' && webcam.error ? (
              <CameraError
                message={webcam.error}
                onRetry={() => void resumeCamera()}
                onUpload={() => fileInputRef.current?.click()}
              />
            ) : (
              <canvas ref={stageCanvasRef} className="max-h-full max-w-full object-contain" />
            )}
          </div>

          {stageError && (
            <div className="shrink-0 rounded-xl border border-red-500/50 bg-red-950/90 px-3.5 py-2 text-xs font-medium text-red-100">
              {stageError}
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
          <DetectionList detections={analysis.detections} engine={analysis.engine} analyzing={analysis.analyzingXl} />
          <AttributesPanel
            attributes={attributes}
            onSet={(key, value) => setAttributes((prev) => ({ ...prev, [key]: value }))}
            onReset={() => setAttributes({})}
            lrmResult={analysis.lrmResult}
          />
        </div>
      </div>
    </DemoPage>
  );
}
