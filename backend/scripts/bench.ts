// npm run bench -- <photo-folder> [model,model,...]
//
// Compares vision models on OUR prompt and OUR photos; prints numbers for docs/PIPELINE.md → Decisions.
// Needs FAL_KEY in backend/.env. Costs real (small) money: photos × models × ~$0.001.
//
// Name the files by their expected label:
//   pothole_01.jpg, sidewalk_cracked.jpg, garbage-2.png   → expected category, should be accepted
//   reject_selfie.jpg, reject_screenshot.png               → should be rejected (any reason)
// An optional sidecar note: pothole_01.txt next to pothole_01.jpg is sent as the citizen note.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.ts';
import { analyzeOnce } from '../src/pipeline/analyze.ts';
import { uploadToFal } from '../src/pipeline/fal.ts';
import { CATEGORY_IDS } from '../src/types.ts';

const [dir, modelsArg] = process.argv.slice(2);
if (!dir) {
  console.error('usage: npm run bench -- <photo-folder> [model1,model2]');
  process.exit(1);
}
if (config.mode !== 'fal') {
  console.error('bench needs FAL_KEY in backend/.env (and FORCE_MOCK unset)');
  process.exit(1);
}
const models = (modelsArg ?? `${config.models.analyze},${config.models.analyzeFallback}`).split(',').map((m) => m.trim());

const MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const files = fs.readdirSync(dir).filter((f) => MIME[path.extname(f).toLowerCase()]).sort();
if (!files.length) {
  console.error(`no .jpg/.png/.webp files in ${dir}`);
  process.exit(1);
}

/** "road_sign_03.jpg" → road_sign, "reject_selfie.jpg" → reject, anything else → unknown (not scored). */
function expected(file: string): string {
  const name = path.basename(file).toLowerCase();
  const label = ['reject', ...CATEGORY_IDS].find((c) => name.startsWith(c) && /[_\-.\s]/.test(name[c.length] ?? ''));
  return label ?? 'unknown';
}

console.log(`uploading ${files.length} photos to fal storage…`);
const photos = await Promise.all(
  files.map(async (f) => {
    const full = path.join(dir, f);
    const notePath = full.replace(/\.[^.]+$/, '.txt');
    return {
      file: f,
      expect: expected(f),
      note: fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8').trim() : undefined,
      url: await uploadToFal(new Uint8Array(fs.readFileSync(full)), MIME[path.extname(f).toLowerCase()]!, f),
    };
  }),
);

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)]! : 0;
};

const summary: string[] = [];
for (const model of models) {
  console.log(`\n=== ${model}`);
  const ms: number[] = [];
  let cost = 0;
  let costKnown = 0;
  let correct = 0;
  let parseFail = 0;
  // Sequential on purpose: parallel calls would distort the latency numbers.
  for (const p of photos) {
    try {
      const r = await analyzeOnce(model, p.url, p.note);
      ms.push(r.ms);
      if (r.costUsd !== undefined) {
        cost += r.costUsd;
        costKnown++;
      }
      if (!r.analysis) {
        parseFail++;
        console.log(`  ✗ ${p.file.padEnd(28)} ${String(r.ms).padStart(5)} ms  unparseable: ${r.raw.slice(0, 80)}`);
        continue;
      }
      const a = r.analysis;
      const got = a.isValid ? a.category : 'reject';
      const ok = p.expect === 'unknown' || got === p.expect;
      if (ok) correct++;
      const detail = a.isValid ? `${a.category} sev ${a.severity} conf ${a.categoryConfidence}` : `reject: ${a.rejectReason}`;
      console.log(`  ${ok ? '✓' : '✗'} ${p.file.padEnd(28)} ${String(r.ms).padStart(5)} ms  ${detail}${ok ? '' : `  (expected ${p.expect})`}`);
    } catch (err) {
      parseFail++;
      console.log(`  ✗ ${p.file.padEnd(28)} error: ${(err as Error).message}`);
    }
  }
  const avgMs = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0;
  const avgCost = costKnown ? cost / costKnown : NaN;
  summary.push(
    `| analyze | \`${config.models.visionEndpoint}\` · \`${model}\` | accuracy ${correct}/${photos.length}, ` +
      `p50 ${pct(ms, 0.5)} ms, p90 ${pct(ms, 0.9)} ms, ${parseFail} parse failures | ${avgMs} | ` +
      `${Number.isNaN(avgCost) ? 'n/a' : `$${avgCost.toFixed(5)}`} |`,
  );
}

console.log('\nRows for docs/PIPELINE.md → Decisions:\n');
console.log('| Step | Model / endpoint | Why (speed / cost / quality) | Measured avg ms | Avg $ |');
console.log('| ---- | ---------------- | ---------------------------- | --------------- | ----- |');
for (const row of summary) console.log(row);
