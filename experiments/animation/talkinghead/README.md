# TalkingHead, VRM and GLB handoff

**LIMITED** · notes only

Inspect what the file can animate rather than assuming a GLB is a talking character.

**Method.** Check for VRM extensions, humanoid bone names, jaw motion and face morphs. Route compatible bodies through TalkingHead. Give body gestures, gaze and speech explicit channel owners.

**Result.** Headless MPFB generation produced usable body and facial controls. A skeleton alone supplied no lip motion. A jaw-only fallback could open and close, not form consonants.

**Practical check.** Round-trip the GLB and exercise blink, smile, jaw, gesture and a silent rest. Disable the second mouth driver during speech.

[TalkingHead](https://github.com/met4citizen/TalkingHead)
