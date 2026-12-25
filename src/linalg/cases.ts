import { evaluate, fractions, inQuotient, letterOf, polyGcd, polyDivide, Q, Qi, quotient, realRoots, rootsOf, Split, Zp, type Field, type Frac, type Poly, type Rat } from "./field";
import { equal, rref, type Matrix } from "./matrix";
import { lettersOf, plainMath, readValue } from "./read";

export type Numbers = "R" | "C" | `Z${number}`;

/* The field is chosen by the teacher at run time, so from here on its elements are opaque. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type El = any;

/** One value of the parameter (or all the other values), with the numbers to calculate with. */
export interface Case {
  id: string;
  /** LaTeX such as a = 1, or a \ne 1,\ a \ne -2. "" without a parameter. */
  label: string;
  F: Field<El>;
  /** What was typed, as a number of this case. */
  value: (x: El) => El;
  general: boolean;
}

/** Everything that was typed, in one field: with a parameter these are expressions, and a case turns them into numbers. */
export interface Setting {
  base: Field<El>;
  /** The field of what is typed. */
  F: Field<El>;
  letter: string | null;
  real: boolean;
  read: (text: string) => El;
  letters: Record<string, El>;
}

export function fieldOf(numbers: Numbers): Field<El> {
  return numbers === "R" ? Q : numbers === "C" ? Qi : Zp(Number(numbers.slice(1)));
}
/** `known`: letters that have another meaning, such as the unknowns of a system. */
export function setting(numbers: Numbers, texts: readonly string[], known: readonly string[] = []): Setting {
  const base = fieldOf(numbers);
  const names = [...new Set(texts.flatMap((t) => lettersOf(plainMath(t))))].filter((n) => !known.includes(n) && !(n === "i" && base.i !== undefined));
  if (!base.i && names.includes("i")) throw new Error("כדי לחשב עם i צריך לבחור במרוכבים");
  if (names.length > 1) throw new Error(`יש כאן כמה פרמטרים (${names.join(", ")}). הכלי מתאים לפרמטר אחד, אז צריך להציב מספרים בשאר`);
  const letter = names[0] ?? null;
  if (letter && base.size) throw new Error("פרמטר אפשרי רק בממשיים ובמרוכבים. ב-ℤp אפשר להציב כל ערך בתורו");
  const F: Field<El> = letter ? fractions(base, letter) : base;
  const letters: Record<string, El> = letter ? { [letter]: letterOf(base) } : {};
  return { base, F, letter, real: numbers === "R", letters, read: (text) => readValue(F, text, letters) };
}

/** The values where p is 0: written out when they are in the field, and otherwise as a condition. */
function conditions({ base, letter, real }: Setting, p: Poly<El>): Case[] {
  const { roots, rest } = rootsOf(base, p);
  const out = roots.map((x): Case => ({ id: `${letter}=${base.tex(x)}`, label: `${letter} = ${base.tex(x)}`, F: base, value: (e: Frac<El>) => over(base, e, x), general: false }));
  if (rest.length > 1) {
    const near = real ? realRoots(rest as Poly<Rat>) : [];
    if (!real || near.length) {
      const text = `${fractions(base, letter!).tex({ n: rest, d: [base.one] })} = 0`;
      const root = real && rest.length === 3 ? squareRoots(rest as Poly<Rat>, letter!) : null;
      const label = root ?? (near.length ? `${text}\\ \\left(${letter} \\approx ${near.map((x) => Number(x.toFixed(3))).join(",\\ ")}\\right)` : text);
      out.push({ id: text, label, F: quotient(base, rest, letter!), value: inQuotient(base, rest, letter!), general: false });
    }
  }
  return out;
}
function over(F: Field<El>, e: Frac<El>, x: El): El {
  const d = evaluate(F, e.d, x);
  if (F.isZero(d)) throw new Undefined();
  return F.mul(evaluate(F, e.n, x), F.inv(d));
}
/** What was typed has no value here, such as 1/a when a = 0. */
class Undefined extends Error {}

/** x² + bx + c = 0 → a = (−b ± √D)/2, in its simplest form. */
function squareRoots([c, b]: Poly<Rat>, letter: string): string {
  // over the common denominator m: x = (p ± √q)/m, and then k² goes out of the root
  const m = 2n * b.d * c.d;
  const p = -b.n * c.d;
  let q = (b.n * c.d) ** 2n - 4n * c.n * b.d * b.d * c.d;
  let k = 1n;
  for (let s = 2n; s * s <= q && s < 2000n; s++) while (q % (s * s) === 0n) [q, k] = [q / (s * s), k * s];
  let g = [p, k, m].reduce((x, y) => { [x, y] = [x < 0n ? -x : x, y < 0n ? -y : y]; while (y) [x, y] = [y, x % y]; return x; });
  g ||= 1n;
  const [P, K, M] = [p / g, k / g, m / g];
  const root = `${K === 1n ? "" : K}\\sqrt{${q}}`;
  const top = `${P ? P : ""}\\pm ${root}`;
  return `${letter} = ${M === 1n ? top : `\\frac{${top}}{${M}}`}`;
}

/** Splits a condition when it turns out that its roots behave differently. */
function settle<R>(s: Setting, p: Poly<El>, run: (c: Case) => R): { case: Case; result: R }[] {
  return conditions(s, p).flatMap((c) => {
    try {
      return [{ case: c, result: run(c) }];
    } catch (e) {
      if (!(e instanceof Split)) throw e;
      const factor = e.factor as Poly<El>;
      const { rest } = rootsOf(s.base, p);
      return [factor, polyDivide(s.base, rest, factor)[0]].flatMap((q) => settle(s, q, run));
    }
  });
}

export interface Cases {
  /** The general case first. Without a parameter it is the only one. */
  list: Case[];
  /** Values where what was typed isn't defined. */
  outside: Case[];
}

/** The values of the parameter where the canonical form of one of the matrices isn't the general one with a number put in it. */
export function casesOf(s: Setting, cores: readonly Matrix<El>[]): Cases {
  const { F, base, letter } = s;
  const general = (label: string): Case => ({ id: "general", label, F, value: (x) => x, general: true });
  if (!letter) return { list: [general("")], outside: [] };

  const suspects: Poly<El>[] = [];
  const undefinedAt: Poly<El>[] = [];
  const collect = (into: Poly<El>[], p: Poly<El>) => p.length > 1 && into.push(p);
  for (const M of cores) for (const x of M.flat() as Frac<El>[]) collect(undefinedAt, x.d);
  const forms = cores.map((M) => rref(F, M, (p: Frac<El>) => { collect(suspects, p.n); collect(suspects, p.d); }).R);

  /** All the different roots of a list of polynomials as one polynomial, so that no value is found twice. */
  const product = (list: readonly Poly<El>[]) => list.reduce<Poly<El>>((all, p) => {
    const g = polyGcd(base, all, p);
    const fresh = polyDivide(base, p, g)[0];
    return fresh.length > 1 ? fractions(base, letter).mul({ n: all, d: [base.one] }, { n: fresh, d: [base.one] }).n : all;
  }, [base.one]);

  const bad = product(undefinedAt);
  const outside = bad.length > 1 ? conditions(s, bad) : [];
  const checked = settle(s, product(suspects), (c) => {
    let numbers: Matrix<El>[];
    try {
      numbers = cores.map((M) => M.map((r) => r.map(c.value)));
    } catch (e) {
      if (e instanceof Split) throw e;
      return null; // not defined here
    }
    const real = numbers.map((M) => rref(c.F, M).R);
    try {
      return forms.some((R, i) => !equal(c.F, R.map((r) => r.map(c.value)), real[i]));
    } catch (e) {
      if (e instanceof Split) throw e;
      return true; // the general answer has a zero in a denominator
    }
  });
  const special = checked.filter((x) => x.result).map((x) => x.case).sort((a, b) => Number(a.id.includes(" = 0")) - Number(b.id.includes(" = 0")) || a.id.length - b.id.length || a.id.localeCompare(b.id));
  const not = [...special, ...outside].map((c) => c.label.replace(" = ", " \\ne "));
  return { list: [general(not.join(",\\ ")), ...special], outside };
}

/** The values where an expression is 0, as LaTeX. */
export const zerosOf = (s: Setting, x: El): string[] => (s.letter && (x as Frac<El>).n.length > 1 ? conditions(s, (x as Frac<El>).n).map((c) => c.label) : []);
