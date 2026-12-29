import { type Field } from "./field";

/** LaTeX or keyboard text → text that the reader below understands. */
export function plainMath(source: string): string {
  let s = source.replace(/\\left|\\right|\\[,;:! ]|\\q?quad|~|\$/g, "").replace(/\\(?:cdot|times)(?![a-z])/g, "*").replace(/\\div(?![a-z])/g, "/").replace(/[−–]/g, "-").replace(/·|×/g, "*");
  s = s.replace(/\\[dt]frac/g, "\\frac").replace(/\\frac\s*(\d)\s*(\d)/g, "(($1)/($2))");
  const group = (from: number): [string, number] => {
    let i = from;
    while (s[i] === " ") i++;
    if (s[i] !== "{") return [s[i] ?? "", i + 1];
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === "{") depth++;
      else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
    }
    throw new Error("חסר סוגר מסולסל");
  };
  for (let at = s.indexOf("\\frac"); at >= 0; at = s.indexOf("\\frac")) {
    const [top, i] = group(at + 5);
    const [bottom, j] = group(i);
    s = `${s.slice(0, at)}((${top})/(${bottom}))${s.slice(j)}`;
  }
  return s.replace(/_\{\s*(\w+)\s*\}/g, "_$1").replace(/\^\{/g, "^(").replace(/\{/g, "(").replace(/\}/g, ")").trim();
}

const NAME = /^(?:[a-zA-Z](?:_\w)?|\\(?:alpha|beta|gamma|lambda|mu|theta))/;
/** The letters of an expression, in the order they appear. x1 and x_1 are the same letter. */
export function lettersOf(text: string): string[] {
  return [...new Set((text.replace(/([a-zA-Z])(\d)/g, "$1_$2").match(/\\[a-z]+|[a-zA-Z](?:_\w)?/g) ?? []))];
}

/** Reads +, −, ·, /, whole powers and brackets. A letter that isn't in `letters` is an error. */
export function readValue<T>(F: Field<T>, source: string, letters: Record<string, T> = {}): T {
  const s = plainMath(source).replace(/\s+/g, "").replace(/([a-zA-Z])(\d)/g, "$1_$2");
  let i = 0;
  const bad = () => new Error(`לא הצלחתי לקרוא את "${source.trim()}". אפשר לכתוב מספר, שבר כמו 3/4 או ביטוי כמו a+1`);
  const atom = (): T => {
    if (s[i] === "(") {
      i++;
      const v = sum();
      if (s[i++] !== ")") throw bad();
      return v;
    }
    const number = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (number) {
      i += number[0].length;
      const [whole, part = ""] = number[0].split(".");
      return F.mul(F.int(BigInt(whole + part)), F.inv(F.int(10n ** BigInt(part.length))));
    }
    const name = NAME.exec(s.slice(i))?.[0];
    if (!name) throw /√|\\sqrt/.test(s.slice(i, i + 5)) ? new Error("הכלי מחשב בשברים מדויקים, ולכן אי אפשר להכניס שורשים") : bad();
    i += name.length;
    if (Object.hasOwn(letters, name)) return letters[name];
    if (name === "i") {
      if (F.i !== undefined) return F.i;
      throw new Error("כדי לחשב עם i צריך לבחור במרוכבים");
    }
    throw new Error(`האות ${name} לא מתאימה כאן`);
  };
  const power = (): T => {
    let v = atom();
    while (s[i] === "^") {
      i++;
      // a bracket that closes something else isn't part of the power: (1-x^2)
      const m = /^\((-?\d+)\)/.exec(s.slice(i)) ?? /^(-?\d+)/.exec(s.slice(i));
      if (!m || Math.abs(Number(m[1])) > 30) throw new Error("החזקה צריכה להיות מספר שלם קטן");
      i += m[0].length;
      const base = m[1].startsWith("-") ? F.inv(v) : v;
      v = F.one;
      for (let k = Math.abs(Number(m[1])); k > 0; k--) v = F.mul(v, base);
    }
    return v;
  };
  const signed = (): T => {
    if (s[i] === "-") return i++, F.neg(signed());
    if (s[i] === "+") return i++, signed();
    return power();
  };
  const product = (): T => {
    let v = signed();
    for (;;) {
      if (s[i] === "*") i++, (v = F.mul(v, signed()));
      else if (s[i] === "/") i++, (v = F.mul(v, F.inv(signed())));
      else if (i < s.length && /[\d(a-zA-Z\\√]/.test(s[i])) v = F.mul(v, power());
      else return v;
    }
  };
  const sum = (): T => {
    let v = product();
    for (;;) {
      if (s[i] === "+") i++, (v = F.add(v, product()));
      else if (s[i] === "-") i++, (v = F.add(v, F.neg(product())));
      else return v;
    }
  };
  if (!s) return F.zero;
  const v = sum();
  if (i < s.length) throw bad();
  return v;
}

const SPLIT_ROWS = /\\\\(?:\[[^\]]*\])?|\n|;/;
const ENV = /\\begin\{(array|[pbvVB]?matrix|smallmatrix)\}(?:\{([^}]*)\})?([\s\S]*?)\\end\{\1\}/g;

export interface Grid {
  cells: string[][];
  /** The last column is the right-hand side. */
  bar: boolean;
}
const even = (rows: string[][]) => {
  const n = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array<string>(n - r.length).fill("0")]);
};
/** Every matrix in a piece of LaTeX. */
export function gridsIn(latex: string): Grid[] {
  return [...latex.matchAll(ENV)].flatMap(([, , columns, body]) => {
    if (/=/.test(body)) return [];
    const rows = body.replace(/\\hline/g, "").split(/\\\\(?:\[[^\]]*\])?/).filter((r) => r.trim()).map((r) => r.split("&").map((c) => plainMath(c)));
    return rows.length ? [{ cells: even(rows), bar: /\|/.test(columns ?? "") }] : [];
  });
}
/** Pasted text: rows on lines, numbers apart by tabs, commas or spaces. */
export function gridFromText(text: string): Grid | null {
  const found = gridsIn(text)[0];
  if (found) return found;
  const lines = text.trim().split(/\n|;/).filter((l) => l.trim());
  const rows = lines.map((l) => l.replace(/[()[\]{}]/g, " ").replace(/\|/g, " ").trim().split(/\t|\s*,\s*|\s+/));
  return rows.length > 1 || (rows[0]?.length ?? 0) > 1 ? { cells: even(rows), bar: /\|/.test(text) } : null;
}

/** The equations in LaTeX (cases, array, lines) or in text, one in a line. */
export function equationsIn(source: string): string[] {
  return source.replace(/\\(?:begin|end)\{[^}]*\}(?:\{[lcr|]*\})?/g, "\n").replace(/&/g, "").replace(/\\left\s*\\\{|\\right\s*\./g, "").split(SPLIT_ROWS).map((l) => plainMath(l)).filter(Boolean);
}

const rank = (name: string) => { const k = "xyzwuvt".indexOf(name[0]); return k < 0 ? 99 : k; };
/** The unknowns, in the usual order. Other letters are parameters. */
export function unknownsOf(texts: readonly string[]): string[] {
  const all = [...new Set(texts.flatMap(lettersOf))];
  const numbered = all.filter((n) => /^x_\d$/.test(n));
  if (numbered.length) return Array.from({ length: Math.max(...numbered.map((n) => Number(n[2]))) }, (_, i) => `x_${i + 1}`);
  return all.filter((n) => /^[xyzwuvt]$/.test(n)).sort((a, b) => rank(a) - rank(b));
}

/** Coefficients of a linear expression in the unknowns, and its constant at the end. */
export function linearForm<T>(F: Field<T>, source: string, unknowns: readonly string[], letters: Record<string, T> = {}): T[] {
  const at = (point: readonly T[]) => readValue(F, source, { ...letters, ...Object.fromEntries(unknowns.map((n, i) => [n, point[i]])) });
  const constant = at(unknowns.map(() => F.zero));
  const minus = F.neg(constant);
  const unit = (k: number, size: bigint) => unknowns.map((_, i) => (i === k ? F.int(size) : F.zero));
  const out = unknowns.map((_, k) => F.add(at(unit(k, 1n)), minus));
  // a point where products and squares would show
  const check = unknowns.map((_, i) => F.int(BigInt(2 + 3 * i)));
  const wanted = out.reduce((s, c, i) => F.add(s, F.mul(c, check[i])), constant);
  const doubled = unknowns.every((_, k) => F.isZero(F.add(F.add(at(unit(k, 3n)), minus), F.neg(F.mul(F.int(3n), out[k])))));
  if (!doubled || !F.isZero(F.add(at(check), F.neg(wanted)))) throw new Error(`הביטוי ${source} לא לינארי`);
  return [...out, constant];
}
