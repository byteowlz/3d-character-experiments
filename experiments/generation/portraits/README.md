# Studio portraits and camera edits

**WORKING** · bring inputs

Make the input useful for fitting: flat light, a relaxed mouth and an unobstructed jaw.

**Authoring:** Claude Opus 5.5

**Pipeline:** MOSS-Image SFT, Qwen-Image-Edit 2511 and multiple-angles LoRA

![Keeper: the neutral MOSS portrait and the open-mouth edit used to estimate oral colours](../../../assets/studies/keeper-pair.jpg)

*Keeper: the neutral MOSS portrait and the open-mouth edit used to estimate oral colours.*

**Method.** Start with MOSS-Image SFT or your own portrait. Use Qwen-Image-Edit 2511 for a second, open-mouth image. Add angle conditioning for both obliques, profiles and low views. Keep clothing, expression and illumination fixed.

**Result.** The views supplied missing skin colour and an oral palette. They also invented details. In one setup both left and right prompts turned the same way. Mirroring the input and reversing the edit helped coverage, not measurement.

**Practical check.** Inspect ears, teeth and the parting before fitting. Keep the seed, exact model versions and source label for every view.

### Run from the repository root

Bun only for graph assembly. No downloads or job submission. The JSON files are ComfyUI API templates, not UI workflows.

```sh
p=experiments/generation/portraits
bun "$p/prepare.ts" portrait-moss 5101 "Adult cartographer, studio portrait, frontal, lips together" > out/front.json
bun "$p/prepare.ts" edit-plus 5102 "Same portrait, part the lips and show the upper teeth" front.png > out/open.json
bun "$p/prepare.ts" edit-angles 5103 "<sks> right side view eye-level shot close-up" front.png > out/side.json
```

For inference, supply the matching models, encoders, VAEs and LoRAs named in each graph and put your image in ComfyUI's input directory. Review their terms separately.

[ComfyUI](https://github.com/Comfy-Org/ComfyUI) · [Angle LoRA](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA)
