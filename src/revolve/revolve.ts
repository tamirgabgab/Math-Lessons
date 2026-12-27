import { exact } from "../analysis/exact";
import { integrate } from "../analysis/integrate";
import { fromPoly, hasVariable, toPoly } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { simplify } from "../analysis/simplify";
import type { FigureSource } from "../board/boardActions";
import type { GraphSeed } from "../graph/seed";
import { bin, call, num, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { flat } from "../multi/common";
import { COLORS, type Skeleton } from "../probability/shapes";
import { at, isSum, Notes, NoWay, tex, type Solved } from "../steps/common";
import { conditions, edges } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { number, rootAt, valueAt, zerosOf, type Fun } from "../study/base";
import { exactly } from "../study/exactly";
import { bracket, label, picture, readPlain } from "../tangent/common";
import { drawBody, type Part } from "./body";

/** The volume of a body that is made by turning an area around the x-axis. */
export interface RevolveAsk { kind: "axis" | "graphs"; f: string; g: string; from: string; to: string }
export interface Revolved extends Solved {
  question: string;
  /** The area that turns, which is part of the question. */
  region: Skeleton[];
  body: Skeleton[];
  seed: GraphSeed;
  value: number;
  /** π∫… of each piece, without the names of the functions. */
  integrals: string[];
}
/** The body as a figure of the tool. The keys are the ones that `RevolvePanel` keeps. */
export const figureOf = ({ kind, f, g, from, to }: RevolveAsk): FigureSource => ({ tool: "revolve", config: { "revolve.kind": kind, "revolve.f": f, ...(g ? { "revolve.g": g } : {}), "revolve.ends": { from, to } } });
/** Between a and b: the far edge, and the near one (null when the area reaches the axis). */
interface Piece { a: Root; b: Root; far: Side; near: Side | null }
interface Side { e: Expr; name: string }

export function revolve(ask: RevolveAsk): Revolved {
  const f = readPlain(ask.f);
  const { v } = f;
  const two = ask.kind === "graphs";
  const other = two ? readPlain(ask.g, "פונקציה השנייה") : null;
  const G: Expr = other ? (other.v === v ? other.f : substitute(other.f, other.v, variable(v))) : num(0);
  const gName = other ? `${other.name === f.name || other.name === "y" ? "g" : other.name}(${v})` : "";
  const F: Side = { e: f.f, name: f.head };
  const S: Side = { e: G, name: gName };
  const bounds = [ask.from.trim() ? number(ask.from, "הגבול השמאלי") : null, ask.to.trim() ? number(ask.to, "הגבול הימני") : null];
  if (bounds[0] && bounds[1] && bounds[0].value >= bounds[1].value) throw new NoWay("הגבול השמאלי צריך להיות קטן מהימני");
  if ((f.trig || other?.trig) && !(bounds[0] && bounds[1])) throw new NoWay("בפונקציה טריגונומטרית יש אינסוף נקודות חיתוך. צריך למלא את שני הגבולות");
  const lines = bounds.filter((b): b is Root => !!b);
  const notes = new Notes();
  const D = bin("-", f.f, G);

  // ---------- the area ----------
  const inside: Fun = { ...f, range: bounds[0] && bounds[1] ? { lo: bounds[0], hi: bounds[1], closed: true } : null };
  let verified = true;
  let meet: Root[] = [];
  if (two || lines.length < 2) {
    notes.say(two ? "נקודות החיתוך בין הגרפים: משווים בין הפונקציות" : "נקודות החיתוך עם ציר $x$: משווים לאפס", `${tex(f.f)}=${tex(G)}`);
    const { roots, complete } = zerosOf(f.f, inside, notes, G);
    verified &&= complete;
    meet = roots.filter((r) => (!bounds[0] || r.value > bounds[0].value - 1e-9) && (!bounds[1] || r.value < bounds[1].value + 1e-9) && Number.isFinite(at(D, v, r.value)));
  }
  const all = sortRoots([...lines, ...meet]);
  if (all.length < 2) throw new NoWay(meet.length ? "יש רק נקודת חיתוך אחת, ולכן השטח לא סגור. צריך להוסיף גבול, למשל x = 0" : "אין נקודות חיתוך, ולכן השטח לא סגור. צריך למלא גבולות");
  const [A, B] = [all[0], all[all.length - 1]];
  const inner = (e: Expr) => (edges(conditions(e), v) ?? []).filter((r) => r.value > A.value + 1e-9 && r.value < B.value - 1e-9 && !Number.isFinite(at(e, v, r.value)));
  const grid = Array.from({ length: 200 }, (_, i) => A.value + ((B.value - A.value) * (i + 0.5)) / 200);
  if (inner(f.f).length || inner(G).length || grid.some((x) => !Number.isFinite(at(D, v, x)))) throw new NoWay("הפונקציה לא מוגדרת בחלק מהתחום, ולכן השטח לא סגור");
  for (const [end, way] of [[A.value, 1], [B.value, -1]]) {
    const size = (h: number) => Math.max(at(f.f, v, end + way * h) ** 2, at(G, v, end + way * h) ** 2) * h;
    if (!Number.isFinite(at(D, v, end)) && size(1e-9) > size(1e-6) * 0.5 && size(1e-9) > 1e-6) throw new NoWay("הנפח הזה אינסופי, כי הפונקציה שואפת לאינסוף בגבול");
  }

  // ---------- its far and near edges ----------
  const pieces: Piece[] = [];
  if (!two) {
    pieces.push({ a: A, b: B, far: F, near: null });
    notes.tell(`כשמסובבים את השטח סביב ציר $x$, כל חתך שמאונך לציר הוא **עיגול** שהרדיוס שלו הוא המרחק מהגרף לציר, $|${f.head}|$. שטח העיגול הוא $\\pi\\cdot ${f.name === "y" ? "y^2" : `${f.name}^2(${v})`}$.`);
    if (grid.some((x) => at(f.f, v, x) > 1e-9) && grid.some((x) => at(f.f, v, x) < -1e-9)) notes.tell("חלק מהשטח מתחת לציר. כאן זה לא משנה: הריבוע מבטל את הסימן, ולכן אין צורך לפצל לשני אינטגרלים.");
  } else {
    // the edges change places where the graphs meet, where one of them crosses the axis, and where they are equally far
    const straddles = (x: number) => at(f.f, v, x) * at(G, v, x) < -1e-12;
    const mute = new Notes();
    const zeros = [f.f, G].flatMap((e) => (hasVariable(e) ? zerosOf(e, inside, mute).roots : []));
    const mirrored = grid.some(straddles) ? zerosOf(f.f, inside, mute, ({ t: "neg", a: G }) as Expr).roots.filter((r) => straddles(r.value)) : [];
    const cuts = sortRoots([...all, ...[...zeros, ...mirrored].filter((r) => r.value > A.value + 1e-9 && r.value < B.value - 1e-9)]);
    cuts.slice(1).forEach((b, i) => {
      const a = cuts[i];
      const m = (a.value + b.value) / 2;
      const [p, q] = [at(f.f, v, m), at(G, v, m)];
      const [far, close] = Math.abs(p) > Math.abs(q) ? [F, S] : [S, F];
      const near = p * q < 0 || Math.abs(Math.min(Math.abs(p), Math.abs(q))) < 1e-12 ? null : close;
      const last = pieces[pieces.length - 1];
      if (last && last.far === far && last.near === near) last.b = b;
      else pieces.push({ a, b, far, near });
      verified &&= [0.1, 0.3, 0.7, 0.9].every((t) => { const x = a.value + (b.value - a.value) * t; return Math.abs(at(far.e, v, x)) >= Math.abs(at(close.e, v, x)) - 1e-9 && straddles(x) === p * q < 0; });
    });
    notes.tell("כשמסובבים את השטח סביב ציר $x$, כל חתך שמאונך לציר הוא **טבעת**: עיגול גדול שהרדיוס שלו הוא המרחק לגרף הרחוק מהציר, פחות עיגול קטן שהרדיוס שלו הוא המרחק לגרף הקרוב.");
    for (const p of pieces) {
      const m = rootAt((p.a.value + p.b.value) / 2);
      const [x, y] = [valueAt(f.f, v, m), valueAt(G, v, m)];
      const where = `${tex(p.a.expr)}<${v}<${tex(p.b.expr)}`;
      const check = `${f.name === "y" ? "y" : f.name}\\left(${tex(m.expr)}\\right)${x.approx ? "\\approx " : "="}${tex(x.expr)},\\quad ${gName[0]}\\left(${tex(m.expr)}\\right)${y.approx ? "\\approx " : "="}${tex(y.expr)}`;
      notes.aside(`מי רחוק יותר מהציר בתחום $${where}$? מציבים $${v}=${tex(m.expr)}$`, `${check}\\ \\Rightarrow\\ \\text{${p.near ? "הרחוק הוא " : "השטח נמצא משני צדי הציר, והרחוק הוא "}}${p.far.name}`);
      if (!p.near) notes.tell("השטח מגיע עד הציר (או חוצה אותו), ולכן אין חור באמצע: כל חתך הוא עיגול מלא.");
    }
  }

  // ---------- the integrals ----------
  const squareName = (s: Side) => (s.name === "y" ? "y^2" : s.name.replace("(", "^2("));
  const hintsOf = (): Expr[] => {
    const xs = pieces.flatMap((p) => [p.a.expr, p.b.expr]);
    const es = two ? [f.f, G] : [f.f];
    const values = xs.flatMap((x) => es.map((e) => substitute(e, v, x)));
    const log = (x: Expr): Expr[] => { const y = Math.abs(at(x, v, 0)); return Number.isFinite(y) && y > 1e-9 ? [call("ln", num(y))] : []; };
    return [...xs, ...values, ...values.map((e) => bin("*", e, e)), ...values.map((e) => tidied(square(e))), ...xs.flatMap(log), ...es.flatMap((e) => xs.flatMap((x) => insides(e).flatMap((d) => log(substitute(d, v, x)))))];
  };
  const integrals: string[] = [];
  const parts = pieces.map((p, i) => {
    const name = pieces.length > 1 ? `V_{${i + 1}}` : "V";
    const [a, b] = [tex(p.a.expr), tex(p.b.expr)];
    const I = `\\int_{${a}}^{${b}}`;
    const first = p.near ? `\\left(${squared(p.far.e)}-${squared(p.near.e)}\\right)` : squared(p.far.e);
    const body = p.near ? `\\left(${squareName(p.far)}-${squareName(p.near)}\\right)` : squareName(p.far);
    integrals.push(`\\pi ${I}${first}\\,d${v}`);
    notes.aside(pieces.length > 1 ? `הנפח בתחום $${a}<${v}<${b}$` : "הנפח", `${name}=\\pi ${I}${body}\\,d${v}=${integrals[i]}`);
    const raw = p.near ? bin("-", bin("*", p.far.e, p.far.e), bin("*", p.near.e, p.near.e)) : bin("*", p.far.e, p.far.e);
    const area = quad((x) => at(raw, v, x), p.a.value, p.b.value);
    const forms = openings(p, raw);
    const found = forms.map((e) => ({ e, F: integrate(e, v) })).find((x) => x.F);
    const E = written(area);
    const shown = found?.e ?? forms[0];
    const body2 = shown && (isSum(shown) || shown.t === "neg" ? `\\left(${tex(shown)}\\right)` : tex(shown));
    if (body2 && body2 !== first) notes.aside("פותחים את הריבוע ומפשטים", `${name}=\\pi ${I}${body2}\\,d${v}`);
    if (!found?.F) notes.aside("אין כאן פונקציה קדומה בדרכים הנלמדות. הערך חושב מספרית", `${name}${E.exact ? "=" : "\\approx "}${withPi(E)}`);
    else {
      const hard = found.F.steps.filter((x) => !/מיידי|לינאריות/.test(x.title));
      if (hard.length) for (const x of found.F.steps) notes.tell(`**${x.title}**\n${x.text}`);
      const P = restore(found.F.F);
      const [hi, lo] = [valueAt(P, v, p.b), valueAt(P, v, p.a)];
      const known = Number.isFinite(hi.value) && Number.isFinite(lo.value) && Math.abs(hi.value - lo.value - area) < 1e-6 * (1 + Math.abs(area));
      const end = `${E.exact ? "=" : "\\approx "}${withPi(E)}`;
      const inBrackets = `${name}=\\pi\\left[${tex(P)}\\right]_{${a}}^{${b}}`;
      const put = `\\pi\\left(${tex(hi.expr)}-${bracket(lo)}\\right)`;
      notes.aside(known ? "פונקציה קדומה, והצבת הגבולות" : "הפונקציה הקדומה לא מוגדרת באחד הגבולות. הערך חושב כגבול", `${inBrackets}${known ? `=${put}` : ""}${known && end === `=${put}` ? "" : end}`);
    }
    return area;
  });
  const sum = parts.reduce((t, x) => t + x, 0);
  const T = written(sum);
  if (parts.length > 1) notes.aside("הנפח כולו", `V=${parts.map((_, i) => `V_{${i + 1}}`).join("+")}${T.exact ? "=" : "\\approx "}${withPi(T)}`);
  const value = Math.PI * sum;
  verified &&= value > 0 && Math.abs(slices() - value) < 3e-4 * (1 + value);

  const drawn: Part[] = pieces.map((p) => ({ a: p.a.value, b: p.b.value, far: (x) => Math.abs(at(p.far.e, v, x)), near: p.near ? (x) => Math.abs(at(p.near!.e, v, x)) : null }));
  const N = (x: number) => String(Number(x.toFixed(6)));
  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  const surface = (s: Side, p: Piece, color: string) => ({ latex: `y^{2}+z^{2}=\\left(${inX(s.e)}\\right)^{2}\\left\\{${N(p.a.value)}\\le x\\le ${N(p.b.value)}\\right\\}`, color });
  const given = two ? `נתונות הפונקציות $\\displaystyle ${f.head}=${tex(f.f)}$ ו-$\\displaystyle ${gName}=${tex(G)}$.` : `נתונה הפונקציה $\\displaystyle ${f.head}=${tex(f.f)}$.`;
  const walls = lines.length ? ` ו${lines.length > 1 ? "הישרים" : "הישר"} ${lines.map((b) => `$${v}=${tex(b.expr)}$`).join(" ו-")}` : "";
  return {
    question: `${given}\nהשטח הכלוא בין ${two ? "הגרפים של הפונקציות" : `גרף הפונקציה${walls ? "," : " ו"}${walls ? " ציר $x$" : "ציר $x$"}`}${walls} מסתובב סביב ציר $x$. חשב את נפח הגוף שנוצר.`,
    steps: notes.steps, answer: withPi(T), verified, value, integrals,
    note: `בקירוב: ${Number(value.toFixed(3))} יחידות נפח.`,
    region: picture(f, {
      curves: [{ f: (x) => (f.defined(x) ? f.value(x) : NaN), color: COLORS.sets[0] }, ...(two ? [{ f: (x: number) => at(G, v, x), color: COLORS.sets[1] }] : [])],
      points: meet.map((r) => ({ x: r.value, y: at(f.f, v, r.value), label: label(r, rootAt(at(f.f, v, r.value))) })),
      areas: [{ from: A.value, to: B.value, f: (x) => at(f.f, v, x), g: (x) => at(G, v, x) }],
      posts: lines.flatMap((b) => [{ x: b.value, y: at(f.f, v, b.value) }, { x: b.value, y: at(G, v, b.value) }]).filter((p) => Number.isFinite(p.y)),
    }, [], [A.value, B.value]).sketch,
    body: drawBody(drawn),
    seed: { expressions: pieces.flatMap((p) => [surface(p.far, p, "#2d70b3"), ...(p.near ? [surface(p.near, p, "#c74440")] : [])]) },
  };

  /** Thin slices, straight from the area: the farthest and the nearest point of it in each one. */
  function slices(): number {
    const n = 20000;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = A.value + (B.value - A.value) * u * u * (3 - 2 * u);
      const [p, q] = [at(f.f, v, x), at(G, v, x)];
      const near = p * q <= 0 ? 0 : Math.min(Math.abs(p), Math.abs(q));
      const y = (Math.max(Math.abs(p), Math.abs(q)) ** 2 - near ** 2) * 6 * u * (1 - u);
      if (Number.isFinite(y)) total += y;
    }
    return (Math.PI * total * (B.value - A.value)) / n;
  }
  /** Volume over π as a number that is written by hand. */
  function written(x: number): { latex: string; exact: boolean; expr: Expr | null } {
    const r = rootAt(x);
    if (!r.approx) return { latex: tex(r.expr), exact: true, expr: r.expr };
    const e = exactly(x, hintsOf()) ?? withRoot(x, pieces.flatMap((p) => [p.a.expr, p.b.expr]));
    if (e) return { latex: tex(e), exact: true, expr: e };
    const E = exact(x);
    return { latex: E.latex, exact: E.exact, expr: null };
  }
  function restore(e: Expr): Expr {
    if (e.t === "num") { const r = written(e.v); return r.exact && r.expr && r.expr.t !== "num" ? r.expr : e; }
    if (e.t === "neg") return { ...e, a: restore(e.a) };
    if (e.t === "call") return { ...e, args: e.args.map(restore) };
    if (e.t === "bin") return { ...e, a: restore(e.a), b: restore(e.b) };
    return e;
  }
  /** The same integrand, opened in several ways; the short ones first. */
  function openings(p: Piece, raw: Expr): Expr[] {
    const opened = p.near ? bin("-", square(p.far.e), square(p.near.e)) : square(p.far.e);
    const xs = Array.from({ length: 9 }, (_, i) => p.a.value + ((p.b.value - p.a.value) * (i + 0.5)) / 9);
    const same = (e: Expr) => xs.every((x) => { const [a, b] = [at(e, v, x), at(raw, v, x)]; return Math.abs(a - b) < 1e-7 * (1 + Math.abs(b)); });
    const poly = (e: Expr) => { const q = toPoly(e, v); return q && fromPoly(q, v); };
    const ways = [() => poly(opened), () => flat(opened), () => simplify(opened, { [v]: xs[4] }), () => opened];
    const use = (list: (() => Expr | null)[]) => list.flatMap((make) => { try { const e = make(); return e && same(e) ? [e] : []; } catch { return []; } });
    return [...use(ways).sort((a, b) => tex(a).length - tex(b).length), ...use([() => simplify(raw, { [v]: xs[4] }), () => raw])];
  }
}

const tidied = (e: Expr) => { try { return simplify(e, {}); } catch { return e; } };
/** p + q√n, where √n is at one of the ends: the denominators of a volume are larger than those of an area. */
function withRoot(x: number, ends: readonly Expr[]): Expr | null {
  const inside = [...new Set(ends.flatMap(rootsIn))];
  for (const n of inside) for (const d of [1, 2, 3, 5, 6, 7, 10, 15, 30, 35, 105]) for (let k = 1; k <= 40 * d; k++) for (const s of [1, -1]) {
    const p = (x - (s * k * Math.sqrt(n)) / d) * d;
    if (Math.abs(p - Math.round(p)) < 2e-10 * d && Math.abs(p) < 200 * d) {
      const [a, b] = [Math.round(p), s * k];
      const root = Math.abs(b) === 1 ? call("sqrt", num(n)) : bin("*", num(Math.abs(b)), call("sqrt", num(n)));
      const top: Expr = !a ? (b < 0 ? { t: "neg", a: root } : root) : b > 0 && a < 0 ? bin("-", root, num(-a)) : a < 0 ? { t: "neg", a: bin("+", num(-a), root) } : bin(b < 0 ? "-" : "+", num(a), root);
      return d === 1 ? top : bin("/", top, num(d));
    }
  }
  return null;
}
const rootsIn = (e: Expr): number[] => (e.t === "call" ? (e.fn === "sqrt" && e.args[0].t === "num" ? [e.args[0].v] : e.args.flatMap(rootsIn)) : e.t === "neg" ? rootsIn(e.a) : e.t === "bin" ? [...rootsIn(e.a), ...rootsIn(e.b)] : []);

/** The expression with ² around it, as it's first written. */
const squared = (e: Expr) => (e.t === "var" || (e.t === "num" && e.v >= 0) ? `${tex(e)}^{2}` : `\\left(${tex(e)}\\right)^{2}`);
/** 8/3 → 8π/3 */
export function withPi(x: { latex: string; expr: Expr | null }): string {
  const { latex, expr } = x;
  if (latex === "1") return "\\pi";
  if (/\\pi(?!\^)/.test(latex) && !(expr && isSum(expr))) return latex.replace("\\pi", "\\pi^{2}");
  const quotient = /^\\frac\{([^{}]+)\}\{([^{}]+)\}$/.exec(latex);
  if (quotient && !/[+-]/.test(quotient[1])) return `\\frac{${quotient[1] === "1" ? "" : quotient[1]}\\pi}{${quotient[2]}}`;
  if (expr && (isSum(expr) || expr.t === "bin")) return isSum(expr) ? `\\pi\\left(${latex}\\right)` : `\\pi\\cdot ${latex}`;
  return `${latex}\\pi`;
}

/** e², opened: √a² = a, (a + b)² = a² + 2ab + b², (e^u)² = e^{2u}. */
export function square(e: Expr): Expr {
  if (e.t === "num") return num(e.v * e.v);
  if (e.t === "neg") return square(e.a);
  if (e.t === "call" && e.fn === "sqrt") return e.args[0];
  if (e.t === "bin") {
    if (e.op === "/") return bin("/", square(e.a), square(e.b));
    if (e.op === "*") return bin("*", square(e.a), square(e.b));
    if (e.op === "^" && e.a.t === "var" && e.a.name === "e") return bin("^", e.a, bin("*", num(2), e.b));
    if (e.op === "^" && e.b.t === "num") return bin("^", e.a, num(e.b.v * 2));
    if (e.op === "+" || e.op === "-") return bin("+", bin(e.op, square(e.a), bin("*", num(2), bin("*", e.a, e.b))), square(e.b));
  }
  return bin("^", e, num(2));
}
/** What stands inside logarithms and under the line: an integral brings their logarithms. */
function insides(e: Expr): Expr[] {
  if (e.t === "neg") return insides(e.a);
  if (e.t === "call") return [...(e.fn === "ln" || e.fn === "sqrt" ? [e.args[0]] : []), ...e.args.flatMap(insides)];
  if (e.t === "bin") return [...(e.op === "/" ? [e.b, ...(e.b.t === "call" ? e.b.args : [])] : []), ...insides(e.a), ...insides(e.b)];
  return [];
}
