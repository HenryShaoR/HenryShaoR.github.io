import { type ChangeEvent, useRef } from 'react';
import { Download, RefreshCw, Upload } from 'lucide-react';
import { Modal } from '../../components/demo/Modal';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import type { SaveFilesState } from './useCitadelsSession';

interface SavesModalProps {
  saves: SaveFilesState;
  onClose: () => void;
  onRefresh: () => void;
  onDownload: (filename: string) => void;
  onUpload: (file: File) => void;
}

/** Upload a local `.json` save into the sandbox, or download saves created in the game. */
export function SavesModal({ saves, onClose, onRefresh, onDownload, onUpload }: SavesModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onUpload(file);
  };

  return (
    <Modal
      title="Save Files"
      description={
        <>
          Upload a local <code className="font-mono text-xs">.json</code> save or download saves
          created in the terminal.
        </>
      }
      onClose={onClose}
    >
      <div className="space-y-5">
        <div>
          <h3 className="eyebrow mb-2">Upload Save</h3>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" />
            Upload .json Save
          </Button>
        </div>

        {saves.notice && <Notice tone="success">{saves.notice}</Notice>}
        {saves.error && <Notice tone="error">{saves.error}</Notice>}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="eyebrow">Sandbox Saves (/game)</h3>
            <Button size="sm" onClick={onRefresh} disabled={saves.loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${saves.loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {saves.files.length === 0 ? (
            <p className="rounded-xl border border-border bg-bg/50 px-3.5 py-3 text-sm text-text-secondary">
              {saves.loading ? (
                'Loading save files...'
              ) : (
                <>
                  No save files in this session yet. Type{' '}
                  <code className="font-mono text-xs text-primary">save mygame</code> in the
                  terminal, then click Refresh.
                </>
              )}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
              {saves.files.map((file) => (
                <li key={file} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <code className="font-mono text-xs sm:text-sm text-text">{file}</code>
                  <Button size="sm" onClick={() => onDownload(file)}>
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
