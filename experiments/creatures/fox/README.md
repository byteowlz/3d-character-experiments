# From a solid fox mesh to a speaking muzzle

**PROMISING** · notes only

Automatic rigging did not create an oral cavity or separate eyelids.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** Qwen Image 2.1 → TRELLIS.2-4B → Blender morph rig

![Schematic muzzle section](../../../assets/studies/fox.svg)

*Schematic muzzle section. Separating the lower jaw only works if a sealed mouth remains behind it.*

**Method.** Split the smile seam, carve sockets, insert independent eyes and lid surfaces, seal the oral cavity and add teeth and a curved tongue. Author jaw, funnel, smile, blink, brow and ear controls.

**Result.** The raw 17,191-triangle shell had no facial targets. A revised 25,600-triangle export had 14 parts and nine facial targets. The compressed GLB was about 1.52 MB.

**Practical check.** Inspect a blink from the side and an open jaw from below. Check the muzzle seam again at rest. Browser viewport emulation is not a physical phone benchmark.
