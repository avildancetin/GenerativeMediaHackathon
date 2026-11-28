// Voice note → Turkish text for the report's note (POST /api/transcribe). The citizen is waiting, so
// this takes a 'high' fal slot. The audio is uploaded to fal storage only for the model and never
// stored by us; the transcript is not logged.
import { config } from '../config.ts';
import type { TranscribeResponse } from '../types.ts';
import { callFal, uploadToFal } from './fal.ts';

interface ScribeOutput {
  text?: string;
  words?: { type?: string; start?: number; end?: number }[];
}

export type TranscribeResult = TranscribeResponse & { ms: number; costUsd?: number };

export async function transcribe(bytes: Uint8Array, mime: string, ext: string): Promise<TranscribeResult> {
  if (config.mode !== 'fal') return transcribeMock();
  const started = Date.now();
  const audioUrl = await uploadToFal(bytes, mime, `note.${ext}`);
  const keyterms = config.transcribe.keyterms;
  const { data } = await callFal<ScribeOutput>({
    endpoint: config.models.transcribe,
    input: {
      audio_url: audioUrl,
      language_code: 'tur',
      // One speaker, and "(gülüyor)"-style event tags would end up in the note.
      diarize: false,
      tag_audio_events: false,
      ...(keyterms.length ? { keyterms } : {}),
    },
    priority: 'high',
    timeoutMs: config.transcribe.timeoutMs,
  });
  if (typeof data.text !== 'string') throw new Error('transcription returned no text');
  const ends = (data.words ?? []).map((w) => w.end).filter((n): n is number => typeof n === 'number');
  const durationSec = ends.length ? Math.round(Math.max(...ends) * 10) / 10 : undefined;
  const perMin = config.endpointPricesUsd.transcribePerMinute * (keyterms.length ? 1.3 : 1);
  return {
    text: data.text.replace(/\s+/g, ' ').trim(),
    ...(durationSec !== undefined ? { durationSec, costUsd: Math.round((durationSec / 60) * perMin * 1e6) / 1e6 } : {}),
    ms: Date.now() - started,
  };
}

async function transcribeMock(): Promise<TranscribeResult> {
  await new Promise((r) => setTimeout(r, config.pipeline.mockLatencyMs));
  return {
    text: 'Kaldırımın kenarında derin bir çukur var, akşamları çok tehlikeli oluyor.',
    durationSec: 4.2,
    ms: config.pipeline.mockLatencyMs,
  };
}
