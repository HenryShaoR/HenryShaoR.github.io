import { ExternalLink as ExternalLinkIcon } from 'lucide-react';
import { CommandGroupList } from '../../components/demo/CommandGroupList';
import { Modal } from '../../components/demo/Modal';
import { ExternalLink } from '../../components/ui/links';
import { toArgbUint32 } from './argb';
import { COMMAND_GROUPS, QUICKSTART_SCRIPT } from './commands';

export interface ArgbColor {
  hex: string;
  alpha: number;
}

/** Controlled RGB + alpha picker that shows the base-10 `color_t` value. */
function ArgbColorPicker({ color, onChange }: { color: ArgbColor; onChange: (color: ArgbColor) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-bg/50 px-3.5 py-3 text-xs">
      <label className="inline-flex items-center gap-2 text-text-secondary">
        <span>RGB</span>
        <input
          type="color"
          value={color.hex}
          onChange={(e) => onChange({ ...color, hex: e.target.value })}
          className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
        />
      </label>
      <label className="inline-flex items-center gap-2 text-text-secondary">
        <span>
          Alpha (
          <span className="font-mono">{String(color.alpha).padStart(3, '0')}</span>)
        </span>
        <input
          type="range"
          min={0}
          max={255}
          value={color.alpha}
          onChange={(e) => onChange({ ...color, alpha: Number(e.target.value) })}
          className="w-24 accent-primary"
        />
      </label>
      <div className="ml-auto flex items-center gap-2">
        <span className="text-text-tertiary">color_t =</span>
        <code className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono font-semibold text-primary">
          {toArgbUint32(color.hex, color.alpha)}
        </code>
      </div>
    </div>
  );
}

/** RPC command reference, quick-start script and ARGB colour calculator. */
export function HelpModal({
  color,
  onColorChange,
  onClose,
}: {
  color: ArgbColor;
  onColorChange: (color: ArgbColor) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      title="PointerPro Animate RPC Reference & Color Tool"
      description="Colors in RPC commands use unsigned base-10 32-bit ARGB integers."
      size="lg"
      onClose={onClose}
    >
      <div className="space-y-5">
        <div>
          <h3 className="eyebrow mb-2">Quick-Start Session Example</h3>
          <pre className="overflow-x-auto rounded-xl border border-border bg-bg/50 px-3.5 py-3 font-mono text-xs leading-relaxed text-text-secondary">
            {QUICKSTART_SCRIPT}
          </pre>
        </div>

        <div>
          <h3 className="eyebrow mb-2">ARGB Base-10 Color Calculator</h3>
          <ArgbColorPicker color={color} onChange={onColorChange} />
        </div>

        <CommandGroupList groups={COMMAND_GROUPS} />

        <div>
          <h3 className="eyebrow mb-2">Documentation</h3>
          <ExternalLink
            href="https://github.com/HenryShaoR/COMP2017-P2#readme"
            className="flex items-center justify-between rounded-xl border border-border bg-bg/50 px-3.5 py-2.5 text-sm font-medium text-text hover:border-border-hover hover:bg-surface-hover transition-colors"
          >
            <span>Project README: Operations, Output & Errors</span>
            <ExternalLinkIcon className="h-4 w-4 text-text-tertiary" />
          </ExternalLink>
        </div>
      </div>
    </Modal>
  );
}
