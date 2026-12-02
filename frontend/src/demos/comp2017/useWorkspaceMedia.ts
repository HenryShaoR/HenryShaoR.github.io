import { useCallback, useState } from 'react';
import { listWorkspaceFiles, uploadSprite as uploadSpriteRequest } from './api';
import type { WorkspaceFileItem } from './protocol';

/** Rendered MP4s and uploaded BMP sprites in the session's sandbox workspace. */
export function useWorkspaceMedia(sessionId: string | null) {
  const [mp4Files, setMp4Files] = useState<WorkspaceFileItem[]>([]);
  const [bmpFiles, setBmpFiles] = useState<WorkspaceFileItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [videoBust, setVideoBust] = useState<number>(0);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploadingSprite, setUploadingSprite] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshFiles = useCallback(async () => {
    if (!sessionId) return;
    setLoadingFiles(true);
    setError(null);
    try {
      const data = await listWorkspaceFiles(sessionId);
      setMp4Files(data.mp4Files ?? []);
      setBmpFiles(data.bmpFiles ?? []);
      setVideoBust(Date.now());
      if (data.mp4Files?.length && (!selectedVideo || !data.mp4Files.some((f) => f.name === selectedVideo))) {
        setSelectedVideo(data.mp4Files[0].name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list workspace files.');
    } finally {
      setLoadingFiles(false);
    }
  }, [selectedVideo, sessionId]);

  const uploadSprite = useCallback(
    async (file: File) => {
      if (!sessionId) return;
      setUploadingSprite(true);
      setError(null);
      setNotice(null);
      try {
        const payload = await uploadSpriteRequest(sessionId, file);
        if (payload.bmpFiles) {
          setBmpFiles(payload.bmpFiles);
        }
        setNotice(
          `Saved ${payload.filename} (${payload.width}×${payload.height} ARGB32 BMPv5). Use "create_sprite ${payload.filename}" in a client tab.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to upload sprite.');
      } finally {
        setUploadingSprite(false);
      }
    },
    [sessionId],
  );

  /** Forget the video list (called when the server restarts). */
  const resetVideos = useCallback(() => {
    setSelectedVideo(null);
    setMp4Files([]);
  }, []);

  return {
    mp4Files,
    bmpFiles,
    selectedVideo,
    selectVideo: setSelectedVideo,
    videoBust,
    loadingFiles,
    uploadingSprite,
    notice,
    error,
    refreshFiles,
    uploadSprite,
    resetVideos,
  };
}

export type WorkspaceMedia = ReturnType<typeof useWorkspaceMedia>;
