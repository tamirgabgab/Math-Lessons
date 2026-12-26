import type { Step } from "../linalg/answers";
import { blockLetters, blockNames, meaningOf } from "../meaning/letters";
import { lettersOf, readFormula, valueOf, type Chain, type Node } from "./formula";
import { isNone, NONE, parseUnit, power, same, times, unitLatex, unitOf, type Dim } from "./units";

/** Does a formula of physics make sense by its units? Both sides have to measure the same thing, and so does everything that is added. */
export type Field = "me" | "em";
/** A unit for each letter, as it's typed: m/s^2. */
export type Units = Record<string, string>;

/** ok: everything agrees. wrong: it can't be right. unclear: numbers were put in, so there is nothing to compare. */
export type Verdict = "ok" | "wrong" | "unclear";
export interface Checked {
  verdict: Verdict;
  /** What is wrong or unclear, in words. */
  why?: string;
  steps: Step[];
}

class Clash extends Error {}
class Unclear extends Error {}

/** Zero is zero in any unit. */
const ANY = "any";
type Found = Dim | typeof ANY;
const tex = (d: Dim) => (isNone(d) ? "1" : unitLatex(unitOf(d)));
const said = (d: Dim) => (isNone(d) ? "מספר בלי יחידה" : `$${tex(d)}$`);

const constant = (n: Node): number | null => {
  try { const v = valueOf(n, {}); return Number.isFinite(v) ? v : null; } catch { return null; }
};
const isNumber = (n: Node) => constant(n) !== null;

/** What the node measures. Throws when things that can't be added are added. */
function measure(n: Node, unit: (name: string) => Dim): Found {
  const of = (x: Node) => measure(x, unit);
  const plain = (x: Node, where: string): void => {
    const d = of(x);
    if (d !== ANY && !isNone(d)) throw new Clash(`${where} צריך להיות מספר בלי יחידה, ויצא שם ${said(d)}`);
  };
  switch (n.t) {
    case "num": return n.v === 0 ? ANY : NONE;
    case "letter": return unit(n.name);
    case "unit": {
      const d = parseUnit(n.text);
      if (!d) throw new Unclear(`אי אפשר לקרוא את היחידה $\\mathrm{${n.text.replace(/[^\w\\{}^/·* ]/g, "")}}$`);
      return d;
    }
    case "small": return of(n.a);
    case "over": return of(n.body);
    case "sum": {
      let first: { d: Dim; latex: string } | null = null;
      for (const term of n.terms) {
        const d = of(term.node);
        if (d === ANY) continue;
        if (first && !same(first.d, d)) {
          const bare = [first.d, d].some(isNone) && n.terms.some((x) => isNumber(x.node));
          if (bare) throw new Unclear(`ב-$${n.terms.map((x, i) => (i || x.sign !== "+" ? x.sign : "") + x.latex).join("")}$ יש מספר בלי יחידה ליד גודל עם יחידה. כנראה הוצבו מספרים, והבדיקה מתאימה לנוסחה עם אותיות`);
          throw new Clash(`אי אפשר לחבר או לחסר: $${first.latex}$ נמדד ב-${said(first.d)}, ו-$${term.latex}$ נמדד ב-${said(d)}`);
        }
        first ??= { d, latex: term.latex };
      }
      return first?.d ?? ANY;
    }
    case "mul": {
      let out: Dim = NONE;
      for (const f of n.factors) { const d = of(f); if (d === ANY) return ANY; out = times(out, d); }
      return out;
    }
    case "div": {
      const [a, b] = [of(n.a), of(n.b)];
      return a === ANY || b === ANY ? ANY : times(a, b, -1);
    }
    case "pow": {
      plain(n.exp, "המעריך");
      const base = of(n.base);
      if (base === ANY || isNone(base)) return base;
      const p = constant(n.exp);
      if (p === null) throw new Clash(`בסיס של חזקה עם אות במעריך צריך להיות מספר בלי יחידה, ויצא ${said(base)}`);
      return power(base, p);
    }
    case "call": {
      if (n.fn === "abs") return of(n.args[0]);
      for (const a of n.args) plain(a, /ln|log|lg/.test(n.fn) ? "מה שבתוך הלוגריתם" : n.fn === "exp" ? "המעריך" : "מה שבתוך הפונקציה הטריגונומטרית");
      return NONE;
    }
  }
}

/** The units in the place of the letters: \frac{m}{s^2}\cdot s. Numbers without a unit are left out. */
function placed(n: Node, unit: (name: string) => Dim): string {
  const go = (x: Node): string => placed(x, unit);
  const inside = (x: Node) => { const s = go(x); return /\\cdot|\+|\\frac|\^/.test(s) ? `\\left(${s}\\right)` : s; };
  switch (n.t) {
    case "num": case "call": return n.t === "call" && n.fn === "abs" ? go(n.args[0]) : "";
    case "letter": { const d = unit(n.name); return isNone(d) ? "" : tex(d); }
    case "unit": return unitLatex(n.text);
    case "small": return go(n.a);
    case "over": return go(n.body);
    case "sum": return n.terms.map((x) => go(x.node)).find(Boolean) ?? "";
    case "mul": return n.factors.map(go).filter(Boolean).join("\\cdot ");
    case "div": { const [a, b] = [go(n.a), go(n.b)]; return b ? `\\frac{${a || "1"}}{${b}}` : a; }
    case "pow": {
      const [base, p] = [inside(n.base), constant(n.exp)];
      if (!base) return "";
      return p === 0.5 ? `\\sqrt{${go(n.base)}}` : `${base}^{${p === null ? "" : Number(p.toFixed(3))}}`;
    }
  }
}

const RELATED = new Set(["=", "<", ">", "\\le", "\\leq", "\\ge", "\\geq", "\\approx", "\\simeq", "\\equiv", "\\ne", "\\neq", "\\ll", "\\gg", "\\lt", "\\gt"]);

/** Every letter with a typed unit; an unknown one makes the answer unclear. */
export function checkUnits(chains: readonly Chain[], units: Units): Checked {
  const steps: Step[] = [];
  const unit = (name: string): Dim => {
    const d = units[name] ? parseUnit(units[name]) : null;
    if (!d) throw new Unclear(`חסרה יחידה לאות $${name}$`);
    return d;
  };
  let compared = 0;
  let verdict: Verdict = "ok";
  let why: string | undefined;
  const stop = (e: unknown): boolean => {
    if (!(e instanceof Clash) && !(e instanceof Unclear)) throw e;
    // a mistake that was found is worth more than something that can't be read
    if (verdict !== "wrong") { verdict = e instanceof Clash ? "wrong" : "unclear"; why = e.message; }
    return true;
  };
  for (const c of chains) {
    let before: { d: Dim; latex: string } | null = null;
    c.sides.forEach((s, i) => {
      try {
        const d = measure(s.node, unit);
        const parts = s.node.t === "sum" && s.node.terms.length > 1 ? s.node.terms.map((x) => ({ node: x.node, latex: x.latex })) : [s];
        for (const p of parts) {
          const m = measure(p.node, unit);
          if (m === ANY || p.node.t === "num") continue;
          const [long, short] = [placed(p.node, unit) || "1", tex(m)];
          steps.push({ latex: `\\left[${p.latex}\\right]=${long === short ? "" : `${long}=`}${short}` });
        }
        if (d === ANY) return;
        if (before && RELATED.has(c.signs[i - 1])) {
          compared++;
          if (!same(before.d, d)) {
            if ([before.d, d].some(isNone) && [c.sides[i - 1], s].some((x) => isNumber(x.node))) throw new Unclear("בצד אחד יש רק מספר בלי יחידה. כנראה הוצבו מספרים, והבדיקה מתאימה לנוסחה עם אותיות");
            throw new Clash(`שני הצדדים לא נמדדים באותו דבר: $${before.latex}$ נמדד ב-${said(before.d)}, ו-$${s.latex}$ נמדד ב-${said(d)}`);
          }
        }
        before = { d, latex: s.latex };
      } catch (e) {
        stop(e);
      }
    });
  }
  if (verdict === "ok" && !compared && !chains.some((c) => c.signs.length)) {
    const only = chains[0]?.sides[0];
    return { verdict: only ? "ok" : "unclear", why: only ? "אין כאן סימן שוויון, ולכן אין צדדים להשוות. כל מה שמחברים מתאים" : "אין מה לבדוק", steps };
  }
  return { verdict, why, steps };
}

export interface LetterUnit { name: string; unit: string; text: string }

/** Every meaning that a letter has in the subject, the most common first. */
export function optionsFor(field: Field, name: string): LetterUnit[] {
  const out: LetterUnit[] = [];
  const add = (m: { text: string; unit?: string } | null) => {
    if (m?.unit && !out.some((o) => o.unit === m.unit)) out.push({ name, unit: m.unit, text: m.text });
  };
  add(meaningOf(field, name));
  for (const b of blockNames()) if (b === field || b.startsWith(`${field}.`)) add(blockLetters(b).get(name) ?? null);
  const base = /^([^_']+)[_']/.exec(name)?.[1];
  if (!out.length && base) for (const o of optionsFor(field, base)) add(o);
  if (!out.length && name.startsWith("\\hat{")) add({ text: "וקטור יחידה", unit: "1" });
  return out;
}

/** An equation with letters, so there are two sides to compare. */
export function canCheckUnits(latex: string): boolean {
  try {
    const chains = readFormula(latex);
    return chains.some((c) => c.signs.length > 0) && lettersOf(chains).length > 1;
  } catch {
    return false;
  }
}

export interface Guess { units: Units; letters: { name: string; options: LetterUnit[] }[]; /** Letters that were given a less common meaning, because only so the formula agrees. */ changed: string[] }

/** These say the same thing almost everywhere, so a mistake in the formula is likelier than another meaning. */
const FIXED: Record<Field, RegExp> = { me: /^(t|v|m|g|a|x)(_|'|$)/, em: /^(t|m|a|x|q)(_|'|$)/ };

/**
 * The likely unit of each letter. T is a time and also a tension: when the common meanings don't agree, one letter is given another
 * meaning of its own, and then all of them the meanings of one topic (p, V, n, R and T of a gas). T_1 and T_2 change together.
 */
export function guessUnits(chains: readonly Chain[], field: Field): Guess {
  const letters = lettersOf(chains).map((name) => ({ name, options: optionsFor(field, name) }));
  const first: Units = Object.fromEntries(letters.map((l) => [l.name, l.options[0]?.unit ?? ""]));
  const agrees = (u: Units) => checkUnits(chains, u).verdict === "ok";
  const other = (units: Units): Guess => ({ units, letters, changed: Object.keys(units).filter((n) => units[n] !== first[n]) });
  if (!letters.every((l) => l.options.length) || checkUnits(chains, first).verdict !== "wrong") return { units: first, letters, changed: [] };
  const free = letters.filter((l) => !FIXED[field].test(l.name));
  const base = (name: string) => name.split("_")[0];
  for (const l of free) for (const o of l.options.slice(1)) {
    const units = { ...first };
    for (const x of free) if (base(x.name) === base(l.name)) units[x.name] = o.unit;
    if (agrees(units)) return other(units);
  }
  for (const b of blockNames()) {
    if (!b.startsWith(`${field}.`)) continue;
    const units = { ...first };
    for (const l of free) units[l.name] = meaningOf(b, l.name)?.unit ?? first[l.name];
    if (agrees(units)) return other(units);
  }
  return { units: first, letters, changed: [] };
}
