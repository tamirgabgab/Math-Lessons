import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import type { Step } from "../linalg/answers";

/** For the tests: the formulas of a solution that MathJax can't draw. */
export function broken({ steps, answer = "", question = "" }: { steps: readonly Step[]; answer?: string; question?: string }): string[] {
  const inside = (s = "") => mathFragments(parseParagraph(s));
  return [answer, ...inside(question), ...steps.flatMap((s) => [s.latex ?? "", ...inside(s.text), ...inside(s.why)])].filter((latex) => {
    if (!latex) return false;
    try { latexToSvg(latex, { fontSize: 20, color: "#000" }); return false; } catch { return true; }
  });
}
