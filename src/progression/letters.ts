import { evaluate, parseExpr, type Env, type Expr } from "../investigate/expr";
import { namesIn, readConditions, samplesOf, typed } from "../letters/cases";
import { findLetters } from "../letters/finish";
import { World, type Frac } from "../letters/world";
import { Notes, NoWay, tex, type Solved } from "../steps/common";
import { STEP, type Kind } from "./givens";

/**
 * Sequences whose givens hold up to four letters. The first term and d (or q) are unknowns of the solution, so the
 * same way finds them with the letters, and finds the letters themselves when there are more givens than unknowns.
 */
export interface LetterProgression extends Solved { question: string }

const A = "a_{1}";
/** א, ב ו-ג */
const join = (xs: readonly string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ו-${xs[xs.length - 1]}`);
/** Capital letters stand for the terms while the text is read. */
const STAND = [..."TUVXYZKLMNP"];
const HEB: Record<Kind, string> = { arith: "חשבונית", geo: "הנדסית", inf: "הנדסית אינסופית מתכנסת" };
/** a₃ or S₁₀ of the text: the place is an expression, so that a_{2k} is read too. */
interface Term { what: "a" | "S"; at: Expr; shown: string }
interface Reading { e: Expr; terms: Map<string, Term> }
const SUMS: Record<string, string> = { S: "S", E: String.raw`S_{\text{זוגיים}}`, O: String.raw`S_{\text{אי־זוגיים}}` };

function read(raw: string, kind: Kind): Reading {
  const terms = new Map<string, Term>();
  const place = (what: string, at: string) => {
    let e: Expr;
    try { e = parseExpr(at); } catch { throw new NoWay(`לא הצלחתי לקרוא את המקום ${at}`); }
    const shown = `${what}_{${tex(e)}}`;
    const id = [...terms].find(([, t]) => t.shown === shown)?.[0] ?? STAND[terms.size];
    if (!id) throw new NoWay("יש יותר מדי איברים בנתון אחד");
    terms.set(id, { what: what as "a" | "S", at: e, shown });
    return ` ${id} `;
  };
  const s = raw.trim().replace(/−/g, "-").replace(/[·×]/g, "*").replace(/\\left|\\right/g, "")
    .replace(/([aS])\s*(?:_\s*(?:\{([^{}]*)\}|(\d+|[a-z]))|(\d+))/g, (_, c: string, x?: string, y?: string, z?: string) => place(c, x ?? y ?? z!));
  let e: Expr;
  try { e = typed(s, "הנתון"); } catch { throw new NoWay(`לא הצלחתי לקרוא את "${raw.trim()}". כותבים למשל a_3=2b+1 או S_{10}=5k`); }
  for (const v of namesIn(e)) {
    if (terms.has(v) || /^[a-z]$/.test(v)) continue;
    if (kind === "inf" && v in SUMS) continue;
    throw new NoWay(v in SUMS ? "סכום של כל האיברים (S) יש רק בסדרה הנדסית אינסופית" : `לא מכיר את ${v}. פרמטר הוא אות קטנה אחת`);
  }
  if (kind !== "arith" && namesIn(e).includes("d")) throw new NoWay("בסדרה הנדסית יש מנה q, ולא הפרש d");
  if (kind === "arith" && namesIn(e).includes("q")) throw new NoWay("בסדרה חשבונית יש הפרש d, ולא מנה q");
  return { e, terms };
}
const written = ({ e, terms }: Reading): string => {
  let s = tex(e);
  for (const [id, t] of terms) s = s.split(id).join(t.shown);
  return s.replace(/(?<![\w{\\])([EO])(?![\w}])/g, (_, c: string) => SUMS[c]);
};

export function solveLetterProgression(kind: Kind, givens: string, asks: string, known: string, find: string): LetterProgression {
  const step = STEP[kind];
  const parts = givens.split(/[;\n]|,(?!\d)/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) throw new NoWay("צריך לפחות שני נתונים, עם ; ביניהם. למשל a_2=3b; a_5=9b");
  const facts = parts.map((p) => {
    const sides = p.split("=");
    if (sides.length !== 2 || sides.some((x) => !x.trim())) throw new NoWay(`כל נתון הוא שוויון, כמו a_3=2b. לא הצלחתי לקרוא את "${p}"`);
    const [L, R] = sides.map((x) => read(x, kind));
    return { L, R, latex: `${written(L)}=${written(R)}` };
  });
  const questions = asks.split(/[;\n]|,(?!\d)/).map((s) => s.trim()).filter(Boolean).map((s) => read(s, kind));
  const all = [...facts.flatMap((f) => [f.L, f.R]), ...questions];
  const names = new Set<string>();
  const places = new Set<string>();
  for (const x of all) {
    for (const n of namesIn(x.e)) if (!x.terms.has(n) && n !== step && !(n in SUMS)) names.add(n);
    for (const t of x.terms.values()) for (const n of namesIn(t.at)) { names.add(n); places.add(n); }
  }
  const free = facts.some((f) => [f.L, f.R].some((x) => [...namesIn(x.e), ...[...x.terms.values()].flatMap((t) => namesIn(t.at))].includes("n")));
  // n is the place of the general term, unless the givens use it
  const v = free ? "x" : "n";
  const letters = [...names].filter((l) => l !== v).sort();
  if (!letters.length) throw new NoWay("אין כאן אותיות. לנתונים במספרים מתאים \"איברים וסכומים\"");
  const conds = readConditions(known);
  const stranger = conds.flatMap((c) => c.letters).find((l) => !letters.includes(l) && l !== step);
  if (stranger) throw new NoWay(`בתנאי מופיעה האות ${stranger}, שלא נמצאת בנתונים`);
  const W = new World(v, [A, step, ...letters], 2);
  const aboutLetters = conds.filter((c) => c.letters.every((l) => letters.includes(l)));
  W.samples = samplesOf(letters, (env) => aboutLetters.every((c) => c.holds(env)));
  if (!W.samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
  const [a1, d] = [W.letter(A), W.letter(step)];

  // ---------- what every term is ----------
  const formulas = new Map<string, string>();
  const paren = (s: string) => (/^-|[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s);
  const termOf = (t: Term): Frac => {
    const at = W.read(t.at);
    const k = W.numberOf(at);
    if (k !== null && (k < 1 || !Number.isInteger(k) || k > 60)) throw new NoWay("המקום של איבר צריך להיות מספר שלם מ-1 עד 60");
    const less = W.sub(at, W.one);
    if (kind === "arith") {
      const out = t.what === "a" ? W.add(a1, W.mul(less, d)) : W.times(W.mul(at, W.add(W.times(a1, 2), W.mul(less, d))), 0.5);
      if (k !== 1) formulas.set(t.shown, t.what === "a" ? `${t.shown}=a_1+${k === 2 ? "" : paren(W.tex(less))}d` : `${t.shown}=\\frac{${W.tex(at)}\\left(2a_1+${k === 2 ? "" : paren(W.tex(less))}d\\right)}{2}`);
      return out;
    }
    if (k === null) throw new NoWay("בסדרה הנדסית המקום של איבר בנתונים צריך להיות מספר, כי אות במעריך לא נפתרת כאן");
    if (t.what === "a") { if (k > 1) formulas.set(t.shown, `${t.shown}=a_1q${k > 2 ? `^{${k - 1}}` : ""}`); return W.mul(a1, W.pow(d, k - 1)); }
    if (k > 1) formulas.set(t.shown, k < 5 ? `${t.shown}=a_1\\left(1+q${k > 2 ? "+q^{2}" : ""}${k > 3 ? "+q^{3}" : ""}\\right)` : `${t.shown}=\\frac{a_1\\left(q^{${k}}-1\\right)}{q-1}`);
    return W.mul(a1, Array.from({ length: k }, (_, i) => W.pow(d, i)).reduce((s, x) => W.add(s, x)));
  };
  const value = ({ e, terms }: Reading): Frac => {
    const go = (x: Expr): Frac => {
      if (x.t === "var") {
        const t = terms.get(x.name);
        if (t) return termOf(t);
        if (x.name in SUMS) {
          const under = x.name === "S" ? W.sub(W.one, d) : W.sub(W.one, W.pow(d, 2));
          formulas.set(x.name, x.name === "S" ? "S=\\frac{a_1}{1-q}" : `${SUMS[x.name]}=\\frac{${x.name === "E" ? "a_1q" : "a_1"}}{1-q^{2}}`);
          return W.div(x.name === "E" ? W.mul(a1, d) : a1, under);
        }
      }
      if (x.t === "neg") return W.times(go(x.a), -1);
      if (x.t === "bin" && x.op !== "^") { const [p, q] = [go(x.a), go(x.b)]; return x.op === "+" ? W.add(p, q) : x.op === "-" ? W.sub(p, q) : x.op === "*" ? W.mul(p, q) : W.div(p, q); }
      if (x.t === "bin" && x.b.t === "num" && Number.isInteger(x.b.v)) return W.pow(go(x.a), x.b.v);
      return W.read(x);
    };
    return go(e);
  };

  const notes = new Notes();
  const equations = facts.map((f, i) => {
    formulas.clear();
    const [L, R] = [value(f.L), value(f.R)];
    if (formulas.size) notes.aside("לפי הנוסחאות", [...formulas.values()].join(",\\qquad "));
    notes.aside(`הנתון $${f.latex}$ נותן את משוואה (${i + 1})`, `${turn(W.tex(L))}=${turn(W.tex(R))}`);
    return { value: W.sub(L, R), name: `משוואה (${i + 1})` };
  });

  // ---------- which letters are looked for ----------
  const asked = find.split(/[,;\s]+/).filter(Boolean);
  const odd = asked.find((l) => !letters.includes(l));
  if (odd) throw new NoWay(`האות ${odd} לא נמצאת בנתונים`);
  const wanted = asked.length ? asked : facts.length > 2 ? letters : [];
  const integer = (x: number) => Math.abs(x - Math.round(x)) < 1e-9 && x > 0.5;
  const refuse = (env: Env): string | null => {
    if (!conds.every((c) => c.holds(env))) return `לא מתאים לתנאי $${conds.map((c) => c.latex).join(",\\ ")}$`;
    for (const p of places) if (p in env && !integer(env[p])) return `$${p}$ הוא מקום בסדרה, ולכן הוא מספר טבעי`;
    if (kind !== "arith" && (Math.abs(env[step]) < 1e-12 || Math.abs(env[A]) < 1e-12)) return "בסדרה הנדסית אין אפסים";
    if (kind === "inf" && Math.abs(env[step]) >= 1) return "הסדרה מתכנסת רק כאשר $\\left|q\\right|<1$";
    return null;
  };
  const good = findLetters(W, equations, [A, step, ...wanted], notes, refuse, [A, step, ...letters]);

  // ---------- the answers ----------
  const answers: string[] = [];
  let verified = true;
  good.forEach((g, i) => {
    if (good.length > 1) notes.tell(`**פתרון ${i + 1}: $${g.latex}$**`);
    else notes.aside("מצאנו", g.latex);
    const put = (f: Frac) => W.clean([...g.found].reduce((x, [slot, by]) => W.put(x, slot, by), f));
    const [first, by] = [put(a1), put(d)];
    if (!free) {
      if (kind === "arith") {
        const e = W.add(first, W.mul(W.sub(W.x, W.one), by));
        notes.aside("האיבר הכללי: $a_n=a_1+\\left(n-1\\right)d$", `a_{n}=${byN(W, e)}`);
      } else notes.aside("האיבר הכללי: $a_n=a_1q^{n-1}$", `a_{n}=${general(W, first, by)}`);
    }
    const more = questions.filter((q) => !(q.terms.size === 1 && !free && [...q.terms.values()][0].shown === "a_{n}" && q.e.t === "var")).map((q) => {
      const t = q.e.t === "var" ? q.terms.get(q.e.name) : undefined;
      // a letter in the exponent: only the formula is written
      if (t && kind !== "arith" && namesIn(t.at).length) {
        const [a, b, k] = [W.tex(first), W.tex(by), tex(t.at)];
        const base = /^\w+$/.test(b) ? b : `\\left(${b}\\right)`;
        const latex = t.what === "a" ? general(W, first, by, tex(W.write(W.sub(W.read(t.at), W.one)))) : W.equal(by, W.one) ? `${paren(a)}\\cdot ${k}` : `\\frac{${a === "1" ? "" : `${paren(a)}\\cdot `}\\left(${base}^{${k}}-1\\right)}{${W.tex(W.sub(by, W.one))}}`;
        notes.aside(t.what === "a" ? "לפי $a_k=a_1q^{k-1}$" : "לפי $S_n=\\frac{a_1\\left(q^n-1\\right)}{q-1}$", `${t.shown}=${latex}`);
        return { q, x: null, latex };
      } formulas.clear(); const x = put(value(q)); const way = [...formulas.values()].join(",\\ "); notes.aside(way ? `לפי $${way}$` : "מציבים", `${written(q)}=${W.tex(x)}`); return { q, x, latex: W.tex(x) }; });
    answers.push([g.latex, ...more.map(({ q, latex }) => `${written(q)}=${latex}`)].join(",\\quad "));
    verified &&= facts.every((f) => { const [p, q] = [measure(f.L, g.env, kind), measure(f.R, g.env, kind)]; return Math.abs(p - q) < 1e-7 * (1 + Math.abs(p)); })
      && more.every(({ q, x }) => { if (!x) return true; const env = { ...g.env, n: g.env.n ?? 3 }; const m = measure(q, env, kind); return Math.abs(m - W.at(x, env)) < 1e-7 * (1 + Math.abs(m)); });
  });
  const stay = letters.filter((l) => !good.some((g) => g.found.has(W.slot(l))));
  const target = [`a_1`, step, ...wanted];
  const question = `בסדרה ${HEB[kind]} נתון: $${facts.map((f) => f.latex).join(",\\ ")}$.${conds.length ? ` ידוע ש-$${conds.map((c) => c.latex).join(",\\ ")}$.` : ""}\nמצא את ${join(target.map((t) => `$${t}$`))}${stay.length ? ` (הבע באמצעות ${join(stay.map((l) => `$${l}$`))})` : ""}${questions.length ? `, וחשב את ${join(questions.map((q) => `$${written(q)}$`))}` : ""}.`;
  return { question, steps: notes.steps, answer: answers.join("\\ \\lor\\ "), verified, ...(good.length > 1 && stay.length ? { note: "לכל פתרון יש סדרה אחרת. תנאי על האותיות יכול להשאיר רק אחד מהם." } : {}) };
}

/** a₁/(1 − q) rather than −a₁/(q − 1). */
const turn = (s: string) => s.replace(/^-(\\frac\{.*\})\{q(\^\{2\})?-1\}$/, "$1{1-q$2}");
/** By the powers of n: 2kn + 3 − k. */
const byN = (W: World, e: Frac) => W.tex(e);
function general(W: World, first: Frac, q: Frac, power = "n-1"): string {
  const [a, b] = [W.tex(first), W.tex(q)];
  const base = /^\w$/.test(b) || /^\d+$/.test(b) ? b : `\\left(${b}\\right)`;
  const n = W.numberOf(first);
  const front = n === 1 ? "" : n === -1 ? "-" : `${/[+-]/.test(a.slice(1).replace(/\{[^{}]*\}/g, "")) ? `\\left(${a}\\right)` : a}\\cdot `;
  return `${front}${base}^{${power}}`;
}
/** The value by adding the terms one by one. */
function measure({ e, terms }: Reading, env: Env, kind: Kind): number {
  const [a, s] = [env[A], env[STEP[kind]]];
  const term = (k: number) => (kind === "arith" ? a + (k - 1) * s : a * s ** (k - 1));
  const all: Env = { ...env };
  for (const [id, t] of terms) {
    const k = Math.round(evaluate(t.at, env));
    all[id] = t.what === "a" ? term(k) : Array.from({ length: Math.max(0, k) }, (_, i) => term(i + 1)).reduce((x, y) => x + y, 0);
  }
  if (kind === "inf") {
    [all.S, all.O, all.E] = [0, 0, 0];
    for (let k = 1; k < 4000; k++) { const x = term(k); all.S += x; if (k % 2) all.O += x; else all.E += x; }
  }
  return evaluate(e, all);
}
