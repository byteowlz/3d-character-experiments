// Run from the repository root. Check the public cards, index and gallery together.
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";

const outcomes = ["WORKING", "PROMISING", "LIMITED", "DEAD END", "UNTESTED"];
const access = ["runnable", "bring inputs", "notes only"];
const intro = [
  "# Experiment index", "",
  "Browse by subject or search this page for a model name. [Setup](README.md) · [Lessons](FINDINGS.md) · [Image sources](assets/README.md)", "",
  "[![Four revisions of Henrik, from projection to scalp volume](assets/studies/henrik.jpg)](experiments/reconstruction/henrik/)", "",
  "**Authoring** identifies models that contributed to implementation or evaluation in the recorded runs. **Pipeline** names the models, algorithms and tools being tested. These are not exhaustive dependency lists or claims of sole authorship.",
  "",
  "**Outcome** describes the original goal: WORKING demonstrated it, PROMISING needs more evidence, LIMITED worked under constraints, DEAD END missed the goal, UNTESTED is a proposal.",
  "",
  "**Access** describes the public files: runnable includes a self-contained example or control, bring inputs needs external models, media or integration, notes only preserves the method and outcome. A runnable control does not recreate a historical benchmark.", "",
];
const rows: string[] = [];
const images = new Set<string>();
const sources = await Bun.file("assets/README.md").text();
const docs = ["README.md", "FINDINGS.md", "CHANGELOG.md", "assets/README.md"];
const paths = Array.from(new Bun.Glob("experiments/*/*/experiment.toml").scanSync(".")).sort();
let topic = "";
for (const path of paths) {
  const dir = dirname(path);
  const category = dir.split("/")[1];
  const {title, status, access: mode, takeaway, authoring, pipeline} = Bun.TOML.parse(await Bun.file(path).text());
  if (!outcomes.includes(status) || !access.includes(mode) ||
      ![title, takeaway, authoring, pipeline].every(s => typeof s === "string" && s.trim() && !/[|\n]/.test(s))) {
    throw Error("Invalid metadata: " + path);
  }
  const doc = dir + "/README.md";
  const article = await Bun.file(doc).text();
  const header = "# " + title + "\n\n**" + status + "** · " + mode + "\n\n" + takeaway;
  if (!article.startsWith(header + "\n\n**Authoring:** " + authoring + "\n\n**Pipeline:** " + pipeline + "\n")) {
    throw Error("Card disagrees with " + path);
  }
  docs.push(doc);
  if (category !== topic) {
    topic = category;
    rows.push("", "## " + topic.replaceAll("-", " ").replace(/^./, c => c.toUpperCase()), "",
      "| Experiment / access | Finding | Pipeline | Authoring |", "|---|---|---|---|");
  }
  rows.push(`| [${title}](${dir}/)<br>${status} · ${mode} | ${takeaway} | ${pipeline} | ${authoring} |`);
}
if (!paths.length) throw Error("No experiments found");
for (const path of new Bun.Glob("experiments/*/*/README.md").scanSync(".")) {
  if (!docs.includes(path)) throw Error("Unindexed card: " + path);
}
const index = [...intro, paths.length + " experiments.", ...rows, ""].join("\n");
if (Bun.argv.includes("--check")) {
  if (await Bun.file("EXPERIMENTS.md").text() !== index) throw Error("Run just index");
} else await Bun.write("EXPERIMENTS.md", index);
for (const file of [...docs, "EXPERIMENTS.md"]) {
  const content = await Bun.file(file).text();
  const media = [...content.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
  if (!media.length) throw Error(file + ": missing visual evidence");
  for (const [, alt, target] of media) {
    const dest = resolve(dirname(file), target);
    if (!alt.trim() || !dest.startsWith(resolve("assets") + "/") || !/\.(jpg|svg|gif)$/.test(target)) {
      throw Error(file + ": expected a local gallery image with alt text: " + target);
    }
    if (file !== "assets/README.md") images.add(dest);
  }
  for (const [, target] of content.matchAll(/\]\(([^)]+)\)/g)) {
    if (target.startsWith("https://")) continue;
    const dest = resolve(dirname(file), target.split("#")[0]);
    if (!dest.startsWith(process.cwd() + "/") || !existsSync(dest)) throw Error(file + ": " + target);
  }
}
for (const path of new Bun.Glob("assets/**/*").scanSync({ onlyFiles: true })) {
  if (path === "assets/README.md") continue;
  if (!sources.includes("(" + path.slice("assets/".length) + ")")) throw Error("Missing provenance: " + path);
  if (!images.has(resolve(path))) throw Error("Unused gallery asset: " + path);
}
console.log(paths.length + " cards; " + images.size + " embedded visuals; local links and model credits OK");
