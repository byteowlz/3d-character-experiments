# Why a blink flickered at 22 fps

**WORKING** · runnable

A stable spring at 60 fps can oscillate at phone frame intervals.

**Method.** Replay the same expression updates with a larger time step. A lid frequency of 40 per second times 45 ms gives 1.8: a large step for explicit integration. Replace it with the analytic damped update.

**Result.** The old update bounced between extremes in slow playback. The closed-form update removed that instability. Short syllables still span very few display frames.

**Practical check.** Compare peak jaw, lid overshoot and recovery after a delayed frame. Record the displayed cadence separately from callback frequency.

### Run from the repository root

`bun test experiments/animation/frame-rate` includes slow-frame coverage. The historical WebKit run used emulation, not a physical phone.
