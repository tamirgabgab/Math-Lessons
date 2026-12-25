import { definitionParts, latexToGgb, LatexConvertError } from "../solve/latexToGgb";
import { ggbToLatex } from "../solve/ggbToLatex";
import { allowed, conditionsOf, type Condition } from "./domain";
import { derive, evaluate, hasTrig, parseExpr, substitute, toGgb, toLatex, type Expr } from "./expr";
import { domainText, hiValue, inside, intervalsText, loValue, math, samePoint, type Interval, type Point } from "./intervals";
import { checkLimit, closedForm, findRoots, guessLimit, isRoot, samplePoints, type Fn } from "./numeric";

/**
 * Investigates a function the way it is taught. The CAS supplies exact values; every one of them is
 * checked here numerically with an independent evaluator, and what the CAS misses is found numerically.
 */

export interface FunctionInput {
  /** "f", "g", … or "y". */
  name: string;
  v: string;
  expr: Expr;
  latex: string;
  /** Letters that need a value before the function can be investigated. */
  parameters: string[];
  trig: boolean;
}

export function readFunction(latex: string): FunctionInput {
  const def = definitionParts(latex.trim());
  const parsed = latexToGgb(def ? def.rhs : latex);
  if (parsed.rows || /[=<>]/.test(parsed.ggb)) throw new LatexConvertError("צריך להקליד פונקציה, למשל f(x) = x² − 4");
  const expr = parseExpr(parsed.ggb);
  const argument = def ? /\(\s*([a-zA-Z])/.exec(def.lhs)?.[1] : undefined;
  const v = argument ?? (parsed.variables.includes("x") || !parsed.variables.length ? "x" : parsed.variables[0]);
  return {
    name: def ? (/^[a-zA-Z]/.exec(def.lhs)?.[0] ?? "f") : "f",
    v,
    expr,
    latex: def ? def.rhs : latex.trim(),
    parameters: parsed.variables.filter((x) => x !== v),
    trig: hasTrig(expr),
  };
}

/** Gives the parameters their values (typed as LaTeX or plain numbers). */
export function withParameters(f: FunctionInput, values: Record<string, string>): FunctionInput {
  let expr = f.expr;
  for (const p of f.parameters) {
    const raw = values[p]?.trim();
    if (!raw) throw new LatexConvertError(`חסר ערך לפרמטר ${p}`);
    expr = substitute(expr, p, parseExpr(latexToGgb(raw).ggb));
  }
  return f.parameters.length ? { ...f, expr, latex: toLatex(expr), parameters: [] } : f;
}

export interface Range {
  from: string;
  to: string;
  closed: boolean;
}

export type RowId = "domain" | "parity" | "intercepts" | "asymptotes" | "derivative" | "extrema" | "monotonic" | "second" | "inflection" | "concavity";

export interface Row {
  id: RowId;
  title: string;
  /** What to ask the student, as paragraph source. */
  question: string;
  /** The answer, as paragraph source (lines separated by \n). */
  answer: string;
  /** false: the numeric check didn't agree, or couldn't decide. */
  verified: boolean;
}

export interface MarkedPoint {
  x: Point;
  y: Point;
  kind: "zero" | "yAxis" | "max" | "min" | "inflection" | "hole";
}

export interface Column {
  /** A single x value, or the interval between two of them (null). */
  at: Point | null;
  sign: "+" | "-" | "0" | "";
  second: "+" | "-" | "0" | "";
  /** Only for a single x: is it in the domain. */
  defined: boolean;
  kind?: "max" | "min" | "inflection";
}

export interface Investigation {
  f: FunctionInput;
  rows: Row[];
  points: MarkedPoint[];
  vertical: Point[];
  horizontal: Point[];
  columns: Column[];
  domain: Interval[];
  /** Everything was checked and agreed. */
  verified: boolean;
}

export type Cas = (cmd: string) => string;

const decimal = (v: number) => String(Number(v.toFixed(3)));

/** Splits "{x = 1, x = sqrt(2)}" at its top-level commas. */
function solutions(raw: string): string[] {
  const m = /^\{([\s\S]*)\}$/.exec(raw.trim());
  if (!m || !m[1].trim()) return [];
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  const s = m[1];
  for (let i = 0; i <= s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "{") depth++;
    if (c === ")" || c === "}") depth--;
    if (i === s.length || (c === "," && depth === 0)) {
      out.push(s.slice(start, i));
      start = i + 1;
    }
  }
  return out.flatMap((x) => (/^\s*\S+\s*=[^=]/.test(x) ? [x.slice(x.indexOf("=") + 1).trim()] : []));
}

const PERIOD = /k_\{?\d+\}?/g;

export function investigate(f: FunctionInput, range: Range | null, cas: Cas): Investigation {
  const { v, name } = f;
  if (f.parameters.length) throw new LatexConvertError(`חסר ערך לפרמטר ${f.parameters[0]}`);

  const ask = (cmd: string): string | null => {
    try {
      const raw = cas(cmd);
      return !raw || raw === "?" || /undefined/i.test(raw) ? null : raw;
    } catch {
      return null;
    }
  };
  const fn = (e: Expr): Fn => (x) => evaluate(e, { [v]: x });

  const makePoint = (ggb: string, value: number): Point | null => {
    try {
      const { latex } = ggbToLatex(ggb);
      // a page-long exact value, or an arccos of a root, helps nobody
      return latex.length <= 60 && !/\\arc|\d\.\d{6}/.test(latex) ? { value, ggb, latex, exact: true } : null;
    } catch {
      return null;
    }
  };
  const approx = (value: number): Point => ({ value, ggb: String(value), latex: decimal(value), exact: false });
  /** Exact form of a number that was computed numerically. */
  const named = (value: number, ggb?: string | null): Point => {
    for (const candidate of [ggb, closedForm(value)]) {
      if (!candidate) continue;
      try {
        const got = evaluate(parseExpr(candidate), {});
        if (Math.abs(got - value) <= 1e-7 * (1 + Math.abs(value))) {
          const p = makePoint(candidate, got);
          if (p) return p;
        }
      } catch {
        // not a number we can read
      }
    }
    return approx(value);
  };

  const ends = range ? ([range.from, range.to] as const).map((s) => {
    const ggb = latexToGgb(s.trim().replace(/π/g, "\\pi ").replace(/(?<![\\a-z])pi\b/g, "\\pi ")).ggb;
    return named(evaluate(parseExpr(ggb), {}));
  }) : null;
  if (ends && !(ends[0].value < ends[1].value)) throw new LatexConvertError("הקצה השמאלי של התחום צריך להיות קטן מהימני");
  const LO = ends?.[0].value ?? -Infinity;
  const HI = ends?.[1].value ?? Infinity;

  /** All zeros of e in the working range: exact ones from the CAS, the others numerically. */
  const zeros = (e: Expr, lo = LO, hi = HI): Point[] => {
    const g = fn(e);
    const dg = fn(derive(e, v));
    const found: Point[] = [];
    const add = (p: Point) => {
      if (p.value < lo - 1e-9 || p.value > hi + 1e-9 || found.some((q) => samePoint(q.value, p.value))) return;
      found.push(p);
    };
    const raw = ask(`Solve(${toGgb(e)} = 0, ${v})`);
    for (const s of raw ? solutions(raw) : []) {
      // sin x = 0 gives "k_1 π": go over the integers that fall inside the range
      const list = PERIOD.test(s) ? Array.from({ length: 201 }, (_, i) => s.replace(PERIOD, `(${i - 100})`)) : [s];
      PERIOD.lastIndex = 0;
      for (const ggb of list) {
        try {
          const value = evaluate(parseExpr(ggb), {});
          if (!isRoot(g, value) || value < lo - 1e-9 || value > hi + 1e-9) continue;
          if (list.length > 1) add(named(value, ask(`Simplify(${ggb})`)));
          else add(/sqrt\(ℯ/.test(ggb) ? named(value) : (makePoint(ggb, value) ?? approx(value)));
        } catch {
          // a form we can't read (e.g. conditions): the numeric search below still finds it
        }
      }
    }
    for (const r of findRoots(g, dg, samplePoints(lo, hi, found.map((p) => p.value)))) {
      const p = named(r);
      add(isRoot(g, p.value) ? p : approx(r));
    }
    for (const end of ends ?? []) if (isRoot(g, end.value)) add(end);
    return found.sort((a, b) => a.value - b.value);
  };

  // ---------- domain ----------
  const F = fn(f.expr);
  const conditions: Condition[] = conditionsOf(f.expr, v);
  const inRange = (x: number) => x >= LO && x <= HI;
  const edges: Point[] = [];
  const addEdge = (p: Point) => {
    if (!edges.some((q) => samePoint(q.value, p.value))) edges.push(p);
  };
  ends?.forEach(addEdge);
  for (const c of conditions) zeros(c.arg).forEach(addEdge);
  edges.sort((a, b) => a.value - b.value);
  const isEnd = (p: Point) => !!ends?.includes(p);
  const pointIn = (p: Point) => (isEnd(p) && !range!.closed ? false : inRange(p.value) && allowed(conditions, v, p.value));

  const domain: Interval[] = [];
  for (let i = 0; i <= edges.length; i++) {
    const lo = edges[i - 1] ?? null;
    const hi = edges[i] ?? null;
    if ((!lo && ends) || (!hi && ends)) continue;
    if (!inside(lo?.value ?? -Infinity, hi?.value ?? Infinity).every((x) => allowed(conditions, v, x))) continue;
    const next: Interval = { lo, hi, loIn: !!lo && pointIn(lo), hiIn: !!hi && pointIn(hi) };
    const last = domain[domain.length - 1];
    // an edge that turned out to be allowed on both sides isn't an edge
    if (last && last.hi === lo && last.hiIn && next.loIn) domain[domain.length - 1] = { ...last, hi, hiIn: next.hiIn };
    else domain.push(next);
  }
  if (!domain.length) throw new LatexConvertError("לא נמצא תחום הגדרה לפונקציה הזאת");
  const inDomain = (x: number) => domain.some((d) => (x > loValue(d) && x < hiValue(d) && !samePoint(x, loValue(d)) && !samePoint(x, hiValue(d))) || (d.loIn && samePoint(x, loValue(d))) || (d.hiIn && samePoint(x, hiValue(d))));
  const samples = domain.flatMap((d) => inside(loValue(d), hiValue(d), 25));
  const domainOk = samples.every((x) => Number.isFinite(F(x)) || Math.abs(x) > 50);

  // ---------- values, limits ----------
  const valueAt = (p: Point): Point => {
    const y = evaluate(f.expr, { [v]: p.value });
    if (!p.exact) return approx(y);
    const raw = ask(`Simplify(${toGgb(substitute(f.expr, v, parseExpr(p.ggb)))})`);
    // rounding can turn √0 into √(-tiny): trust the CAS value then
    if (!Number.isFinite(y)) {
      try {
        const value = raw ? evaluate(parseExpr(raw), {}) : NaN;
        if (Number.isFinite(value)) return makePoint(raw!, value) ?? approx(value);
      } catch {
        // fall through
      }
      return approx(guessLimit(F, p.value, inDomain(p.value + 1e-4) ? 1 : -1) ?? NaN);
    }
    return named(Math.abs(y) < 1e-12 ? 0 : y, raw);
  };

  let limitsOk = true;
  /** One-sided limit (or at ±infinity). null = unknown. */
  const limit = (e: Expr, to: Point | null, side: 1 | -1): Point | null => {
    const g = fn(e);
    const target = to ? to.value : side * Infinity;
    // approaching +infinity comes from below, and a point's right side from above
    const command = to ? (side === 1 ? "LimitAbove" : "LimitBelow") : "Limit";
    const raw = ask(`${command}(${toGgb(e)}, ${v}, ${to ? to.ggb : side === 1 ? "infinity" : "-infinity"})`);
    if (raw) {
      try {
        const value = evaluate(parseExpr(raw), {});
        if (!Number.isNaN(value) && checkLimit(g, target, side, value)) {
          return Number.isFinite(value) ? (makePoint(raw, value) ?? approx(value)) : { value, ggb: raw, latex: value > 0 ? "\\infty" : "-\\infty", exact: true };
        }
      } catch {
        // unreadable answer: estimate below
      }
    }
    const guess = guessLimit(g, target, side);
    if (guess === null) {
      limitsOk = false;
      return null;
    }
    if (!Number.isFinite(guess)) return { value: guess, ggb: "", latex: guess > 0 ? "\\infty" : "-\\infty", exact: true };
    for (const digits of [3, 5]) {
      const rounded = closedForm(Number(guess.toFixed(digits)));
      if (rounded && Math.abs(evaluate(parseExpr(rounded), {}) - guess) < 1e-4) return makePoint(rounded, evaluate(parseExpr(rounded), {}));
    }
    return approx(guess);
  };

  const points: MarkedPoint[] = [];
  const vertical: Point[] = [];
  const horizontal: Point[] = [];
  const asymptoteLines: string[] = [];
  const holes: string[] = [];
  const sided = new Map<Point, Point[]>();
  for (const d of domain) {
    for (const [p, included, side] of [[d.lo, d.loIn, 1], [d.hi, d.hiIn, -1]] as const) {
      if (!p || included || (isEnd(p) && allowed(conditions, v, p.value))) continue;
      const l = limit(f.expr, p, side);
      if (l) sided.set(p, [...(sided.get(p) ?? []), l]);
    }
  }
  for (const [p, ls] of sided) {
    if (ls.some((l) => !Number.isFinite(l.value))) {
      vertical.push(p);
      continue;
    }
    const twoSided = ls.length === 2 && samePoint(ls[0].value, ls[1].value);
    if (twoSided || ls.length === 1) {
      const at = `\\left(${p.latex},\\ ${ls[0].latex}\\right)`;
      holes.push(twoSided ? `חור בנקודה ${math(at)}` : `הגרף מתקרב לנקודה ${math(at)} ולא מגיע אליה`);
      points.push({ x: p, y: ls[0], kind: "hole" });
    } else holes.push(`קפיצה ב-${math(`${v} = ${p.latex}`)}`);
  }
  const oneSide = (p: Point) => {
    const ls = sided.get(p)!;
    if (ls.length < 2 || ls.every((l) => !Number.isFinite(l.value))) return "";
    // the left side of the point was measured first, from the interval that ends there
    return Number.isFinite(ls[0].value) ? " (רק מימין)" : " (רק משמאל)";
  };
  if (vertical.length) asymptoteLines.push(`אנכית: ${vertical.map((p) => math(`${v} = ${p.latex}`) + oneSide(p)).join(", ")}`);

  const infinite = [
    ...(hiValue(domain[domain.length - 1]) === Infinity ? [1 as const] : []),
    ...(loValue(domain[0]) === -Infinity ? [-1 as const] : []),
  ];
  const flat = infinite.map((side) => ({ side, l: limit(f.expr, null, side) }));
  const finite = flat.filter((x) => x.l && Number.isFinite(x.l.value));
  const sameBoth = finite.length === 2 && samePoint(finite[0].l!.value, finite[1].l!.value);
  for (const { side, l } of sameBoth ? finite.slice(0, 1) : finite) {
    horizontal.push(l!);
    const where = sameBoth || infinite.length === 1 ? "" : ` כאשר ${math(`${v} \\to ${side === 1 ? "" : "-"}\\infty`)}`;
    asymptoteLines.push(`אופקית: ${math(`y = ${l!.latex}`)}${where}`);
  }
  for (const { side, l } of flat) {
    if (!l || Number.isFinite(l.value)) continue;
    const x: Expr = { t: "var", name: v };
    const before: boolean = limitsOk;
    const m = limit({ t: "bin", op: "/", a: f.expr, b: x }, null, side);
    const b = m && Number.isFinite(m.value) && Math.abs(m.value) > 1e-6 && m.exact
      ? limit({ t: "bin", op: "-", a: f.expr, b: { t: "bin", op: "*", a: parseExpr(m.ggb), b: x } }, null, side)
      : null;
    limitsOk = before; // not finding a slanted asymptote says nothing about the answer
    if (!m || !b || !Number.isFinite(b.value) || !b.exact) continue;
    const slope = m.latex === "1" ? "" : m.latex === "-1" ? "-" : m.latex;
    const rest = b.value === 0 ? "" : b.latex.startsWith("-") ? ` ${b.latex}` : ` + ${b.latex}`;
    const text = `משופעת (לא נלמדת ב-5 יחידות): ${math(`y = ${slope}${v}${rest}`)}`;
    const where = ` כאשר ${math(`${v} \\to ${side === 1 ? "" : "-"}\\infty`)}`;
    const other = asymptoteLines.findIndex((a) => a.startsWith(text));
    if (other >= 0) asymptoteLines[other] = text;
    else asymptoteLines.push(text + where);
  }

  // ---------- derivatives ----------
  /** The CAS writes it nicely; our own derivative checks it. */
  const derivative = (of: Expr): { e: Expr; latex: string; ok: boolean } => {
    const mine = derive(of, v);
    const g = fn(mine);
    const agrees = (e: Expr) => {
      const h = fn(e);
      const checks = samples.filter((x) => Math.abs(x) < 60 && Number.isFinite(g(x)));
      return checks.length > 3 && checks.every((x) => Math.abs(g(x) - h(x)) <= 1e-6 * (1 + Math.abs(g(x))));
    };
    const cmd = `Derivative(${toGgb(of)}, ${v})`;
    for (const c of [`Factor(${cmd})`, `Simplify(${cmd})`, cmd]) {
      const raw = ask(c);
      if (!raw) continue;
      try {
        const e = parseExpr(raw);
        if (agrees(e)) return { e, latex: ggbToLatex(raw).latex, ok: true };
      } catch {
        // try the next form
      }
    }
    return { e: mine, latex: toLatex(mine), ok: true };
  };
  const d1 = derivative(f.expr);
  const d2 = derivative(d1.e);

  /** Zeros of e, and points of the domain where e isn't defined (|x| at 0). */
  const critical = (e: Expr) => {
    const zs = zeros(e).filter((p) => inDomain(p.value));
    const all = zs.map((p) => ({ p, zero: true }));
    for (const c of conditionsOf(e, v)) {
      for (const p of zeros(c.arg)) if (inDomain(p.value) && !all.some((q) => samePoint(q.p.value, p.value))) all.push({ p, zero: false });
    }
    // the corner of |u| is where u = 0
    const corners = (x: Expr): Expr[] => (x.t === "call" ? [...(x.fn === "sgn" || x.fn === "abs" ? [x.args[0]] : []), ...x.args.flatMap(corners)] : x.t === "bin" ? [...corners(x.a), ...corners(x.b)] : x.t === "neg" ? corners(x.a) : []);
    for (const u of corners(f.expr)) for (const p of zeros(u)) if (inDomain(p.value) && !all.some((q) => samePoint(q.p.value, p.value))) all.push({ p, zero: false });
    return all;
  };
  const crit1 = critical(d1.e);
  const crit2 = critical(d2.e);

  let signsOk = true;
  const signIn = (e: Expr, lo: number, hi: number): "+" | "-" | "0" => {
    const g = fn(e);
    const signs = inside(lo, hi, 15).map(g).filter((y) => Number.isFinite(y) && y !== 0).map(Math.sign);
    if (!signs.length) return "0";
    if (signs.some((s) => s !== signs[0])) signsOk = false;
    return signs[0] > 0 ? "+" : "-";
  };

  /** Breaks the domain at the given points and gives the sign of e on each piece. */
  const pieces = (e: Expr, cuts: readonly Point[]) =>
    domain.map((d) => {
      const inner = cuts.filter((p) => p.value > loValue(d) && p.value < hiValue(d) && !samePoint(p.value, loValue(d)) && !samePoint(p.value, hiValue(d)));
      const marks = [d.lo, ...inner, d.hi];
      return marks.slice(1).map((hi, i) => ({
        lo: marks[i],
        hi,
        sign: signIn(e, marks[i]?.value ?? -Infinity, hi?.value ?? Infinity),
      }));
    });
  const merged = (list: ReturnType<typeof pieces>, sign: "+" | "-"): Interval[] =>
    list.flatMap((parts) => {
      const out: Interval[] = [];
      let open = false;
      for (const p of parts) {
        if (p.sign === sign && open) out[out.length - 1].hi = p.hi;
        else if (p.sign === sign) out.push({ lo: p.lo, hi: p.hi, loIn: false, hiIn: false });
        open = p.sign === sign;
      }
      return out;
    });

  const cuts1 = crit1.map((c) => c.p).sort((a, b) => a.value - b.value);
  const cuts2 = crit2.map((c) => c.p).sort((a, b) => a.value - b.value);
  const slopes = pieces(d1.e, cuts1);
  const bends = pieces(d2.e, cuts2);

  // ---------- extrema and inflection ----------
  const extrema: { p: MarkedPoint; edge: boolean; sharp: boolean }[] = [];
  slopes.forEach((parts, i) => {
    const d = domain[i];
    const mark = (at: Point, before: string | null, after: string | null, sharp: boolean) => {
      const up = before ?? (after === "+" ? "-" : after === "-" ? "+" : "0");
      const down = after ?? (before === "+" ? "-" : before === "-" ? "+" : "0");
      if (up === down || up === "0" || down === "0") return;
      extrema.push({ p: { x: at, y: valueAt(at), kind: up === "+" ? "max" : "min" }, edge: before === null || after === null, sharp });
    };
    if (d.lo && d.loIn) mark(d.lo, null, parts[0].sign, false);
    for (let k = 1; k < parts.length; k++) mark(parts[k].lo!, parts[k - 1].sign, parts[k].sign, !crit1.find((c) => c.p === parts[k].lo)?.zero);
    if (d.hi && d.hiIn) mark(d.hi, parts[parts.length - 1].sign, null, false);
  });
  // is the point really the highest / lowest one around it?
  const extremaOk = extrema.every(({ p }) => {
    const y = p.y.value;
    const h = 1e-3 * (1 + Math.abs(p.x.value));
    return [-h, -h / 2, h / 2, h].map((s) => p.x.value + s).filter(inDomain).every((x) => {
      const near = F(x);
      return !Number.isFinite(near) || (p.kind === "max" ? near <= y + 1e-9 * (1 + Math.abs(y)) : near >= y - 1e-9 * (1 + Math.abs(y)));
    });
  });
  const inflections: MarkedPoint[] = [];
  bends.forEach((parts) => {
    for (let k = 1; k < parts.length; k++) {
      const [a, b] = [parts[k - 1].sign, parts[k].sign];
      const at = parts[k].lo!;
      const zero = crit2.find((c) => c.p === at)?.zero;
      if (a !== b && a !== "0" && b !== "0" && (zero || !extrema.some((x) => x.p.x === at || samePoint(x.p.x.value, at.value)))) inflections.push({ x: at, y: valueAt(at), kind: "inflection" });
    }
  });

  // ---------- intercepts, parity ----------
  const xs = zeros(f.expr).filter((p) => inDomain(p.value));
  const zero = named(0);
  const y0 = inDomain(0) ? valueAt(zero) : null;
  xs.forEach((x) => points.push({ x, y: zero, kind: "zero" }));
  if (y0 && !xs.some((x) => x.value === 0)) points.push({ x: zero, y: y0, kind: "yAxis" });
  points.push(...extrema.map((e) => e.p), ...inflections);

  const symmetric = !ends || samePoint(ends[0].value, -ends[1].value);
  const probe = samples.filter((x) => Math.abs(x) < 20 && Math.abs(x) > 1e-6);
  const parityTest = (s: 1 | -1) =>
    probe.length > 4 && probe.every((x) => inDomain(-x) && Math.abs(F(-x) - s * F(x)) <= 1e-9 * (1 + Math.abs(F(x))));
  const parity = parityTest(1) ? "even" : parityTest(-1) ? "odd" : "none";

  // ---------- text ----------
  const pt = (x: Point, y: Point) => math(`${x.exact && y.exact ? "" : "\\approx "}\\left(${x.latex},\\ ${y.latex}\\right)`);
  const F_ = `${name}(${v})`;
  const D1 = name === "y" ? "y'" : `${name}'(${v})`;
  const D2 = name === "y" ? "y''" : `${name}''(${v})`;
  const rows: Row[] = [];
  const row = (id: RowId, title: string, question: string, answer: string, verified: boolean) => rows.push({ id, title, question, answer, verified });

  row("domain", "תחום הגדרה", "מצא את תחום ההגדרה של הפונקציה.", domainText(domain, v), domainOk);
  if (symmetric) {
    row(
      "parity",
      "זוגיות",
      "קבע אם הפונקציה זוגית, אי-זוגית או לא זו ולא זו.",
      parity === "even" ? `זוגית: ${math(`${name}(-${v}) = ${F_}`)}` : parity === "odd" ? `אי-זוגית: ${math(`${name}(-${v}) = -${F_}`)}` : "לא זוגית ולא אי-זוגית",
      true,
    );
  }
  row(
    "intercepts",
    "חיתוך עם הצירים",
    "מצא את נקודות החיתוך של גרף הפונקציה עם הצירים.",
    [
      `ציר ${math("x")}: ${xs.length ? xs.map((x) => pt(x, zero)).join(", ") : "אין"}`,
      `ציר ${math("y")}: ${y0 ? pt(zero, y0) : "אין"}`,
    ].join("\n"),
    xs.every((x) => isRoot(F, x.value) || Math.abs(F(x.value)) < 1e-9 || !Number.isFinite(F(x.value))),
  );
  row(
    "asymptotes",
    "אסימפטוטות",
    "מצא את האסימפטוטות של הפונקציה המקבילות לצירים.",
    [...(asymptoteLines.length ? asymptoteLines : ["אין אסימפטוטות"]), ...holes].join("\n"),
    limitsOk,
  );
  row("derivative", "נגזרת", `מצא את ${math(D1)}.`, math(`${D1} = ${d1.latex}`), d1.ok);
  const rounded = (list: Interval[]) => (list.some((i) => i.lo?.exact === false || i.hi?.exact === false) ? ["הקצוות העשרוניים מעוגלים"] : []);
  const kinds = { max: "מקסימום", min: "מינימום" } as const;
  row(
    "extrema",
    "נקודות קיצון",
    "מצא את נקודות הקיצון של הפונקציה, אם יש כאלה, וקבע את סוגן.",
    extrema.length
      ? extrema.map(({ p, edge, sharp }) => `${kinds[p.kind as "max" | "min"]}${edge ? " בקצה" : ""}: ${pt(p.x, p.y)}${sharp ? " (הנגזרת לא מוגדרת בנקודה)" : ""}`).join("\n")
      : "אין נקודות קיצון",
    extremaOk && signsOk,
  );
  const up = merged(slopes, "+");
  const down = merged(slopes, "-");
  row(
    "monotonic",
    "עלייה וירידה",
    "מצא את תחומי העלייה והירידה של הפונקציה.",
    [`עלייה: ${up.length ? intervalsText(up, v) : "אין"}`, `ירידה: ${down.length ? intervalsText(down, v) : "אין"}`, ...rounded([...up, ...down])].join("\n"),
    signsOk,
  );
  const signs1 = signsOk;
  row("second", "נגזרת שנייה", `מצא את ${math(D2)}.`, math(`${D2} = ${d2.latex}`), d2.ok);
  row(
    "inflection",
    "נקודות פיתול",
    "מצא את נקודות הפיתול של הפונקציה, אם יש כאלה.",
    inflections.length ? inflections.map((p) => pt(p.x, p.y)).join(", ") : "אין נקודות פיתול",
    signs1,
  );
  const cup = merged(bends, "+");
  const cap = merged(bends, "-");
  row(
    "concavity",
    "קעירות",
    "מצא את תחומי הקעירות כלפי מעלה וכלפי מטה.",
    [`קעורה כלפי מעלה ${math("\\cup")}: ${cup.length ? intervalsText(cup, v) : "אין"}`, `קעורה כלפי מטה ${math("\\cap")}: ${cap.length ? intervalsText(cap, v) : "אין"}`, ...rounded([...cup, ...cap])].join("\n"),
    signs1,
  );

  return {
    f,
    rows,
    points,
    vertical,
    horizontal,
    columns: buildColumns(),
    domain,
    verified: rows.every((r) => r.verified),
  };

  function buildColumns(): Column[] {
    const marks: Point[] = [];
    const add = (p: Point | null) => {
      if (p && !marks.some((q) => samePoint(q.value, p.value))) marks.push(p);
    };
    domain.forEach((d) => [d.lo, d.hi].forEach(add));
    [...cuts1, ...inflections.map((p) => p.x)].forEach(add);
    marks.sort((a, b) => a.value - b.value);
    const cols: Column[] = [];
    for (let i = 0; i <= marks.length; i++) {
      const lo = marks[i - 1]?.value ?? -Infinity;
      const hi = marks[i]?.value ?? Infinity;
      const outside = !inside(lo, hi, 5).every(inDomain);
      const beyond = (i === 0 || i === marks.length) && outside;
      if (!beyond) {
        cols.push(outside ? { at: null, sign: "", second: "", defined: false } : { at: null, sign: signIn(d1.e, lo, hi), second: signIn(d2.e, lo, hi), defined: true });
      }
      const p = marks[i];
      if (!p) continue;
      const defined = inDomain(p.value);
      const same = (q: { x: Point }) => samePoint(q.x.value, p.value);
      const extreme = extrema.find((e) => same(e.p))?.p.kind as "max" | "min" | undefined;
      cols.push({
        at: p,
        sign: defined && crit1.some((c) => c.zero && samePoint(c.p.value, p.value)) ? "0" : "",
        second: defined && inflections.some(same) ? "0" : "",
        defined,
        kind: extreme ?? (inflections.some(same) ? "inflection" : undefined),
      });
    }
    return cols;
  }
}
