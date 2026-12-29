import { build, factorsOf } from "../analysis/factors";
import { integrate } from "../analysis/integrate";
import { constant, scaled, termsOf, total } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { bin, call, evaluate, num, variable, type Expr } from "../investigate/expr";
import { exactly } from "../multi/common";
import { byLikelyUnknown } from "../solve/latexToGgb";
import { isLong, isSum, NoWay, parts, replacePart } from "../steps/common";
import { derivativeOf } from "../steps/derivative";
import { namesOf, solveFormula } from "../steps/formula";
import { isNil, notZero, numberIn, only, r, withConditions, wrap, writeRelation, ZERO, zerosOf, type Outcome } from "./common";
import type { Operation, Relation, Side } from "./read";
import { Engine, envs, sameValue, tex } from "./tidy";

/** The derivative and the integral of both sides, and what a separable equation needs before and after its integral. */

const LEIBNIZ = /^\\frac\{d([a-zA-Z])\}\{d([a-zA-Z])\}$/;
const PRIMED = /^([a-zA-Z])('*)(\([a-zA-Z]\))?$/;
/** The derivative of something that is written as one name. null: a letter that isn't a function. */
function primed(name: string): string | null {
  const l = LEIBNIZ.exec(name);
  if (l) return `${l[1]}''`;
  const m = PRIMED.exec(name);
  return m && (m[2] || m[3]) ? `${m[1]}${m[2]}'${m[3] ?? ""}` : null;
}
function unprimed(name: string): string | null {
  const l = LEIBNIZ.exec(name);
  if (l) return l[1];
  const m = PRIMED.exec(name);
  return m && m[2] ? `${m[1]}${m[2].slice(1)}${m[3] ?? ""}` : null;
}
/** What a function depends on, when only y′ is written: what is there, and otherwise x for y and time for v and N. */
const under = (y: string, names: readonly string[]) => (y[0] !== "x" && (names.includes("x") || (/^[yzufgh]/.test(y) && !names.includes("t"))) ? "x" : "t");
/** `end`: the upper end of an integral, which is usually the variable itself. */
function by(rel: Relation, typed: string | null, end?: string): string {
  if (typed) return typed;
  const names = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  for (const n of names) {
    const v = LEIBNIZ.exec(n)?.[2] ?? /\(([a-zA-Z])\)$/.exec(n)?.[1];
    if (v) return v;
  }
  if (end) return end;
  const y = names.map(unprimed).find((n) => n);
  if (y) return under(y, names);
  const letters = byLikelyUnknown(names.filter(only)).filter((n) => n !== "y" || names.length === 1);
  if (letters.includes("x")) return "x";
  if (letters.includes("t") || rel.sides.some(({ e }) => e.t === "var" && /^[av]$/.test(e.name))) return "t";
  return letters[0] ?? "x";
}

export function derive(rel: Relation, typed: string | null): Outcome {
  if (rel.rels.some((x) => x !== "=")) throw new NoWay("לא גוזרים אי־שוויון: הנגזרות לא שומרות על הסימן");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const v = by(rel, typed);
  const all = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  if (all.some((n) => /^d[a-zA-Z]$/.test(n))) throw new NoWay("כאן יש dx או dy: עושים אינטגרל ולא נגזרת");
  const has = all.includes(v) || all.some((n) => n.endsWith(`(${v})`));
  // when the variable itself isn't there, such as x² + y² = 25 by t, all the letters move with it
  const moving = (n: string) => n !== v && only(n) && (n === "y" || (!has && /[xyzrhsuvAVSPL]/.test(n)));
  const E = new Engine([...rel.sides.map((s) => s.e), ...all.flatMap((n) => (moving(n) ? [variable(`${n}'`)] : []))]);
  const one = (e: Expr): Expr => {
    const terms = namesOf(e).flatMap((n): Expr[] => {
      const d = n === v ? null : primed(n) ?? (moving(n) ? `${n}'` : undefined);
      if (d === undefined) return [];
      if (d === null && n !== v) return [];
      const own = stand(e, n);
      const back = termsOf(own).filter((t) => namesOf(t).includes(HERE)).map((t) => {
        const f = replacePart(replacePart(derivativeOf(t, HERE), variable(HERE), variable(n)), variable("ξ"), variable(HERE));
        return isSum(f) ? total(termsOf(f).map((x) => E.tidy(x))) : E.tidy(f);
      });
      if (!back.length) return [];
      const f = back.length > 1 ? E.sum(back) : back[0];
      return [d === null ? f : isSum(f) ? bin("*", f, variable(d)) : E.tidy(bin("*", f, variable(d)))];
    });
    return terms.length ? (terms.length === 1 ? terms[0] : E.sum(terms)) : ZERO;
  };
  const sides = rel.sides.map((s): Side => ({ e: one(s.e), pm: null }));
  const isFunction = all.some((n) => primed(n) !== null || moving(n));
  return {
    mark: r`\frac{d}{d${v}}`,
    next: writeRelation({ sides, rels: rel.rels }),
    notes: isFunction ? (all.some((n) => moving(n)) ? [`$${all.filter(moving).join(", ")}$ ${all.filter(moving).length > 1 ? "הן פונקציות" : "היא פונקציה"} של $${v}$, ולכן מופיעה הנגזרת הפנימית`] : []) : ["גוזרים שני אגפים רק כשהשוויון נכון לכל ערך של המשתנה. משוואה שמחפשים לה פתרון לא גוזרים"],
  };
}
/** The letter that is being derived gets a name of its own, so that the others are constants. */
const HERE = "x";
const stand = (e: Expr, n: string): Expr => (n === HERE ? e : replacePart(replacePart(e, variable(HERE), variable("ξ")), variable(n), variable(HERE)));

/** y_0, C_1 and y(0) are numbers that have a name. */
const fixed = (n: string) => /_/.test(n) || /\((?![a-zA-Z]\))/.test(n);
const swap = (e: Expr, n: string, by: Expr) => replacePart(e, variable(n), by);

/** An antiderivative of e by x. Other letters are allowed inside a linear expression: 1/(g − kv), e^{−kt}. */
function anti(e: Expr, x: string): Expr {
  const known = integrate(e, x);
  if (known) return known.F;
  const inside = parts(e, (u) => namesOf(u).length > 1 && namesOf(u).includes(x));
  for (const u of inside.sort((a, b) => tex(b).length - tex(a).length)) {
    const E = new Engine([u]);
    const b = E.tidy(swap(u, x, ZERO));
    const a = E.tidy(bin("-", swap(u, x, num(1)), b));
    if (isNil(a) || !sameValue(u, bin("+", bin("*", a, variable(x)), b))) continue;
    const outer = replacePart(e, u, variable(x));
    if (namesOf(outer).some((n) => n !== x)) continue;
    const F = integrate(outer, x);
    const k = E.tidy(bin("/", num(1), a));
    if (F) return k.t === "neg" ? { t: "neg", a: bin("*", k.a, swap(F.F, x, u)) } : bin("*", k, swap(F.F, x, u));
  }
  throw new NoWay("לא מצאתי אינטגרל לאחד האגפים");
}

/** sin 0 and e^0 as numbers, wherever they are. */
function counted(e: Expr, E: Engine): Expr {
  const done = parts(e, (x) => !namesOf(x).length && (x.t === "call" || x.t === "bin")).sort((a, b) => tex(b).length - tex(a).length).reduce((s, x) => {
    if (!Number.isFinite(evaluate(x, {}))) throw new NoWay("הפונקציה לא מוגדרת באחד הגבולות, ולכן אי אפשר להציב אותו");
    const value = exactly(x);
    return value && !isLong(tex(value)) ? replacePart(s, x, value) : s;
  }, e);
  const inside = parts(done, (x) => x.t === "call").reduce((s, x) => replacePart(s, x, { ...x, args: (x as Extract<Expr, { t: "call" }>).args.map((a) => new Engine([a]).tidy(a)) } as Expr), done);
  return total(termsOf(inside).map((t) => E.tidy(t)));
}

export function integral(rel: Relation, { v: typed, from, to, value, of }: Extract<Operation, { kind: "integrate" }>): Outcome {
  if (rel.rels.some((x) => x !== "=") || rel.sides.length !== 2) throw new NoWay("אינטגרל עושים כאן על שני אגפים של שוויון");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const names = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  const separated = names.filter((n) => /^d[a-zA-Z]$/.test(n)).map((n) => n[1]);
  const right = separated.find((n) => namesOf(rel.sides[1].e).includes(`d${n}`));
  const end = to?.t === "var" && (separated.length ? separated.includes(to.name) : /^[xt]$/.test(to.name)) ? to.name : undefined;
  const v = typed ?? (separated.length ? end ?? ["t", "x"].find((n) => separated.includes(n)) ?? right! : by(rel, null, end));
  const E = new Engine([...rel.sides.map((s) => s.e), variable(v)]);
  /** What moves with the variable. */
  const functions = new Set(separated.filter((n) => n !== v));
  const notes: string[] = [];
  let logs = false;
  const term = (t: Expr, x: string): Expr => {
    const { c, items } = factorsOf(t);
    const out = items.filter((i) => !namesOf(i.base).includes(x));
    const inner = items.filter((i) => namesOf(i.base).includes(x));
    // what is a function of x can't stay inside, except for a derivative that stands alone
    const own = out.find((i) => unprimed(i.base.t === "var" ? i.base.name : "") !== null);
    if (own && own.power === 1 && !inner.length && !out.some((i) => i !== own && i.base.t === "var" && !only(i.base.name) && !fixed(i.base.name))) {
      const name = unprimed((own.base as { name: string }).name)!;
      functions.add(name);
      return E.tidy(bin("*", build(c, out.filter((i) => i !== own)), variable(name)));
    }
    if (out.some((i) => namesOf(i.base).some((n) => (!only(n) && !fixed(n)) || (n === "y" && x !== "y")))) throw new NoWay("כאן יש פונקציה שלא יודעים מה האינטגרל שלה. אפשר להפריד משתנים קודם");
    const F = anti(build(1, inner), x);
    if (tex(F).includes(r`\ln`)) logs = true;
    return out.length || c !== 1 ? E.scale(F, build(c, out), false) : F;
  };
  const ends = from ? r`_{${tex(from)}}^{${tex(to ?? variable(v))}}` : "";
  /** The antiderivative of a side, or how it's written when it has none. */
  const one = (e: Expr, other: Expr): Expr | string => {
    if (isNil(e)) return ZERO;
    const d = namesOf(e).find((n) => /^d[a-zA-Z]$/.test(n));
    if (d) {
      const f = E.tidy(bin("/", e, variable(d)));
      if (namesOf(f).includes(d)) throw new NoWay(`כל איבר באגף צריך להיות כפול $${d}$`);
      if (namesOf(f).some((n) => n !== d[1] && (n === "x" || n === "y"))) throw new NoWay("קודם מפרידים משתנים: באגף אחד רק y ובאגף השני רק x");
      return total(termsOf(f).map((t) => term(t, d[1])));
    }
    if (separated.length) throw new NoWay("באגף אחד חסר dx או dy");
    // v = 3t²: v isn't a constant here
    const alone = e.t === "var" && e.name !== v && !fixed(e.name) && unprimed(e.name) === null ? e.name : null;
    const [letter, arg] = [alone?.[0] ?? "", alone?.slice(1) ?? ""];
    const changes = namesOf(other).some((n) => unprimed(n) !== null);
    const next = v === "t" && !changes ? { a: "v", v: "x" }[letter] : undefined;
    if (alone && next) {
      if (namesOf(other).some((n) => n === next || n === `${next}(${v})`)) throw new NoWay(`$${next}$ תלוי ב-$t$, ולכן צריך לכתוב $${letter}=\\frac{d${next}}{dt}$ ולהפריד משתנים`);
      functions.add(next + arg);
      notes.push(`$${letter}=\\frac{d${next}}{dt}$, ולכן האינטגרל שלו הוא $${next}$`);
      return variable(next + arg);
    }
    if (alone && (arg === `(${v})` || namesOf(other).includes(v))) return r`\int${ends} ${alone}\,d${v}`;
    return total(termsOf(e).map((t) => term(t, v)));
  };
  const [L, R] = rel.sides.map((s) => s.e);
  const F = [one(L, R), one(R, L)];
  const mark = r`\int${ends}${separated.length ? "" : ` d${v}`}`;
  if (logs) notes.push("אם האינטגרל נותן לוגריתם, בפנים יש ערך מוחלט");
  const write = (x: Expr | string) => (typeof x === "string" ? x : tex(x));
  if (!from) {
    const C = names.includes("C") ? (names.includes("C_1") ? "C_2" : "C_1") : "C";
    const [a, b] = F;
    return { mark, next: `${write(a)}=${typeof b !== "string" && isNil(b) ? C : `${write(b)}+${C}`}`, notes: [`הקבוע $${C}$ נכתב פעם אחת, באגף ימין`, ...notes] };
  }

  if (value && functions.size !== 1) throw new NoWay("תנאי ההתחלה צריך להיות של פונקציה אחת, שהנגזרת שלה במשוואה");
  if (of && ![...functions][0].startsWith(of)) throw new NoWay(`תנאי ההתחלה הוא של $${of}$, והאינטגרל נותן את $${[...functions][0]}$`);
  const last = to ?? variable(v);
  const same = last.t === "var" && last.name === v;
  const at = (e: Expr, end: Expr, own: (n: string) => Expr) => [...functions].reduce((x, n) => swap(x, n, own(n)), swap(e, v, end));
  const named = (n: string, end: Expr) => variable(`${n.replace(/\(.*\)$/, "")}${tex(end).includes("frac") ? r`\left(${tex(end)}\right)` : `(${tex(end)})`}`);
  const between = (F: Expr | string, f: Expr): Expr | string => {
    if (typeof F === "string") return F;
    // y(0) = 3, and what is inside ln|y| is never zero on the way, so it stays positive
    const e = parts(F, (x) => x.t === "call" && x.fn === "abs").reduce((s, x) => {
      const u = (x as Extract<Expr, { t: "call" }>).args[0];
      const start = numberIn(at(u, from, (n) => value ?? named(n, from)));
      return !start ? s : replacePart(s, x, start > 0 ? u : new Engine([u]).tidy(scaled(-1, u)));
    }, F);
    const [high, low] = [at(e, last, (n) => (same ? variable(n) : named(n, last))), at(e, from, (n) => value ?? named(n, from))];
    const Z = new Engine([high, low]);
    const out = Z.sum([...termsOf(same ? high : counted(high, Z)), ...termsOf(counted(low, Z)).map((t) => scaled(-1, t))]);
    const [a, b] = [numberIn(from), numberIn(last)];
    // 1/x² from −1 to 1 has an antiderivative, and no integral
    const g = replacePart(f, variable(`d${v}`), num(1));
    if (a !== null && b !== null && namesOf(g).every((n) => n === v) && !(Math.abs(quad((x) => evaluate(g, { [v]: x }), a, b) - evaluate(out, {})) < 1e-6 * (1 + Math.abs(evaluate(out, {}))))) throw new NoWay("הפונקציה לא מוגדרת או לא רציפה בכל הקטע, ולכן אי אפשר להציב את הגבולות");
    return out;
  };
  const sides = [between(F[0], L), between(F[1], R)];
  const shown = F.filter((x): x is Expr => typeof x !== "string" && x.t !== "var" && namesOf(x).includes(v)).map((x) => r`\left[${tex(x)}\right]${ends}`);
  return { mark, next: sides.map(write).join("="), notes: [...(shown.length ? [`ההצבה בגבולות: $${shown.join(r`,\ `)}$`] : []), ...notes] };
}

// ---------- a separable equation ----------

/** −3x, −1/x. Of a sum, the first term. */
const negative = (e: Expr): boolean => e.t === "neg" || (e.t === "num" && e.v < 0) || (e.t === "bin" && negative(e.a));
/** (y·dy)/(y² + 1), 2x dx, dy/y. */
function beside(e: Expr, d: string): string {
  const [top, low] = e.t === "bin" && e.op === "/" ? [e.a, e.b] : [e, null];
  const minus = negative(top);
  const sign = minus && !isSum(top) ? "-" : "";
  const up = sign ? scaled(-1, top) : top;
  const above = numberIn(up) === 1 ? d : `${isSum(up) ? wrap(up) : tex(up)}\\,${d}`;
  return low ? r`${sign}\frac{${above}}{${tex(low)}}` : sign + above;
}

/** f = g(x)·h(y), with every number and every other letter in g. */
function split(f: Expr, x: string, y: string): { g: Expr; h: Expr } | null {
  const E = new Engine([f, variable(x), variable(y)]);
  const has = (e: Expr, n: string) => namesOf(e).includes(n);
  const { c, items } = factorsOf(f);
  const mine = items.filter((i) => has(i.base, y));
  if (mine.every((i) => !has(i.base, x) && !(isSum(i.base) && mine.length === 1))) return { g: build(c, items.filter((i) => !mine.includes(i))), h: build(1, mine) };
  const put = (n: string, k: number) => E.tidy(swap(f, n, num(k)));
  let best: { g: Expr; h: Expr } | null = null;
  // f(x, y) = f(x, b)·f(a, y) / f(a, b)
  for (const [a, b] of [1, 2, 0, -1].flatMap((a) => [1, 2, 0, -1].map((b) => [a, b]))) {
    let h = put(x, a);
    if (isNil(h) || !Number.isFinite(evaluate(h, envs(namesOf(h))[0]))) continue;
    try {
      // the factors without y go with x
      const { items } = factorsOf(E.over(E.read(h), true));
      const own = items.filter((i) => has(i.base, y));
      if (own.length) h = build(1, own);
    } catch {
      // a function that the exact calculation doesn't know stays as it is
    }
    const under = swap(h, y, num(b));
    if (isNil(under)) continue;
    const g = E.tidy(bin("/", put(y, b), under));
    if (has(g, y) || has(h, x) || !sameValue(bin("*", g, h), f)) continue;
    if (!best || (tex(g) + tex(h)).length < (tex(best.g) + tex(best.h)).length) best = { g, h };
  }
  return best;
}

/** dy/dx = xy becomes dy/y = x dx. */
export function separate(rel: Relation): Outcome {
  if (rel.rels.join() !== "=" || rel.sides.some((s) => s.pm)) throw new NoWay("מפרידים משתנים במשוואה עם שני אגפים");
  const all = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  const slopes = all.filter((n) => LEIBNIZ.test(n) || (unprimed(n) !== null && !/''/.test(n)));
  const letters = all.filter((n) => /^d[a-zA-Z]$/.test(n)).map((n) => n[1]);
  if (all.some((n) => /''/.test(n))) throw new NoWay("הפרדת משתנים היא למשוואה מסדר ראשון, וכאן יש נגזרת שנייה");
  if (slopes.length + (letters.length === 2 ? 1 : 0) !== 1) throw new NoWay("כדי להפריד משתנים צריך משוואה עם נגזרת אחת, למשל dy/dx=xy");
  const x = slopes.length ? LEIBNIZ.exec(slopes[0])?.[2] ?? /\(([a-zA-Z])\)$/.exec(slopes[0])?.[1] ?? under(slopes[0], all) : ["t", "x"].find((n) => letters.includes(n)) ?? letters[1];
  const y = slopes.length ? unprimed(slopes[0])!.replace(/\(.*\)$/, "") : letters.find((n) => n !== x)!;
  const D = "Δ";
  const whole = bin("-", rel.sides[0].e, rel.sides[1].e);
  const plain = swap(slopes.length ? swap(whole, slopes[0], variable(D)) : swap(swap(whole, `d${y}`, variable(D)), `d${x}`, num(1)), `${y}(${x})`, variable(y));
  const E = new Engine([plain]);
  // αD + β = 0
  const b = E.tidy(swap(plain, D, ZERO));
  const a = E.tidy(bin("-", swap(plain, D, num(1)), b));
  if (isNil(a) || !sameValue(plain, bin("+", bin("*", a, variable(D)), b))) throw new NoWay("הנגזרת צריכה להופיע במשוואה בחזקת 1");
  const f = E.tidy(scaled(-1, bin("/", b, a)));
  if (isNil(f)) throw new NoWay("הנגזרת היא אפס, ולכן הפונקציה קבועה");
  const found = split(f, x, y);
  if (!found) throw new NoWay(`אי אפשר להפריד כאן משתנים: $${tex(f)}$ הוא לא מכפלה של ביטוי ב-$${x}$ בביטוי ב-$${y}$`);
  const { h } = found;
  // m dv/(mg − kv) = dt: a letter under the side of the variable goes back to the function
  const low = found.g.t === "bin" && found.g.op === "/" && namesOf(found.g.b).length && !namesOf(found.g.b).includes(x) ? found.g : null;
  let g = low ? low.a : found.g;
  let inverse = low ? E.tidy(bin("/", low.b, h)) : h.t === "bin" && h.op === "/" ? (numberIn(h.a) === 1 ? h.b : bin("/", h.b, h.a)) : numberIn(h) === 1 ? num(1) : bin("/", num(1), h);
  if (inverse.t !== "bin" || inverse.op !== "/") inverse = E.tidy(inverse);
  // (1 − y²) dy = x² dx, and dy/(y(1 − y)) = dx
  const turn = negative(g) && !isSum(g) && (isSum(inverse) ? inverse : numberIn(g) !== null ? parts(inverse, (e) => isSum(e) && namesOf(e).includes(y))[0] : null);
  if (turn) [g, inverse] = [scaled(-1, g), replacePart(inverse, turn, new Engine([turn]).tidy(scaled(-1, turn)))];
  const zeros = namesOf(h).includes(y) ? zerosOf(h)?.at ?? [] : [];
  const conditions = namesOf(h).includes(y) ? notZero(h).filter((c) => c.includes(y)) : [];
  return {
    mark: r`\cdot ${beside(inverse, `d${x}`)}`,
    next: withConditions(`${beside(inverse, `d${y}`)}=${beside(g, `d${x}`)}`, conditions),
    notes: zeros.length ? [`$${zeros.map((z) => `${y}=${z.latex}`).join(r`,\ `)}$ ${zeros.length > 1 ? "הם פתרונות" : "הוא פתרון"} של המשוואה, ובחילוק ${zeros.length > 1 ? "הם הולכים" : "הוא הולך"} לאיבוד. כדאי לכתוב ${zeros.length > 1 ? "אותם" : "אותו"} בנפרד`] : [],
  };
}

/** From ln|y| = x² + C to y = C₁e^{x²}: what the integral of a separable equation needs in the end. */
export function isolate(rel: Relation, typed: string | null): Outcome {
  if (rel.rels.join() !== "=" || rel.sides.some((s) => s.pm)) throw new NoWay("מבודדים במשוואה עם שני אגפים, בלי ±");
  const [L, R] = rel.sides.map((s) => s.e);
  const all = [...new Set([...namesOf(L), ...namesOf(R)])];
  if (all.some((n) => unprimed(n) !== null || /^d[a-zA-Z]$/.test(n))) throw new NoWay("קודם עושים אינטגרל, ואחר כך מבודדים את הפונקציה");
  const C = ["C_2", "C_1", "C"].find((n) => all.includes(n));
  // the unknown function: alone on the side without the constant
  const [mine, other] = (typed ? namesOf(R).includes(typed) : C && namesOf(L).includes(C) && !namesOf(R).includes(C)) ? [R, L] : [L, R];
  const y = (typed ? [typed] : ["y", ...namesOf(mine).filter((n) => !fixed(n) && !/^[gkmxt]$/.test(n)), ...namesOf(mine).filter((n) => !fixed(n))]).find((n) => namesOf(mine).includes(n) && !namesOf(other).includes(n));
  if (!y) throw new NoWay(typed ? `אי אפשר לבודד את $${typed}$: היא צריכה להופיע באגף אחד בלבד` : "לא מצאתי מה לבודד: באגף אחד צריך להיות הפונקציה, ובאגף השני המשתנה");
  if (mine.t === "var") throw new NoWay(`$${y}$ כבר מבודד`);
  let [left, right, given]: [Expr, Expr, string] = [mine, other, ""];
  const free = C && termsOf(other).some((t) => t.t === "var" && t.name === C) && termsOf(other).filter((t) => namesOf(t).includes(C)).length === 1;
  const fresh = C === "C" ? "C_1" : "C_2";
  const E = new Engine([L, R, ...(free ? [variable(fresh)] : [])]);
  const [own, still] = [true, false].map((x) => termsOf(mine).filter((t) => namesOf(t).includes(y) === x));
  const rest = [...termsOf(other).filter((t) => !(free && t.t === "var" && t.name === C)), ...still.map((t) => scaled(-1, t))].filter((t) => !isNil(t));
  /** k·ln|u| */
  const logOf = (t: Expr) => {
    const [ln] = parts(t, (x) => x.t === "call" && x.fn === "ln");
    const k = ln && E.tidy(bin("/", t, ln));
    if (!k || ln.t !== "call" || !sameValue(bin("*", k, ln), t) || namesOf(k).includes(y)) return null;
    const [u] = ln.args;
    return { k, of: u.t === "call" && u.fn === "abs" ? u.args[0] : u, bars: u.t === "call" && u.fn === "abs" };
  };
  const logs = own.map(logOf);
  if (logs.every((l) => l)) {
    const list = logs as NonNullable<(typeof logs)[number]>[];
    const k = list[0].k;
    const powers = list.map((l) => numberIn(E.tidy(bin("/", l.k, k))));
    if (powers.some((p) => p === null || !Number.isInteger(p))) throw new NoWay("הלוגריתמים לא מתאחדים לאחד, ולכן אי אפשר לבודד");
    const raised = (e: Expr, p: number) => (p === 1 ? e : bin("^", e, constant(p)));
    left = list.reduce<Expr | null>((s, l, i) => { const x = raised(l.of, Math.abs(powers[i]!)); return !s ? x : bin(powers[i]! > 0 ? "*" : "/", s, x); }, null)!;
    // ln x among the terms comes down: e^{2 ln x} is x²
    const up = rest.map((t) => { const e = E.scale(t, k, true); const l = logOf(e); const p = l && numberIn(l.k); return { e, down: l && p !== null ? { p: p!, l } : null }; });
    const exponent = up.filter((u) => !u.down).map((u) => u.e);
    const all = up.flatMap(({ down }) => (down ? [raised(down.l.bars && (!Number.isInteger(down.p) || (down.p % 2 && !list.some((x) => x.bars))) ? call("abs", down.l.of) : down.l.of, down.p)] : []));
    if (free) all.unshift(variable(fresh));
    if (exponent.length) all.push(bin("^", { t: "const", name: "e" }, E.sum(exponent)));
    right = all.reduce((s, x) => bin("*", s, x));
    // without a constant the sign isn't known, unless v₀ carries it
    if (!free && list.some((l) => l.bars) && !up.some((u) => u.down?.l.bars && namesOf(u.down.l.of).every(fixed))) left = call("abs", left);
    if (free) given = `${fresh}=${list.some((l) => l.bars) ? r`\pm ` : ""}e^{${tex(E.scale(variable(C), k, true))}}`;
  } else if (free && own.length === 1) {
    const k = E.tidy(bin("/", own[0], build(1, factorsOf(own[0]).items.filter((i) => namesOf(i.base).includes(y)))));
    if (numberIn(k) !== 1 && namesOf(k).every((n) => only(n) && !/[xt]/.test(n))) {
      left = E.scale(own[0], k, true);
      right = total([...rest.map((t) => E.scale(t, k, true)), variable(fresh)]);
      given = `${fresh}=${tex(E.scale(variable(C), k, true))}`;
    }
  }
  // the letters of a formula are positive there, and x here may be negative
  const bars = parts(right, (e) => e.t === "call" && e.fn === "abs" && !namesOf(e).includes(y));
  const spare = bars.map((_, i) => "ΥΗΚΝΤΖ"[i]);
  const out = solveFormula(left, bars.reduce((e, x, i) => replacePart(e, x, variable(spare[i])), right), y, true);
  if (!out.found.length) throw new NoWay("לא הצלחתי לבודד את הפונקציה");
  return {
    mark: "",
    next: withConditions(bars.reduce((s, x, i) => s.split(spare[i]).join(tex(x)), out.answer), given ? [given] : []),
    notes: [
      ...(given ? [`$${given}$ הוא קבוע חדש, ולכן נותנים לו שם חדש`] : []),
      ...(given.includes("e^") && logs.length === 1 ? [`עבור $${fresh}=0$ מקבלים גם את הפתרון הקבוע שאבד בחילוק`] : []),
    ],
  };
}
