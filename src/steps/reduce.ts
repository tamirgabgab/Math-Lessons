import { samplesOf } from "../letters/cases";
import { factorRing, gcdRing, LETTERS, MOST, ONE, slotRing, slotsOf, World, type Frac } from "../letters/world";
import { constant, fromPoly, hasVariable, termsOf, toPoly, total } from "../analysis/poly";
import { expand } from "../analysis/simplify";
import { bin, call, evaluate, neg, num, variable, type Env, type Expr } from "../investigate/expr";
import { fraction, gcd, isSum, Notes, NoWay, parts, replacePart, splitSquare, tex as plainTex, type Solved } from "./common";
import { powerIn } from "./equation";
import { greek, namesOf } from "./formula";
import { asNumber, divideRing, nothing, stretch, times, type Ring } from "./ring";

/**
 * Simplifying an expression line by line: factorials, logarithms, powers, roots and fractions.
 * Every line is the whole expression again, so the solution reads as one chain of equalities.
 */

type Call = Extract<Expr, { t: "call" }>;
type Bin = Extract<Expr, { t: "bin" }>;
const E: Expr = { t: "const", name: "e" };
const one = (e: Expr) => e.t === "num" && e.v === 1;
const isCall = (e: Expr, ...names: string[]): e is Call => e.t === "call" && names.includes(e.fn);
const isPow = (e: Expr): e is Bin => e.t === "bin" && e.op === "^";
const isLog = (e: Expr): e is Call => isCall(e, "ln", "lg", "log");
const isRoot = (e: Expr): e is Call => isCall(e, "sqrt", "cbrt", "nroot");
const raw = (op: Bin["op"], a: Expr, b: Expr): Expr => ({ t: "bin", op, a, b });
const product = (list: readonly Expr[]): Expr => list.filter((x) => !one(x)).reduce<Expr>((a, b) => bin("*", a, b), num(1));
const over = (up: readonly Expr[], down: readonly Expr[]): Expr => { const low = product(down); return one(low) ? product(up) : raw("/", product(up), low); };
const map = (e: Expr, f: (x: Expr) => Expr): Expr => f(e.t === "neg" ? { t: "neg", a: map(e.a, f) } : e.t === "bin" ? { ...e, a: map(e.a, f), b: map(e.b, f) } : e.t === "call" ? { ...e, args: e.args.map((x) => map(x, f)) } : e);
const holdsAny = (e: Expr, test: (x: Expr) => boolean) => parts(e, test).length > 0;
/** The factors of a product, above and below. */
function flat(e: Expr): { up: Expr[]; down: Expr[] } {
  if (e.t === "neg") { const f = flat(e.a); return { up: [num(-1), ...f.up], down: f.down }; }
  if (e.t === "bin" && e.op === "*") { const [a, b] = [flat(e.a), flat(e.b)]; return { up: [...a.up, ...b.up], down: [...a.down, ...b.down] }; }
  if (e.t === "bin" && e.op === "/") { const [a, b] = [flat(e.a), flat(e.b)]; return { up: [...a.up, ...b.down], down: [...a.down, ...b.up] }; }
  return { up: [e], down: [] };
}
const primes = (n: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let p = 2; p * p <= n; p++) { let k = 0; while (n % p === 0) { n /= p; k++; } if (k) out.push([p, k]); }
  return n > 1 ? [...out, [n, 1]] : out;
};

export interface Simplified extends Solved {
  /** A letter may be negative, and it changes the answer: √(x²) is |x|. */
  signs: boolean;
}

/** Can the expression be simplified here at all? A plain number or a letter can't. */
export const worthSimplifying = (e: Expr) => e.t === "bin" || e.t === "neg" || e.t === "call";

export function simplifySteps(e0: Expr, positive = false): Simplified {
  const letters = namesOf(e0);
  if (letters.length > LETTERS) throw new NoWay(`יש בביטוי יותר מ-${LETTERS} אותיות`);
  const notes = new Notes();
  const whole = holdsAny(e0, (x) => isCall(x, "fact", "nCr"));
  const finite = (env: Env) => Number.isFinite(evaluate(e0, env));
  const envs: Env[] = whole
    ? Array.from({ length: 9 }, (_, i) => Object.fromEntries(letters.map((l, j) => [l, i + 4 + (letters.length - j - 1) * 0 + j]))).filter(finite)
    : letters.length ? samplesOf(letters.slice(0, 4), (env) => { const full = fill(env); return finite(full) && (!positive || Object.values(full).every((x) => x > 0)); }).map(fill) : [{}];
  function fill(env: Env): Env { return { ...Object.fromEntries(letters.map((l, i) => [l, 1.3 + 0.37 * i])), ...env }; }
  if (!envs.length || (!letters.length && !finite({}))) throw new NoWay("הביטוי לא מוגדר");

  /** Parts that stay as they are, each under a name of its own. */
  const hidden = new Map<string, Expr>();
  const show = (e: Expr): Expr => map(e, (x) => (x.t === "var" && hidden.has(x.name) ? show(hidden.get(x.name)!) : x));
  const tex = (e: Expr) => greek(plainTex(map(show(e), (x) => {
    const f = isPow(x) && !hasVariable(x.b) ? fraction(evaluate(x.b, {}), 24) : null;
    if (!isPow(x) || !f || f[1] === 1 || Math.abs(f[0]) <= f[1]) return x;
    const base = plainTex(x.a);
    return variable(`${x.a.t === "var" || (x.a.t === "num" && x.a.v >= 0) ? `{${base}}` : `\\left(${base}\\right)`}^{${f[0] < 0 ? "-" : ""}\\frac{${Math.abs(f[0])}}{${f[1]}}}`);
  }))).replace(/([a-z)\d]) (?=[a-z]!)/g, "$1\\cdot ");
  const order = (e: Expr) => (isSum(e) ? termsOf(e).map((t) => tex(t)).sort().join("|") : "");
  let cur = e0;
  notes.aside("הביטוי", tex(e0));
  let last = tex(e0);
  const line = (why: string, e: Expr, latex = tex(e)) => {
    const sameTerms = isSum(e) && order(e) === order(cur) && last === tex(cur);
    cur = e;
    if (sameTerms) return;
    if (latex.replace(/\s|\\left|\\right|\\cdot/g, "") === last.replace(/\s|\\left|\\right|\\cdot/g, "")) return;
    last = latex;
    notes.aside(why, `=${latex}`);
  };
  /** Something in between that is only written. */
  const world = (e: Expr) => {
    const names = namesOf(e);
    // one letter, or x with parameters; otherwise all of them are equal, by their order: 4ab, n·n!
    const alone = names.length === 1 || (names.includes("x") && !names.some((n) => n === "y" || n === "z" || hidden.has(n)));
    const v = names.length === 0 ? "x" : names.length === 1 ? names[0] : alone ? "x" : "NONE";
    const rest = names.filter((n) => n !== v).sort((a, b) => Number(hidden.has(a)) - Number(hidden.has(b)) || a.localeCompare(b));
    if (rest.length > LETTERS) throw new NoWay("יש בביטוי יותר מדי חלקים שונים");
    const W = new World(v, rest, Math.max(0, rest.length - MOST));
    W.samples = envs.map((env) => Object.fromEntries([...names.map((n) => [n, hidden.has(n) ? evaluate(show(variable(n)), env) : env[n]]), ["NONE", 1]]));
    return W;
  };
  const hide = (e: Expr, test: (x: Expr) => boolean): Expr => parts(e, test).reduce((x, p) => {
    const known = [...hidden].find(([, y]) => JSON.stringify(y) === JSON.stringify(p));
    const name = known?.[0] ?? `Q${hidden.size + 1}`;
    if (!known) hidden.set(name, p);
    return replacePart(x, p, variable(name));
  }, e);

  factorials();
  logarithms();
  if (hasVariable(cur) || cur.t !== "num") {
    // n(n − 1) is already the answer
    const done = whole && hasVariable(cur) && !isSum(cur) && !holdsAny(cur, (x) => x.t === "bin" && x.op === "/" && hasVariable(x.b));
    if (!done && !powers()) {
      letterExponents();
      roots();
      algebra();
    }
  }

  const waves = holdsAny(e0, (x) => isCall(x, "sin", "cos", "tan"));
  if (waves && letters.length) {
    const values = envs.map((env) => evaluate(show(cur), env)).filter(Number.isFinite);
    const f = values.length > 3 && values.every((x) => Math.abs(x - values[0]) < 1e-9) ? fraction(values[0], 60) : null;
    if (f) line("לפי הזהות $\\sin^2\\alpha+\\cos^2\\alpha=1$", constant(f[0] / f[1]));
  }
  const checks = envs.flatMap((env) => {
    const [a, b] = [evaluate(e0, env), evaluate(show(cur), env)];
    return Number.isFinite(a) && Number.isFinite(b) ? [Math.abs(a - b) < 1e-7 * (1 + Math.abs(a))] : [];
  });
  const answer = tex(cur);
  if (notes.steps.length === 1) notes.tell(waves ? "אין כאן איברים דומים לכנס. לזהויות של סינוס וקוסינוס יש את הכלי \"טריגונומטריה\"." : "הביטוי כבר כתוב בצורה הפשוטה ביותר.");
  const value = evaluate(show(cur), {});
  const notesOut = [
    ...(letters.length && holdsAny(e0, (x) => x.t === "bin" && x.op === "/" && hasVariable(x.b)) ? ["הפישוט נכון כשהמכנים לא מתאפסים."] : []),
    ...(!letters.length && !fraction(value, 400) ? [`בקירוב ${Number(value.toFixed(4))}.`] : []),
  ];
  return { steps: notes.steps, answer, verified: checks.length > 0 && checks.every(Boolean), signs: letters.length > 0 && holdsAny(e0, (x) => isRoot(x) || isLog(x) || (isPow(x) && !hasVariable(x.b) && !Number.isInteger(evaluate(x.b, {})))), note: notesOut.join(" ") || undefined };

  // ---------- factorials ----------

  function factorials() {
    if (!whole) return;
    line("המקדם הבינומי: $\\binom{n}{k}=\\frac{n!}{k!\\,(n-k)!}$", map(cur, (x) => {
      if (!isCall(x, "nCr")) return x;
      const [n, k] = x.args;
      const rest = hasVariable(n) || hasVariable(k) ? sum(bin("-", n, k)) : num(evaluate(n, {}) - evaluate(k, {}));
      return raw("/", call("fact", n), bin("*", call("fact", k), call("fact", rest)));
    }));
    const gap = (a: Expr, b: Expr) => {
      const ds = envs.map((env) => evaluate(a, env) - evaluate(b, env));
      return ds.every((d) => d === ds[0]) && Number.isInteger(ds[0]) ? ds[0] : null;
    };
    const open = (f: Call, b: Expr, d: number) => [...Array.from({ length: d }, (_, k) => sum(bin("-", f.args[0], num(k)))), call("fact", b)].reduce((x, y) => bin("*", x, y));
    const isFact = (x: Expr): x is Call => isCall(x, "fact");
    line("פותחים את העצרת הגדולה עד לקטנה: $n!=n\\cdot(n-1)!$", map(cur, (x) => {
      if (!(x.t === "bin" && x.op === "/")) return x;
      const { up, down } = flat(x);
      const against = (list: readonly Expr[], other: readonly Expr[]) => {
        const free = other.filter(isFact);
        return list.map((f) => {
          if (!isFact(f)) return f;
          const best = free.map((g) => ({ g, d: gap(f.args[0], g.args[0]) })).filter((y): y is { g: Call; d: number } => y.d !== null && y.d > 0 && y.d <= 8).sort((a, b) => a.d - b.d)[0];
          if (!best) return f;
          free.splice(free.indexOf(best.g), 1);
          return open(f, best.g.args[0], best.d);
        });
      };
      return over(against(up, down), against(down, up));
    }));
    // the same factorial above and below
    const cancelled = map(cur, (x) => {
      if (!(x.t === "bin" && x.op === "/")) return x;
      const { up, down } = flat(x);
      for (const f of [...up]) {
        const j = isCall(f, "fact") ? down.findIndex((g) => JSON.stringify(g) === JSON.stringify(f)) : -1;
        if (j >= 0) { up.splice(up.indexOf(f), 1); down.splice(j, 1); }
      }
      return over(up, down);
    });
    line("מצמצמים את העצרת המשותפת", cancelled);
    if (isSum(cur)) {
      let opened = cur;
      const list = (parts(cur, isFact) as Call[]).filter((f) => hasVariable(f));
      for (const f of list) {
        const low = list.map((g) => ({ g, d: gap(f.args[0], g.args[0]) })).filter((y): y is { g: Call; d: number } => y.d !== null && y.d > 0 && y.d <= 8).sort((a, b) => b.d - a.d)[0];
        if (low) opened = replacePart(opened, f, open(f, low.g.args[0], low.d));
      }
      line("פותחים את העצרת הגדולה עד לקטנה: $n!=n\\cdot(n-1)!$", opened);
    }
    line("מחשבים", map(cur, (x) => (isCall(x, "fact") && !hasVariable(x) ? num(evaluate(x, {})) : x)));
    cur = hide(cur, (x) => isCall(x, "fact"));
  }
  /** n + 1 − 2 is n − 1. */
  function sum(e: Expr): Expr {
    const W = world(e);
    return W.write(W.read(e));
  }

  // ---------- logarithms ----------

  function baseOf(x: Call): Expr { return x.fn === "lg" ? num(10) : x.fn === "log" && x.args.length > 1 ? x.args[0] : E; }
  function inside(x: Call): Expr { return x.args[x.args.length - 1]; }
  function rational(x: Expr): number | null { const f = hasVariable(x) ? null : fraction(evaluate(x, {}), 60); return f && f[0] / f[1]; }
  function logarithms() {
    if (!holdsAny(cur, isLog)) return;
    line("$a^{\\log_a b}=b$, כי הלוגריתם הוא המעריך שמחזיר את $b$", map(cur, (x) => {
      if (!isPow(x)) return x;
      const { up, down } = flat(x.b);
      const i = up.findIndex((f) => isLog(f) && same(baseOf(f), x.a));
      if (i < 0 || down.length) return x;
      const rest = product(up.filter((_, j) => j !== i));
      return bin("^", inside(up[i] as Call), rest);
    }));
    line("$\\log_a a^b=b$", map(cur, (x) => (isLog(x) && isPow(inside(x)) && same((inside(x) as Bin).a, baseOf(x)) ? (inside(x) as Bin).b : isLog(x) && same(inside(x), baseOf(x)) ? num(1) : x)));
    if (!holdsAny(cur, isLog)) return;
    const logs = parts(cur, isLog) as Call[];
    if (logs.every((x) => rational(x) !== null)) {
      line("מחשבים כל לוגריתם: באיזו חזקה מעלים את הבסיס", map(cur, (x) => (isLog(x) ? constant(rational(x)!) : x)));
      return;
    }
    const terms = termsOf(cur).map((t) => {
      const { up, down } = flat(t);
      const own = up.filter(isLog);
      const others = [...up.filter((x) => !isLog(x)), ...down];
      if (own.length > 1 || down.some((x) => holdsAny(x, isLog)) || others.some((x) => hasVariable(x) || holdsAny(x, isLog))) return null;
      return { c: evaluate(over(up.filter((x) => !isLog(x)), down), {}), log: (own[0] as Call | undefined) ?? null };
    });
    if (terms.some((t) => !t)) {
      // log₂3·log₃4
      const value = rational(cur);
      if (value !== null) {
        line("עוברים לבסיס אחד: $\\log_a b=\\frac{\\ln b}{\\ln a}$", map(cur, (x) => (isLog(x) ? (same(baseOf(x), E) ? x : raw("/", call("ln", inside(x)), call("ln", baseOf(x)))) : x)));
        line("מצמצמים", constant(value));
      } else cur = hide(cur, isLog);
      return;
    }
    const all = terms as { c: number; log: Call | null }[];
    const withLog = all.filter((t): t is { c: number; log: Call } => !!t.log);
    const base = baseOf(withLog[0].log);
    const write = (x: Expr): Expr => ({ ...withLog[0].log, args: [...withLog[0].log.args.slice(0, -1), x] });
    if (withLog.length > 1 && withLog.every((t) => same(baseOf(t.log), base)) && withLog.every((t) => fraction(t.c, 12))) {
      const rest = all.filter((t) => !t.log).reduce((s, t) => s + t.c, 0);
      const powered = withLog.map((t) => ({ s: Math.sign(t.c), f: Math.abs(t.c) === 1 ? inside(t.log) : raised(inside(t.log), Math.abs(t.c)) }));
      const join = (list: readonly Expr[]) => total([...list, constant(rest)]);
      line("מקדם של לוגריתם הופך לחזקה: $c\\log a=\\log a^c$", join(powered.map((p) => (p.s < 0 ? neg(write(p.f)) : write(p.f)))));
      const [up, down] = [1, -1].map((s) => powered.filter((p) => p.s === s).map((p) => p.f));
      const joined = over(up, down);
      line(down.length ? up.length > 1 || down.length > 1 ? "סכום הוא לוגריתם של מכפלה, והפרש הוא לוגריתם של מנה" : "הפרש של לוגריתמים הוא לוגריתם של מנה" : "סכום של לוגריתמים הוא לוגריתם של מכפלה", join([write(joined)]));
      const W = world(joined);
      let short = joined;
      try { short = W.write(W.read(joined)); } catch (error) { if (!(error instanceof NoWay)) throw error; }
      line("מפשטים את מה שבתוך הלוגריתם", join([write(short)]));
      const v = rational(write(short));
      if (v !== null) line(`$${tex(raw("^", base, constant(v)))}=${tex(short)}$`, constant(v + rest));
      else cur = hide(cur, isLog);
      return;
    }
    // one logarithm: the power comes down
    let bars = false;
    const down = map(cur, (x) => {
      if (!isLog(x)) return x;
      const f = inside(x);
      const [b, k] = isPow(f) && !hasVariable(f.b) ? [f.a, evaluate(f.b, {})] : isCall(f, "sqrt") ? [f.args[0], 0.5] : isPow(f) ? [f.a, null] : [f, 1];
      const again = (y: Expr): Expr => ({ ...x, args: [...x.args.slice(0, -1), y] });
      if (k === null) return bin("*", (f as Bin).b, again(b));
      if (k !== 1) {
        const even = Number.isInteger(k) && k % 2 === 0 && !positive && envs.some((env) => evaluate(b, env) < 0);
        bars ||= even;
        return bin("*", constant(k), again(even ? call("abs", b) : b));
      }
      if (hasVariable(f)) return x;
      const n = evaluate(f, {});
      if (Number.isInteger(n) && n > 1) for (let m = 10; m > 1; m--) { const r = Math.round(n ** (1 / m)); if (r ** m === n) return bin("*", num(m), again(num(r))); }
      return x;
    });
    line(bars ? "החזקה יורדת לפני הלוגריתם. החזקה זוגית, ולכן בתוך הלוגריתם נשאר ערך מוחלט" : "החזקה יורדת לפני הלוגריתם: $\\log a^c=c\\log a$", down);
    cur = hide(cur, isLog);
  }
  function raised(e: Expr, k: number): Expr { return k === 0.5 ? call("sqrt", e) : bin("^", e, constant(k)); }
  function same(a: Expr, b: Expr) { return JSON.stringify(a) === JSON.stringify(b); }

  // ---------- a product of powers ----------

  /** (a²b)³/(a⁴b): only when there are no sums. true when it's done. */
  function powers(): boolean {
    const outside = map(cur, (x) => (isPow(x) ? raw("^", x.a, num(1)) : x));
    if (holdsAny(outside, (x) => isSum(x) || isCall(x, "abs"))) return false;
    const special = holdsAny(cur, (x) => isPow(x) && (hasVariable(x.b) || !Number.isInteger(evaluate(x.b, {})) || evaluate(x.b, {}) < 0));
    if (!hasVariable(cur) && !special) return false;
    if (hasVariable(cur) && !holdsAny(cur, (x) => isPow(x) || isRoot(x)) && !letters.length) return false;
    const inPowers = parts(cur, isPow).map((x) => (x as Bin).b).filter(hasVariable);
    const W = world(inPowers.length ? total(inPowers) : num(1));
    // 27^{−1/3} is (3³)^{−1/3}
    line("כותבים את הבסיס כחזקה", map(cur, (x) => {
      const f = isPow(x) && !hasVariable(x) ? fraction(evaluate(x.a, {}), 10000) : null;
      if (!isPow(x) || !f || f[0] < 1 || Number.isInteger(evaluate(x.b, {}))) return x;
      for (let m = 12; m > 1; m--) {
        const [a, b] = f.map((n) => Math.round(n ** (1 / m)));
        if (a ** m === f[0] && b ** m === f[1] && a !== b) return raw("^", raw("^", constant(a / b), num(m)), x.b);
      }
      return x;
    }));
    interface Piece { base: Expr; w: Frac }
    let c = 1;
    const pieces: Piece[] = [];
    let nested = false;
    const rooted = holdsAny(cur, isRoot);
    let bars = false;
    let bad = false;
    const letterBase = new Set((parts(cur, isPow) as Bin[]).filter((x) => !hasVariable(x.a) && (hasVariable(x.b) || !Number.isInteger(evaluate(x.b, {})))).flatMap((x) => { const f = fraction(evaluate(x.a, {}), 1000); return f ? [...primes(Math.abs(f[0])), ...primes(f[1])].map(([p]) => p) : []; }));
    const add = (base: Expr, w: Frac): void => { pieces.push({ base, w }); };
    const go = (x: Expr, w: Frac): void => {
      const k = W.numberOf(w);
      if (x.t === "neg") {
        if (k === null || !Number.isInteger(k)) { bad = true; return; }
        c *= (-1) ** k;
        return go(x.a, w);
      }
      if (x.t === "bin" && (x.op === "*" || x.op === "/")) {
        if (k !== 1 && k !== -1) nested = true;
        go(x.a, w);
        return go(x.b, x.op === "*" ? w : W.times(w, -1));
      }
      if (isPow(x)) {
        if (k !== 1 && k !== -1) nested = true;
        const inner = W.read(x.b);
        const n = W.numberOf(inner);
        // (x²)^{1/2} is |x|
        if (n !== null && n % 2 === 0 && (k === null || !Number.isInteger(k)) && hasVariable(x.a) && envs.some((env) => evaluate(show(x.a), env) < 0)) { bars = true; return go(call("abs", x.a), W.mul(inner, w)); }
        return go(x.a, W.mul(inner, w));
      }
      if (isRoot(x)) return go(x.fn === "sqrt" ? raw("^", x.args[0], num(1)) : x.args[0], W.times(w, 1 / (x.fn === "sqrt" ? 2 : x.fn === "cbrt" ? 3 : evaluate(x.args[1], {}))));
      if (!hasVariable(x) && !(x.t === "const")) {
        const f = fraction(evaluate(x, {}), 1000);
        if (!f) return add(x, w);
        if (k !== null && Number.isInteger(k) && ![...primes(Math.abs(f[0])), ...primes(f[1])].some(([p]) => letterBase.has(p))) { c *= (f[0] / f[1]) ** k; return; }
        if (f[0] < 0) {
          if (k !== null && Number.isInteger(k)) c *= (-1) ** k;
          else if (k !== null && fraction(k, 24)?.[1]! % 2) c *= (-1) ** fraction(k, 24)![0];
          else { bad = true; return; }
        }
        if (f[0] === 0) { bad = true; return; }
        for (const [p, m] of primes(Math.abs(f[0]))) add(num(p), W.times(w, m));
        for (const [p, m] of primes(f[1])) add(num(p), W.times(w, -m));
        return;
      }
      add(x, w);
    };
    go(cur, W.one);
    if (bad || !Number.isFinite(c) || !fraction(c, 10000)) return false;
    const pow = (p: Piece): Expr => bin("^", p.base, W.write(p.w));
    const plus = (f: Frac) => { const n = W.numberOf(f); return n !== null ? n > 0 : !(W.write(f).t === "neg"); };
    const written = (list: readonly Piece[]) => {
      const q = fraction(c, 10000)!;
      const up = list.filter((p) => plus(p.w)).map(pow);
      const down = list.filter((p) => !plus(p.w)).map((p) => pow({ ...p, w: W.times(p.w, -1) }));
      const e = over([num(Math.abs(q[0])), ...up], [num(q[1]), ...down]);
      return q[0] < 0 ? neg(e) : e;
    };
    line(bars ? "כותבים כל שורש כחזקה. חזקה זוגית תחת שורש ריבועי משאירה ערך מוחלט" : rooted ? "כותבים כל שורש כחזקה: $\\sqrt[n]{a^m}=a^{\\frac{m}{n}}$" : nested ? "חזקה של מכפלה ושל חזקה: כופלים את המעריכים" : "כותבים את כל המספרים כחזקות של אותו בסיס", written(pieces));
    const groups = new Map<string, Piece[]>();
    for (const p of pieces) { const id = JSON.stringify(p.base); groups.set(id, [...(groups.get(id) ?? []), p]); }
    if ([...groups.values()].some((g) => g.length > 1)) {
      const q = fraction(c, 10000)!;
      const sumOf = (g: Piece[]) => g.map((p, i) => { const t = tex(W.write(p.w)); return i && !t.startsWith("-") ? `+${t}` : t; }).join("");
      const body = [...groups.values()].map((g) => { const b = g[0].base; return `${b.t === "var" || b.t === "num" || isCall(b, "abs") ? tex(b) : `\\left(${tex(b)}\\right)`}${g.length === 1 ? (W.numberOf(g[0].w) === 1 ? "" : `^{${tex(W.write(g[0].w))}}`) : `^{${sumOf(g)}}`}`; }).join("\\cdot ");
      const front = q[0] === 1 && q[1] === 1 ? "" : `${tex(constant(c))}\\cdot `;
      notes.aside("אותו בסיס: בכפל מחברים את המעריכים, ובחילוק מחסרים", `=${front}${body}`);
      last = "";
    }
    const joined = [...groups.values()].flatMap((g) => { const w = g.reduce((s, p) => W.add(s, p.w), W.zero); return W.isZero(w) ? [] : [{ base: g[0].base, w }]; });
    // whole powers of numbers are calculated, and |x|² is x²
    const kept = joined.flatMap((p): Piece[] => {
      const k = W.numberOf(p.w);
      if (k !== null && Number.isInteger(k) && p.base.t === "num" && Math.abs(k) <= 12) { c *= p.base.v ** k; return []; }
      if (k !== null && Number.isInteger(k) && k % 2 === 0 && isCall(p.base, "abs")) return [{ ...p, base: p.base.args[0] }];
      return [p];
    });
    // 2·2ⁿ is 2ⁿ⁺¹
    const q = fraction(c, 10000)!;
    const lone = kept.filter((p) => p.base.t === "num" && W.numberOf(p.w) === null);
    if (lone.length === 1 && Math.abs(c) !== 1) {
      const m = powerIn(Math.abs(c), (lone[0].base as { v: number }).v);
      if (m && m[1] === 1) { lone[0].w = W.add(lone[0].w, W.num(m[0])); c = Math.sign(c); }
    }
    if (!q) return false;
    line(notes.steps.length > 1 ? "מחשבים" : "מפשטים", written(kept));
    // a fraction in the exponent goes back to a root
    const back = map(cur, (x) => {
      if (!isPow(x) || hasVariable(x.b)) return x;
      const f = fraction(evaluate(x.b, {}), 24);
      if (!f || f[1] === 1 || f[0] < 0) return x;
      const [n, r] = [Math.floor(f[0] / f[1]), f[0] % f[1]];
      const inner = bin("^", x.a, num(r));
      const root = f[1] === 2 ? call("sqrt", inner) : f[1] === 3 ? call("cbrt", inner) : call("nroot", inner, num(f[1]));
      return bin("*", bin("^", x.a, num(n)), root);
    });
    if (rooted || !letters.length) {
      // √2·√x is one root, after the letters
      const { up, down } = flat(back);
      const join = (list: readonly Expr[]) => {
        const inside = list.filter((x): x is Call => isCall(x, "sqrt")).map((x) => x.args[0]);
        return [...list.filter((x) => !isCall(x, "sqrt")), ...(inside.length ? [call("sqrt", product(inside))] : [])];
      };
      line("חוזרים לכתיבה בשורשים", over(join(up), join(down)));
    }
    if (holdsAny(cur, (x) => x.t === "bin" && x.op === "/" && holdsAny(x.b, (y) => isRoot(y)))) roots();
    return true;
  }

  // ---------- letters in exponents ----------

  /** 2^{n+2} − 2ⁿ: every power by the same one, which is then a letter like any other. */
  function letterExponents() {
    const list = (parts(cur, (x) => isPow(x) && hasVariable(x.b)) as Bin[]);
    if (!list.length) return;
    const W = world(total(list.map((x) => x.b)));
    // for each base, the letter parts of its exponents
    const units = new Map<string, { base: Expr; key: string; c: number }>();
    const read = list.map((x) => {
      const w = W.read(x.b);
      const d = asNumber(w.d);
      if (d === null) throw new NoWay("הכלי לא מפשט חזקה שבמעריך שלה יש שבר עם אות במכנה");
      const n = hasVariable(x.a) || x.a.t === "const" ? null : evaluate(x.a, {});
      const bases: [Expr, number][] = n !== null && Number.isInteger(n) && n > 1 ? primes(n).map(([p, m]) => [num(p), m]) : [[x.a, 1]];
      return { x, pieces: bases.map(([base, m]) => ({ base, terms: [...w.n].map(([key, c]) => ({ key, c: (c * m) / d })) })) };
    });
    const letter = (key: string) => /[1-9]/.test(key);
    for (const { pieces } of read) for (const { base, terms } of pieces) for (const t of terms.filter((y) => letter(y.key))) {
      const id = `${JSON.stringify(base)}|${t.key}`;
      const known = units.get(id);
      const [a, b] = [fraction(Math.abs(t.c), 60), known ? fraction(known.c, 60) : null];
      if (!a) throw new NoWay("הכלי לא מפשט חזקה עם מעריך כזה");
      units.set(id, { base, key: t.key, c: b ? gcd(a[0] * b[1], b[0] * a[1]) / (a[1] * b[1]) : a[0] / a[1] });
    }
    let out = cur;
    for (const { x, pieces } of read) {
      const factors = pieces.flatMap(({ base, terms }) => terms.map((t) => {
        if (!letter(t.key)) return bin("^", base, constant(t.c));
        const u = units.get(`${JSON.stringify(base)}|${t.key}`)!;
        const atom = raw("^", base, W.write(W.make(new Map([[t.key, 1]]), ONE)));
        const own = u.c === 1 ? atom : raw("^", base, W.write(W.times(W.make(new Map([[t.key, 1]]), ONE), u.c)));
        const name = hide(own, (y) => y === own);
        const k = Math.round(t.c / u.c);
        return bin("^", name, num(k));
      }));
      out = replacePart(out, x, product(factors));
    }
    line("כותבים כל חזקה בעזרת אותו ביטוי: $a^{m+k}=a^m\\cdot a^k$", map(out, (x) => (isPow(x) && !hasVariable(x) ? constant(evaluate(x, {})) : x)));
  }

  // ---------- roots ----------

  function roots() {
    cur = hide(cur, (x) => x.t === "call" && !isRoot(x) && !isCall(x, "abs") && !(!hasVariable(x) && fraction(evaluate(x, {}), 60)));
    if (!holdsAny(cur, isRoot) && !holdsAny(cur, (x) => isPow(x) && !Number.isInteger(evaluate(x.b, {})))) return;
    const W = world(cur);
    let bars = false;
    const simple = map(cur, (x) => {
      if (isPow(x) && !hasVariable(x)) {
        const f = fraction(evaluate(x, {}), 1000);
        return f && !Number.isInteger(evaluate(x.b, {})) ? constant(f[0] / f[1]) : x;
      }
      if (!isRoot(x)) return x;
      if (x.fn !== "sqrt") return cube(x);
      const deep = denested(x);
      if (deep) return deep;
      try {
        const out = W.write(W.sqrt(W.read(x.args[0])));
        if (holdsAny(out, (y) => isCall(y, "abs"))) bars = true;
        return out;
      } catch (error) {
        if (error instanceof NoWay) return x;
        throw error;
      }
    });
    line(!holdsAny(cur, isRoot) ? "מחשבים כל חזקה: $a^{\\frac{m}{n}}=\\sqrt[n]{a^m}$" : bars ? "מוציאים מהשורש כל ריבוע שלם. $\\sqrt{x^2}=|x|$, כי לא ידוע הסימן" : "מוציאים מהשורש כל ריבוע שלם", simple);
    cur = hide(cur, (x) => isCall(x, "cbrt", "nroot", "abs"));
    // no root in a denominator
    const seen: string[] = [];
    let multiplied = false;
    const [shown, done] = [true, false].map((only) => map(cur, (x) => {
      if (!(x.t === "bin" && x.op === "/" && holdsAny(x.b, isRoot))) return x;
      const V = world(cur);
      const d = V.read(x.b);
      const s = slotsOf(d.n).find((i) => V.atomAt(i)?.kind === "sqrt");
      if (s === undefined || asNumber(d.d) === null) return x;
      const [p, q] = [0, 1].map((k) => partOf(d.n, s, k));
      const [one1, one2] = [minus(p, times(q, slotRing(s))), minus(times(q, slotRing(s)), p)];
      // √3 + 1 and not −√3 − 1; for √3 + 1 it's the positive one, √3 − 1
      const score = (r: Ring) => [...r.values()].filter((c) => c > 0).length + (hasVariable(cur) ? 0.5 * Math.sign([...r.values()][0]) : V.valueOf(r, {}) > 0 ? 0.5 : 0);
      const other = nothing(p) ? slotRing(s) : score(one1) > score(one2) ? one1 : one2;
      const by = V.write({ n: other, d: ONE });
      multiplied = true;
      if (!seen.includes(tex(by))) seen.push(tex(by));
      if (only) return raw("/", bin("*", x.a, by), raw("*", x.b, by));
      return raw("/", bin("*", x.a, by), V.write(V.mul(d, { n: other, d: ONE })));
    }));
    if (multiplied) {
      line(`אין שורש במכנה: כופלים את המונה ואת המכנה ב-$${seen.join(",\\ ")}$`, shown);
      line("במכנה: $\\left(a-b\\right)\\left(a+b\\right)=a^2-b^2$, או $\\sqrt{a}\\cdot\\sqrt{a}=a$", done);
    }
  }
  function partOf(r: Ring, s: number, k: number): Ring { return new Map([...r].filter(([key]) => Number(key.split(",")[s]) === k).map(([key, c]) => [key.split(",").map((x, i) => (i === s ? "0" : x)).join(","), c])); }
  function minus(a: Ring, b: Ring): Ring { return new Map([...a, ...[...b].map(([k, c]) => [k, -c] as const)]); }
  /** ∛54 = 3∛2 */
  function cube(x: Call): Expr {
    const n = x.fn === "cbrt" ? 3 : evaluate(x.args[1], {});
    const v = hasVariable(x.args[0]) ? null : fraction(evaluate(x.args[0], {}), 1000);
    if (!v || !Number.isInteger(n) || (v[0] < 0 && n % 2 === 0) || !v[0]) return x;
    const [up, down] = [Math.abs(v[0]), v[1] ** (n - 1) * v[1] ** 0].map((y) => y);
    let [k, m] = [1, up * down];
    for (const [p, e] of primes(m)) { const t = Math.floor(e / n); k *= p ** t; m /= p ** (t * n); }
    const out = scaledRoot(k / v[1], m, n);
    return v[0] < 0 ? neg(out) : out;
  }
  function scaledRoot(k: number, m: number, n: number): Expr {
    const root = m === 1 ? num(1) : n === 3 ? call("cbrt", num(m)) : call("nroot", num(m), num(n));
    return m === 1 ? constant(k) : bin("*", constant(k), root);
  }
  /** √(7 + 4√3) = 2 + √3 */
  function denested(x: Call): Expr | null {
    if (hasVariable(x) || !isSum(x.args[0]) || !holdsAny(x.args[0], isRoot)) return null;
    const v = evaluate(x.args[0], {});
    for (let a = 1; a <= 60; a++) {
      // v = a + b√m with (√p ± √q)², p + q = a
      const rest = v - a;
      const s = fraction(rest * rest, 1);
      if (!s) continue;
      const D = a * a - s[0];
      const r = Math.sqrt(D);
      if (D < 0 || !Number.isInteger(r) || (a + r) % 2 !== 0) continue;
      const root = (n: number): Expr => { const [k, m] = splitSquare(n); return m === 1 ? num(k) : bin("*", num(k), call("sqrt", num(m))); };
      return bin(rest > 0 ? "+" : "-", root((a + r) / 2), root((a - r) / 2));
    }
    return null;
  }

  // ---------- polynomials and fractions ----------

  function algebra() {
    if (!hasVariable(cur) && !holdsAny(cur, (x) => x.t === "call" || x.t === "const")) {
      const f = fraction(evaluate(cur, {}), 100000);
      if (f) return line("מחשבים", constant(f[0] / f[1]));
    }
    cur = hide(cur, (x) => x.t === "call" && x.fn !== "sqrt" && x.fn !== "abs");
    const letterDown = (e: Expr) => holdsAny(e, (x) => (x.t === "bin" && x.op === "/" && hasVariable(x.b)) || (isPow(x) && hasVariable(x.a) && evaluate(x.b, {}) < 0));
    if (letterDown(cur) || (isSum(cur) && holdsAny(cur, (x) => x.t === "bin" && x.op === "/" && isSum(x.a)))) return fractions(letterDown);
    const W = world(cur);
    const f = W.read(cur);
    const opened = /\\left\(/.test(plainTex(cur)) || holdsAny(cur, (x) => x.t === "bin" && (x.op === "*" || x.op === "^") && (isSum(x.a) || isSum(x.b)));
    if (opened) {
      let terms: Expr[] = [];
      try {
        terms = expand(cur).flatMap((t) => termsOf(t)).map((t) => { const V = world(cur); return V.write(V.read(t)); }).filter((t) => !(t.t === "num" && t.v === 0));
      } catch (error) {
        // √5·√2 came out as a number: the next line is enough
        if (!(error instanceof NoWay)) throw error;
      }
      if (terms.length > 1 && terms.length <= 16) line("פותחים סוגריים", total(terms));
    }
    const before = last;
    const out = plain(W, f);
    line(opened ? "מכנסים איברים דומים" : "מכנסים איברים דומים", out);
    // as a product, when there is one
    const { factors } = factorRing(f.n);
    const main = factors.filter((x) => x.base.size > 1);
    // only a number in front isn't worth a line: 8x − 2 = 2(4x − 1)
    if (notes.steps.length > 1 && factors.length === 1 && factors[0].power === 1) return;
    if (!main.length || (main.length === 1 && main[0].power === 1 && factors.length === 1 && asNumber(f.d) === 1 && Math.abs(factorRing(f.n).c) === 1)) return;
    const asProduct = factored(W, f);
    if (tex(asProduct) === tex(out) || same(asProduct, e0)) return;
    if (before === last && !opened) line("מפרקים לגורמים", asProduct);
    else if (!opened) notes.aside("אפשר גם לכתוב כמכפלה", `=${tex(asProduct)}`);
  }
  /** One fraction for whole denominators, and the terms by their powers. */
  function plain(W: World, f: Frac): Expr {
    return joinRoots(plainly(W, f));
  }
  /** 2√5·√2 is 2√10 */
  function joinRoots(e: Expr): Expr {
    return map(e, (x) => {
      if (!(x.t === "bin" && x.op === "*")) return x;
      const { up, down } = flat(x);
      const own = up.filter((y): y is Call => isCall(y, "sqrt") && y.args[0].t === "num");
      return down.length || own.length < 2 ? x : product([...up.filter((y) => !own.includes(y as Call)), call("sqrt", num(own.reduce((s, y) => s * evaluate(y.args[0], {}), 1)))]);
    });
  }
  function plainly(W: World, f: Frac): Expr {
    const d = asNumber(f.d);
    const [name, ...more] = namesOf(cur);
    let top = W.writeRing(f.n);
    const p = name && !more.length && !holdsAny(top, (x) => x.t === "call" || x.t === "const") ? toPoly(top, name) : null;
    if (p) top = fromPoly(p, name);
    return d === null || d === 1 ? top : top.t === "neg" ? neg(raw("/", top.a, num(d))) : raw("/", top, num(d));
  }
  function factored(W: World, f: Frac): Expr {
    const top = W.writeFactored(f.n);
    if (asNumber(f.d) === 1) return top;
    const low = W.writeFactored(f.d);
    if (top.t === "num" && top.v < 0) return neg(raw("/", num(-top.v), low));
    return top.t === "neg" ? neg(raw("/", top.a, low)) : raw("/", top, low);
  }

  function fractions(letterDown: (e: Expr) => boolean) {
    // a sum of fractions that is inside a product or a denominator comes first
    for (let guard = 0; guard < 8; guard++) {
      const inner = innermost(cur, letterDown);
      if (!inner) break;
      const W = world(cur);
      line("מאחדים קודם לשבר אחד את הסכום הפנימי", replacePart(cur, inner, factored(W, W.read(inner))));
    }
    const W = world(cur);
    if (isSum(cur)) {
      const terms = termsOf(cur);
      const read = terms.map((t) => W.read(t));
      const short = total(read.map((f) => factored(W, f)));
      line("מפרקים כל מכנה לגורמים", short);
      let common: Ring = ONE;
      let number = 1;
      for (const f of read) {
        const own = Math.abs(factorRing(f.d).c);
        const bare = stretch(f.d, 1 / own);
        number = (number * own) / gcd(number, own);
        common = times(common, divideRing(bare, gcdRing(common, bare))!);
      }
      common = stretch(common, number);
      const lifted = read.map((f) => ({ f, k: divideRing(common, f.d)! }));
      if (read.length > 1 && lifted.some((x) => asNumber(x.k) !== 1)) {
        const low = W.writeFactored(common);
        const tops = lifted.map(({ f, k }) => {
          const top = W.writeFactored(f.n);
          const by = W.writeFactored(k);
          if (f.n.size === 1 && k.size === 1) return W.writeFactored(times(f.n, k));
          return top.t === "neg" ? neg(bin("*", by, top.a)) : bin("*", by, top);
        });
        line(`מכנה משותף: $${tex(low)}$`, raw("/", total(tops), low));
      }
      if (read.length > 1) {
        const n = lifted.reduce<Ring>((s, { f, k }) => plusRing(s, times(f.n, k)), new Map());
        if (nothing(n)) return line("המונה מתאפס", num(0));
        const V = W.writeFactored(common);
        line("פותחים סוגריים במונה ומכנסים", asNumber(common) === 1 ? W.writeRing(n) : raw("/", W.writeRing(n), V));
      }
      return finish(W);
    }
    const { up, down } = flat(cur);
    if (holdsAny(cur, (x) => x.t === "bin" && x.op === "/" && holdsAny(x.b, (y) => y.t === "bin" && y.op === "/"))) line("חילוק בשבר הוא כפל בשבר ההפוך", over(up, down));
    const split = (list: readonly Expr[]) => product(list.map((x) => { const f = W.read(x); return factored(W, f); }));
    const [top, low] = [split(up), split(down)];
    line("מפרקים לגורמים", one(low) ? top : raw("/", top, low));
    finish(W);
  }
  function finish(W: World) {
    const f = W.read(cur);
    const value = W.numberOf(f);
    if (value !== null) return line("מצמצמים", constant(value));
    const out = joinRoots(factored(W, f));
    const top = factorRing(f.n);
    // a numerator that has no factors is written open
    const best = top.factors.filter((x) => x.base.size > 1).length ? out : W.write(f);
    const { up } = flat(cur);
    line(up.length ? "מצמצמים גורמים משותפים" : "מצמצמים", best);
  }
  function plusRing(a: Ring, b: Ring): Ring { const out = new Map(a); for (const [k, c] of b) { const s = (out.get(k) ?? 0) + c; if (Math.abs(s) < 1e-12) out.delete(k); else out.set(k, s); } return out; }
  /** The deepest sum with a letter in a denominator that isn't the whole expression. */
  function innermost(e: Expr, letterDown: (e: Expr) => boolean): Expr | null {
    let found: Expr | null = null;
    const go = (x: Expr, top: boolean) => {
      if (found) return;
      if (x.t === "neg") go(x.a, top);
      else if (x.t === "bin") { const stay = top && isSum(x); go(x.a, stay); go(x.b, stay); }
      else if (x.t === "call") x.args.forEach((y) => go(y, false));
      if (!found && !top && isSum(x) && letterDown(x)) found = x;
    };
    go(e, true);
    return found;
  }
}
