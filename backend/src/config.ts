import { fileURLToPath } from 'node:url';
import path from 'node:path';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load backend/.env if it exists (Node 22 built-in, no dotenv needed). Missing file = mock mode.
try {
  process.loadEnvFile(path.join(backendRoot, '.env'));
} catch {
  // no .env: fine, defaults below apply
}

const env = (name: string, fallback: string): string => {
  const v = process.env[name];
  return v === undefined || v.trim() === '' ? fallback : v.trim();
};
const num = (name: string, fallback: number): number => {
  const v = Number(env(name, String(fallback)));
  return Number.isFinite(v) ? v : fallback;
};
const bool = (name: string, fallback: boolean): boolean =>
  ['1', 'true', 'yes', 'on'].includes(env(name, String(fallback)).toLowerCase());

const falKey = env('FAL_KEY', '');
const port = num('PORT', 8787);

export const config = {
  port,
  publicUrl: env('PUBLIC_URL', `http://localhost:${port}`).replace(/\/$/, ''),
  falKey,
  /** Force mock mode even when a key is present (handy to save credits while building UI). */
  mode: (falKey && !bool('FORCE_MOCK', false) ? 'fal' : 'mock') as 'fal' | 'mock',

  /**
   * Every fal endpoint / model id used by the backend lives here and nowhere else.
   * Change them in backend/.env after comparing in the fal Sandbox; see docs/PIPELINE.md.
   */
  models: {
    visionEndpoint: env('FAL_VISION_ENDPOINT', 'openrouter/router/vision'),
    /** One call: verify + classify + severity + duplicate check against up to 3 nearby issues. */
    analyze: env('ANALYZE_MODEL', 'google/gemini-3.8-flash'),
    /** Used once if the primary analyze call times out or returns unparseable JSON twice. */
    analyzeFallback: env('ANALYZE_FALLBACK_MODEL', 'google/gemini-2.5-flash'),
    /** Privacy gate before the public map: NSFW probability. */
    nsfw: env('NSFW_ENDPOINT', 'fal-ai/imageutils/nsfw'),
    /** Privacy: text-prompted segmentation of faces and licence plates (boxes are blurred in Node). */
    segment: env('SEGMENT_ENDPOINT', 'fal-ai/sam-3/image'),
    /** Voice note → Turkish text. */
    transcribe: env('TRANSCRIBE_ENDPOINT', 'fal-ai/elevenlabs/speech-to-text/scribe-v2'),
    fixPreview: env('FIX_PREVIEW_ENDPOINT', 'google/nano-banana-2.1/edit'),
    fixPreviewFallback: env('FIX_PREVIEW_FALLBACK_ENDPOINT', 'fal-ai/flux-2/klein/9b/edit'),
  },

  /**
   * Fallback only: the vision router normally returns `usage.cost`. If a response lacks it, we
   * estimate from token counts with these list prices (USD per 1M tokens). Unknown model ⇒ no cost.
   */
  tokenPricesUsdPerM: {
    'google/gemini-2.5-flash': { input: 0.3, output: 2.5 },
  } as Record<string, { input: number; output: number }>,

  /**
   * List prices (USD) of the non-token endpoints, for report.pipeline cost tracking. fal does not return a
   * cost for these, so the stage cost is an estimate from fal's model pages (checked 2026-11-28).
   */
  endpointPricesUsd: {
    nsfwPerImage: num('PRICE_NSFW_USD', 0.001),
    segmentPerRequest: num('PRICE_SEGMENT_USD', 0.005),
    transcribePerMinute: num('PRICE_TRANSCRIBE_USD_PER_MIN', 0.008),
  },

  /** fal account limit on simultaneous model requests (measured on our key: 2). Extra calls queue. */
  falMaxConcurrency: Math.max(1, num('FAL_MAX_CONCURRENCY', 2)),

  pipeline: {
    dedupeRadiusM: num('DEDUPE_RADIUS_M', 40),
    /** Max nearby issues whose photos go into the analyze call for the duplicate check. */
    dedupeMaxCandidates: num('DEDUPE_MAX_CANDIDATES', 3),
    /** Merge only when the model says "same problem" (and same category) with at least this confidence. */
    dedupeMinConfidence: num('DEDUPE_MIN_CONFIDENCE', 0.7),
    /** Valid photos below this category confidence are rejected as low_confidence. */
    minConfidence: num('MIN_CONFIDENCE', 0.5),
    analyzeTimeoutMs: num('ANALYZE_TIMEOUT_MS', 45000),
    /** Photos are shrunk to this long edge (JPEG, EXIF stripped) before upload: fewer tokens, faster calls. */
    photoMaxPx: num('PHOTO_MAX_PX', 1024),
    /** Privacy: photos at or above this NSFW probability are withheld from the public map. */
    nsfwMaxProbability: num('NSFW_MAX_PROBABILITY', 0.5),
    /** Privacy: one segmentation call per prompt; every detected box is blurred. */
    blurPrompts: env('BLUR_PROMPTS', 'face,license plate').split(',').map((s) => s.trim()).filter(Boolean),
    /** Privacy: detections below this score are ignored (absent scores = always blur). */
    blurMinScore: num('BLUR_MIN_SCORE', 0.3),
    /** Privacy: whole background job; past it the photo is withheld (fail closed). */
    privacyTimeoutMs: num('PRIVACY_TIMEOUT_MS', 60000),
    enableFixPreview: bool('ENABLE_FIX_PREVIEW', false),
    /** Simulated latency of the mock pipeline, so the UIs can show their loading states. */
    mockLatencyMs: num('MOCK_LATENCY_MS', 600),
  },

  auth: {
    /** First admin, created at startup if missing. Admins then create staff via /api/admin/users. */
    adminEmail: env('ADMIN_EMAIL', ''),
    adminPassword: env('ADMIN_PASSWORD', ''),
    /** Lets the dashboard change statuses without logging in. Development only. */
    disableStaffAuth: bool('DISABLE_STAFF_AUTH', false),
  },

  push: {
    /** Log push messages instead of sending them to Expo (tests, demos without a phone). */
    dryRun: bool('PUSH_DRY_RUN', false),
    /** Only needed if "enhanced push security" is on in the Expo project. */
    expoAccessToken: env('EXPO_ACCESS_TOKEN', ''),
  },

  db: {
    /** Postgres connection string (Supabase: Connect → Session pooler). Empty ⇒ JSON file in DATA_DIR. */
    url: env('DATABASE_URL', ''),
    /** auto: TLS for remote hosts, none for localhost. */
    ssl: (['auto', 'require', 'off'].includes(env('DATABASE_SSL', 'auto')) ? env('DATABASE_SSL', 'auto') : 'auto') as
      | 'auto'
      | 'require'
      | 'off',
    /** Keep small: Supabase's free pooler allows few connections per project. */
    poolMax: Math.max(2, num('DATABASE_POOL_MAX', 5)),
  },

  sms: {
    /** dev: no SMS is sent; the code goes back to the app as devCode (contract). The only mode so far. */
    mode: env('SMS_MODE', 'dev'),
    /** Wait before another code may be requested for the same number. */
    resendSec: Math.max(0, num('SMS_RESEND_SEC', 30)),
    /**
     * Demo only: every code is this fixed 6-digit value (e.g. 123456), so nobody has to read it
     * from the terminal during a presentation. Ignored unless SMS_MODE=dev and exactly 6 digits.
     */
    devFixedCode: env('SMS_MODE', 'dev') === 'dev' && /^\d{6}$/.test(env('SMS_DEV_CODE', '')) ? env('SMS_DEV_CODE', '') : null,
  },

  maxUploadBytes: num('MAX_UPLOAD_MB', 12) * 1024 * 1024,

  transcribe: {
    maxAudioBytes: num('MAX_AUDIO_MB', 10) * 1024 * 1024,
    timeoutMs: num('TRANSCRIBE_TIMEOUT_MS', 30000),
    /**
     * Optional Scribe keyterms (comma separated) to bias recognition, e.g. "rögar,kaldırım,çukur".
     * Off by default: they add 30% to the price, and street vocabulary is common Turkish.
     */
    keyterms: env('TRANSCRIBE_KEYTERMS', '').split(',').map((s) => s.trim()).filter(Boolean),
  },
  dataDir: path.resolve(backendRoot, env('DATA_DIR', 'data')),
  backendRoot,
} as const;

/** Public view of the model config, returned by GET /api/health. Never includes the key. */
export function modelSummary(): Record<string, string> {
  const m = config.models;
  if (config.mode === 'mock') return { analyze: 'mock', privacy: 'mock', transcribe: 'mock', fixPreview: 'mock' };
  return {
    analyze: `${m.visionEndpoint} · ${m.analyze} (verify + classify + dedupe)`,
    analyzeFallback: `${m.visionEndpoint} · ${m.analyzeFallback}`,
    privacy: `${m.nsfw} + ${m.segment}`,
    transcribe: m.transcribe,
    fixPreview: config.pipeline.enableFixPreview ? m.fixPreview : 'disabled',
  };
}
