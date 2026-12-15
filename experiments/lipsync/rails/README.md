# Henrik: measure the lips after rendering

**PROMISING** · notes only

Five-view projection lost accuracy as the face turned. Detecting each rendered mouth was more reliable.

**Authoring:** GPT-6.2 Astra

**Pipeline:** LAM bake, MediaPipe landmarks and lip-border alignment

![The five-view projection error grew sharply outside the central range](../../../assets/studies/rails.svg)

*The five-view projection error grew sharply outside the central range. This prompted per-view landmark detection.*

**Method.** Measure each pose and shape, retry uncertain detections in a face crop, and align the lip borders during transitions. Fall back to the native rig outside the measured range.

**Result.** Henrik and Marshal retained 15 views each. On Governor only 30 of 65 wide views survived trimming. Matched transitions improved on six of six actor and line pairs against native interpolation.

**Practical check.** Check the error at the edge of coverage. Matching the native renderer is not the same as matching human motion.
