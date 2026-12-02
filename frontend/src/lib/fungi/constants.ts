export const FUNGI_MODEL_BASE_URL = 'https://models.ruihengshao.com/fungi/v1';
export const MODEL_CACHE_NAME = 'fungi-models-v1';

export const DET_INPUT_SIZE = 544;
export const CLS_INPUT_SIZE = 224;

/** Default detector confidence threshold, shared by the Lite (browser) and XL (server) paths. */
export const DEFAULT_CONF_THRESHOLD = 0.85;
/** Minimum number of UCI attributes before the server runs the tabular LRM. */
export const MIN_LRM_ATTRIBUTES = 3;

/** Whether each classifier class id is a poisonous species (mirrors backend pipeline.py). */
export const POISONOUS_BY_CLASS_ID: readonly boolean[] = [
  false, true, false, true, true, true, true, true, true, true, true, true, false, true, false,
  false, false, false, false, false, false, false, false, false, false, false, true, false, false,
  false, false, false, false, true, true, false, false, false, false, true, true, false, false,
  false, true, false, false, false, false, false, false, true, false, false, false, false, false,
  false, false, true, false, false, false, false, false, false, false, false, true, true, true,
  true, false, false, false, true, true, false, false, false, false, false, false, false, false,
  true, true, false, false, false, false, false, false, false, false, false, false, false, false,
  false, false, false, false, false, false, false, true, true, false, false, false, true, false,
  false, false, false, true, false, false, false, false, true, true, false, false, false, false,
  false, false, false, false, true, true, true, true, true, true, false, false, false, false,
  false, false, false, false, true, true, false, false, false, false, false, false, false, false,
  false, false, false, false, false, false, false, true, true, false, true, false, false, false,
];
