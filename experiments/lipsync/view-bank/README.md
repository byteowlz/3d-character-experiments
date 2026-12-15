# A mouth bank that follows a turning head

**PROMISING** · notes only

Calibrate the projection instead of choosing a tile from yaw alone.

**Method.** Render seven shapes at varied yaw, pitch, roll, pan and zoom. Compare a simple angle lookup to calibrated lookup on held-out poses. Normalize crop error to the neutral fallback.

**Result.** On one 84-frame sweep, error fell from 0.668 to 0.420. A denser 65-pose grid reached 0.270 with hull support. Hull support alone did not improve the mean. This was a rig control, not a natural speech test.

**Practical check.** Reject unsupported poses and fall back to the native rig. Tie each bank to the exact head digest. Test stop, seek and interrupted playback.
