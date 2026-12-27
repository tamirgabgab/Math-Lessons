import { greekChar, readLetter } from "./replaceLetter";

/** A short name that is typed in a field, such as T1, m1g, α or R_2: the way it's drawn as plain text, and its LaTeX. Pure. */

const LOW = "₀₁₂₃₄₅₆₇₈₉";
const greek = (name: string) => name.trim().replace(/\\?([a-zA-Z]{2,})/g, (all, word: string) => greekChar(word) ?? all);
/** "T1" with a small 1, and "mu" as μ. */
export const plainName = (name: string) => greek(name).replace(/(?<=\p{L})_?(\d+)/gu, (_, d: string) => [...d].map((x) => LOW[Number(x)]).join(""));

export function latexName(name: string): string {
  const s = greek(name).replace(/[₀-₉]/g, (c) => String(LOW.indexOf(c)));
  if (/[\u0590-\u05FF]/.test(s)) return `\\text{${s}}`;
  // T1 and T_1 are the same, and in f_s1 all of "s1" is below
  const low = s.replace(/_(\d+|\p{L}[\p{L}\d]*)|(?<=\p{L})(\d+)/gu, (_, below, digits) => `_{${below ?? digits}}`).replace(/\}_\{/g, ",");
  return low.replace(/[\u0370-\u03FF](?=(.?))/gu, (c, next: string) => `${readLetter(c) ?? c}${/[a-zA-Z]/.test(next) ? " " : ""}`);
}
