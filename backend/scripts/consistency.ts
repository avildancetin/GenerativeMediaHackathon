// npm run consistency -- <photo-folder> [runs=3] [model]
// Runs the analyze prompt several times per photo and reports how stable category and severity are.
// Needs FAL_KEY. Cost: photos × runs × ~$0.003 with gemini-3.8-flash.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.ts';
import { analyzeOnce } from '../src/pipeline/analyze.ts';
import { uploadToFal } from '../src/pipeline/fal.ts';

const [dir, runsArg, modelArg] = process.argv.slice(2);
if (!dir || config.mode !== 'fal') {
  console.error('usage (needs FAL_KEY): npm run consistency -- <photo-folder> [runs=3] [model]');
  process.exit(1);
}
const runs = Number(runsArg) || 3;
const model = modelArg ?? config.models.analyze;
const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const urls = await Promise.all(
  files.map((f) => uploadToFal(new Uint8Array(fs.readFileSync(path.join(dir, f))), 'image/jpeg', f)),
);

let stableCat = 0;
let stableSev = 0;
let spread = 0;
let cost = 0;
const queue = files.map((f, i) => ({ f, url: urls[i]! }));
const results: string[] = [];
const errors: string[] = [];
const PARALLEL = Number(process.env.PARALLEL) || 2;

// PARALLEL photos at once (default 2); the runs of one photo go sequentially.
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const outs: { cat: string; sev: number }[] = [];
      for (let k = 0; k < runs; k++) {
        try {
          const r = await analyzeOnce(model, job.url);
          cost += r.costUsd ?? 0;
          const a = r.analysis;
          outs.push(a ? { cat: a.isValid ? a.category : `reject:${a.rejectReason}`, sev: a.severity } : { cat: 'PARSE_FAIL', sev: 0 });
        } catch (e) {
          const err = e as { status?: number; message?: string; body?: unknown };
          errors.push(`${job.f}: ${err.status ?? ''} ${err.message ?? ''} ${JSON.stringify(err.body ?? '').slice(0, 160)}`);
          outs.push({ cat: 'ERROR', sev: 0 });
        }
      }
      const cats = new Set(outs.map((o) => o.cat));
      const sevs = outs.map((o) => o.sev);
      const d = Math.max(...sevs) - Math.min(...sevs);
      if (cats.size === 1) stableCat++;
      if (d === 0) stableSev++;
      spread += d;
      const mark = cats.size === 1 && d === 0 ? '✓' : '~';
      results.push(`  ${mark} ${job.f.padEnd(28)} ${outs.map((o) => `${o.cat}/${o.sev}`).join('  ')}`);
    }
  }),
);

console.log(`model ${model}, ${runs} runs per photo\n${results.sort().join('\n')}`);
console.log(`\ncategory identical in all runs: ${stableCat}/${files.length}`);
console.log(`severity identical in all runs: ${stableSev}/${files.length} (avg max-min spread ${(spread / files.length).toFixed(2)})`);
console.log(`cost: $${cost.toFixed(4)}`);
if (errors.length) console.log(`\n${errors.length} failed calls, first ones:\n  ${errors.slice(0, 4).join('\n  ')}`);
