import { barZeros, hasBars, opened } from "../analysis/absolute";
import { exact } from "../analysis/exact";
import { integrate } from "../analysis/integrate";
import { quad } from "../analysis/quadrature";
import { simplify } from "../analysis/simplify";
import { bin, num, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { flat } from "../multi/common";
import { fromPoly, toPoly } from "../analysis/poly";
import { exactly } from "../study/exactly";
import { COLORS } from "../probability/shapes";
import { at, isSum, Notes, NoWay, tex } from "../steps/common";
import { conditions, edges } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { solveDerivative } from "../steps/derivative";
import { eq, number, pointTex, rootAt, valueAt, zerosOf, type Fun } from "../study/base";
import { bracket, label, picture, plainNumber, pointSlope, readPlain, slopeOf, tangentAt, touches, working, type Drawn, type Line } from "./common";

export type AreaKind = "graphs" | "axis" | "tangent" | "tangentX" | "tangentY";
export interface AreaAsk {
  kind: AreaKind;
  f: string;
  g: string;
  /** Vertical lines that bound the area. Empty: the points where the graphs meet. */
  from: string;
  to: string;
  x0: string;
}
interface Piece { a: Root; b: Root; top: Expr; bottom: Expr; topName: string; bottomName: string }

const swap = (e: Expr, v: string, to: string) => (v === to ? e : substitute(e, v, variable(to)));

export function solveArea(ask: AreaAsk): Drawn {
  const f = readPlain(ask.f);
  const { v } = f;
  const notes = new Notes();
  const Z = num(0);
  const given = `נתונה הפונקציה $\\displaystyle ${f.head}=${tex(f.f)}$.`;
  const bounds = ask.kind === "graphs" || ask.kind === "axis" ? [ask.from.trim() ? number(ask.from, "הגבול השמאלי") : null, ask.to.trim() ? number(ask.to, "הגבול הימני") : null] : [null, null];
  if (bounds[0] && bounds[1] && bounds[0].value >= bounds[1].value) throw new NoWay("הגבול השמאלי צריך להיות קטן מהימני");
  let verified = true;
  /** The ends of the area. */
  let numbers: Expr[] = [];
  const name = f.name === "y" ? "y" : f.name;

  if (ask.kind === "graphs" || ask.kind === "axis") {
    const other = ask.kind === "graphs" ? readPlain(ask.g, "פונקציה השנייה") : null;
    const G = other ? swap(other.f, other.v, v) : Z;
    const second = other ? (other.name === name || other.name === "y" ? "g" : other.name) : "";
    const lines = bounds.filter((b): b is Root => !!b).map((b) => `$${v}=${tex(b.expr)}$`);
    const question = `${other ? `נתונות הפונקציות $\\displaystyle ${f.head}=${tex(f.f)}$ ו-$\\displaystyle ${second}(${v})=${tex(G)}$.` : given}\nחשב את השטח הכלוא בין ${other ? "הגרפים של הפונקציות" : lines.length ? "גרף הפונקציה, ציר $x$" : "גרף הפונקציה וציר $x$"}${lines.length ? ` ו${lines.length > 1 ? "הישרים" : "הישר"} ${lines.join(" ו-")}` : ""}.`;
    const D = bin("-", f.f, G);
    if ((f.trig || other?.trig) && !(bounds[0] && bounds[1])) throw new NoWay("בפונקציה טריגונומטרית יש אינסוף נקודות חיתוך. צריך למלא את שני הגבולות");
    const inside: Fun = { ...f, range: bounds[0] && bounds[1] ? { lo: bounds[0], hi: bounds[1], closed: true } : null };
    notes.say(other ? "נקודות החיתוך: משווים בין הפונקציות" : "נקודות החיתוך עם ציר $x$: משווים לאפס", `${tex(f.f)}=${tex(G)}`);
    const { roots, complete } = zerosOf(f.f, inside, notes, G);
    verified &&= complete;
    const defined = (x: number) => Number.isFinite(at(D, v, x));
    const meet = roots.filter((r) => (!bounds[0] || r.value > bounds[0].value - 1e-9) && (!bounds[1] || r.value < bounds[1].value + 1e-9) && defined(r.value));
    const all = sortRoots([...(bounds[0] ? [bounds[0]] : []), ...(bounds[1] ? [bounds[1]] : []), ...meet]);
    if (all.length < 2) throw new NoWay(meet.length ? "יש רק נקודת חיתוך אחת, ולכן השטח לא סגור. צריך להוסיף גבול, למשל x = 0" : "אין נקודות חיתוך, ולכן השטח לא סגור. צריך למלא גבולות");
    if (!meet.length) notes.tell("בתחום הזה אין נקודת חיתוך, ולכן הגבולות הם הישרים הנתונים.");
    const pieces = all.slice(1).map((b, i): Piece => {
      const a = all[i];
      const xs = Array.from({ length: 40 }, (_, k) => a.value + ((b.value - a.value) * (k + 0.5)) / 40);
      if (xs.some((x) => !defined(x)) || broken(D, a.value, b.value)) throw new NoWay("הפונקציה לא מוגדרת בחלק מהתחום, ולכן השטח לא סגור");
      const up = at(D, v, xs[20]) > 0;
      verified &&= xs.every((x) => Math.abs(at(D, v, x)) < 1e-9 || at(D, v, x) > 0 === up);
      return up ? { a, b, top: f.f, bottom: G, topName: f.head, bottomName: other ? `${second}(${v})` : "0" } : { a, b, top: G, bottom: f.f, topName: other ? `${second}(${v})` : "0", bottomName: f.head };
    });
    for (const p of pieces) {
      const m = middle(p);
      const [x, y] = [at(p.top, v, m.value), at(p.bottom, v, m.value)].map(rootAt);
      const between = `${tex(p.a.expr)}<${v}<${tex(p.b.expr)}`;
      notes.aside(other ? `מי למעלה בתחום $${between}$? מציבים $${v}=${tex(m.expr)}$` : `הסימן בתחום $${between}$: מציבים $${v}=${tex(m.expr)}$`, other ? `${tex(x.expr)}>${tex(y.expr)}\\ \\Rightarrow\\ ${p.topName}>${p.bottomName}` : p.top === f.f ? `${tex(x.expr)}>0\\ \\Rightarrow\\ \\text{מעל הציר}` : `${tex(y.expr)}<0\\ \\Rightarrow\\ \\text{מתחת לציר, ולכן מוסיפים מינוס}`);
    }
    const { value, answer } = total(pieces);
    const curves = [{ f: (x: number) => (f.defined(x) ? f.value(x) : NaN), color: COLORS.sets[0] }, ...(other ? [{ f: (x: number) => at(G, v, x), color: COLORS.sets[1] }] : [])];
    return {
      question, steps: notes.steps, answer, verified, note: note(value),
      ...picture(f, {
        curves,
        points: all.filter((r) => meet.includes(r)).map((r) => ({ x: r.value, y: at(f.f, v, r.value), label: label(r, rootAt(at(f.f, v, r.value))) })),
        areas: pieces.map((p) => ({ from: p.a.value, to: p.b.value, f: (x: number) => at(p.top, v, x), g: (x: number) => at(p.bottom, v, x) })),
        posts: bounds.filter((b): b is Root => !!b).flatMap((b) => [{ x: b.value, y: at(f.f, v, b.value) }, { x: b.value, y: at(G, v, b.value) }]),
      }, [
        ...(other ? [{ latex: `${/^[gh]$/.test(second) && second !== name ? `${second}\\left(x\\right)` : "y"}=${inX(G)}`, color: "#c74440" }] : []),
        ...pieces.map((p) => shade(p)),
      ], all.map((r) => r.value)),
    };
  }

  // ---------- with a tangent ----------
  const x0 = number(ask.x0, "נקודת ההשקה");
  const d = slopeOf(f);
  const s = solveDerivative(f.f, v, f.name);
  verified &&= s.verified;
  const { y0, line } = tangentAt(f, d, x0);
  const where = { tangent: "גרף הפונקציה והמשיק", tangentX: "גרף הפונקציה, המשיק וציר $x$", tangentY: "גרף הפונקציה, המשיק וציר $y$" }[ask.kind];
  const question = `${given}\nבנקודה שבה $${v}=${tex(x0.expr)}$ העבירו משיק לגרף.\n1. מצא את משוואת המשיק.\n2. חשב את השטח הכלוא בין ${where}.`;
  notes.steps.push(...s.steps);
  notes.aside("נקודת ההשקה", `${name}\\left(${tex(x0.expr)}\\right)=${working(f.f, v, x0, y0)}\\ \\Rightarrow\\ ${pointTex(x0, y0)}`);
  notes.aside("השיפוע", `m=${name}'\\left(${tex(x0.expr)}\\right)=${working(d, v, x0, line.m)}`);
  notes.aside("משוואת המשיק", `${pointSlope(v, x0, y0, line.m)}\\ \\Rightarrow\\ y=${tex(line.expr)}`);
  verified &&= touches(f, x0.value, line);

  if (ask.kind === "tangentX") return withAxis();

  let ends: Root[];
  if (ask.kind === "tangentY") {
    if (Math.abs(x0.value) < 1e-12) throw new NoWay("נקודת ההשקה על ציר y, ולכן אין שטח סגור");
    ends = sortRoots([{ expr: num(0), value: 0 }, x0]);
    if (!f.defined(0) && !Number.isFinite(f.value(1e-9 * Math.sign(x0.value)))) throw new NoWay("הפונקציה לא מוגדרת עד ציר y");
    notes.tell(`השטח נמצא בין ציר $y$ ($${v}=0$) לבין נקודת ההשקה ($${v}=${tex(x0.expr)}$).`);
  } else {
    notes.say("המשיק והגרף נפגשים שוב: משווים ביניהם", `${tex(f.f)}=${tex(line.expr)}`);
    const { roots, complete } = zerosOf(f.f, f, notes, line.expr);
    verified &&= complete;
    ends = sortRoots([x0, ...roots.filter((r) => f.defined(r.value) && Math.abs(r.value - x0.value) > 1e-5)]);
    if (ends.length < 2) throw new NoWay("המשיק לא חותך את הגרף בנקודה נוספת, ולכן אין ביניהם שטח סגור. אפשר לבחור שטח עם ציר x או עם ציר y");
  }
  const D = bin("-", f.f, line.expr);
  const pieces = ends.slice(1).map((b, i): Piece => {
    const a = ends[i];
    const up = at(D, v, (a.value + b.value) / 2) > 0;
    const xs = Array.from({ length: 40 }, (_, k) => a.value + ((b.value - a.value) * (k + 0.5)) / 40);
    if (xs.some((x) => !f.defined(x)) || broken(D, a.value, b.value)) throw new NoWay("הפונקציה לא מוגדרת בחלק מהתחום, ולכן השטח לא סגור");
    if (xs.some((x) => Math.abs(at(D, v, x)) > 1e-9 && at(D, v, x) > 0 !== up)) throw new NoWay("המשיק חותך את הגרף בתוך התחום הזה. אפשר לבחור \"הגרף והמשיק\"");
    return up ? { a, b, top: f.f, bottom: line.expr, topName: f.head, bottomName: "y" } : { a, b, top: line.expr, bottom: f.f, topName: "y", bottomName: f.head };
  });
  for (const p of pieces) notes.tell(`בתחום $${tex(p.a.expr)}<${v}<${tex(p.b.expr)}$ ${p.top === f.f ? "הגרף מעל המשיק" : "המשיק מעל הגרף"}.`);
  const { value, answer } = total(pieces);
  return { question, steps: notes.steps, answer, verified, note: note(value), ...tangentPicture(line, pieces.map((p) => ({ from: p.a.value, to: p.b.value, f: (x: number) => at(p.top, v, x), g: (x: number) => at(p.bottom, v, x) })), ends, pieces.map((p) => shade(p))) };

  /** The part between the graph, the tangent and the x-axis: an integral and a triangle. */
  function withAxis(): Drawn {
    if (Math.abs(line.m.value) < 1e-10 || Math.abs(y0.value) < 1e-10) throw new NoWay(Math.abs(y0.value) < 1e-10 ? "נקודת ההשקה על ציר x, ולכן אין משולש" : "המשיק מקביל לציר x, ולכן אין שטח סגור");
    const z = sure(-line.b.value / line.m.value);
    notes.aside("המשיק חותך את ציר $x$", `${tex(line.expr)}=0\\ \\Rightarrow\\ ${v}${eq(z)}`);
    notes.say("הגרף וציר $x$", `${tex(f.f)}=0`);
    const { roots, complete } = zerosOf(f.f, f, notes);
    verified &&= complete;
    const side = Math.sign(z.value - x0.value);
    const near = roots.filter((r) => (r.value - x0.value) * side > 1e-9).sort((a, b) => Math.abs(a.value - x0.value) - Math.abs(b.value - x0.value))[0];
    if (!near) throw new NoWay("הגרף לא מגיע לציר x בצד שבו המשיק חותך אותו, ולכן אין שטח סגור");
    numbers = [near.expr, x0.expr];
    const inner = Math.abs(z.value - x0.value) < Math.abs(near.value - x0.value);
    const [a, b] = near.value < x0.value ? [near, x0] : [x0, near];
    const positive = y0.value > 0;
    const xs = Array.from({ length: 60 }, (_, k) => a.value + ((b.value - a.value) * (k + 0.5)) / 60);
    if (xs.some((x) => !f.defined(x) || f.value(x) > 0 !== positive)) throw new NoWay("הגרף לא נשאר באותו צד של ציר x עד נקודת ההשקה");
    const base = sure(Math.abs(z.value - x0.value));
    const triangle = sure((Math.abs(y0.value) * base.value) / 2);
    const zero = num(0);
    const piece: Piece = positive ? { a, b, top: f.f, bottom: zero, topName: f.head, bottomName: "0" } : { a, b, top: zero, bottom: f.f, topName: "0", bottomName: f.head };
    // the tangent never crosses the graph on the way, otherwise it isn't one closed part
    const crosses = xs.filter((x) => (x - z.value) * side < 0).some((x) => (Math.abs(f.value(x)) - Math.abs(line.at(x))) * (inner ? 1 : -1) < -1e-7);
    if (crosses) throw new NoWay("המשיק חותך את הגרף לפני ציר x, ולכן השטח הזה לא מוגדר היטב");
    notes.tell(inner ? `השטח הוא השטח שמתחת לגרף, פחות המשולש שבין המשיק לציר $x$.` : `השטח הוא המשולש שבין המשיק לציר $x$, פחות השטח שמתחת לגרף.`);
    const under = one(piece, "S_1");
    notes.aside(`המשולש: הבסיס מ-$${v}=${tex(z.expr)}$ עד $${v}=${tex(x0.expr)}$, והגובה הוא $${tex(rootAt(Math.abs(y0.value)).expr)}$`, `S_2=\\frac{${bracket(base)}\\cdot ${bracket(rootAt(Math.abs(y0.value)))}}{2}${eq(triangle)}`);
    const value = inner ? under - triangle.value : triangle.value - under;
    const E = number0(value);
    const line0 = `S=${inner ? "S_1-S_2" : "S_2-S_1"}${E.exact ? "=" : "\\approx "}${E.latex}`;
    notes.aside("השטח", line0);
    // the same area, slice by slice
    const [lo, hi] = [Math.min(x0.value, z.value, near.value), Math.max(x0.value, z.value, near.value)];
    const height = (x: number) => { const F = x >= a.value && x <= b.value ? Math.abs(f.value(x)) : 0; const T = (x - z.value) * side < 0 ? Math.abs(line.at(x)) : 0; return Math.abs(F - T); };
    const cuts = [lo, ...[z.value, near.value].filter((x) => x > lo + 1e-9 && x < hi - 1e-9), hi];
    verified &&= Math.abs(cuts.slice(1).reduce((t, x, i) => t + quad(height, cuts[i], x), 0) - value) < 1e-5 * (1 + value) && value > 0;
    const G = (x: number) => (inner ? ((x - z.value) * side < 0 ? line.at(x) : 0) : x >= a.value - 1e-9 && x <= b.value + 1e-9 ? f.value(x) : 0);
    const F = (x: number) => (inner ? f.value(x) : line.at(x));
    const N = (x: number) => String(Number(x.toFixed(6)));
    const T = inX(line.expr);
    const L = inX(f.f);
    const strip = (low: string, high: string, p: number, q: number) => ({ latex: `${positive ? low : high}\\le y\\le ${positive ? high : low}\\left\\{${N(Math.min(p, q))}\\le x\\le ${N(Math.max(p, q))}\\right\\}`, color: "#6042a6" });
    const shades = inner ? [strip("0", L, near.value, z.value), strip(T, L, z.value, x0.value)] : [strip("0", T, z.value, near.value), strip(L, T, near.value, x0.value)];
    return { question, steps: notes.steps, answer: E.latex, verified, note: note(value), ...tangentPicture(line, [{ from: lo, to: hi, f: F, g: G }], [x0, near, z], shades) };
  }

  function tangentPicture(t: Line, areas: { from: number; to: number; f: (x: number) => number; g: (x: number) => number }[], ends: Root[], shades: ReturnType<typeof shade>[]) {
    return picture(f, {
      curves: [{ f: (x) => (f.defined(x) ? f.value(x) : NaN), color: COLORS.sets[0] }, { f: t.at, color: COLORS.sets[1] }],
      points: [{ x: x0.value, y: y0.value, label: `(${plainNumber(x0)}, ${plainNumber(y0)})` }, ...(ask.kind === "tangent" ? ends.filter((r) => r !== x0).map((r) => ({ x: r.value, y: f.value(r.value), label: label(r, rootAt(f.value(r.value))) })) : [])],
      areas,
    }, [{ latex: `y=${inX(t.expr)}`, color: "#c74440" }, ...shades], ends.map((r) => r.value));
  }

  /** The numbers of this exercise: e, π, roots and logarithms that appear at its ends. */
  function hints(): Expr[] {
    const xs = [...numbers, ...(ask.kind === "tangent" || ask.kind === "tangentX" || ask.kind === "tangentY" ? [number(ask.x0, "נקודת ההשקה").expr] : [])];
    const es = [f.f, ...(ask.kind === "graphs" ? [readPlain(ask.g).f] : [])];
    const logs = xs.flatMap((x) => [x, ...es.map((e) => substitute(e, v, x)), ...es.flatMap((e) => logsIn(e, v, x))]);
    return [...logs, ...xs.filter((x) => at(x, v, 0) > 0).map((x): Expr => ({ t: "call", fn: "ln", args: [x] }))];
  }
  function sure(value: number): Root {
    const r = rootAt(value);
    if (!r.approx) return r;
    const e = exactly(value, hints());
    return e ? { expr: e, value } : r;
  }
  function number0(value: number): { latex: string; exact: boolean } {
    const E = exact(value);
    if (E.exact) return E;
    const r = sure(value);
    return r.approx ? E : { latex: tex(r.expr), exact: true };
  }
  /** 1.3591x² is ex²/2. */
  function restore(e: Expr): Expr {
    if (e.t === "num") { const r = sure(e.v); return r.approx || r.expr.t === "num" ? e : r.expr; }
    if (e.t === "neg") return { ...e, a: restore(e.a) };
    if (e.t === "call") return { ...e, args: e.args.map(restore) };
    if (e.t === "bin") return { ...e, a: restore(e.a), b: restore(e.b) };
    return e;
  }
  function inX(e: Expr) {
    return toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  }
  function shade(p: Piece) {
    const N = (x: number) => String(Number(x.toFixed(6)));
    return { latex: `${inX(p.bottom)}\\le y\\le ${inX(p.top)}\\left\\{${N(p.a.value)}\\le x\\le ${N(p.b.value)}\\right\\}`, color: "#6042a6" };
  }
  function middle(p: Piece): Root {
    const [a, b] = [p.a.value, p.b.value];
    const whole = Math.round((a + b) / 2);
    return rootAt(!f.trig && whole > a + 1e-9 && whole < b - 1e-9 ? whole : (a + b) / 2);
  }

  /** A point between the ends where it isn't defined, such as 0 for 1/x. */
  function broken(e: Expr, a: number, b: number): boolean {
    const points = edges(conditions(e), v) ?? [];
    return points.some((r) => r.value > a + 1e-9 && r.value < b - 1e-9 && !Number.isFinite(at(e, v, r.value)));
  }
  /** The integral of one piece, with its lines. */
  function one(p: Piece, name0: string): number {
    const [A, B] = [tex(p.a.expr), tex(p.b.expr)];
    const raw = isZero(p.bottom) ? p.top : isZero(p.top) ? bin("-", num(0), p.bottom) : bin("-", p.top, p.bottom);
    const body = isZero(p.bottom) ? tex(p.top) : isZero(p.top) ? `-${paren(p.bottom)}` : `${paren(p.top)}-${paren(p.bottom)}`;
    const e = simple(raw);
    const wrap = (s: string, x: Expr) => (isSum(x) || x.t === "neg" ? `\\left(${s}\\right)` : s);
    const value = quad((x) => at(raw, v, x), p.a.value, p.b.value);
    // 1/x up to 0: the slices near the end keep growing
    for (const [end, way] of [[p.a.value, 1], [p.b.value, -1]]) {
      const near = (h: number) => Math.abs(at(raw, v, end + way * h)) * h;
      if (!Number.isFinite(at(raw, v, end)) && near(1e-9) > near(1e-6) * 0.5 && near(1e-9) > 1e-6) throw new NoWay("השטח הזה אינסופי, כי הפונקציה שואפת לאינסוף בגבול");
    }
    const I = `\\int_{${A}}^{${B}}`;
    const joined = isZero(p.bottom) ? wrap(body, p.top) : `\\left(${body}\\right)`;
    notes.aside(isZero(p.bottom) || isZero(p.top) ? "האינטגרל" : "הפונקציה העליונה פחות התחתונה", `${name0}=${I}${joined}\\,d${v}${tex(e) !== body ? `=${I}${wrap(tex(e), e)}\\,d${v}` : ""}`);
    const found = integrate(e, v);
    const F = found && { ...found, F: restore(found.F) };
    if (!F) {
      const E = number0(value);
      notes.aside("אין כאן פונקציה קדומה בדרכים הנלמדות. הערך חושב מספרית", `${name0}${E.exact ? "=" : "\\approx "}${E.latex}`);
      return value;
    }
    const hard = F.steps.filter((x) => !/מיידי|לינאריות/.test(x.title));
    if (hard.length) for (const x of F.steps) notes.tell(`**${x.title}**\n${x.text}`);
    const [hi, lo] = [valueAt(F.F, v, p.b), valueAt(F.F, v, p.a)];
    const known = Number.isFinite(hi.value) && Number.isFinite(lo.value) && Math.abs(hi.value - lo.value - value) < 1e-6 * (1 + Math.abs(value));
    const E = number0(value);
    const out = E.exact ? { latex: E.latex, sign: "=" } : best();
    if (known) notes.aside("פונקציה קדומה, והצבת הגבולות", `${name0}=\\left[${tex(F.F)}\\right]_{${A}}^{${B}}=${bracket(hi)}-${bracket(lo)}${out.sign}${out.latex}`);
    else notes.aside("הפונקציה הקדומה לא מוגדרת באחד הגבולות. הערך חושב כגבול", `${name0}=\\left[${tex(F.F)}\\right]_{${A}}^{${B}}${out.sign}${out.latex}`);
    return value;

    function best() {
      const r = valueAt(bin("-", substitute(F!.F, v, p.b.expr), substitute(F!.F, v, p.a.expr)), v, p.a);
      return { latex: tex(r.expr), sign: r.approx ? "\\approx " : "=" };
    }
  }
  function simple(raw: Expr): Expr {
    const xs = [0.31, 0.72, 1.33, 2.65, -0.43, -1.24];
    const same = (e: Expr) => xs.every((x) => { const [a, b] = [at(e, v, x), at(raw, v, x)]; return !Number.isFinite(b) || Math.abs(a - b) < 1e-8 * (1 + Math.abs(b)); });
    const forms = [() => fromPoly(toPoly(raw, v)!, v), () => flat(raw), () => simplify(raw, { [v]: 0.7 })].flatMap((make) => { try { const e = make(); return same(e) ? [e] : []; } catch { return []; } });
    return restore(forms.sort((a, b) => tex(a).length - tex(b).length)[0] ?? raw);
  }

  /** |x| is another function on each side of its corner, so a piece is cut there. */
  function apart(p: Piece): Piece[] {
    const corners = (barZeros(bin("-", p.top, p.bottom), v) ?? []).filter((c) => c.value > p.a.value + 1e-9 && c.value < p.b.value - 1e-9);
    if (corners.length) notes.tell(`הביטוי שבערך המוחלט מחליף סימן ב-$${v}=${corners.map((c) => tex(c.expr)).join(",\\ ")}$, ולכן מחלקים שם את השטח.`);
    const ends = sortRoots([p.a, ...corners, p.b]);
    return ends.slice(1).map((b, i) => {
      const [top, bottom] = [p.top, p.bottom].map((e) => (hasBars(e) ? opened(e, v, (ends[i].value + b.value) / 2) : e));
      return { ...p, a: ends[i], b, top, bottom };
    });
  }
  function total(whole: Piece[]): { value: number; answer: string } {
    const pieces = whole.flatMap(apart);
    numbers = pieces.flatMap((p) => [p.a.expr, p.b.expr]);
    const values = pieces.map((p, i) => one(p, pieces.length > 1 ? `S_${i + 1}` : "S"));
    const value = values.reduce((t, x) => t + x, 0);
    if (!Number.isFinite(value)) throw new NoWay("לא הצלחתי לחשב את השטח הזה");
    const E = number0(value);
    if (pieces.length > 1) notes.aside("השטח כולו", `S=${pieces.map((_, i) => `S_${i + 1}`).join("+")}${E.exact ? "=" : "\\approx "}${E.latex}`);
    verified &&= Number.isFinite(value) && value > 0 && Math.abs(slices(pieces) - value) < 2e-4 * (1 + value);
    return { value, answer: E.exact ? E.latex : (notes.steps[notes.steps.length - 1].latex ?? "").split(/=|\\approx /).pop()! };
  }
  /** The same area by thin rectangles, straight from the functions. */
  function slices(pieces: Piece[]): number {
    const n = 20000;
    return pieces.reduce((t, p) => {
      const width = p.b.value - p.a.value;
      let sum = 0;
      for (let i = 0; i < n; i++) {
        // thinner slices near the ends, where a root is steep
        const u = (i + 0.5) / n;
        const x = p.a.value + width * u * u * (3 - 2 * u);
        const y = Math.abs(at(p.top, v, x) - at(p.bottom, v, x)) * 6 * u * (1 - u);
        if (Number.isFinite(y)) sum += y;
      }
      return t + (sum * width) / n;
    }, 0);
  }
  function note(value: number) {
    return number0(value).exact && !/ln|e|\\pi|sqrt/.test(number0(value).latex) ? undefined : `בקירוב: ${Number(value.toFixed(4))} יחידות שטח.`;
  }
}
/** The insides of the denominators and logarithms at x: they come out as logarithms. */
function logsIn(e: Expr, v: string, x: Expr): Expr[] {
  const ln = (a: Expr): Expr[] => { const y = Math.abs(at(substitute(a, v, x), v, 0)); return Number.isFinite(y) && y > 1e-9 ? [{ t: "call", fn: "ln", args: [num(y)] }] : []; };
  if (e.t === "neg") return logsIn(e.a, v, x);
  if (e.t === "call") return [...(e.fn === "ln" ? ln(e.args[0]) : []), ...e.args.flatMap((a) => logsIn(a, v, x))];
  if (e.t === "bin") return [...(e.op === "/" ? ln(e.b) : []), ...logsIn(e.a, v, x), ...logsIn(e.b, v, x)];
  return [];
}
const isZero = (e: Expr) => e.t === "num" && e.v === 0;
const paren = (e: Expr) => (isSum(e) || tex(e).startsWith("-") ? `\\left(${tex(e)}\\right)` : tex(e));
