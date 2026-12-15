import {test, expect} from "bun:test";
import {prepare} from "./prepare";
for (const kind of ["portrait-moss","edit-plus","edit-angles"]) {
  test(kind+" preserves quotes and emits a numeric seed", async () => {
    const graph = await prepare(kind, 5101, 'face "A"', "front.png");
    const nodes = Object.values(graph) as any[];
    expect(nodes.find(n=>n.class_type==="KSampler").inputs.seed).toBe(5101);
    expect(nodes.some(n=>Object.values(n.inputs).includes('face "A"'))).toBeTrue();
    expect(JSON.stringify(graph)).not.toContain("${");
    for (const n of nodes) for (const arg of Object.values(n.inputs))
      if (Array.isArray(arg)) expect(Object.hasOwn(graph, arg[0])).toBeTrue();
  });
}
test("rejects filenames outside the input directory",async()=>{
  await expect(prepare("edit-angles",42,"profile","../portrait.png")).rejects.toThrow();
});
