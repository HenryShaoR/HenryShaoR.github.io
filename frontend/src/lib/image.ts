/** Decode a Blob into an <img>, rejecting with `errorMessage` if it cannot be decoded. */
export function loadImageFromBlob(blob: Blob, errorMessage: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(errorMessage));
    };
    img.src = url;
  });
}

/** Snapshot the current video frame as a JPEG blob (null if the canvas cannot be used). */
export async function captureVideoFrame(video: HTMLVideoElement, quality = 0.92): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create capture canvas.');
  }
  ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}
