import { activeAttributes } from './attributes';
import { DEFAULT_CONF_THRESHOLD, MIN_LRM_ATTRIBUTES } from './constants';
import type { XlAnalyzeResponse } from './types';

/** Send an image (plus optional UCI attributes) to the server-side XL models. */
export async function analyzeWithXl(
  image: Blob,
  attributes: Record<string, string>,
): Promise<XlAnalyzeResponse> {
  const features = activeAttributes(attributes);

  const formData = new FormData();
  formData.append('image', image, 'capture.jpg');
  formData.append('conf_threshold', String(DEFAULT_CONF_THRESHOLD));
  if (Object.keys(features).length >= MIN_LRM_ATTRIBUTES) {
    formData.append('features', JSON.stringify(features));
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

  return (await response.json()) as XlAnalyzeResponse;
}
