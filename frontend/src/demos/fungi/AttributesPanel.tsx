import { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { UCI_ATTRIBUTES } from '../../lib/fungi/attributes';
import { MIN_LRM_ATTRIBUTES } from '../../lib/fungi/constants';
import type { LrmPrediction } from '../../lib/fungi/types';

const VERDICT_CLASSES: Record<LrmPrediction['verdict'], string> = {
  poisonous: 'bg-red-500/15 text-red-400 border border-red-500/30',
  edible: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
  uncertain: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
};

function LrmCard({ result }: { result: LrmPrediction }) {
  return (
    <div className="mt-3 rounded-xl border border-border bg-bg/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">Tabular Edibility (LRM)</span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${VERDICT_CLASSES[result.verdict]}`}
        >
          {result.verdict}
        </span>
      </div>
      <div className="mt-2 space-y-1.5 text-xs text-text-secondary">
        <div className="flex justify-between">
          <span>Poisonous probability</span>
          <span className="font-mono font-semibold text-text">
            {(result.poisonousProbability * 100).toFixed(1)}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
          <div
            className="h-full bg-red-500 transition-all"
            style={{ width: `${Math.round(result.poisonousProbability * 100)}%` }}
          />
        </div>
        <p className="pt-1 text-[11px] text-text-tertiary">
          Monte Carlo estimate across {result.providedFeatureCount}/{UCI_ATTRIBUTES.length} provided
          attributes.
        </p>
      </div>
    </div>
  );
}

/** Collapsible form of UCI attributes, plus the LRM verdict once the server has scored them. */
export function AttributesPanel({
  attributes,
  onSet,
  onReset,
  lrmResult,
}: {
  attributes: Record<string, string>;
  onSet: (key: string, value: string) => void;
  onReset: () => void;
  lrmResult: LrmPrediction | null;
}) {
  const [open, setOpen] = useState(false);
  const filledCount = Object.values(attributes).filter(Boolean).length;

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between text-left cursor-pointer"
      >
        <div>
          <h2 className="font-heading text-sm font-semibold text-text">Morphological Attributes</h2>
          <p className="text-[11px] text-text-tertiary">
            Set at least {MIN_LRM_ATTRIBUTES} attributes for XL LRM ({filledCount}/{UCI_ATTRIBUTES.length} set)
          </p>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-text-tertiary" />
        ) : (
          <ChevronDown className="h-4 w-4 text-text-tertiary" />
        )}
      </button>

      {lrmResult && lrmResult.providedFeatureCount >= MIN_LRM_ATTRIBUTES && <LrmCard result={lrmResult} />}

      {open && (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-text-tertiary">Used for XL backend LRM edibility scoring</span>
            {filledCount > 0 && (
              <button
                type="button"
                onClick={onReset}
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
                <span className="text-[11px] font-medium text-text-secondary">{attr.label}</span>
                <select
                  value={attributes[attr.key] ?? ''}
                  onChange={(e) => onSet(attr.key, e.target.value)}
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
  );
}
