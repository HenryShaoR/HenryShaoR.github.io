import { Loader2, Play } from 'lucide-react';
import { Modal } from '../../components/demo/Modal';
import { Button } from '../../components/ui/Button';
import { DEFAULT_USERS_TXT } from './commands';
import { MAX_POOL_SIZE } from './protocol';

interface ServerConfigModalProps {
  isRestart: boolean;
  poolSize: number;
  usersTxt: string;
  canStart: boolean;
  starting: boolean;
  onPoolSizeChange: (value: number) => void;
  onUsersTxtChange: (value: string) => void;
  onStart: () => void;
  onCancel: () => void;
}

/** Thread-pool size and users.txt form shown before (re)starting `animate_server`. */
export function ServerConfigModal({
  isRestart,
  poolSize,
  usersTxt,
  canStart,
  starting,
  onPoolSizeChange,
  onUsersTxtChange,
  onStart,
  onCancel,
}: ServerConfigModalProps) {
  return (
    <Modal
      title={isRestart ? 'Restart Server Configuration' : 'Start PointerPro Server'}
      description={
        <>
          <code>animate_server</code> reads <code>users.txt</code> once at startup and spawns{' '}
          <code>pool_size</code> worker threads. <strong>Client 1</strong> connects
          automatically.
        </>
      }
      onClose={onCancel}
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-text">
            Worker Thread Pool Size (<code>pool_size</code>, 1–{MAX_POOL_SIZE})
          </span>
          <input
            type="number"
            min={1}
            max={MAX_POOL_SIZE}
            value={poolSize}
            onChange={(e) => onPoolSizeChange(Number(e.target.value))}
            className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text font-mono focus:border-primary focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text">
              <code>users.txt</code> (<code>username balance</code> per line)
            </span>
            <Button variant="ghost" className="text-[11px]" onClick={() => onUsersTxtChange(DEFAULT_USERS_TXT)}>
              Reset Presets
            </Button>
          </div>
          <textarea
            rows={5}
            value={usersTxt}
            onChange={(e) => onUsersTxtChange(e.target.value)}
            spellCheck={false}
            className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text font-mono focus:border-primary focus:outline-none"
          />
        </label>

        <div className="flex items-center justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="primary" disabled={!canStart} onClick={onStart}>
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {isRestart ? 'Restart Server' : 'Start Server'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
