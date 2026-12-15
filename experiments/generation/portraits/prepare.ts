// ComfyUI API format. This only assembles JSON; no upload, model install or inference.
import {join} from "node:path";
export async function prepare(kind: string, seed: number, prompt: string, image?: string) {
  if (!["portrait-moss","edit-plus","edit-angles"].includes(kind)) throw Error("Unknown graph");
  if (!Number.isSafeInteger(seed) || seed < 0 || !prompt?.trim()) throw Error("Supply an integer seed and a prompt");
  if (kind !== "portrait-moss" && (!image || !/^[a-zA-Z0-9_-]+\.(png|jpe?g)$/.test(image)))
    throw Error("Supply a local ComfyUI input filename, not a path");
  const values: Record<string, string|number|undefined> = {
    SEED: seed, PROMPT: prompt, OUTPUT: kind+"-"+seed, IMAGE: image,
    NEGATIVE: "plastic skin, hard flash, cast shadow, text, watermarks"
  };
  return JSON.parse(await Bun.file(join(import.meta.dir, kind+".json")).text(), (_, value) => {
    const key = typeof value === "string" && /^\$\{([A-Z]+)\}$/.exec(value)?.[1];
    if (!key) return value;
    if (!Object.hasOwn(values, key) || values[key] === undefined) throw Error("Missing "+key);
    return values[key];
  });
}
if (import.meta.main) {
  const [kind, seed, prompt, image] = Bun.argv.slice(2);
  console.log(JSON.stringify(await prepare(kind, Number(seed), prompt, image), null, 2));
}
