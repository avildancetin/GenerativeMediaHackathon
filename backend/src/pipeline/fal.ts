// Thin wrapper around @fal-ai/client: the only file that imports it. Holds the key, adds
// timeouts, timing and cost extraction so the stages stay readable.
import { fal } from '@fal-ai/client';
import { config } from '../config.ts';

let configured = false;
function client() {
  if (!config.falKey) throw new Error('FAL_KEY is not set (mock mode should have been used)');
  if (!configured) {
    fal.config({ credentials: config.falKey });
    configured = true;
  }
  return fal;
}

export class TimeoutError extends Error {
  constructor(what: string, ms: number) {
    super(`${what} timed out after ${ms} ms`);
  }
}

export async function uploadToFal(bytes: Uint8Array, mime: string, filename: string): Promise<string> {
  const blob = new File([new Uint8Array(bytes)], filename, { type: mime });
  return client().storage.upload(blob);
}

export interface VisionResult {
  text: string;
  costUsd?: number;
  ms: number;
  model: string;
}

// Some router models (e.g. google/gemini-3.8-flash) reject `reasoning: false` with a 422
// "Reasoning is mandatory". Remember them so only the first call pays for the retry.
const reasoningMandatory = new Set<string>();

function isReasoningMandatoryError(err: unknown): boolean {
  const e = err as { status?: number; body?: unknown };
  return e?.status === 422 && /reasoning is mandatory/i.test(JSON.stringify(e.body ?? ''));
}

/** One call to the OpenRouter vision router on fal. */
export async function callVision(args: {
  model: string;
  systemPrompt: string;
  prompt: string;
  imageUrls: string[];
  maxTokens: number;
  timeoutMs: number;
}): Promise<VisionResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.timeoutMs);
  const request = (disableReasoning: boolean) =>
    // fal.run is a direct (non-queue) request: lowest latency for the synchronous citizen path.
    client().run(config.models.visionEndpoint as 'openrouter/router/vision', {
      input: {
        model: args.model,
        system_prompt: args.systemPrompt,
        prompt: args.prompt,
        image_urls: args.imageUrls,
        temperature: 0,
        // Reasoning models need room to think before the JSON answer.
        max_tokens: disableReasoning ? args.maxTokens : Math.max(args.maxTokens, 2000),
        // Omitting the field is not enough: the router then defaults to reasoning=false.
        reasoning: !disableReasoning,
      },
      abortSignal: controller.signal,
    });
  try {
    let result;
    try {
      result = await request(!reasoningMandatory.has(args.model));
    } catch (err) {
      if (!isReasoningMandatoryError(err)) throw err;
      reasoningMandatory.add(args.model);
      result = await request(false);
    }
    const data = result.data as { output?: string; usage?: Record<string, unknown> };
    return {
      text: data.output ?? '',
      costUsd: extractCost(args.model, data.usage),
      ms: Date.now() - started,
      model: args.model,
    };
  } catch (err) {
    if (controller.signal.aborted) throw new TimeoutError(`vision call (${args.model})`, args.timeoutMs);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function extractCost(model: string, usage: Record<string, unknown> | undefined): number | undefined {
  if (!usage) return undefined;
  if (typeof usage.cost === 'number') return usage.cost;
  const price = config.tokenPricesUsdPerM[model];
  const inTok = Number(usage.input_tokens ?? usage.prompt_tokens);
  const outTok = Number(usage.output_tokens ?? usage.completion_tokens);
  if (!price || !Number.isFinite(inTok) || !Number.isFinite(outTok)) return undefined;
  return (inTok * price.input + outTok * price.output) / 1_000_000;
}

/** Image edit (fix preview). Queue-based subscribe: it is slow and off the critical path. */
export async function callImageEdit(args: {
  endpoint: string;
  prompt: string;
  imageUrl: string;
}): Promise<{ url: string; ms: number }> {
  const started = Date.now();
  const isNanoBanana = args.endpoint.includes('nano-banana');
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    image_urls: [args.imageUrl],
    num_images: 1,
    output_format: 'jpeg',
    ...(isNanoBanana ? { resolution: '1K', thinking_level: 'minimal' } : {}),
  };
  // The endpoint id comes from config, so the typed overloads can't know it at compile time.
  const result = await (client().subscribe as (id: string, o: { input: unknown }) => Promise<{ data: unknown }>)(
    args.endpoint,
    { input },
  );
  const data = result.data as { images?: { url?: string }[]; image?: { url?: string } };
  const url = data.images?.[0]?.url ?? data.image?.url;
  if (!url) throw new Error(`${args.endpoint} returned no image`);
  return { url, ms: Date.now() - started };
}

/** Models sometimes wrap JSON in ```json fences or add prose; pull out the first {...} object. */
export function extractJson(text: string): unknown {
  const stripped = text.replace(/```(?:json)?/gi, '').trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object in model output');
  return JSON.parse(stripped.slice(start, end + 1));
}
