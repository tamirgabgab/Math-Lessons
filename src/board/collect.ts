import { latexName } from "../math/names";
import { ladder, readParts, rowAt, type PartKind, type Range } from "../math/parts";

/** What a click on the board gives to the equation that is being written. Pure. */

/** The term that holds this part: of x² + 3x = 5 a click on the 3 gives 3x. On a + it's the whole side, and on the = the whole line. */
export function termAt(latex: string, path: readonly number[]): Range | null {
  const root = readParts(latex);
  const all = ladder(root, path);
  const has = (r: Range, ...kinds: PartKind[]) => rowAt(root, r.path).slice(r.from, r.to).some((p) => kinds.includes(p.kind));
  // in a system each line is an equation of its own
  const line = all.find((r) => rowAt(root, r.path).some((p) => p.kind === "relation"))?.path ?? [];
  const mine = all.filter((r) => r.path.join() === line.join());
  return mine.filter((r) => !has(r, "sign", "relation", "comma")).at(-1) ?? mine.filter((r) => !has(r, "relation", "comma")).at(-1) ?? mine.at(-1) ?? null;
}

/** A size or a name that is written on a drawing, as LaTeX. null for a text in words. */
export function texOfText(text: string): string | null {
  const t = text.trim();
  if (!t || t.length > 24 || /[\u0590-\u05FF\n]/.test(t)) return null;
  return latexName(t.replace(/(?<![a-zA-Z\\])(sin|cos|tan|cot|ln|log)(?![a-zA-Z])\s*/g, "\\$1 "))
    .replace(/[%#&$]/g, (c) => `\\${c}`)
    .replace(/√\(([^()]*)\)|√(\d+|\p{L})/gu, (_, sum, one) => `\\sqrt{${sum ?? one}}`)
    .replace(/[²³]/g, (c) => `^{${c === "²" ? 2 : 3}}`)
    .replace(/°/g, "^{\\circ}");
}
