import { SAFE_BOX_COLOR, TOXIC_BOX_COLOR } from '../../lib/fungi/annotate';
import { isToxic, type FungiDetection, type SpeciesPrediction } from '../../lib/fungi/types';
import type { ResultEngine } from './useFungiAnalysis';

function SpeciesBar({ species }: { species: SpeciesPrediction }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${species.poisonous ? 'bg-red-400' : 'bg-emerald-400'}`}
            title={species.poisonous ? 'Poisonous species' : 'Non-toxic species'}
          />
          <span className="truncate text-text-secondary" title={species.label}>
            {species.label}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[11px] text-text">
          {(species.probability * 100).toFixed(1)}%
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-surface-hover">
        <div
          className={`h-full ${species.poisonous ? 'bg-red-500' : 'bg-primary'}`}
          style={{ width: `${Math.max(2, Math.round(species.probability * 100))}%` }}
        />
      </div>
    </div>
  );
}

function DetectionCard({ det }: { det: FungiDetection }) {
  const toxic = isToxic(det);
  return (
    <div className="rounded-xl border border-border bg-bg/60 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-text">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: toxic ? TOXIC_BOX_COLOR : SAFE_BOX_COLOR }}
          />
          Cap #{det.id}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
              toxic
                ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
            }`}
          >
            {toxic ? 'Poisonous' : 'Non-Toxic'}
          </span>
          <span className="font-mono text-text-secondary">det {Math.round(det.confidence * 100)}%</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-text-tertiary">
        <span>Vision toxicity score</span>
        <span className="font-mono text-text-secondary">{(det.poisonousProbability * 100).toFixed(1)}%</span>
      </div>

      <div className="space-y-1.5">
        {det.topSpecies.map((sp) => (
          <SpeciesBar key={sp.classId} species={sp} />
        ))}
      </div>
    </div>
  );
}

/** Results card listing each detected cap with its toxicity and top species. */
export function DetectionList({
  detections,
  engine,
  analyzing,
}: {
  detections: FungiDetection[];
  engine: ResultEngine;
  analyzing: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-sm font-semibold text-text">Detections ({detections.length})</h2>
        <span className="text-[11px] font-medium uppercase tracking-wider text-text-tertiary">
          {engine === 'xl' ? 'XL Server' : 'Lite Browser'}
        </span>
      </div>

      {detections.length === 0 ? (
        <p className="mt-2.5 text-xs text-text-tertiary">
          {analyzing
            ? 'Running XL detection & classification on the server...'
            : 'No mushroom caps detected above the current confidence threshold.'}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {detections.map((det) => (
            <DetectionCard key={det.id} det={det} />
          ))}
        </div>
      )}
    </div>
  );
}
