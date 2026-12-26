import { factorsOf, isExp, itemExpr, type Item } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { bin, call, evaluate, num, variable, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { readSurface, same, tex, tidy } from "../multi/common";
import { polarize } from "../multi/double";
import { fraction, Notes, parts, ratio, replacePart, rounded } from "../steps/common";
import { solveLimit } from "../steps/limit";
import { written } from "../steps/radical";
import { fromTerms, plus, productExpr, strict, times, toProduct, toTerms, writer, type Mono } from "./base";

/** One way to show that the limit at the origin exists. */
export interface Proof { id: "direct" | "reduce" | "one" | "known" | "sandwich" | "polar" | "bounded" | "infinite" | "sum"; title: string; limit: number; steps: Step[] }
type Names = readonly [string, string];
type Make = (F: Expr, names: Names, depth: number) => Proof | null;

const letters = (e: Expr): Set<string> => new Set(parts(e, (x) => x.t === "var").map((x) => (x as { name: string }).name));
const both = (e: Expr) => { const l = letters(e); return l.has("x") && l.has("y"); };
export const numberTex = (v: number) => (v === Infinity ? "\\infty" : v === -Infinity ? "-\\infty" : rounded(tex(written(v).exact ? written(v).expr : constant(v))));
const ANGLES = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24 + 0.013);
export const around = (f: (x: number, y: number) => number, r: number) => ANGLES.map((a) => f(r * Math.cos(a), r * Math.sin(a)));
const valueOf = (F: Expr) => (x: number, y: number) => evaluate(F, { x, y });
export const lim = (names: Names, what: string) => `\\lim_{(${names[0]},${names[1]})\\to(0,0)}${what}`;
const near = (F: Expr) => around((x, y) => strict(F, { x, y }), 1e-4).some(Number.isFinite);

const direct: Make = (F, names) => {
  const L = strict(F, { x: 0, y: 0 });
  if (!Number.isFinite(L) || !near(F)) return null;
  const notes = new Notes();
  const w = writer(names);
  if (hasVariable(F)) notes.say("הפונקציה אלמנטרית ומוגדרת בנקודה, ולכן היא רציפה בה. מציבים", `${lim(names, w(F).startsWith("-") || F.t === "bin" && /[+-]/.test(F.op) ? `\\left(${w(F)}\\right)` : w(F))}=${numberTex(L)}`);
  return { id: "direct", title: "הצבה", limit: L, steps: notes.steps };
};

/** p / q without a remainder. */
function divided(p: readonly Mono[], q: readonly Mono[]): Mono[] | null {
  const order = (a: Mono, b: Mono) => b.i - a.i || b.j - a.j;
  const lead = [...q].sort(order)[0];
  let rest = [...p];
  let out: Mono[] = [];
  for (let k = 0; k < 60 && rest.length; k++) {
    const t = rest.sort(order)[0];
    if (t.i < lead.i || t.j < lead.j) return null;
    const m = { c: t.c / lead.c, i: t.i - lead.i, j: t.j - lead.j };
    out = plus(out, [m]);
    rest = plus(rest, times(q, [m]), -1);
  }
  return rest.length ? null : out;
}
/** F after cancelling, when that is what gives it a value at a point. */
export function lighter(F: Expr, at: { x: number; y: number } = { x: 0, y: 0 }): Expr | null {
  let R = tidy(F);
  const q = toProduct(F);
  const [up, down] = [q?.items.filter((i) => i.power > 0) ?? [], q?.items.filter((i) => i.power < 0) ?? []];
  if (q && down.length === 1 && down[0].power === -1 && !down[0].abs && up.length && up.every((i) => Number.isInteger(i.power) && !i.abs)) {
    let top: Mono[] = [{ c: q.c, i: 0, j: 0 }];
    for (const i of up) for (let k = 0; k < i.power; k++) top = times(top, i.p);
    const d = divided(top, down[0].p);
    if (d) R = fromTerms(d);
  }
  return Number.isFinite(strict(R, at)) && !Number.isFinite(strict(F, at)) && same(R, F) ? R : null;
}
const reduce: Make = (F, names) => {
  const R = lighter(F);
  if (!R) return null;
  const L = strict(R, { x: 0, y: 0 });
  const w = writer(names);
  const notes = new Notes();
  notes.say("מפרקים לגורמים ומצמצמים", `${w(F)}=${w(R)}`);
  notes.say("הביטוי שנשאר רציף בנקודה. מציבים", `${lim(names, `\\left(${w(R)}\\right)`)}=${numberTex(L)}`);
  return { id: "reduce", title: "צמצום", limit: L, steps: notes.steps };
};

const sideOf = (u: Expr): 1 | -1 | null => {
  const all = around(valueOf(u), 0.01);
  return all.every((v) => v > 0) ? 1 : all.every((v) => v < 0) ? -1 : null;
};
const one: Make = (F, names) => {
  const w = writer(names);
  const inner = parts(F, (x) => x.t === "bin" && both(x) && !!toTerms(x) && strict(x, { x: 0, y: 0 }) === 0);
  for (const u of inner) {
    const g = replacePart(F, u, variable("t"));
    const l = letters(g);
    if (l.has("x") || l.has("y") || !l.has("t")) continue;
    const side = sideOf(u);
    try {
      const got = solveLimit({ f: g, v: "t", to: num(0), side });
      const L = answered(got.answer);
      if (!got.verified || Number.isNaN(L)) return null;
      const notes = new Notes();
      notes.say("הפונקציה תלויה רק בביטוי אחד. מציבים", `t=${w(u)}`);
      notes.tell(`כש-$(${names[0]},${names[1]})\\to(0,0)$ גם $t\\to0${side ? `^{${side > 0 ? "+" : "-"}}` : ""}$, ולכן נשאר גבול של משתנה אחד.`);
      notes.steps.push(...got.steps);
      return { id: "one", title: "הצבה של משתנה אחד", limit: L, steps: notes.steps };
    } catch {
      // another inside may do
    }
  }
  return null;
};
/** The number that a limit of one variable gave, NaN when there is no limit. */
export const answered = (latex: string): number => (latex.includes("infty") ? (latex.startsWith("-") ? -Infinity : Infinity) : /[א-ת]/.test(latex) ? NaN : evaluate(readSurface(latex), {}));

/** What a factor that goes to 0 is close to: sin u ~ u, and the number that their quotient goes to. */
function likeness(e: Expr): { u: Expr; over: Expr; limit: number; known: string } | null {
  const flatU = (u: Expr) => (hasVariable(u) && strict(u, { x: 0, y: 0 }) === 0 ? u : null);
  const minusOne = (w: Expr) => { const p = toTerms(w); const free = p?.find((m) => !m.i && !m.j); return p && free && Math.abs(free.c - 1) < 1e-12 && p.length > 1 ? fromTerms(p.filter((m) => m !== free)) : null; };
  if (e.t === "call" && ["sin", "tan", "asin", "atan"].includes(e.fn)) {
    const u = flatU(e.args[0]);
    return u && { u, over: u, limit: 1, known: `\\frac{${tex(call(e.fn, variable("t")))}}{t}\\to1` };
  }
  if (e.t === "call" && e.fn === "ln") {
    const u = minusOne(e.args[0]);
    return u && { u, over: u, limit: 1, known: "\\frac{\\ln(1+t)}{t}\\to1" };
  }
  const ts = termsOf(e);
  if (ts.length !== 2) return null;
  const free = ts.find((t) => !hasVariable(t));
  const other = ts.find(hasVariable);
  if (!free || !other) return null;
  const c = evaluate(free, {});
  const { c: s, items } = factorsOf(other);
  if (Math.abs(Math.abs(c) - 1) > 1e-12 || Math.abs(c + s) > 1e-12 || items.length !== 1) return null;
  const b = itemExpr(items[0]);
  const x = isExp(b);
  if (x) { const u = flatU(x); return u && { u, over: u, limit: s, known: "\\frac{e^{t}-1}{t}\\to1" }; }
  if (b.t === "call" && b.fn === "cos") { const u = flatU(b.args[0]); return u && { u, over: tidy(bin("^", u, num(2))), limit: -s / 2, known: "\\frac{1-\\cos t}{t^{2}}\\to\\frac{1}{2}" }; }
  if (b.t === "call" && b.fn === "sqrt") { const u = minusOne(b.args[0]); return u && { u, over: u, limit: s / 2, known: "\\frac{\\sqrt{1+t}-1}{t}\\to\\frac{1}{2}" }; }
  return null;
}
const known: Make = (F, names, depth) => {
  if (depth > 2) return null;
  const { c, items } = factorsOf(F);
  for (const [i, it] of items.entries()) {
    if (!Number.isInteger(it.power)) continue;
    const like = likeness(it.base);
    if (!like) continue;
    // sin(u)/u alone is the way of one variable
    const others: Item[] = items.filter((_, k) => k !== i);
    const rest = scaled(c, [...others.map(itemExpr), bin("^", like.over, num(it.power))].reduce((a, b) => bin("*", a, b)));
    const G = toProduct(rest) ? cancelled(rest) : tidy(rest);
    if (!same(G, rest) || (!hasVariable(G) && one(F, names, depth))) continue;
    const next = proofs(G, names, depth + 1).find((p) => Number.isFinite(p.limit));
    if (!next) continue;
    const w = writer(names);
    const notes = new Notes();
    const quotient = `\\frac{${w(it.base)}}{${w(like.over)}}`;
    const L = next.limit * like.limit ** it.power;
    notes.say("מכפילים ומחלקים, כדי לקבל גבול ידוע", `${w(F)}=${G.t === "bin" && /[+-]/.test(G.op) ? `\\left(${w(G)}\\right)` : G.t === "num" && G.v === 1 ? "" : `${w(G)}\\cdot `}${it.power === 1 ? quotient : it.power === -1 ? `\\frac{${w(like.over)}}{${w(it.base)}}` : `\\left(${quotient}\\right)^{${it.power}}`}`);
    notes.aside(`הגבול הידוע, עם $t=${w(like.u)}\\to0$`, like.known);
    if (hasVariable(G)) { notes.tell("נשאר הגבול של הגורם הראשון:"); notes.steps.push(...next.steps); }
    notes.say("כופלים את הגבולות", `${lim(names, w(F))}=${numberTex(next.limit)}\\cdot ${numberTex(like.limit ** it.power)}=${numberTex(L)}`);
    return { id: "known", title: "גבול ידוע", limit: L, steps: notes.steps };
  }
  return null;
};
/** Common powers of x and y above and below. */
function cancelled(e: Expr): Expr {
  const q = toProduct(e);
  if (!q) return tidy(e);
  let [i, j] = [0, 0];
  const items = q.items.map((it) => {
    if (!Number.isInteger(it.power) || it.abs) return it;
    const [a, b] = [Math.min(...it.p.map((m) => m.i)), Math.min(...it.p.map((m) => m.j))];
    i += a * it.power;
    j += b * it.power;
    return { ...it, p: it.p.map((m) => ({ ...m, i: m.i - a, j: m.j - b })) };
  });
  let c = q.c;
  const left = items.filter((it) => { if (it.p.length > 1 || it.p[0].i || it.p[0].j || it.abs) return true; c *= it.p[0].c ** it.power; return false; });
  const extra = [{ c: 1, i: 1, j: 0, k: i }, { c: 1, i: 0, j: 1, k: j }].filter((m) => m.k).map((m) => ({ p: [{ c: 1, i: m.i, j: m.j }], power: m.k, abs: false }));
  return productExpr({ c, items: [...extra, ...left] });
}

/** N/Π D^q with polynomials: the terms of N, and D when there is only one. */
function fractionOf(F: Expr): { top: Mono[]; down: { p: Mono[]; power: number }[] } | null {
  const q = toProduct(F);
  if (!q) return null;
  let top: Mono[] = [{ c: q.c, i: 0, j: 0 }];
  for (const i of q.items.filter((x) => x.power > 0)) {
    if (i.abs || !Number.isInteger(i.power)) {
      // the size of a single term is all that a bound needs
      if (i.p.length !== 1) return null;
      top = times(top, [{ c: Math.abs(i.p[0].c) ** i.power, i: i.p[0].i * i.power, j: i.p[0].j * i.power }]);
    } else for (let k = 0; k < i.power; k++) top = times(top, i.p);
  }
  const down = q.items.filter((x) => x.power < 0).map(({ p, power }) => ({ p, power: -power }));
  return down.length ? { top, down } : null;
}
/** L with top = L·D + smaller terms, and those smaller terms. `size` says how small a term is against D. */
function around0(top: readonly Mono[], down: { p: Mono[]; power: number }[], size: (m: Mono) => number): { L: number; rest: Mono[] } | null {
  const same = top.filter((m) => Math.abs(size(m)) < 1e-9);
  if (top.some((m) => size(m) < -1e-9)) return null;
  if (!same.length) return { L: 0, rest: [...top] };
  if (down.length !== 1 || down[0].power !== 1) return null;
  const D = down[0].p;
  const L = same[0].c / (D.find((m) => m.i === same[0].i && m.j === same[0].j)?.c ?? NaN);
  if (!Number.isFinite(L)) return null;
  const rest = plus(top, D, -L);
  return rest.every((m) => size(m) > 1e-9) ? { L, rest } : null;
}

const abs = (x: string) => `\\left|${x}\\right|`;
const pure = (v: string, k: number) => (k === 0 ? "" : k === 1 ? `|${v}|` : Number.isInteger(k) ? (k % 2 ? `|${v}|^{${k}}` : `${v}^{${k}}`) : `|${v}|^{${powerTex(k)}}`);
const powerTex = (k: number) => { const f = fraction(k); return f ? tex(ratio(f[0], f[1])) : String(Number(k.toFixed(3))); };
const coefficient = (c: number, rest: string) => (Math.abs(c - 1) < 1e-12 && rest ? rest : `${numberTex(c)}${rest ? ` ${rest}` : ""}`);

const sandwich: Make = (F, names) => {
  const got = fractionOf(F);
  if (!got || got.down.length !== 1) return null;
  const [{ p: D, power: q }] = got.down;
  // the least powers of x alone and of y alone
  const alone = (v: "i" | "j", o: "i" | "j") => D.filter((m) => m[o] === 0 && m[v] > 0).sort((a, b) => a[v] - b[v])[0];
  const [X, Y] = [alone("i", "j"), alone("j", "i")];
  if (!X || !Y || D.some((m) => m.c <= 0 || m.i % 2 || m.j % 2) || D.some((m) => !m.i && !m.j)) return null;
  const [A, B, a, b] = [X.i, Y.j, X.c, Y.c];
  const main = around0(got.top, got.down, (m) => m.i / A + m.j / B - q);
  if (!main) return null;
  const { L, rest } = main;
  const w = writer(names);
  const [x, y] = names;
  const notes = new Notes();
  const down = w(fromTerms(D));
  const Dq = q === 1 ? down : q === 0.5 ? `\\sqrt{${down}}` : `\\left(${down}\\right)^{${powerTex(q)}}`;
  if (L) notes.say("מפרידים את החלק שקובע", `${w(F)}=${numberTex(L)}+\\frac{${w(fromTerms(rest))}}{${Dq}}`);
  if (!rest.length) return null;
  const bounds: string[] = [];
  const used = new Set<string>();
  for (const m of rest) {
    const c = Math.abs(m.c);
    const left = (i: number, j: number) => [pure(x, i), pure(y, j)].filter(Boolean).join(" ");
    const whole = left(m.i, m.j);
    let say = "";
    let bound = "";
    const part = (top: string, k: number, i: number, j: number, fact: string) => {
      used.add(fact);
      const r = left(i, j);
      say = `\\frac{${coefficient(c, whole)}}{${Dq}}=${coefficient(c, `\\frac{${top}}{${Dq}}${r ? `\\cdot ${r}` : ""}`)}`;
      bound = coefficient(c * k, r);
    };
    if (q === 1 && m.i >= A) part(pure(x, A), 1 / a, m.i - A, m.j, `\\frac{${pure(x, A)}}{${Dq}}\\le ${numberTex(1 / a)}`);
    else if (q === 1 && m.j >= B) part(pure(y, B), 1 / b, m.i, m.j - B, `\\frac{${pure(y, B)}}{${Dq}}\\le ${numberTex(1 / b)}`);
    else if (q === 1 && m.i >= A / 2 && m.j >= B / 2) part(`${pure(x, A / 2)} ${pure(y, B / 2)}`, 1 / (2 * Math.sqrt(a * b)), m.i - A / 2, m.j - B / 2, `${pure(x, A / 2)} ${pure(y, B / 2)}\\le ${coefficient(1 / (2 * Math.sqrt(a * b)), `\\left(${down}\\right)`)}`);
    else if (q === 0.5 && m.i >= A / 2) part(pure(x, A / 2), 1 / Math.sqrt(a), m.i - A / 2, m.j, `${pure(x, A / 2)}\\le ${coefficient(1 / Math.sqrt(a), Dq)}`);
    else if (q === 0.5 && m.j >= B / 2) part(pure(y, B / 2), 1 / Math.sqrt(b), m.i, m.j - B / 2, `${pure(y, B / 2)}\\le ${coefficient(1 / Math.sqrt(b), Dq)}`);
    else {
      const s = m.i / A + m.j / B - q;
      const raised = (k: number) => (k === 1 ? `\\left(${down}\\right)` : k === 0.5 ? `\\sqrt{${down}}` : `\\left(${down}\\right)^{${powerTex(k)}}`);
      if (m.i) used.add(`|${x}|\\le ${a === 1 ? "" : `\\left(\\frac{1}{${numberTex(a)}}\\right)^{${powerTex(1 / A)}}`}${raised(1 / A)}`);
      if (m.j) used.add(`|${y}|\\le ${b === 1 ? "" : `\\left(\\frac{1}{${numberTex(b)}}\\right)^{${powerTex(1 / B)}}`}${raised(1 / B)}`);
      say = `\\frac{${coefficient(c, whole)}}{${Dq}}`;
      bound = coefficient(c * a ** (-m.i / A) * b ** (-m.j / B), raised(s));
    }
    bounds.push(bound);
    if (rest.length > 1) notes.aside(`חוסמים את האיבר $${w(fromTerms([m]))}$`, `${say}\\le ${bound}`);
    else notes.say(L ? "חוסמים את מה שנשאר" : "חוסמים את הערך המוחלט", `${abs(L ? `\\frac{${w(fromTerms(rest))}}{${Dq}}` : w(F))}=${say}\\le ${bound}`);
  }
  notes.steps.splice(notes.steps.length - rest.length, 0, { why: "אי־השוויון שמשתמשים בו", latex: [...used].join(",\\qquad ") });
  if (rest.length > 1) notes.say("לפי אי־שוויון המשולש", `${abs(L ? `f-${numberTex(L)}` : w(F))}\\le ${bounds.join("+")}`);
  notes.say("לפי כלל הסנדוויץ'", `0\\le ${abs(L ? `f-${numberTex(L)}` : "f")}\\le ${bounds.join("+")}\\to 0\\quad\\Rightarrow\\quad ${lim(names, "f")}=${numberTex(L)}`);
  return { id: "sandwich", title: "סנדוויץ'", limit: L, steps: notes.steps };
};

const r = variable("r");
const angle = variable("θ");
const [C, S] = [call("cos", angle), call("sin", angle)];
const polar: Make = (F, names) => {
  const w = writer(names);
  const notes = new Notes();
  notes.say("עוברים לקואורדינטות קוטביות", `${names[0]}=r\\cos\\theta,\\quad ${names[1]}=r\\sin\\theta,\\qquad (${names[0]},${names[1]})\\to(0,0)\\iff r\\to0^{+}`);
  const P = polarize(F);
  if (!letters(P).has("θ")) {
    try {
      const got = solveLimit({ f: P, v: "r", to: num(0), side: 1 });
      if (!got.verified || got.answer === "הגבול לא קיים") return null;
      notes.say("הזווית נעלמת", `f=${tex(P)}`);
      notes.steps.push(...got.steps);
      return { id: "polar", title: "קוטביות", limit: answered(got.answer), steps: notes.steps };
    } catch {
      return null;
    }
  }
  const got = fractionOf(F);
  if (!got || toProduct(F)!.items.some((i) => i.power > 0 && i.abs)) return null;
  const degrees = got.down.map((d) => new Set(d.p.map((m) => m.i + m.j)));
  if (degrees.some((d) => d.size !== 1)) return null;
  const e = got.down.reduce((s, d, i) => s + [...degrees[i]][0] * d.power, 0);
  const under = (t: number) => got.down.reduce((s, d) => s * d.p.reduce((z, m) => z + m.c * Math.cos(t) ** m.i * Math.sin(t) ** m.j, 0) ** d.power, 1);
  const values = Array.from({ length: 721 }, (_, i) => under((i * Math.PI) / 360));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  if (!(low > 1e-6)) return null;
  const main = around0(got.top, got.down, (m) => m.i + m.j - e);
  if (!main || !main.rest.length) return null;
  const { L, rest } = main;
  const flat = high - low < 1e-9;
  const downTex = got.down.map((d) => { const inside = tex(polarize(fromTerms(d.p))); return d.power === 1 ? (got.down.length > 1 ? `\\left(${inside}\\right)` : inside) : d.power === 0.5 ? `\\sqrt{${inside}}` : `\\left(${inside}\\right)^{${powerTex(d.power)}}`; }).join("");
  const top = (list: readonly Mono[], cut: number) => total(list.map((m) => scaled(m.c, [...(m.i + m.j - cut > 1e-9 ? [Math.abs(m.i + m.j - cut - 1) < 1e-9 ? r : bin("^", r, constant(m.i + m.j - cut))] : []), ...(m.i ? [m.i === 1 ? C : bin("^", C, num(m.i))] : []), ...(m.j ? [m.j === 1 ? S : bin("^", S, num(m.j))] : [])].reduce((a, b) => bin("*", a, b)))));
  const angleDown = got.down.map((d) => { const inside = tex(fromTerms(d.p, C, S)); return d.power === 1 ? inside : d.power === 0.5 ? `\\sqrt{${inside}}` : `\\left(${inside}\\right)^{${powerTex(d.power)}}`; }).join("");
  const short = flat ? tex(tidy(scaled(1 / low, top(rest, e)))) : `\\frac{${tex(top(rest, e))}}{${angleDown}}`;
  const lead = L ? `${numberTex(L)}+` : "";
  notes.say("מציבים ומצמצמים", `f=${L ? `${numberTex(L)}+` : ""}\\frac{${tex(top(rest, 0))}}{${downTex}}=${lead}${isSumText(short) && L ? `\\left(${short}\\right)` : short}`);
  if (L) notes.steps.splice(1, 0, { why: "מפרידים את החלק שקובע", latex: `${w(F)}=${numberTex(L)}+\\frac{${w(fromTerms(rest))}}{${w(productExpr({ c: 1, items: got.down.map((d) => ({ ...d, abs: false })) }))}}` });
  // a tidy number under the least value of what is below
  const f = fraction(low, 40);
  const least = flat ? low : f && Math.abs(f[0] / f[1] - low) < 1e-9 ? low : written(low).exact ? low : Math.max(0.01, Math.floor(low * 100) / 100);
  if (!flat) notes.tell(`המכנה $${angleDown}$ הוא פונקציה רציפה וחיובית של $\\theta$, ותמיד $${angleDown}\\ge ${numberTex(least)}$.`);
  const by = new Map<number, number>();
  for (const m of rest) by.set(m.i + m.j - e, (by.get(m.i + m.j - e) ?? 0) + Math.abs(m.c) / least);
  const bound = [...by].sort((a, b) => a[0] - b[0]).map(([k, c]) => coefficient(c, k === 1 ? "r" : k === 0.5 ? "\\sqrt{r}" : `r^{${powerTex(k)}}`)).join("+");
  notes.say("הסינוס והקוסינוס חסומים ב-$1$, ולכן החסם לא תלוי ב-$\\theta$", `\\left|f${L ? `-${numberTex(L)}` : ""}\\right|\\le ${bound}\\to 0`);
  notes.say("לכן", `${lim(names, "f")}=${numberTex(L)}`);
  return { id: "polar", title: "קוטביות", limit: L, steps: notes.steps };
};
const isSumText = (t: string) => /[+-]/.test(t.replace(/\{[^{}]*\}/g, "").slice(1));

const bounded: Make = (F, names, depth) => {
  if (depth > 2) return null;
  const { c, items } = factorsOf(F);
  const i = items.findIndex((x) => x.power > 0 && Number.isInteger(x.power) && x.base.t === "call" && ["sin", "cos", "atan"].includes(x.base.fn) && !Number.isFinite(strict(x.base.args[0], { x: 0, y: 0 })));
  if (i < 0 || items.length < 2) return null;
  const it = items[i];
  const G = tidy(scaled(c, items.filter((_, k) => k !== i).map(itemExpr).reduce((a, b) => bin("*", a, b))));
  const next = proofs(G, names, depth + 1).find((p) => p.limit === 0);
  if (!next) return null;
  const w = writer(names);
  const M = (it.base as { fn: string }).fn === "atan" ? "\\frac{\\pi}{2}" : "1";
  const notes = new Notes();
  notes.aside("לגורם הזה אין גבול, אבל הוא חסום", `\\left|${w(itemExpr(it))}\\right|\\le ${M}`);
  const size = M === "1" ? abs(w(G)) : `${M}${abs(w(G))}`;
  notes.say("לכן", `${abs(w(F))}\\le ${size}`);
  notes.tell("הגורם השני שואף לאפס:");
  notes.steps.push(...next.steps);
  notes.say("לפי כלל הסנדוויץ'", `0\\le\\left|f\\right|\\le ${size}\\to0\\quad\\Rightarrow\\quad ${lim(names, "f")}=0`);
  return { id: "bounded", title: "חסומה כפול אפס", limit: 0, steps: notes.steps };
};

const infinite: Make = (F, names) => {
  const q = toProduct(F);
  if (!q) return null;
  const free = (p: readonly Mono[]) => p.find((m) => !m.i && !m.j)?.c ?? 0;
  const [up, down] = [q.items.filter((i) => i.power > 0), q.items.filter((i) => i.power < 0)];
  if (!down.length || up.some((i) => !free(i.p)) || down.some((i) => free(i.p))) return null;
  const all = [0.05, 0.005].flatMap((s) => around(valueOf(F), s));
  const sign = Math.sign(all[0]);
  if (!all.every((v) => Math.sign(v) === sign && Math.abs(v) > 1)) return null;
  const w = writer(names);
  const top = up.reduce((s, i) => s * free(i.p) ** i.power, q.c);
  const notes = new Notes();
  const under = productExpr({ c: 1, items: down.map((i) => ({ ...i, power: -i.power })) });
  notes.aside("המונה שואף למספר שאינו אפס, והמכנה לאפס", `${lim(names, `\\left(${w(under)}\\right)`)}=0`);
  notes.tell(`קרוב לנקודה הביטוי תמיד **${sign > 0 ? "חיובי" : "שלילי"}**${up.length ? ` (המונה שואף ל-$${numberTex(top)}$)` : ""}, ולכן הוא גדל בלי גבול בכל כיוון.`);
  notes.say("לכן", `${lim(names, w(F))}=${numberTex(sign * Infinity)}`);
  return { id: "infinite", title: "מכנה ששואף לאפס", limit: sign * Infinity, steps: notes.steps };
};

const sum: Make = (F, names, depth) => {
  if (depth > 0) return null;
  const all = termsOf(F);
  if (all.length < 2) return null;
  // what is defined at the point is one part
  const [good, bad] = [all.filter((t) => Number.isFinite(strict(t, { x: 0, y: 0 }))), all.filter((t) => !Number.isFinite(strict(t, { x: 0, y: 0 })))];
  const groups = [...bad, ...(good.length ? [total(good)] : [])];
  if (groups.length < 2) return null;
  const w = writer(names);
  const notes = new Notes();
  let L = 0;
  notes.tell("מחשבים את הגבול של כל מחובר בנפרד.");
  for (const g of groups) {
    const p = proofs(g, names, depth + 1).find((x) => Number.isFinite(x.limit));
    if (!p) return null;
    notes.tell(`**המחובר $${w(g)}$:**`);
    notes.steps.push(...p.steps);
    L += p.limit;
  }
  notes.say("מחברים", `${lim(names, "f")}=${numberTex(L)}`);
  return { id: "sum", title: "סכום של גבולות", limit: L, steps: notes.steps };
};

const ALL: Make[] = [direct, reduce, one, known, sandwich, polar, bounded, infinite, sum];
/** Every way that works, the one to write first. */
export function proofs(F: Expr, names: Names, depth = 0): Proof[] {
  const out: Proof[] = [];
  for (const make of ALL) {
    let p: Proof | null = null;
    try {
      p = make(F, names, depth);
    } catch {
      // that way isn't for this function
    }
    if (p && !Number.isNaN(p.limit)) out.push(p);
    // nothing is simpler than putting the point in
    if (p && (p.id === "direct" || p.id === "reduce")) break;
    if (out.length && depth) break;
  }
  return out;
}
