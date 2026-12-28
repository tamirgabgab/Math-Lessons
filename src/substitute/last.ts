/** The last integral or limit of a line, with everything before it: "I=", or "\int x^2e^xdx=x^2e^x-2". null when it isn't the end of the line. */
export function lastOf(latex: string, sign: "\\int" | "\\lim"): { head: string; own: string } | null {
  // \limits isn't a limit
  const at = [...latex.matchAll(/\\(?:int|lim)(?![a-zA-Z])/g)].filter((m) => m[0] === sign).pop()?.index;
  if (at === undefined) return null;
  const [head, own] = [latex.slice(0, at).trim(), latex.slice(at)];
  const count = (re: RegExp) => (head.match(re) ?? []).length;
  // inside a fraction or parentheses it isn't alone
  if (count(/(?<!\\)\{/g) !== count(/(?<!\\)\}/g) || count(/\\left(?![a-z])/g) !== count(/\\right(?![a-z])/g) || count(/\(/g) !== count(/\)/g)) return null;
  return { head, own };
}
/** f(2x) isn't a product. */
export const GENERAL = /(?<![\\a-zA-Z])[fghFGH]'*\s*(?:\\left\s*)?\(/;
/** The last such sign that isn't inside brackets: the = of |_{x=0}^{x=1} doesn't count. -1 when there is none. */
export function lastTop(text: string, sign: RegExp): number {
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (/[})\]]/.test(text[i])) depth++;
    else if (/[{([]/.test(text[i])) depth--;
    else if (!depth && sign.test(text[i])) return i;
  }
  return -1;
}
/** The first one, in the same way. */
export function firstTop(text: string, sign: RegExp): number {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (/[{([]/.test(text[i])) depth++;
    else if (/[})\]]/.test(text[i])) depth--;
    else if (!depth && sign.test(text[i])) return i;
  }
  return -1;
}
export const lastEqual = (text: string) => lastTop(text, /=/);
/** What is written before the integral in the next line: "∫x²eˣdx=x²eˣ-2" becomes "=x²eˣ-2", and a short left side such as I= stays. */
export function continued(head: string): string {
  const at = lastEqual(head);
  return /\\int|=/.test(head.slice(0, Math.max(at, 0))) ? head.slice(at) : head;
}
