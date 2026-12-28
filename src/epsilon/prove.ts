import { growth } from "../analysis/asymptotic";
import { factorsOf, isExp, linear } from "../analysis/factors";
import { hasVariable, termsOf, toRational, total } from "../analysis/poly";
import { evaluate, num, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { fraction, NoWay, tex } from "../steps/common";
import { termOf } from "../sim/sequence";
import { boundOf, coef, far, growthOf, joined, measureTex, near, neatly, quotient, sizeTex, type Bound } from "./bound";
import { bestOf, gapOf, levelOf } from "./measure";
import { askedTex, claimTex, isFar, lessTex, limitsOf, numberTex, realLimit, same, sidesOf, type Question, type Real } from "./question";

/** The proof of a limit by its definition, or the proof that it isn't the limit. Pure. */

/** δ, N or M as a function of ε (or of K). */
export interface Rule { at: (t: number) => number; tex: string }
export interface Outcome {
  holds: boolean;
  /** null when it isn't the limit. */
  rule: Rule | null;
  /** The ε (or K) that nothing fits, when it isn't the limit. */
  against?: number;
  question: string;
  steps: Step[];
  verified: boolean;
  note?: string;
}

export const letterOf = (q: Question) => (isFar(q) ? (q.whole ? "N" : "M") : "δ");
export const letterTex = (q: Question) => letterOf(q).replace("δ", "\\delta");
const levelTex = (q: Question) => (Number.isFinite(q.L) ? "\\varepsilon" : "K");

/** t/K and K/t, with fractions opened: ε over 1/2 is 2ε. */
const over = (t: string, K: number) => { const [n, d] = fraction(K) ?? [0, 0]; return !n ? `\\frac{${t}}{${coef(K)}}` : n === 1 ? `${d === 1 ? "" : d}${t}` : `\\frac{${d === 1 ? "" : d}${t}}{${n}}`; };
const under = (K: number, t: string) => { const [n, d] = fraction(K) ?? [0, 0]; return !n ? `\\frac{${coef(K)}}{${t}}` : `\\frac{${n}}{${d === 1 ? "" : d}${t}}`; };
const rooted = (body: string, p: number): string => {
  if (p === 1) return body;
  // √(1/K) is 1/√K
  const one = /^\\frac\{1\}\{(K|\\varepsilon)\}$/.exec(body);
  if (one) return `\\frac{1}{${rooted(one[1], p)}}`;
  if (Number.isInteger(p)) return p === 2 ? `\\sqrt{${body}}` : `\\sqrt[${p}]{${body}}`;
  return `${/^(K|\\varepsilon)$/.test(body) ? body : `\\left(${body}\\right)`}^{${coef(1 / p)}}`;
};
/** min{1, ε/5}, max{6, ⌈5/ε⌉} */
function choose(q: Question, from: number, body: string, at: (t: number) => number, always = false): Rule {
  const up = q.whole ? `\\left\\lceil ${body}\\right\\rceil` : body;
  const round = (x: number) => (q.whole ? Math.ceil(x - 1e-9) : x);
  if (!isFar(q)) return Number.isFinite(from) ? { tex: `\\min\\left\\{${coef(from)},\\ ${body}\\right\\}`, at: (t) => Math.min(from, at(t)) } : { tex: body, at };
  return always || from > (q.whole ? 1 : 0) ? { tex: `\\max\\left\\{${from},\\ ${up}\\right\\}`, at: (t) => Math.max(from, round(at(t))) } : { tex: up, at: (t) => round(at(t)) };
}
function ruleOf(q: Question, { K, p, from }: Bound): Rule {
  const t = levelTex(q);
  // both for a finite limit near a point and for an infinite one far away, it grows with t
  const grows = isFar(q) !== Number.isFinite(q.L);
  return choose(q, from, rooted(grows ? over(t, K) : under(K, t), p), (x) => (grows ? x / K : K / x) ** (1 / p));
}

const conditionOf = (q: Question) => {
  const { v, a, side } = q;
  const at = numberTex(a);
  if (isFar(q)) return `${v}${a > 0 ? ">" : "<-"}${letterTex(q)}`;
  if (side) return side > 0 ? `${a === 0 ? "0" : at}<${v}<${a === 0 ? "" : `${at}+`}\\delta` : `${a === 0 ? "" : at}-\\delta<${v}<${at}`;
  return `0<${measureTex(q)}<\\delta`;
};
const opening = (q: Question): Step => ({ text: `${q.found ? `הגבול הוא $${numberTex(q.L)}$. ` : ""}יהי $${levelTex(q)}>0$.` });
const taken = (q: Question): Step => ({ text: `יהי $${conditionOf(q)}$${sidesOf(q).length < 2 && !q.side && !isFar(q) ? ` בתחום ההגדרה` : ""}.` });
const closing = (q: Question): Step => ({ text: `לכן, לפי ההגדרה, $${claimTex(q)}$. $\\blacksquare$` });
const chosen = (q: Question, rule: Rule): Step => ({ why: "נבחר", latex: `${letterTex(q)}=${rule.tex}` });

/** From K·sᵖ to ε, through δ or N. */
function finished(q: Question, b: Bound, start: string, more: Step[] = []): { rule: Rule; steps: Step[] } {
  const rule = ruleOf(q, b);
  const [far, finite, d] = [isFar(q), Number.isFinite(q.L), letterTex(q)];
  const s = measureTex(q);
  const last = finite ? sizeTex(q, b.K, b.p) : b.chain[b.chain.length - 1][1];
  // K·δᵖ: the same expression with δ in the place of the distance
  const end = s.length > 1 ? last.split(s).join(d) : last.replace(/\\[a-zA-Z]+|[a-zA-Z]/g, (x) => (x === s ? d : x));
  const known = far ? (b.from > 1 ? `מכיוון ש-$${d}\\ge ${b.from}$, מתקיים $${s}>${b.from}$.` : "") : Number.isFinite(b.from) && b.lines.length ? `מכיוון ש-$\\delta\\le ${coef(b.from)}$, מתקיים $${s}<${coef(b.from)}$.` : "";
  const lines = b.lines.filter((x, i, all) => all.findIndex((y) => y.latex === x.latex) === i);
  return {
    rule,
    steps: [
      opening(q), chosen(q, rule), taken(q), ...(known ? [{ text: known }] : []), ...lines, ...more,
      { why: "ולכן", latex: joined(start, [...b.chain, [finite ? "<" : ">", end], [finite ? "\\le " : "\\ge ", levelTex(q)]]) },
      closing(q),
    ],
  };
}

/** c·bⁿ, c·ln x and c/ln x: the inequality is solved, without a bound. */
function solved(q: Question): { rule: Rule; steps: Step[] } | null {
  const { f, v, a, L } = q;
  const finite = Number.isFinite(L);
  const t = levelTex(q);
  const moving = termsOf(f).filter(hasVariable);
  const still = termsOf(f).filter((x) => !hasVariable(x)).reduce((s, x) => s + evaluate(x, {}), 0);
  if (moving.length !== 1 || (finite ? !same(still, L) : still !== 0)) return null;
  const { c, items } = factorsOf(moving[0]);
  if (items.length !== 1) return null;
  const [{ base, power }] = items;
  const s = measureTex(q);
  const start = finite ? `\\left|${tex(f)}${lessTex(f, v, a, L)}\\right|` : L > 0 ? tex(f) : `-\\left(${tex(f)}\\right)`;
  const write = (rule: Rule, lines: Step[]) => ({ rule, steps: [opening(q), chosen(q, rule), taken(q), ...lines, closing(q)] });

  const exponent = isExp(base) ?? (base.t === "bin" && base.op === "^" && !hasVariable(base.a) ? base.b : null);
  const l = exponent && linear(exponent, v);
  if (l && isFar(q)) {
    const b0 = isExp(base) ? Math.E : Math.abs(evaluate((base as Extract<Expr, { t: "bin" }>).a, {}));
    const flips = !isExp(base) && evaluate((base as Extract<Expr, { t: "bin" }>).a, {}) < 0;
    const A = Math.abs(c) * b0 ** (l[1] * power);
    const rate = l[0] * power * Math.sign(a) * Math.log(b0);
    if (Math.abs(rate) < 1e-12 || rate < 0 !== finite || (!finite && (flips || Math.sign(c) !== Math.sign(L)))) return null;
    const B = b0 > 1 ? b0 : 1 / b0;
    const k = Math.abs(l[0] * power);
    const [baseTex, isE] = [coef(B), Math.abs(B - Math.E) < 1e-12];
    const inside = finite ? under(A, t) : over(t, A);
    const log = `${isE ? "\\ln" : `\\log_{${baseTex}}`}${/^\\frac/.test(inside) ? "" : " "}${/^(\\frac|K$|\\varepsilon$)/.test(inside) ? inside : `\\left(${inside}\\right)`}`;
    const rule = choose(q, 1, k === 1 ? log : `${over("1", k)}${log}`.replace(/^1/, ""), (x) => Math.log(finite ? A / x : x / A) / (k * Math.log(B)), true);
    const grown = `${isE ? "e" : /^\d+$/.test(baseTex) ? baseTex : `\\left(${baseTex}\\right)`}^{${k === 1 ? "" : coef(k)}${s}}`;
    return write(rule, [
      { why: "הפונקציה המעריכית עולה, ולכן", latex: `${grown}>${inside}` },
      { why: "ולכן", latex: joined(start, finite ? [["=", `\\frac{${coef(A)}}{${grown}}`], ["<", "\\varepsilon"]] : [["=", `${Math.abs(A - 1) < 1e-12 ? "" : `${coef(A)}\\cdot `}${grown}`], [">", "K"]]) },
    ]);
  }
  if (base.t === "call" && base.fn === "ln" && base.args[0].t === "var" && Math.abs(power) === 1) {
    if (power === 1 && !finite && a === 0) {
      const rule = choose(q, Infinity, `e^{-${over("K", Math.abs(c))}}`, (x) => Math.exp(-x / Math.abs(c)));
      return write(rule, [{ why: "הפונקציה ln עולה, ולכן", latex: `\\ln ${v}<\\ln\\delta=-${over("K", Math.abs(c))}` }, { why: "ולכן", latex: `${tex(f)}${c > 0 ? "<-K" : ">K"}` }]);
    }
    if (isFar(q) && (power === 1) === !finite) {
      const C = Math.abs(c);
      const inside = finite ? under(C, t) : over(t, C);
      const rule = choose(q, 1, `e^{${inside}}`, (x) => Math.exp(finite ? C / x : x / C), true);
      return write(rule, [{ why: "הפונקציה ln עולה, ולכן", latex: `\\ln ${v}>\\ln ${letterTex(q)}\\ge ${inside}` }, { why: "ולכן", latex: `${start}${finite ? "<\\varepsilon" : ">K"}` }]);
    }
  }
  return null;
}

/** √ of a rational function, or n√n: its square is bounded. */
function squared(q: Question): (Bound & { sign: number }) | null {
  const { c, items } = factorsOf(q.f);
  if (!items.length || !items.some((i) => Math.abs(i.power % 1) === 0.5)) return null;
  const inside = items.map(({ base, power }): Expr => ({ t: "bin", op: "^", a: base, b: num(2 * power) })).reduce((a, b) => ({ t: "bin", op: "*", a, b }));
  const r = toRational(inside, q.v);
  const whole = r && quotient(r);
  const b = whole && (isFar(q) ? far(whole, q, true) : near(whole, q, true));
  if (!b || b.sign < 0) return null;
  const k = Math.abs(c);
  const K = neatly(k * Math.sqrt(b.K), true);
  const s = measureTex(q);
  const last = isFar(q) ? `${K === 1 ? "" : coef(K)}${b.p === 2 ? s : b.p === 1 ? `\\sqrt{${s}}` : `${s}^{${coef(b.p / 2)}}`}` : `\\frac{${coef(K)}}{${b.p === 2 ? s : b.p === 1 ? `\\sqrt{${s}}` : `${s}^{${coef(b.p / 2)}}`}}`;
  return { ...b, K, p: b.p / 2, sign: Math.sign(c), chain: last === tex(q.f) ? [["=", last]] : [[b.chain.length > 1 ? "\\ge " : "=", last]] };
}

/** When nothing that can be proved was found: how fast it goes to L, measured. */
function measured(q: Question): Bound | null {
  if (!Number.isFinite(q.L)) return null;
  const g = growth(total([q.f, num(-q.L)]), q.v, { at: q.a, side: q.side ?? sidesOf(q)[0], whole: q.whole });
  const top = g && !g.big.length ? g.s.terms[0] : null;
  const p = top && top.a < 0 && !top.b && !top.d ? -top.a : 0;
  if (!p) return null;
  const gap = gapOf(q);
  let K = 0;
  for (let i = 1; i <= 4000; i++) for (const s of sidesOf(q)) {
    const [x, m] = isFar(q) ? [Math.sign(q.a) * (q.whole ? i : 1.003 ** i), q.whole ? i : 1.003 ** i] : [q.a + (s * i) / 4000, i / 4000];
    const d = gap(x);
    if (Number.isFinite(d)) K = Math.max(K, d * (isFar(q) ? m ** p : m ** -p));
  }
  if (!K || K > 1e6) return null;
  const digits = 10 ** Math.max(0, 1 - Math.floor(Math.log10(K)));
  K = Math.ceil(K * digits * (1 - 1e-9)) / digits;
  return { K, p, from: 1, lines: [], own: "", chain: [["\\le ", sizeTex(q, K, p)]] };
}

/** Checked with numbers, for several ε (or K). */
export function fits(q: Question, rule: Rule): boolean {
  const gap = gapOf(q);
  return (Number.isFinite(q.L) ? [2, 0.5, 0.11, 0.013] : [0.5, 3, 40, 700]).every((t) => {
    const d = rule.at(t);
    if (!(d >= 0) || (!isFar(q) && d === 0)) return false;
    // e^{1/ε} is past what a number can hold
    if (d > 1e12) return true;
    const xs = isFar(q)
      ? Array.from({ length: 300 }, (_, i) => (q.whole ? d + 1 + (i < 150 ? i : Math.round(1.1 ** (i - 100))) : Math.sign(q.a) * (d + 1e-9 + (d + 1) * (1.06 ** i - 1))))
      : sidesOf(q).flatMap((s) => Array.from({ length: 300 }, (_, i) => q.a + s * d * (0.99999 * (i + 1)) / 300));
    return xs.every((x) => { const g = gap(x); return Number.isNaN(g) || g < levelOf(q, t) + 1e-9 * (1 + t); });
  });
}

function prove(q: Question): Outcome {
  const question = `${q.found ? "מצא את הגבול, והוכח" : "הוכח"} לפי ההגדרה: $${askedTex(q)}$`;
  const finite = Number.isFinite(q.L);
  const own = (() => {
    const direct = solved(q);
    if (direct) return direct;
    if (finite) {
      const b = boundOf(q);
      return b && finished(q, b, b.own);
    }
    const b = growthOf(q) ?? squared(q);
    if (!b || b.sign !== Math.sign(q.L)) return null;
    const plain = b.sign > 0 ? tex(q.f) : `-\\left(${tex(q.f)}\\right)`;
    return finished(q, b, plain, b.lines.length && b.own ? [{ text: b.sign > 0 ? "בתחום הזה הביטוי חיובי." : "בתחום הזה הביטוי שלילי." }] : []);
  })();
  if (own) return { holds: true, ...own, question, verified: fits(q, own.rule) };
  const b = measured(q);
  if (!b) throw new NoWay("הגבול נכון, אבל לא מצאתי לו הוכחה קצרה לפי ההגדרה. השרטוט עדיין מראה את הקשר");
  const rule = ruleOf(q, b);
  const start = `\\left|${tex(q.f)}${lessTex(q.f, q.v, q.a, q.L)}\\right|`;
  return {
    holds: true, rule, question, verified: fits(q, rule),
    steps: [opening(q), chosen(q, rule), taken(q), { why: "החסם הזה נמצא במדידה. צריך להוכיח אותו ביד", latex: `${start}${b.chain[0].join("")}` }, { why: "ולכן", latex: `${start}<\\varepsilon` }, closing(q)],
    note: "לא מצאתי הוכחה קצרה לחסם. הוא נמדד במספרים, וצריך להוכיח אותו ביד.",
  };
}

/** A part of the values that goes somewhere else. */
interface Part { R: Real; where: string; points: string }
function partsOf(q: Question): Part[] {
  const sides = sidesOf(q);
  const names = sides.length > 1 ? sides.map((s) => (s > 0 ? "מימין" : "משמאל")) : [""];
  const limits = limitsOf(q);
  const direct = limits.map((R, i): Part => ({ R, where: names[i], points: "" })).filter((p) => typeof p.R === "number");
  if (direct.length) return direct;
  if (q.whole) {
    const { even, odd } = termOf(tex(q.f)).limits;
    return [{ R: even, where: "במקומות הזוגיים", points: "$n$ זוגי " }, { R: odd, where: "במקומות האי-זוגיים", points: "$n$ אי-זוגי " }].filter((p) => typeof p.R === "number");
  }
  // sin(1/x): the places where the wave is at its top, and at its bottom
  const waves: Expr[] = [];
  const look = (x: Expr) => { if (x.t === "call" && /^(sin|cos)$/.test(x.fn)) waves.push(x); else if (x.t === "neg") look(x.a); else if (x.t === "bin") { look(x.a); look(x.b); } else if (x.t === "call") x.args.forEach(look); };
  look(q.f);
  if (waves.length !== 1) return [];
  const [w] = waves as Extract<Expr, { t: "call" }>[];
  const side = sides[0];
  const put = (x: Expr, by: number): Expr => (x === w ? num(by) : x.t === "neg" ? { ...x, a: put(x.a, by) } : x.t === "bin" ? { ...x, a: put(x.a, by), b: put(x.b, by) } : x.t === "call" ? { ...x, args: x.args.map((y) => put(y, by)) } : x);
  const goes = limitsOf({ ...q, f: w.args[0], side: isFar(q) ? null : side })[0];
  if (typeof goes !== "number" || Number.isFinite(goes)) return [];
  return [1, -1].map((by) => ({ R: limitsOf({ ...q, f: put(q.f, by), side: isFar(q) ? null : side })[0], where: `בנקודות שבהן $${tex(w)}=${by}$`, points: `$${q.v}$ שבו $${tex(w)}=${by}$ ` }));
}

function refute(q: Question): Outcome {
  const all = partsOf(q);
  // when both sides go to the same place, it doesn't matter which one is taken
  const one = all.every((p) => same(p.R as number, all[0].R as number));
  const found = all.find((p) => !same(p.R as number, q.L));
  const other = found && one ? { ...found, where: "", points: "" } : found;
  if (!other) throw new NoWay("זה לא הגבול, או שלא הוכרע מה הגבול. אין לי הוכחה לפי ההגדרה");
  const R = other.R as number;
  const real = realLimit(q);
  const [t, d] = [levelTex(q), letterTex(q)];
  const f = tex(q.f);
  const less = (x: number) => (x === 0 ? "" : `${x < 0 ? "+" : "-"}${numberTex(Math.abs(x))}`);
  const say = (text: string) => ({ text });
  const gap = q.L === 0 ? numberTex(Math.abs(R)) : `\\left|${numberTex(R)}${less(q.L)}\\right|`;
  const start = [say(`כדי להפריך מספיק למצוא $${t}>0$ אחד, שאף $${d}$ לא מתאים לו.`)];
  const exists = (fact: string) => say(`יהי $${d}>0$. ${other.where ? `${other.where} ` : ""}הביטוי שואף ל-$${numberTex(R)}$, ולכן יש ${other.points || `$${q.v}$ `}עם $${conditionOf(q)}$, שמקיים $${fact}$.`);
  let against: number;
  let body: Step[];
  if (Number.isFinite(q.L) && Number.isFinite(R)) {
    against = Math.abs(R - q.L) / 2;
    body = [
      { why: "נבחר חצי מהמרחק בין שני המספרים", latex: `\\varepsilon=\\frac{${gap}}{2}=${numberTex(against)}` },
      exists(`\\left|${f}${less(R)}\\right|<${numberTex(against)}`),
      { why: "לפי אי-שוויון המשולש", latex: `\\left|${f}${less(q.L)}\\right|\\ge ${gap}-\\left|${f}${less(R)}\\right|>${numberTex(2 * against)}-${numberTex(against)}=\\varepsilon` },
    ];
  } else if (Number.isFinite(q.L)) {
    against = 1;
    body = [{ why: "נבחר", latex: "\\varepsilon=1" }, exists(`\\left|${f}\\right|>${numberTex(Math.abs(q.L) + 1)}`), { why: "ולכן", latex: `\\left|${f}${less(q.L)}\\right|\\ge\\left|${f}\\right|${q.L === 0 ? "" : `-${numberTex(Math.abs(q.L))}`}>1=\\varepsilon` }];
  } else {
    const up = q.L > 0;
    against = Number.isFinite(R) ? Math.max(1, Math.ceil(Math.abs(R)) + 1) : 1;
    const wall = up ? against : -against;
    body = [{ why: "נבחר", latex: `K=${against}` }, exists(Number.isFinite(R) ? `\\left|${f}${less(R)}\\right|<1` : `${f}${up ? "<" : ">"}${wall}`), { why: "ולכן", latex: `${f}${up ? "<" : ">"}${wall}` }, say(`אבל כדי שהגבול יהיה $${numberTex(q.L)}$ צריך $${f}${up ? ">K" : "<-K"}$.`)];
  }
  const truth = !one ? `${all.map((p) => `${p.where} הביטוי שואף ל-$${numberTex(p.R as number)}$`).join(", ו")}. לכן אין גבול, ואף מספר אחר לא מתאים.` : typeof real === "number" ? `הגבול הנכון: $${claimTex({ ...q, L: real })}$` : undefined;
  return { holds: false, rule: null, against, question: `הוכח לפי ההגדרה: $${claimTex(q, true)}$`, steps: [...start, ...body, say(`לכל $${d}$ יש נקודה כזאת, ולכן $${claimTex(q, true)}$. $\\blacksquare$`), ...(truth ? [say(truth)] : [])], verified: bestOf(q).at(against) === null };
}

/** Proves the claim, or shows why it's wrong. Throws a message for the teacher when it isn't known. */
export function decide(q: Question): Outcome {
  const real = realLimit(q);
  if (real === null && !partsOf(q).some((p) => typeof p.R === "number" && !same(p.R, q.L))) throw new NoWay("לא הצלחתי להכריע מה הגבול, ולכן אין לי מה להוכיח");
  return typeof real === "number" && same(real, q.L) ? prove(q) : refute(q);
}
