// Render preview frames of a fitted GNM head: a gentle head turn while the mouth follows a phoneme track.
//   bun preview/render.ts HEAD_DIR OUT_DIR [--track TRACK.json] [--duration S] [--fps 25] [--gain 1]
// Without a track the mouth cycles through vowels and a closure, so a silent preview still shows articulation.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const args = Bun.argv.slice(2), flag = (k: string, d?: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [headDir, outDir] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')).map((p) => resolve(p));
if (!headDir || !outDir) throw Error('usage: bun preview/render.ts HEAD_DIR OUT_DIR [--track TRACK.json] [--duration S] [--fps 25] [--gain 1]');
const fps = Number(flag('--fps', '25')), gain = flag('--gain', '1')!;
let track: { events: { t: number; v: string; d: number }[] }, duration: number;
const trackPath = flag('--track');
if (trackPath) { track = await Bun.file(trackPath).json(); duration = Number(flag('--duration')) || Math.max(...track.events.map((e) => e.t + e.d)) + 0.3; }
else {
  const seq = ['sil', 'aa', 'PP', 'E', 'O', 'nn', 'I', 'U', 'FF', 'aa', 'sil'];
  track = { events: seq.map((v, i) => ({ t: 0.25 + i * 0.28, v, d: 0.2 })) }; duration = 0.25 + seq.length * 0.28 + 0.4;
}
const build = await Bun.build({entrypoints: [join(import.meta.dir, "page.ts")], target: "browser"});
if (!build.success) throw Error(build.logs.join('\n'));
const js = await build.outputs[0]!.text();
const files = /^\/head\/(mesh\.json|tile-100[12467]\.png)$/;
const srv = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req) {
  const p = new URL(req.url).pathname;
  if (p === '/') return new Response('<body style="margin:0;background:#242629"><script type="module" src="/page.js"></script>', { headers: { 'content-type': 'text/html' } });
  if (p === '/page.js') return new Response(js, { headers: { 'content-type': 'application/javascript' } });
  if (p === '/track.json') return Response.json(track);
  const m = p.match(files);
  return m ? new Response(Bun.file(join(headDir, m[1]!))) : new Response(null, { status: 404 });
} });
await mkdir(outDir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, args: ['--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: 480, height: 480 } });
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${srv.url.origin}/?gain=${gain}&duration=${duration}`);
  await p.waitForFunction(() => (window as any).ready, undefined, { timeout: 60000 });
  const n = Math.ceil(duration * fps);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => (window as any).step(t), i / fps);
    await p.locator('canvas').screenshot({ path: join(outDir, `${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  if (errors.length) throw Error('preview page errors: ' + errors.join('; '));
  console.log(JSON.stringify({ frames: n, fps, duration }));
} finally { await b.close(); srv.stop(true); }
