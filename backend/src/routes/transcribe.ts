import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requireCitizen, type AuthVars } from '../auth.ts';
import { config } from '../config.ts';
import { transcribe } from '../pipeline/transcribe.ts';
import { ERR } from '../tr.ts';
import type { TranscribeResponse } from '../types.ts';

export const transcribeRoute = new Hono<AuthVars>();

/** Accepted audio types → file extension for fal storage. */
const AUDIO: Record<string, string> = {
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/webm': 'webm',
  'video/webm': 'webm', // browsers label MediaRecorder output this way
};
const BY_EXT: Record<string, string> = { m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', webm: 'audio/webm' };

const tooLarge = () => ERR.audioTooLarge(config.transcribe.maxAudioBytes / 1024 / 1024);

// Same gate as reporting: only a citizen with a name records a note for a report.
// bodyLimit also stops chunked uploads (no Content-Length) while streaming, before formData() buffers them.
transcribeRoute.post('/', requireCitizen({ needsName: true }), bodyLimit({ maxSize: config.transcribe.maxAudioBytes + 64 * 1024, onError: (c) => c.json({ error: tooLarge() }, 413) }), async (c) => {
  const len = Number(c.req.header('content-length') ?? 0);
  if (len > config.transcribe.maxAudioBytes + 64 * 1024) return c.json({ error: tooLarge() }, 413);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: ERR.audioRequired }, 400);
  }
  const audio = form.get('audio');
  if (!(audio instanceof File) || audio.size === 0) return c.json({ error: ERR.audioRequired }, 400);
  if (audio.size > config.transcribe.maxAudioBytes) return c.json({ error: tooLarge() }, 413);

  // React Native often sends an empty or generic type; fall back to the file name, then m4a.
  const fromName = BY_EXT[(audio.name.split('.').pop() ?? '').toLowerCase()];
  const raw = (audio.type || '').toLowerCase().split(';')[0]!.trim();
  const mime = !raw || raw === 'application/octet-stream' ? (fromName ?? 'audio/mp4') : raw;
  const ext = AUDIO[mime];
  if (!ext) return c.json({ error: ERR.unsupportedAudio(audio.type) }, 415);

  try {
    const out = await transcribe(new Uint8Array(await audio.arrayBuffer()), mime, ext);
    console.log(`[transcribe] ${out.text.length} chars, ${out.durationSec ?? '?'} s audio, ${out.ms} ms${out.costUsd ? ` $${out.costUsd}` : ''}`);
    const body: TranscribeResponse = { text: out.text, ...(out.durationSec !== undefined ? { durationSec: out.durationSec } : {}) };
    return c.json(body);
  } catch (err) {
    console.error('[transcribe] failed', (err as Error).message);
    return c.json({ error: ERR.transcribeFailed }, 502);
  }
});
