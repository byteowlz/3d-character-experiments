// Run from the repository root. Read only the published experiment metadata.
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";

const outcomes = ["WORKING", "PROMISING", "LIMITED", "DEAD END", "UNTESTED"];
const access = ["runnable", "bring inputs", "notes only"];
const intro = [
  "# Experiment index", "",
  "Generated from the experiment cards. Run commands from the repository root after [setup](README.md).",
  "",
  "**Outcome** describes the original goal: WORKING demonstrated it, PROMISING needs more evidence, LIMITED worked under constraints, DEAD END missed the goal, UNTESTED is a proposal.",
  "",
  "**Here** describes the public files: runnable includes a self-contained example or control, bring inputs needs external models, media or integration, notes only preserves the method and outcome. A runnable control does not recreate a historical benchmark.", "",
];
const rows: string[] = [];
const docs = ["README.md", "FINDINGS.md", "CHANGELOG.md", "assets/README.md"];
const paths = Array.from(new Bun.Glob("experiments/*/*/experiment.toml").scanSync(".")).sort();
let topic = "";
for (const path of paths) {
  const dir = dirname(path);
  const category = dir.split("/")[1];
  const {title, status, access: mode, takeaway} = Bun.TOML.parse(await Bun.file(path).text());
  if (!outcomes.includes(status) || !access.includes(mode) ||
      ![title, takeaway].every(s => typeof s === "string" && s.trim() && !/[|\n]/.test(s))) {
    throw Error("Invalid metadata: " + path);
  }
  const doc = dir + "/README.md";
  const article = await Bun.file(doc).text();
  const header = "# " + title + "\n\n**" + status + "** · " + mode + "\n\n" + takeaway;
  if (!article.startsWith(header)) throw Error("Card disagrees with " + path);
  docs.push(doc);
  if (category !== topic) {
    topic = category;
    rows.push("", "## " + topic.replaceAll("-", " ").replace(/^./, c => c.toUpperCase()), "",
      "| Experiment | Outcome | Here | Finding |", "|---|---|---|---|");
  }
  rows.push(`| [${title}](${dir}/) | ${status} | ${mode} | ${takeaway} |`);
}
if (!paths.length) throw Error("No experiments found");
const index = [...intro, paths.length + " experiments.", ...rows, ""].join("\n");
if (Bun.argv.includes("--check")) {
  if (await Bun.file("EXPERIMENTS.md").text() !== index) throw Error("Run just index");
} else await Bun.write("EXPERIMENTS.md", index);
for (const file of [...docs, "EXPERIMENTS.md"]) {
  const content = await Bun.file(file).text();
  for (const [, target] of content.matchAll(/\]\(([^)]+)\)/g)) {
    if (target.startsWith("https://")) continue;
    const dest = resolve(dirname(file), target.split("#")[0]);
    if (!dest.startsWith(process.cwd() + "/") || !existsSync(dest)) throw Error(file + ": " + target);
  }
}
console.log(paths.length + " cards; local links OK");
