import type { Step } from "../../linalg/answers";

/** Where a formula comes from: the lines that lead to it, the last one being the formula itself. */
export type Origins = Record<string, Step[]>;

/** A line is what is done and then what is written: [why, LaTeX]. */
export const lines = (...rows: [why: string, latex: string][]): Step[] => rows.map(([why, latex]) => ({ why, latex }));

export const r = String.raw;
