// Input contract only. Supply your own audio analysis, or drive by a timed track.
export const VISEMES = ["sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U"] as const;
export type Viseme = (typeof VISEMES)[number];
export type VisemeWeights = Record<Viseme, number>;
export type AudioFrame = { level: number; bands: number[]; visemes: VisemeWeights; speaking: boolean };
export function emptyVisemes(): VisemeWeights { return Object.fromEntries(VISEMES.map((v) => [v, v === "sil" ? 1 : 0])) as VisemeWeights; }
export type AudioFollower = { frameAt(time: number): AudioFrame };
