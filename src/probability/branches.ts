import { formatFraction, formatProb, frac, multiplyAll, parseProb, sumAll, toNumber, type Fraction, type ProbValue } from "./fraction";

/** A probability from the branches of a tree that were clicked. Pure. */

/** What a branch of the drawing keeps: its place in the tree ("0.1"), the event at its end, and its probability as it was typed. */
export interface Branch { path: string; label: string; prob: string }

const inside = (path: string, of: string) => path === of || path.startsWith(`${of}.`);
/** The branches from the root to this one. */
const upTo = (path: string) => path.split(".").map((_, i, all) => all.slice(0, i + 1).join("."));
/** Every branch that is on one of the paths. */
export const onPaths = (picked: readonly string[]) => new Set(picked.flatMap(upTo));
/** With a condition, only what is inside it can be asked about. */
export const canPick = (path: string, given: readonly string[] | null) => !given || given.some((g) => inside(path, g));

/** One more path, or one less. A branch contains everything after it, so the two are never counted together. */
export function toggled(branches: readonly Branch[], picked: readonly string[], path: string): string[] {
  const next = new Set(picked.includes(path) ? picked.filter((p) => p !== path) : [...picked.filter((p) => !inside(p, path) && !inside(path, p)), path]);
  return branches.map((b) => b.path).filter((p) => next.has(p));
}

/** Ā, in one sign or in two. */
const COMPLEMENT = /^[A-Za-z][\u0304\u0305]$/;
const HEBREW = /[\u0590-\u05FF]/;
const BELOW = /^(.+?)([₀-₉]+)$/;
/** A word, or a name with signs that LaTeX would take for its own. */
export const wordTex = (s: string): string => {
  const low = BELOW.exec(s);
  return low ? `${wordTex(low[1])}_{${[...low[2]].map((c) => "₀₁₂₃₄₅₆₇₈₉".indexOf(c)).join("")}}` : bareTex(s);
};
const bareTex = (s: string) => (COMPLEMENT.test(s.normalize("NFD")) ? `\\overline{${s.normalize("NFD")[0]}}` : HEBREW.test(s) || /[a-z]{2,}|[\s%&#${}\\]/i.test(s) ? s.split(/([%&#])/).map((x, i) => (i % 2 ? `\\${x}` : x && `\\text{${x.replace(/[${}\\]/g, "\\$&")}}`)).join("") : s);
/** p/3 and (1-p)/2 are fractions. 1-p/2 isn't one. */
const FRACTION = /^(?:\(([^()]+)\)|([\d.]*[a-z]?))\/(?:\(([^()]+)\)|([\d.]+|[a-z]))$/i;
export const valueTex = (typed: string) => { const text = typed.replace(/\s*([-+*/()])\s*/g, "$1"); const f = FRACTION.exec(text); return f ? `\\frac{${f[1] ?? f[2]}}{${f[3] ?? f[4]}}` : wordTex(text); };
/** 0.3333 of a third isn't the number itself. */
export const equal = (a: Fraction, text: string) => (text.includes("/") || Math.abs(toNumber(a) - Number(text)) < 1e-12 ? "=" : "\\approx ");

/** 8/15 has no short decimal form, so it stays a fraction. */
export const exactly = (v: Fraction, style: "fraction" | "decimal") => { const text = formatFraction(v, style); return equal(v, text) === "=" ? text : formatFraction(v, "fraction"); };

export const eventsTex = (list: readonly string[]) => list.map(wordTex).join(list.some((l) => HEBREW.test(l)) || new Set(list).size < list.length ? ",\\ " : "\\cap ");

/** P(A∩B)+P(A'∩B)=0.3·0.6+0.7·0.2=0.32, and with a condition the quotient of two such sums. Throws a message for the teacher. */
export function branchesTex(branches: readonly Branch[], picked: readonly string[], given: readonly string[] | null): string {
  const at = new Map(branches.map((b) => [b.path, b]));
  const chain = (path: string) => upTo(path).map((p) => at.get(p)!);
  /** B, when these are all the branches that end with it. */
  const whole = (paths: readonly string[]) => {
    const { label } = at.get(paths[0])!;
    const depth = paths[0].split(".").length;
    const same = branches.filter((b) => b.label === label);
    return paths.length > 1 && same.length === paths.length && same.every((b) => paths.includes(b.path) && b.path.split(".").length === depth) ? label : null;
  };
  const sum = (paths: readonly string[]) => {
    const products = paths.map((path) => {
      const values = chain(path).map((b) => {
        const value = parseProb(b.prob);
        if (value.kind === "empty") throw new Error(`לענף ${b.label} אין הסתברות. כותבים אותה בכפתור "ערוך ציור".`);
        return value;
      });
      const factor = (v: ProbValue) => { const tex = valueTex(formatProb(v)); return values.length > 1 && /[+\-−]/.test(formatProb(v)) && !tex.startsWith("\\frac") ? `\\left(${tex}\\right)` : tex; };
      return { tex: values.map(factor).join("\\cdot "), value: multiplyAll(values) };
    });
    const total = sumAll(products.map((p) => p.value));
    return { tex: products.map((p) => p.tex).join("+"), total: total?.kind === "number" ? total : null };
  };
  const name = (paths: readonly string[]) => { const all = whole(paths); return all !== null ? wordTex(all) : paths.length === 1 ? eventsTex(chain(paths[0]).map((b) => b.label)) : null; };

  const top = sum(picked);
  if (!given) {
    const one = name(picked);
    const names = one !== null ? `P(${one})` : picked.length === 2 ? picked.map((p) => `P(${name([p])})`).join("+") : "P";
    const text = top.total && formatFraction(top.total.value, top.total.style);
    return `${names}=${top.tex}${text && valueTex(text) !== top.tex ? `${equal(top.total!.value, text)}${valueTex(text)}` : ""}`;
  }
  const bottom = sum(given);
  const of = name(given);
  // what is left of the path after the condition
  const labels = picked.length === 1 ? chain(picked[0]).filter((b) => (given.length === 1 ? !inside(given[0], b.path) : b.label !== whole(given))).map((b) => b.label) : [];
  const asked = labels.length ? eventsTex(labels) : picked.length > 1 ? name(picked) : null;
  const names = of !== null && asked ? `P(${asked}\\mid ${of})` : "P";
  const start = `${names}=\\frac{${top.tex}}{${bottom.tex}}`;
  if (!top.total || !bottom.total) return start;
  const [a, b] = [top.total.value, bottom.total.value];
  if (!b.n) throw new Error("ההסתברות של התנאי היא 0, ולכן אי אפשר לחלק בה.");
  const style = top.total.style === "fraction" && bottom.total.style === "fraction" ? "fraction" : "decimal";
  const [x, y] = [a, b].map((v) => formatFraction(v, style));
  const value = frac(a.n * b.d, a.d * b.n);
  const text = formatFraction(value, style);
  const middle = `\\frac{${x}}{${y}}`;
  const exact = equal(a, x) === "=" && equal(b, y) === "=";
  return `${start}${start.endsWith(middle) ? "" : `${exact ? "=" : "\\approx "}${middle}`}${equal(value, text)}${valueTex(text)}`;
}
