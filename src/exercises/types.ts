import type { TopicId } from "../library/types";

export type Level = 1 | 2 | 3;
export const LEVELS: Record<Level, string> = { 1: "קל", 2: "בינוני", 3: "קשה" };

/** Who an exercise is for: a topic can be in the program of both, and its exercise beyond the program of 4 units. */
export type Units = "both" | "u5" | "u4";

export interface Exercise {
  /** `topic/slug`. Kept as it is: links to exercises use it. */
  id: string;
  topic: TopicId;
  level: Level;
  units: Units;
  /** Paragraph source: Hebrew text with $…$. */
  question: string;
  /** The full solution, a line for each step. The last one is the answer. */
  solution: string[];
}

type Draft = Omit<Exercise, "id" | "topic"> & { slug: string };
const make = (level: Level) => (slug: string, question: string, solution: string[], units: Units = "both"): Draft => ({ slug, level, units, question: question.trim(), solution });
export const easy = make(1);
export const medium = make(2);
export const hard = make(3);
export const r = String.raw;

/** The exercises of a topic, from easy to hard. */
export const about = (topic: TopicId, drafts: Draft[]): Exercise[] => drafts.map(({ slug, ...d }) => ({ id: `${topic}/${slug}`, topic, ...d }));
