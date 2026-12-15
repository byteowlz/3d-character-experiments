# A shared light field for face and room

**PROMISING** · notes only

Lighting a face and its environment independently made the portrait look pasted in.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Sol / Loft: ICT-FaceKit and WebGL lighting

![Sol and Loft on the same frame](../../../assets/studies/room.jpg)

*Sol and Loft on the same frame. The room pass changes the light on the face as well as the background.*

**Method.** Use a common window direction, diffuse exchange across 600 patches, a room probe and dynamic shadows. Compare the same expression before and after the room pass.

**Result.** Light and colour became more coherent, but an unwanted facial read remained. The subsequent study went back to geometry rather than adding more grading.

**Practical check.** Compare the face under a neutral key before evaluating the environment. Keep view-dependent eye and hair highlights dynamic.
