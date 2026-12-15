// Capture the original GLSL layers in an empty WebGL2 canvas, without audio, a server or a character asset.
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const [out, option] = Bun.argv.slice(2);
if (!out || (option && option !== "--loop")) throw Error("Usage: bun render.ts NEW_DIRECTORY [--loop]");
const layers = ["common", "anatomy", "paint", "hair", "stage"];
const shader = (await Promise.all(layers.map(n => Bun.file(join(import.meta.dir, n + ".glsl")).text()))).join("\n");
const pkg = await Bun.build({
  entrypoints: [join(import.meta.dir, "canvas.ts")],
  target: "browser", format: "iife",
  define: { FRAGMENT: JSON.stringify(shader) },
});
if (!pkg.success || pkg.outputs.length !== 1) throw new AggregateError(pkg.logs, "Shader bundle failed");
await mkdir(out);
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined, args: ["--mute-audio"]});
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addScriptTag({content: await pkg.outputs[0].text()});
  if (errors.length) throw Error(errors.join("; "));
  async function capture(name: string, yaw: number, weights: Record<string,number>, clay=false) {
    const png = await page.evaluate(({yaw, weights, clay}) =>
      (window as any).capture(yaw, weights, clay), {yaw, weights, clay});
    await Bun.write(join(out, name + ".png"), Buffer.from(png.split(",")[1], "base64"));
  }
  await capture("neutral", 0, {});
  await capture("clay", 0, {}, true);
  await capture("open", 0, {jawOpen: .66});
  await capture("closed", 0, {jawOpen: .66, mouthClose: 1});
  await capture("turn", -.49, {mouthSmileLeft: .52, eyeBlinkLeft: .12});
  if (option) for (let i=0; i<48; i++) {
    const a=2*Math.PI*i/48;
    await capture(String(i).padStart(3,"0"), .52*Math.sin(a), {
      jawOpen:.54*Math.sin(a*1.5)**2, mouthSmileLeft:.36, eyeBlinkLeft:Math.max(0, Math.cos(a-2))**64
    });
  }
} finally { await browser.close(); }
