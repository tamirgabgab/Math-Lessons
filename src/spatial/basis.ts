import { polyAdd, polyAt, fromPoly, polyMul, trim, type Poly } from "../analysis/poly";
import { num, type Expr } from "../investigate/expr";
import { letters as readLetters } from "../draw/figures";
import { readNumber } from "../draw/nice";
import type { Skeleton } from "../probability/shapes";
import { Notes, NoWay, tex, type Solved } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { arrow, chain } from "./common";
import { drawSolid, PENS, type Solid } from "./scene";
import { D, degrees, dot, eqD, eqW, exact, minus, near0, norm, W, type V3 } from "./space";

export type Frame = "box" | "prism" | "pyramid" | "tetra";
export const FRAMES: readonly (readonly [Frame, string])[] = [["box", "תיבה או מקבילון ABCDA'B'C'D'"], ["prism", "מנסרה משולשת ABCA'B'C'"], ["pyramid", "פירמידה SABCD, בסיס מקבילית"], ["tetra", "פירמידה משולשת SABC"]];
export type Coefs = readonly [Poly, Poly, Poly];
const C = (a: number, b: number, c: number): Coefs => [[a], [b], [c]];
interface Shape {
  at: Record<string, Coefs>;
  faces: string[][];
  /** Where u, v and w end. All three start at the first vertex. */
  ends: string[];
  /** The way to a vertex along the edges, when it isn't one edge. */
  ways: Record<string, string[]>;
}
const SHAPES: Record<Frame, Shape> = {
  box: { at: { A: C(0, 0, 0), B: C(1, 0, 0), C: C(1, 1, 0), D: C(0, 1, 0), "A'": C(0, 0, 1), "B'": C(1, 0, 1), "C'": C(1, 1, 1), "D'": C(0, 1, 1) }, faces: [["A", "B", "C", "D"], ["A'", "B'", "C'", "D'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "D", "D'", "C'"], ["D", "A", "A'", "D'"]], ends: ["B", "D", "A'"], ways: { C: ["A", "B", "C"], "B'": ["A", "B", "B'"], "C'": ["A", "B", "C", "C'"], "D'": ["A", "D", "D'"] } },
  prism: { at: { A: C(0, 0, 0), B: C(1, 0, 0), C: C(0, 1, 0), "A'": C(0, 0, 1), "B'": C(1, 0, 1), "C'": C(0, 1, 1) }, faces: [["A", "B", "C"], ["A'", "B'", "C'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "A", "A'", "C'"]], ends: ["B", "C", "A'"], ways: { "B'": ["A", "B", "B'"], "C'": ["A", "C", "C'"] } },
  pyramid: { at: { A: C(0, 0, 0), B: C(1, 0, 0), C: C(1, 1, 0), D: C(0, 1, 0), S: C(0, 0, 1) }, faces: [["A", "B", "C", "D"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "D"], ["S", "D", "A"]], ends: ["B", "D", "S"], ways: { C: ["A", "B", "C"] } },
  tetra: { at: { A: C(0, 0, 0), B: C(1, 0, 0), C: C(0, 1, 0), S: C(0, 0, 1) }, faces: [["A", "B", "C"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "A"]], ends: ["B", "C", "S"], ways: {} },
};
/** The letters of the vertices in their order. What isn't typed stays as it is. */
export const lettersOf = (frame: Frame, typed = "") => readLetters(typed.replace(/[′’]/g, "'").toUpperCase(), Object.keys(SHAPES[frame].at).join(" "));
export interface Body extends Shape { frame: Frame; names: string[]; O: string }
export function bodyOf(frame: Frame, typed = ""): Body {
  const names = lettersOf(frame, typed);
  const bad = names.find((n) => !/^[A-Z]'?$/.test(n));
  if (bad) throw new NoWay(`אות של קודקוד היא אות גדולה באנגלית, אפשר עם גרש, ולא "${bad}"`);
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) throw new NoWay(`האות ${twice} מופיעה פעמיים. האותיות עכשיו: ${names.join(", ")}`);
  const shape = SHAPES[frame];
  const own = Object.keys(shape.at);
  const to = (n: string) => names[own.indexOf(n)];
  return { frame, names, O: names[0], at: Object.fromEntries(own.map((n) => [to(n), shape.at[n]])), faces: shape.faces.map((f) => f.map(to)), ends: shape.ends.map(to), ways: Object.fromEntries(Object.entries(shape.ways).map(([n, w]) => [to(n), w.map(to)])) };
}
const NAME = "[A-Z]'?";
const split = (s: string): string[] => s.match(new RegExp(NAME, "g")) ?? [];
/** A point that was added: on a segment by a ratio (or by t), or where the medians of a triangle meet. */
export interface Made { name: string; ends: string[]; ratio: readonly [number, number] | "t" | null }
export function readMade(text: string, body: Body): Made[] {
  return text.split(/[;,\n]/).map((x) => x.trim()).filter(Boolean).map((raw) => {
    const m = new RegExp(`^(${NAME})\\s*=\\s*((?:${NAME}){2,3})\\s*(.*)$`).exec(raw.replace(/[′’]/g, "'"));
    if (!m) throw new NoWay(`לא הצלחתי לקרוא את "${raw}". כותבים M=BC 1:2 (הנקודה M על BC, ו-BM:MC=1:2), M=BC לאמצע, או M=BC t`);
    const [, name, on, how] = m;
    if (body.at[name]) throw new NoWay(`${name} היא כבר קודקוד של הגוף`);
    const ends = split(on);
    if (ends.length === 3 || !how) return { name, ends, ratio: null };
    if (how.trim() === "t") return { name, ends, ratio: "t" };
    const ratio = /^(.+?)\s*:\s*(.+)$/.exec(how);
    if (!ratio) throw new NoWay(`אחרי ${on} כותבים יחס כמו 1:2, או t, או כלום אם זה האמצע`);
    const [a, b] = [readNumber(ratio[1]), readNumber(ratio[2])];
    if (!a || !b || a + b === 0) throw new NoWay(`היחס של ${name} צריך להיות שני מספרים, למשל 1:2`);
    return { name, ends, ratio: [a, b] };
  });
}
export const missing = (n: string, names: readonly string[]) => new NoWay(`אין בגוף הזה נקודה ${n}. הנקודות: ${names.join(", ")}`);
const sayMade = ({ name, ends, ratio }: Made) => {
  const on = ends.join("");
  if (ends.length === 3) return `$${name}$ היא מפגש התיכונים של המשולש $${on}$`;
  if (!ratio) return `$${name}$ אמצע $${on}$`;
  if (ratio === "t") return `$${name}$ על $${on}$ כך ש-$${arrow(ends[0] + name)}=t\\cdot${arrow(on)}$`;
  return `$${name}$ על $${on}$ כך ש-$${ends[0]}${name}:${name}${ends[1]}=${W(ratio[0])}:${W(ratio[1])}$`;
};
export type Three = readonly [number, number, number];
/** What is given, as the exercise says it. */
export function givenText(body: Body, made: readonly Made[], lengths: Three | null, angles: Three): string {
  const all = body.names.join("");
  const high = `${body.names.at(-1)}${body.names.slice(0, -1).join("")}`;
  const solid = { box: `${lengths && angles.some((x) => x !== 90) ? "נתון מקבילון" : "נתונה תיבה"} $${all}$`, prism: `נתונה מנסרה משולשת $${all}$`, pyramid: `נתונה פירמידה $${high}$ שבסיסה מקבילית`, tetra: `נתונה פירמידה משולשת $${high}$` }[body.frame];
  const sizes = lengths ? `נתון: $${L.map((x, j) => `\\left|${x}\\right|=${W(lengths[j])}`).join("$, $")}$, והזוויות ${([["u", "v", 0], ["u", "w", 1], ["v", "w", 2]] as const).map(([a, b, j]) => `$\\angle\\left(\\underline{${a}},\\underline{${b}}\\right)=${D(angles[j])}$`).join(", ")}. ` : "";
  return `${solid}. $${body.ends.map((e, j) => `${arrow(body.O + e)}=${L[j]}`).join("$, $")}$. ${made.map(sayMade).join(". ")}${made.length ? ". " : ""}${sizes}`;
}
/** u, v and w in space. Without lengths, the solid only has to look right. */
export function placeAxes(lengths: Three | null, angles: Three): { axes: V3[]; cos: number[]; len: Three } {
  const len = lengths ?? ([3, 2.4, 3] as const);
  const ang = lengths ? angles : ([90, 90, 90] as const);
  if (len.some((x) => !(x > 0)) || ang.some((x) => !(x > 0 && x < 180))) throw new NoWay("האורכים צריכים להיות חיוביים, והזוויות בין 0 ל-180");
  const cos = ang.map((x) => { const c = Math.cos((x * Math.PI) / 180); return near0(c) ? 0 : near0(Math.abs(c) - 0.5) ? Math.sign(c) / 2 : c; });
  // u along x, v in the base plane, w wherever the angles put it
  const [cuv, cuw, cvw] = cos;
  const suv = Math.sqrt(1 - cuv * cuv);
  const y = (cvw - cuv * cuw) / suv;
  const z2 = 1 - cuw * cuw - y * y;
  if (!(z2 > 1e-9)) throw new NoWay("אין שלושה וקטורים עם הזוויות האלה שלא נמצאים במישור אחד");
  return { axes: [[len[0], 0, 0], [len[1] * cuv, len[1] * suv, 0], [len[2] * cuw, len[2] * y, len[2] * Math.sqrt(z2)]], cos, len };
}
/** u, v and w as they are drawn in the solid. */
export const baseArrows = (body: Body) => body.ends.map((e, j) => ({ from: body.O, to: e, arrow: true, color: PENS.first, label: `${"uvw"[j]}\u0332` }));
export interface BasisInput {
  frame: Frame;
  /** The letters of the vertices, when they aren't the usual ones. */
  letters?: string;
  /** "M=BC 1:2; N=SC": a point that divides an edge, or its middle. "M=BC t": BM = t·BC. */
  points: string;
  first: string;
  second: string;
  /** |u|, |v|, |w| and the angles uv, uw, vw. Null: only the expressions are asked. */
  lengths: Three | null;
  angles: Three;
}
export interface BasisAnswer extends Solved { question: string; drawing: Skeleton[] }

const L = ["u", "v", "w"].map((s) => `\\underline{${s}}`);
const add = (a: Coefs, b: Coefs, k: Poly = [1]): Coefs => a.map((p, i) => trim(polyAdd(p, polyMul(k, b[i])))) as unknown as Coefs;
const isNone = (p: Poly) => p.every(near0);
/** 1 − t, and not −t + 1 */
const polyTex = (raw: Poly) => {
  const p = trim(raw);
  return p.length === 2 && p[1] < 0 && p[0] > 0 ? `${W(p[0])}${tex(fromPoly([0, p[1]], "t"))}` : tex(fromPoly(p, "t"));
};
const bracket = (s: string) => (/[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s);
/** ⅓u + v − w */
function write(c: Coefs, names: readonly string[] = L): string {
  const text = c.map((p, i) => {
    if (isNone(p)) return "";
    const s = polyTex(p);
    const long = /[+-]/.test(s.slice(1).replace(/\{[^{}]*\}/g, ""));
    if (long) return `+\\left(${s}\\right)${names[i]}`;
    const size = s.replace(/^-/, "");
    return `${s.startsWith("-") ? "-" : "+"}${size === "1" ? "" : size}${names[i]}`;
  }).join("").replace(/^\+/, "");
  return text || "\\underline{0}";
}

export function solveBasis(i: BasisInput): BasisAnswer {
  const body = bodyOf(i.frame, i.letters);
  const { O } = body;
  const at: Record<string, Coefs> = { ...body.at };
  const notes = new Notes();
  const made = readMade(i.points, body);
  const withT = made.some((m) => m.ratio === "t");
  notes.aside("שלושה וקטורים שלא באותו מישור, מאותו קודקוד. כל וקטור בגוף נכתב בעזרתם", body.ends.map((e, j) => `${arrow(O + e)}=${L[j]}`).join(",\\quad "));
  const known = (n: string) => { if (!at[n]) throw missing(n, Object.keys(at)); return at[n]; };
  /** `from`: the vertices whose own way the line leans on. */
  const lines: { name: string; why: string; latex: string; from: string[] }[] = [];
  for (const { name, ends, ratio } of made) {
    const on = ends.join("");
    const ps = ends.map(known);
    if (ends.length === 3) {
      at[name] = ps.reduce((a, b) => add(a, b), C(0, 0, 0)).map((p) => polyMul(p, [1 / 3])) as unknown as Coefs;
      lines.push({ name, from: ends, why: `$${name}$ מפגש התיכונים של $${on}$: הממוצע של שלושת הקודקודים`, latex: `${arrow(O + name)}=\\frac{1}{3}\\left(${ends.map((e) => (e === O ? "" : arrow(O + e))).filter(Boolean).join("+")}\\right)=${write(at[name])}` });
      continue;
    }
    const [p, q] = ends;
    const k: Poly = !ratio ? [0.5] : ratio === "t" ? [0, 1] : [ratio[0] / (ratio[0] + ratio[1])];
    const pq = add(at[q], at[p], [-1]);
    at[name] = add(at[p], pq, k);
    const part = `${k.length > 1 ? "t" : W(k[0])}${arrow(on)}`;
    lines.push({ name, from: p === O || pq.filter((x) => !isNone(x)).length > 1 ? [p, q] : [p], why: `$${name}$ על $${on}$, ו-$${arrow(on)}=${write(pq)}$`, latex: chain(arrow(O + name), `${p === O ? "" : `${arrow(O + p)}+`}${part}`, p === O ? write(at[name]) : `${write(at[p])}+${k.length > 1 ? "t" : W(k[0])}${bracket(write(pq))}`, write(at[name])) });
  }
  const read = (s: string, what: string) => {
    const ends = split(s.replace(/[′’]/g, "'").trim());
    if (ends.length !== 2 || ends.join("") !== s.replace(/[′’\s]/g, (x) => (x === " " ? "" : "'")).trim()) throw new NoWay(`${what}: כותבים שתי נקודות, למשל MN או AC'`);
    if (ends[0] === ends[1]) throw new NoWay(`${what}: שתי הנקודות זהות`);
    return ends;
  };
  const targets = [read(i.first, "הווקטור הראשון"), ...(i.second.trim() ? [read(i.second, "הווקטור השני")] : [])];
  const used = new Set(targets.flat());
  const shown = lines.filter((l) => used.has(l.name) || lines.some((x) => x.from.includes(l.name)));
  // a vertex that isn't at the end of an edge from the first one: how to get there
  const reached = new Set([...shown.flatMap((l) => l.from), ...used]);
  for (const [n, way] of Object.entries(body.ways)) if (reached.has(n)) notes.say("מסלול על המקצועות", `${arrow(O + n)}=${way.slice(1).map((x, j) => arrow(way[j] + x)).join("+")}=${write(at[n])}`);
  for (const l of shown) notes.say(l.why, l.latex);
  const vs = targets.map(([p, q]) => {
    const v = add(known(q), known(p), [-1]);
    if (v.every(isNone)) throw new NoWay(`${p} ו-${q} הן אותה נקודה`);
    // the way to the point was the last line about it
    if (p !== O || !(body.ways[q] || made.some((m) => m.name === q))) notes.say(`הווקטור $${arrow(p + q)}$`, p === O ? `${arrow(p + q)}=${write(v)}` : `${arrow(p + q)}=${q === O ? "" : arrow(O + q)}-${arrow(O + p)}=${q === O ? "" : write(at[q])}-${bracket(write(at[p]))}=${write(v)}`);
    return v;
  });
  const names = targets.map((x) => x.join(""));
  const answer = vs.map((v, j) => `${arrow(names[j])}=${write(v)}`);
  const question = givenText(body, made, i.lengths, i.angles);
  const ask = [`הבע את $${names.map(arrow).join("$ ואת $")}$ בעזרת $${L.join(",")}$`];

  const { axes, cos, len } = placeAxes(i.lengths, i.angles);
  const ang = i.angles;
  const place = (c: Coefs, t: number): V3 => [0, 1, 2].map((j) => c.reduce((s, p, k) => s + polyAt(p, t) * axes[k][j], 0)) as unknown as V3;

  let t = 0.4;
  let verified = true;
  const holds = (x: number, v: number) => { if (Math.abs(x - v) > 1e-7 * (1 + Math.abs(v))) verified = false; };
  if (i.lengths) {
    const uv = len[0] * len[1] * cos[0];
    const uw = len[0] * len[2] * cos[1];
    const vw = len[1] * len[2] * cos[2];
    const squares = len.map((x) => x * x);
    notes.aside("המכפלות הסקלריות, לפי $\\underline{a}\\cdot\\underline{b}=\\left|\\underline{a}\\right|\\left|\\underline{b}\\right|\\cos\\alpha$", ([[0, 1, 0, uv], [0, 2, 1, uw], [1, 2, 2, vw]] as const).map(([a, b, j, v]) => `${L[a]}\\cdot${L[b]}=${near0(cos[j]) ? "0" : `${W(len[a])}\\cdot ${W(len[b])}\\cdot\\cos ${D(ang[j])}${eqW(v)}`}`).join(",\\quad "));
    /** a·b as a polynomial in t, with the line that is written. */
    const product = (a: Coefs, b: Coefs): { p: Poly; line: string } => {
      const own = [0, 1, 2].map((j) => ({ c: polyMul(a[j], b[j]), v: squares[j] }));
      const mixed = ([[0, 1, uv], [0, 2, uw], [1, 2, vw]] as const).map(([j, k, v]) => ({ c: polyAdd(polyMul(a[j], b[k]), polyMul(a[k], b[j])), v }));
      const all = [...own, ...mixed].filter((x) => !isNone(x.c) && !near0(x.v));
      const p = trim(all.reduce<Poly>((s, x) => polyAdd(s, polyMul(x.c, [x.v])), [0]));
      return { p, line: all.map((x) => `${bracket(polyTex(x.c))}\\cdot ${bracket(W(x.v))}`).join("+") || "0" };
    };
    if (withT) {
      if (vs.length < 2) throw new NoWay("כשיש t, צריך וקטור שני: הכלי מוצא את t כך ששני הווקטורים מאונכים");
      ask.push(`מצא את $t$ כך ש-$${names[0]}\\perp ${names[1]}$`);
      const { p, line } = product(vs[0], vs[1]);
      notes.say("הווקטורים מאונכים כשהמכפלה הסקלרית היא אפס", `${arrow(names[0])}\\cdot${arrow(names[1])}=${line}=0`);
      const zero: Expr = num(0);
      notes.say("מכנסים", `${polyTex(p)}=0`);
      const found = p.length === 1 ? (near0(p[0]) ? ALL : []) : solveIt(fromPoly(p, "t"), zero, "t", notes);
      if (found === ALL) { notes.tell("המכפלה היא אפס לכל $t$: הווקטורים תמיד מאונכים."); answer.push("t\\in\\mathbb{R}"); }
      else if (!found.length) { notes.tell("**אין $t$ כזה.**"); answer.push("אין t מתאים"); }
      else {
        for (const x of found) holds(dot(minus(place(at[targets[0][1]], x.value), place(at[targets[0][0]], x.value)), minus(place(at[targets[1][1]], x.value), place(at[targets[1][0]], x.value))), 0);
        found.filter((x) => x.value < -1e-9 || x.value > 1 + 1e-9).forEach((x) => notes.tell(`$t=${tex(x.expr)}$ הוא מחוץ לתחום $0\\le t\\le 1$, ולכן הנקודה על המשך הקטע ולא עליו.`));
        t = (found.find((x) => x.value >= 0 && x.value <= 1) ?? found[0]).value;
        answer.push(found.map((x) => `t=${tex(x.expr)}`).join(",\\ "));
      }
    } else {
      const real = targets.map(([p, q]) => minus(place(at[q], 0), place(at[p], 0)));
      const sizes = vs.map((v, j) => {
        const { p, line } = product(v, v);
        const s = Math.sqrt(p[0]);
        notes.aside(`האורך של $${names[j]}$: מכפלה סקלרית של הווקטור עם עצמו`, `\\left|${arrow(names[j])}\\right|^{2}=${line}${eqW(p[0])}\\ \\Rightarrow\\ ${names[j]}${eqW(s)}`);
        holds(norm(real[j]), s);
        answer.push(`${names[j]}${eqW(s)}`);
        return s;
      });
      ask.push(`חשב את $${names.length > 1 ? `${names[0]}$ ואת $${names[1]}` : names[0]}$`);
      if (vs.length > 1) {
        ask.push("מצא את הזווית ביניהם");
        const { p, line } = product(vs[0], vs[1]);
        notes.aside("המכפלה הסקלרית שלהם", `${arrow(names[0])}\\cdot${arrow(names[1])}=${line}${eqW(p[0])}`);
        const c = p[0] / (sizes[0] * sizes[1]);
        const a = degrees(c);
        holds(dot(real[0], real[1]), p[0]);
        if (near0(p[0])) notes.tell(`המכפלה היא אפס, ולכן **$${names[0]}\\perp ${names[1]}$**.`);
        else if (near0(Math.abs(c) - 1)) notes.tell(`אחד הווקטורים הוא כפולה של השני, ולכן **$${names[0]}\\parallel ${names[1]}$**.`);
        else notes.aside("הזווית בין הווקטורים", `\\cos\\alpha=\\frac{${W(p[0])}}{${W(sizes[0])}\\cdot ${W(sizes[1])}}${eqW(c)}\\ \\Rightarrow\\ \\alpha${eqD(a)}${D(a)}`);
        if (a > 90 + 1e-9 && !near0(c + 1)) notes.aside("הזווית בין הישרים עצמם היא החדה", `180^{\\circ}-${D(a)}${eqD(180 - a)}${D(180 - a)}`);
        answer.push(`\\alpha${eqD(a)}${D(a)}`);
      }
    }
  } else {
    if (withT) ask[0] += " (הביטויים תלויים ב-$t$)";
    if (vs.length > 1 && !withT) {
      const j = vs[0].findIndex((p) => !isNone(p));
      const k = vs[1][j][0] / vs[0][j][0];
      if (vs[0].every((p, x) => near0(p[0] * k - vs[1][x][0]))) { notes.aside("משווים בין שני הווקטורים", `${arrow(names[1])}=${near0(k - 1) ? "" : near0(k + 1) ? "-" : W(k)}${arrow(names[0])}`); notes.tell(`${near0(k - 1) ? "הווקטורים שווים" : "אחד הוא כפולה של השני"}, ולכן **$${names[0]}\\parallel ${names[1]}$**, ו-$${names[1]}=${near0(Math.abs(k) - 1) ? "" : `${W(Math.abs(k))}\\cdot `}${names[0]}$.`); }
      else notes.tell("אף אחד מהם הוא לא כפולה של השני, ולכן הם לא מקבילים.");
    }
  }
  const s: Solid = {
    vertices: Object.fromEntries(body.names.map((n) => [n, place(at[n], t)])), faces: body.faces,
    points: Object.fromEntries(made.map((m) => m.name).map((n) => [n, place(at[n], t)])),
    segments: [...baseArrows(body), ...targets.filter(([p, q]) => !(p === O && body.ends.includes(q))).map(([p, q], j) => ({ from: p, to: q, arrow: true, color: [PENS.second, PENS.third][j] }))],
  };
  return { question: `${question}${ask.join(", ").replace(/, ([^,]*)$/, ask.length > 1 ? " ו$1" : ", $1")}.`, steps: notes.steps, answer: answer.join(",\\ "), verified, drawing: drawSolid(s), note: i.lengths && ![...len, ...vs.flat().flat()].every(exact) ? "חלק מהערכים מעוגלים." : undefined };
}
