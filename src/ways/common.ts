import type { Step } from "../linalg/answers";

/** Another way to the same answer, shown beside the solution of a tool by the button "דרך אחרת". */
export interface Way {
  title: string;
  steps: Step[];
  /** Compared with the answer of the first way, and measured with numbers. */
  verified: boolean;
  /** Which way is shorter in this exercise, and why. */
  compare: string;
}

/**
 * The ways that work here. A way that fails, or that doesn't reach the same answer, isn't offered: the solution of the
 * tool itself is on the screen anyway.
 */
export function working(list: readonly (() => Way | null)[]): Way[] {
  return list.flatMap((find) => {
    try {
      const way = find();
      return way?.verified && way.steps.length ? [way] : [];
    } catch {
      return [];
    }
  });
}

const plain = (s: string | undefined) => (s ?? "").replace(/\\[a-z]+|[\s{}$]/g, "");
/** Lines that are really written, so that two ways can be compared. */
export const lengthOf = (steps: readonly Step[]) => steps.reduce((n, s) => n + (!s.latex ? 0 : s.latex.startsWith("\\begin{aligned}") ? s.latex.split("\\\\").length : 1), 0);
/** Two solutions with the same lines are one way. */
export const sameWay = (a: readonly Step[], b: readonly Step[]) => a.filter((s) => s.latex).map((s) => plain(s.latex)).join("|") === b.filter((s) => s.latex).map((s) => plain(s.latex)).join("|");
