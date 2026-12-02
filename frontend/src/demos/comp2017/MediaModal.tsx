import { type ChangeEvent, useRef } from 'react';
import { Download, Loader2, Play, RefreshCw, Upload } from 'lucide-react';
import { Modal } from '../../components/demo/Modal';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { formatBytes } from '../../lib/bytes';
import { videoDownloadUrl, videoStreamUrl } from './api';
import type { WorkspaceMedia } from './useWorkspaceMedia';

/** Preview rendered `.mp4` animations and upload images as BMPv5 sprites. */
export function MediaModal({
  sessionId,
  media,
  onClose,
}: {
  sessionId: string;
  media: WorkspaceMedia;
  onClose: () => void;
}) {
  const { mp4Files, bmpFiles, selectedVideo, videoBust } = media;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void media.uploadSprite(file);
  };

  return (
    <Modal
      title="Rendered Videos & BMPv5 Sprites"
      description={
        <>
          Preview compressed <code>.mp4</code> animations from <code>generate</code> or upload
          images converted to ARGB32 BMPv5 for <code>create_sprite</code>.
        </>
      }
      size="xl"
      onClose={onClose}
      headerActions={
        <Button size="sm" onClick={() => void media.refreshFiles()}>
          <RefreshCw className={`h-3.5 w-3.5 ${media.loadingFiles ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      }
    >
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* Video Player & MP4 List */}
        <div className="space-y-3 md:col-span-7">
          <h3 className="eyebrow">Generated MP4 Animations ({mp4Files.length})</h3>

          {selectedVideo ? (
            <div className="overflow-hidden rounded-xl border border-border bg-black">
              <video
                key={`${selectedVideo}-${videoBust}`}
                src={videoStreamUrl(sessionId, selectedVideo, videoBust)}
                controls
                playsInline
                className="max-h-72 w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-border bg-bg/50 px-6 text-center text-xs text-text-tertiary">
              <p className="leading-relaxed">
                No <code className="font-mono text-text-secondary">.mp4</code> animations
                rendered yet. Run{' '}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-text-secondary whitespace-nowrap">
                  generate &lt;cid&gt; demo 0 3 15
                </code>{' '}
                in a client tab, then click Refresh.
              </p>
            </div>
          )}

          {mp4Files.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
              {mp4Files.map((file) => (
                <li
                  key={file.name}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs ${
                    selectedVideo === file.name ? 'bg-primary-soft/50 text-text' : 'text-text-secondary'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => media.selectVideo(file.name)}
                    className="flex flex-1 items-center gap-2 text-left font-mono cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-primary" />
                    <span>{file.name}</span>
                    <span className="text-[11px] text-text-tertiary">({formatBytes(file.size)})</span>
                  </button>
                  <a
                    href={videoDownloadUrl(sessionId, file.name)}
                    download={file.name}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:border-border-hover hover:bg-surface-hover hover:text-text transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* BMPv5 Sprites */}
        <div className="space-y-3 md:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="eyebrow">Workspace Sprites ({bmpFiles.length})</h3>
            <Button
              variant="primary"
              size="sm"
              disabled={media.uploadingSprite}
              onClick={() => fileInputRef.current?.click()}
            >
              {media.uploadingSprite ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Upload Sprite
            </Button>
          </div>

          <p className="text-xs text-text-tertiary">
            Any uploaded PNG, JPEG, WebP, or BMP is automatically resized (&le;128px) and
            converted to 32-bit ARGB BMPv5.
          </p>

          {media.notice && <Notice tone="success">{media.notice}</Notice>}
          {media.error && <Notice tone="error">{media.error}</Notice>}

          {bmpFiles.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
              {bmpFiles.map((bmp) => (
                <li key={bmp.name} className="flex items-center justify-between px-3.5 py-2 text-xs">
                  <code className="font-mono text-text">{bmp.name}</code>
                  <span className="text-[11px] text-text-tertiary">{formatBytes(bmp.size)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
