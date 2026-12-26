import { num, parseExpr, substitute, type Env, type Expr } from "../investigate/expr";
import { namesIn, niceSamples, readConditions, samplesOf, typed } from "../letters/cases";
import { findLetters } from "../letters/finish";
import { factorRing, ONE, World, type Frac } from "../letters/world";
import { eliminate, valuesOf, type Equation } from "../letters/system";
import { latexToGgb } from "../solve/latexToGgb";
import { Notes, NoWay, type Solved } from "../steps/common";
import { cross as crossN, dot as dotN, minus as minusN, norm, type V3 } from "./common";
import { PENS, type Scene } from "./scene";

/** Vectors, lines and planes whose numbers may be letters, up to four of them. */
export type SpaceFact = "perp" | "parallel" | "on" | "length" | "angle" | "distance" | "meet" | "dot" | "area" | "volume";
export interface Given { kind: SpaceFact; who: string; value: string }
export const SPACE_FACTS: readonly (readonly [kind: SpaceFact, title: string, who: string, value?: string])[] = [
  ["perp", "מאונכים", "AB, u"],
  ["parallel", "מקבילים", "u, v"],
  ["on", "נמצא על (נקודה או ישר)", "A, p"],
  ["length", "אורך", "AB", "האורך"],
  ["angle", "זווית", "u, v", "במעלות"],
  ["distance", "מרחק", "A, p", "המרחק"],
  ["meet", "ישרים נחתכים", "l, m"],
  ["dot", "מכפלה סקלרית", "u, v", "הערך"],
  ["area", "שטח משולש", "ABC", "השטח"],
  ["volume", "נפח פירמידה", "ABCS", "הנפח"],
];
export type SpaceTask = "vectors" | "plane" | "distance" | "linePlane" | "lines" | "planes" | "area" | "volume";
export const SPACE_TASKS: readonly (readonly [task: SpaceTask, title: string, who: string])[] = [
  ["vectors", "אורך, מכפלה סקלרית וזווית", "u, v"],
  ["plane", "מישור דרך שלוש נקודות", "ABC"],
  ["distance", "מרחק נקודה ממישור והיטל", "A, p"],
  ["linePlane", "ישר ומישור לפי הפרמטר", "l, p"],
  ["lines", "שני ישרים לפי הפרמטר", "l, m"],
  ["planes", "שני מישורים לפי הפרמטר", "p, q"],
  ["area", "שטח משולש", "ABC"],
  ["volume", "נפח פירמידה", "ABCS"],
];
export interface SpaceLetters extends Solved { question: string; scene: Scene }

type F3 = readonly [Frac, Frac, Frac];
type Thing =
  | { t: "point"; name: string; p: F3 }
  | { t: "vector"; name: string; u: F3 }
  | { t: "line"; name: string; p: F3; u: F3; points?: boolean }
  | { t: "plane"; name: string; n: F3; d: Frac };
type Kind = Thing["t"];
const HEB: Record<Kind, string> = { point: "הנקודה", vector: "הווקטור", line: "הישר", plane: "המישור" };
const DEGREES: Record<number, [top: number, low: number]> = { 30: [3, 4], 45: [1, 2], 60: [1, 4], 90: [0, 1], 120: [1, 4], 135: [1, 2], 150: [3, 4] };
const COS: Record<number, string> = { 30: "\\frac{\\sqrt{3}}{2}", 45: "\\frac{\\sqrt{2}}{2}", 60: "\\frac{1}{2}", 120: "-\\frac{1}{2}", 135: "-\\frac{\\sqrt{2}}{2}", 150: "-\\frac{\\sqrt{3}}{2}" };
const SIN: Record<number, string> = { 30: "\\frac{1}{2}", 45: "\\frac{\\sqrt{2}}{2}", 60: "\\frac{\\sqrt{3}}{2}" };
const NAME = /^([A-Za-zπαβ]\d?)\s*([=:])\s*(.+)$/;
const shownName = (n: string) => n.replace(/^l/, "\\ell").replace("π", "\\pi").replace("α", "\\alpha").replace("β", "\\beta").replace(/(\d)$/, "_{$1}");

/** Lists of coordinates: the commas that aren't inside other brackets. */
function groups(s: string): string[] {
  const out: string[] = [];
  let [depth, from] = [0, 0];
  [...s].forEach((c, i) => {
    if (c === "(") { if (!depth) from = i + 1; depth++; }
    if (c === ")") { depth--; if (!depth) out.push(s.slice(from, i)); }
  });
  return out.filter((g) => g.includes(","));
}

/** The objects of the question, and the calculations with them. */
class Space {
  W: World;
  letters: string[];
  things = new Map<string, Thing>();
  conds: ReturnType<typeof readConditions>;
  notes = new Notes();
  private texts: { name: string; text: string }[];
  private exprs = new Map<string, Expr>();

  constructor(defs: string, extra: readonly string[], known: string, private helpers: readonly string[] = []) {
    this.texts = defs.replace(/\\left|\\right/g, "").replace(/−/g, "-").split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = NAME.exec(s) ?? /^([A-Z])\s*(\()(.+)$/.exec(s);
      if (!m) throw new NoWay(`לא הצלחתי לקרוא את "${s}". כותבים למשל A=(1,k,2) או p: x+ky=3`);
      return { name: m[1], text: m[2] === "(" ? `(${m[3]}` : m[3].trim() };
    });
    if (!this.texts.length) throw new NoWay("צריך לכתוב את הנקודות, הישרים והמישורים");
    const own = new Set(this.texts.map((t) => t.name));
    if (own.size < this.texts.length) throw new NoWay("אותו שם מופיע פעמיים");
    const names = new Set<string>();
    const note = (e: Expr, plane = false) => namesIn(e).forEach((n) => {
      if (plane && /^[xyz]$/.test(n)) return;
      if (own.has(n)) throw new NoWay(`${n} הוא גם שם של אובייקט וגם פרמטר. כדאי לתת לאחד מהם שם אחר`);
      names.add(n);
    });
    for (const { name, text } of this.texts) {
      if (/^[A-Z]{2,3}$/.test(text)) continue;
      if (text.includes("=")) for (const side of text.split("=")) note(this.side(side, name), true);
      else for (const g of groups(text)) for (const c of this.split(g, name)) note(c);
    }
    for (const x of extra) if (x.trim()) note(typed(x, "הערך הנתון"));
    this.letters = [...names].sort();
    if (!this.letters.length) throw new NoWay("אין כאן אותיות. לנתונים במספרים מתאימים הנושאים האחרים");
    this.conds = readConditions(known);
    const stranger = this.conds.flatMap((c) => c.letters).find((l) => !names.has(l));
    if (stranger) throw new NoWay(`בתנאי מופיעה האות ${stranger}, שלא נמצאת בשאלה`);
    this.helpers = this.helpers.map((h, i) => (names.has(h) || own.has(h) ? ["r", "h"][i] : h)).filter((h) => !names.has(h) && !own.has(h));
    this.W = new World("\\xi", [...this.helpers, ...this.letters], this.helpers.length);
    this.W.samples = samplesOf(this.letters, this.holds);
    if (!this.W.samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
    // points first: a line or a plane may be given by them
    for (const t of [...this.texts].sort((a, b) => Number(/^[A-Z]{2,3}$/.test(a.text)) - Number(/^[A-Z]{2,3}$/.test(b.text)))) this.things.set(t.name, this.make(t.name, t.text));
  }
  holds = (env: Env) => this.conds.every((c) => c.holds(env));
  private side(s: string, name: string): Expr {
    const key = `=${s}`;
    let e = this.exprs.get(key);
    if (!e) { try { e = parseExpr(latexToGgb(s).ggb); } catch { throw new NoWay(`לא הצלחתי לקרוא את המשוואה של ${name}`); } this.exprs.set(key, e); }
    return e;
  }
  private split(g: string, name: string): Expr[] {
    const parts = g.split(",");
    if (parts.length !== 3) throw new NoWay(`${name}: צריך שלושה שיעורים עם פסיקים, למשל (1, k, 2)`);
    return parts.map((p) => typed(p, `השיעורים של ${name}`));
  }
  private make(name: string, text: string): Thing {
    const { W } = this;
    const v3 = (g: string) => this.split(g, name).map((e) => W.read(e)) as unknown as F3;
    if (/^[A-Z]{2}$/.test(text)) { const [a, b] = [...text].map((c) => this.point(c)); return { t: "line", name, p: a, u: this.minus(b, a) }; }
    if (/^[A-Z]{3}$/.test(text)) { const [a, b, c] = [...text].map((x) => this.point(x)); const n = this.shorten(this.cross(this.minus(b, a), this.minus(c, a))); return { t: "plane", name, n, d: W.times(this.dot(n, a), -1) }; }
    if (text.includes("=")) {
      const [L, R] = text.split("=").map((s) => this.side(s, name));
      const f = (x: number, y: number, z: number) => { const at = (e: Expr) => W.read([["x", x], ["y", y], ["z", z]].reduce((q, [v, k]) => substitute(q, v as string, num(k as number)), e)); return W.sub(at(L), at(R)); };
      const d = f(0, 0, 0);
      const n = [f(1, 0, 0), f(0, 1, 0), f(0, 0, 1)].map((q) => W.sub(q, d)) as unknown as F3;
      if (!W.equal(f(2, -3, 5), W.add(this.dot(n, [W.num(2), W.num(-3), W.num(5)]), d))) throw new NoWay(`${name}: משוואה של מישור היא מהצורה ax+by+cz=d`);
      return { t: "plane", name, n, d };
    }
    const g = groups(text);
    if (g.length === 1) return /^[A-Z]/.test(name) ? { t: "point", name, p: v3(g[0]) } : { t: "vector", name, u: v3(g[0]) };
    if (g.length === 2) { const [a, b] = g.map(v3); return { t: "line", name, p: a, u: /\)\s*\+/.test(text) ? b : this.minus(b, a) }; }
    throw new NoWay(`לא הצלחתי לקרוא את ${name}. ישר: l=(1,0,2)+t(2,1,-1), מישור: p: 2x-y+kz=6`);
  }

  // ---------- vectors ----------
  add = (a: F3, b: F3) => a.map((x, i) => this.W.add(x, b[i])) as unknown as F3;
  minus = (a: F3, b: F3) => a.map((x, i) => this.W.sub(x, b[i])) as unknown as F3;
  scale = (k: Frac, a: F3) => a.map((x) => this.W.mul(k, x)) as unknown as F3;
  dot = (a: F3, b: F3) => a.map((x, i) => this.W.mul(x, b[i])).reduce((s, x) => this.W.add(s, x));
  cross = (a: F3, b: F3) => ([[1, 2], [2, 0], [0, 1]] as const).map(([i, j]) => this.W.sub(this.W.mul(a[i], b[j]), this.W.mul(a[j], b[i]))) as unknown as F3;
  zero = (a: F3) => a.every((x) => this.W.isZero(x));
  /** Without a common factor. It's right only where the factor isn't zero, and the caller says so. */
  shorten(a: F3): F3 {
    const { W } = this;
    const live = a.filter((x) => !W.isZero(x));
    if (!live.length) return a;
    const all = live.map((x) => factorRing(x.n));
    let k: Frac = W.one;
    for (const f of all[0].factors) {
      const power = Math.min(...all.map((g) => g.factors.find((h) => W.equal({ n: h.base, d: ONE }, { n: f.base, d: ONE }))?.power ?? 0));
      if (power > 0) k = W.mul(k, W.pow({ n: f.base, d: ONE }, power));
    }
    const nums = all.map((g) => Math.abs(g.c));
    if (nums.every(Number.isInteger)) { const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x); k = W.times(k, nums.reduce(gcd)); }
    if (live.every((x) => W.tex(W.div(x, k)).startsWith("-"))) k = W.times(k, -1);
    return a.map((x) => W.clean(W.div(x, k))) as unknown as F3;
  }
  tex = (a: F3) => `\\left(${a.map((x) => this.W.tex(x)).join(",\\ ")}\\right)`;
  box = (f: Frac) => { const s = this.W.tex(f); return /^-|[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s; };
  dotTex = (a: F3, b: F3) => a.map((x, i) => `${i ? this.box(x) : this.W.tex(x)}\\cdot ${this.box(b[i])}`).join("+");
  squares = (a: F3) => a.map((x) => { const s = this.W.tex(x); return `${/^\w$/.test(s) ? s : `\\left(${s}\\right)`}^{2}`; }).join("+");
  num3 = (a: F3, env: Env) => a.map((x) => this.W.at(x, env)) as unknown as V3;
  /** 2x − y + kz = 6 */
  planeTex({ n, d }: { n: F3; d: Frac }): string {
    let s = "";
    n.forEach((c, i) => {
      if (this.W.isZero(c)) return;
      let k = this.box(c);
      const minus = /^\\left\(-[^+-]*\\right\)$/.test(k);
      if (minus) k = k.slice(7, -7);
      s += `${minus ? "-" : s ? "+" : ""}${k === "1" ? "" : k}${"xyz"[i]}`;
    });
    return `${s || "0"}=${this.W.tex(this.W.clean(this.W.times(d, -1)))}`;
  }
  /** Values for a drawing: whole numbers, not too small, and away from the special cases. */
  nice(fits: (env: Env) => boolean = () => true): Env {
    const all = niceSamples(this.letters).filter((e) => this.holds(e));
    const big = all.filter((e) => Object.values(e).every((x) => x >= 2) && new Set(Object.values(e)).size === this.letters.length);
    return big.find(fits) ?? all.find(fits) ?? this.W.samples.find(fits) ?? this.W.samples[0];
  }

  // ---------- what the names mean ----------
  point(name: string): F3 {
    const t = this.things.get(name);
    if (t?.t !== "point") throw new NoWay(`הנקודה ${name} לא מוגדרת. כותבים למשל ${name}=(1, k, 2)`);
    return t.p;
  }
  /** "AB, u" → the two objects. AB is a vector between two points. */
  who(text: string, count: number): Thing[] {
    const parts = text.split(/[,\s]+/).filter(Boolean);
    if (parts.length !== count) throw new NoWay(count === 2 ? `צריך שני שמות עם פסיק ביניהם, למשל AB, u. כתוב: "${text}"` : `צריך שם אחד. כתוב: "${text}"`);
    return parts.map((p) => {
      const t = this.things.get(p);
      if (t) return t;
      if (/^[A-Z]{2}$/.test(p)) { const [a, b] = [...p].map((c) => this.point(c)); return { t: "vector", name: `\\overrightarrow{${p}}`, u: this.minus(b, a) }; }
      if (/^[A-Z]{3}$/.test(p)) return { ...this.make(p, p), name: p };
      throw new NoWay(`${p} לא מוגדר בשאלה`);
    });
  }
  points(text: string, count: number): F3[] {
    const s = text.replace(/[,\s]/g, "");
    if (!new RegExp(`^[A-Z]{${count}}$`).test(s)) throw new NoWay(`צריך ${count} נקודות, למשל ${"ABCS".slice(0, count)}`);
    return [...s].map((c) => this.point(c));
  }
  /** The vector that says the direction: of a plane it's the normal. */
  dir = (t: Thing): F3 => { if (t.t === "point") throw new NoWay(`${t.name} היא נקודה, וכאן צריך וקטור, ישר או מישור`); return t.t === "plane" ? t.n : t.u; };
  on = (p: F3, plane: { n: F3; d: Frac }) => this.W.add(this.dot(plane.n, p), plane.d);
  label = (t: Thing) => { const n = t.name.startsWith("\\") || t.name.length > 2 ? t.name : shownName(t.name); return t.t === "vector" && !n.startsWith("\\over") ? `\\underline{${n}}` : n; };
  say = (t: Thing) => `${HEB[t.t]} $${this.label(t)}$`;
  describe(): string {
    return this.texts.map(({ name }) => {
      const t = this.things.get(name)!;
      const text = this.texts.find((x) => x.name === name)!.text;
      if (/^[A-Z]{2,3}$/.test(text)) return `${this.say(t)} דרך $${[...text].join(",\\ ")}$`;
      if (t.t === "point") return `$${name}${this.tex(t.p)}$`;
      if (t.t === "vector") return `$${this.label(t)}=${this.tex(t.u)}$`;
      if (t.t === "line") return `${this.say(t)}: $\\underline{x}=${this.tex(t.p)}+${[...this.things.values()].filter((x) => x.t === "line").indexOf(t) % 2 ? "s" : "t"}${this.tex(t.u)}$`;
      return `${this.say(t)}: $${this.planeTex(t)}$`;
    }).join(", ");
  }
  known = () => (this.conds.length ? ` ידוע ש-$${this.conds.map((c) => c.latex).join(",\\ ")}$.` : "");
  scene(env: Env, marks: Scene = { points: [] }): Scene {
    const at = (f: F3) => this.num3(f, env);
    const things = [...this.things.values()];
    const points = things.flatMap((t) => (t.t === "point" ? [{ p: at(t.p), name: t.name }] : []));
    const lines = things.flatMap((t) => (t.t === "line" ? [t] : []));
    const spots = [...points.map((p) => p.p), ...lines.flatMap((l) => { const [p, u] = [at(l.p), at(l.u)]; return [p, p.map((x, i) => x + u[i]) as unknown as V3]; }), ...marks.points.map((p) => p.p)];
    const O: V3 = [0, 0, 0];
    const size = 3;
    const around: V3[] = spots.length > 1 ? spots : [...spots, [size, 0, 0], [0, size, 0], [0, 0, size]];
    const pens = [PENS.first, PENS.second, PENS.third];
    return {
      points: [...points, ...marks.points],
      segments: [...things.flatMap((t, i) => (t.t === "vector" ? [{ a: O, b: at(t.u), color: pens[i % 3], arrow: true, label: t.name }] : [])), ...(marks.segments ?? [])],
      lines: lines.map((l, i) => { const [p, u] = [at(l.p), at(l.u)]; const close = marks.points.map((m) => m.p).filter((m) => norm(crossN(minusN(m, p), u)) < 1e-6 * (1 + norm(u))); return { p, u, name: l.name, marks: [p, p.map((x, k) => x + u[k]) as unknown as V3, ...close], color: pens[i % 3] }; }),
      planes: things.flatMap((t, i) => (t.t === "plane" && norm(at(t.n)) > 1e-9 ? [{ plane: { n: at(t.n), d: this.W.at(t.d, env) }, name: t.name, marks: around, color: pens[(i + 1) % 3] }] : [])),
    };
  }
}

const free = (env: Env, letters: readonly string[]) => letters.map((l) => `${l}=${Number((env[l] ?? 0).toFixed(2))}`).join(", ");

// ---------- the letters from facts ----------
/** `find`: the letters that are looked for. Without it, all of them. */
export function findInSpace(defs: string, givens: readonly Given[], known: string, find = ""): SpaceLetters {
  if (!givens.length) throw new NoWay("צריך לפחות נתון אחד");
  const needsHelp = givens.some((g) => g.kind === "meet" || g.kind === "on");
  const S = new Space(defs, givens.map((g) => (SPACE_FACTS.find(([k]) => k === g.kind)![3] && g.kind !== "angle" ? g.value : "")), known, needsHelp ? ["t", "s"] : []);
  const { W, notes } = S;
  const spare = needsHelp ? W.letters.slice(0, W.letters.length - S.letters.length) : [];
  const used: string[] = [];
  const equations: Equation[] = [];
  const checks: ((env: Env) => boolean)[] = [];
  const bans: ((env: Env) => string | null)[] = [];
  const texts: string[] = [];
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(a) + Math.abs(b));
  const add = (left: Frac, right: Frac, why: string, shown?: string) => {
    const value = W.sub(left, right);
    const latex = shown ?? `${W.tex(left)}=${W.tex(right)}`;
    if (W.isZero(value)) { notes.aside(why ? `${why} זה מתקיים תמיד` : "זה מתקיים תמיד", latex); return; }
    equations.push({ value, name: `משוואה (${equations.length + 1})` });
    notes.aside(`${why ? `${why} ` : ""}זו משוואה (${equations.length})`, latex);
  };
  const value = (g: Given, what: string) => {
    if (!g.value.trim()) throw new NoWay(`חסר ${what}`);
    const f = W.read(typed(g.value, what));
    bans.push((env) => (W.at(f, env) < -1e-9 ? `${what} לא יכול להיות שלילי` : null));
    return f;
  };
  const bars = (f: Frac, line: boolean) => { const n = W.numberOf(f); return !line ? W.tex(f) : n === null ? `\\left|${W.tex(f)}\\right|` : W.tex(n < 0 ? W.times(f, -1) : f); };
  const length = (u: F3) => { const s = W.clean(W.sqrt(S.dot(u, u))); return s; };
  const N = (u: F3, env: Env) => S.num3(u, env);

  for (const g of givens) {
    if (g.kind === "area" || g.kind === "volume") {
      const pts = S.points(g.who, g.kind === "area" ? 3 : 4);
      const names = [...g.who.replace(/[,\s]/g, "")];
      const [u, v, w] = pts.slice(1).map((p) => S.minus(p, pts[0]));
      const c = S.cross(u, v);
      const x = value(g, g.kind === "area" ? "השטח" : "הנפח");
      notes.aside("הווקטורים", names.slice(1).map((n, i) => `\\overrightarrow{${names[0]}${n}}=${S.tex([u, v, w][i])}`).join(",\\quad "));
      notes.aside("המכפלה הווקטורית", `\\overrightarrow{${names[0]}${names[1]}}\\times \\overrightarrow{${names[0]}${names[2]}}=${S.tex(c)}`);
      if (g.kind === "area") {
        texts.push(`שטח המשולש $${names.join("")}$ הוא $${W.tex(x)}$`);
        add(S.dot(c, c), W.times(W.pow(x, 2), 4), "שטח המשולש הוא חצי מאורך המכפלה הווקטורית. מעלים בריבוע:", `${S.squares(c)}=4\\cdot ${S.box(W.pow(x, 2))}`);
        checks.push((env) => near(norm(crossN(N(u, env), N(v, env))) / 2, W.at(x, env)));
      } else {
        const det = S.dot(c, w);
        texts.push(`נפח הפירמידה $${names.join("")}$ הוא $${W.tex(x)}$`);
        add(W.pow(det, 2), W.times(W.pow(x, 2), 36), "הנפח הוא שישית מהערך המוחלט של המכפלה המעורבת. מעלים בריבוע כדי להיפטר מהערך המוחלט:", `\\left(${W.tex(det)}\\right)^{2}=${W.tex(W.times(W.pow(x, 2), 36))}`);
        checks.push((env) => near(Math.abs(dotN(crossN(N(u, env), N(v, env)), N(w, env))) / 6, W.at(x, env)));
      }
      continue;
    }
    if (g.kind === "length") {
      const [a] = S.who(g.who, 1);
      const u = S.dir(a);
      const x = value(g, "האורך");
      texts.push(`$\\left|${S.label(a)}\\right|=${W.tex(x)}$`);
      notes.aside(S.say(a), `${S.label(a)}=${S.tex(u)}`);
      add(S.dot(u, u), W.pow(x, 2), "האורך בריבוע:", `${S.squares(u)}=${W.tex(W.pow(x, 2))}`);
      checks.push((env) => near(norm(N(u, env)), W.at(x, env)));
      continue;
    }
    const [a, b] = S.who(g.who, 2);
    const planes = Number(a.t === "plane") + Number(b.t === "plane");
    const both = `${S.say(a)} ו${S.say(b).replace(/^ה/, "ה")}`;
    if (g.kind === "distance") {
      const x = value(g, "המרחק");
      const [p, o] = a.t === "point" ? [a, b] : [b as Thing, a];
      if (p.t !== "point") {
        if (planes === 2 || o.t === "point") throw new NoWay("מרחק מחשבים מנקודה לנקודה, לישר או למישור");
        throw new NoWay("מרחק מחשבים מנקודה לנקודה, לישר או למישור");
      }
      texts.push(`המרחק בין ${S.say(p)} ל${S.say(o).slice(1)} הוא $${W.tex(x)}$`);
      if (o.t === "point") {
        const u = S.minus(o.p, p.p);
        add(S.dot(u, u), W.pow(x, 2), "המרחק בין שתי נקודות, בריבוע:", `${S.squares(u)}=${W.tex(W.pow(x, 2))}`);
        checks.push((env) => near(norm(N(u, env)), W.at(x, env)));
      } else if (o.t === "plane") {
        const e = S.on(p.p, o);
        notes.aside("מרחק של נקודה ממישור: מציבים את הנקודה במשוואה ומחלקים באורך של הנורמל", `d=\\frac{\\left|${W.tex(e)}\\right|}{\\sqrt{${S.squares(o.n)}}}`);
        add(W.pow(e, 2), W.mul(W.pow(x, 2), S.dot(o.n, o.n)), "כופלים במכנה ומעלים בריבוע:", `\\left(${W.tex(e)}\\right)^{2}=${W.tex(W.pow(x, 2))}\\cdot ${S.box(S.dot(o.n, o.n))}`);
        checks.push((env) => near(Math.abs(W.at(e, env)) / norm(N(o.n, env)), W.at(x, env)));
      } else if (o.t === "line") {
        const [w, u] = [S.minus(p.p, o.p), o.u];
        const c = S.cross(w, u);
        notes.aside("מרחק של נקודה מישר: אורך המכפלה הווקטורית עם הכיוון, חלקי אורך הכיוון", `d=\\frac{\\left|${S.tex(w)}\\times ${S.tex(u)}\\right|}{\\left|${S.tex(u)}\\right|},\\qquad ${S.tex(w)}\\times ${S.tex(u)}=${S.tex(c)}`);
        add(S.dot(c, c), W.mul(W.pow(x, 2), S.dot(u, u)), "כופלים במכנה ומעלים בריבוע:");
        checks.push((env) => near(norm(crossN(N(w, env), N(u, env))) / norm(N(u, env)), W.at(x, env)));
      } else throw new NoWay("מרחק מחשבים מנקודה לנקודה, לישר או למישור");
      continue;
    }
    if (g.kind === "on") {
      if (b.t !== "plane" && b.t !== "line") throw new NoWay("השם השני צריך להיות ישר או מישור. למשל A, p");
      if (a.t === "point" && b.t === "plane") {
        texts.push(`${S.say(a)} נמצאת על ${S.say(b)}`);
        const e = S.on(a.p, b);
        add(e, W.zero, "מציבים את הנקודה במשוואת המישור:", `${W.tex(e)}=0`);
        checks.push((env) => near(W.at(e, env), 0));
      } else if (a.t === "point" && b.t === "line") {
        texts.push(`${S.say(a)} נמצאת על ${S.say(b)}`);
        const help = spare.find((h) => !used.includes(h));
        if (help) {
          used.push(help);
          notes.aside(`הנקודה על הישר, ולכן יש ערך של $${help}$ שנותן אותה`, `${S.tex(b.p)}+${help}${S.tex(b.u)}=${S.tex(a.p)}`);
          b.p.forEach((c, i) => add(W.add(c, W.mul(W.letter(help), b.u[i])), a.p[i], ""));
        } else S.cross(S.minus(a.p, b.p), b.u).forEach((c) => add(c, W.zero, "הווקטור אל הנקודה מקביל לכיוון של הישר:", `${W.tex(c)}=0`));
        checks.push((env) => norm(crossN(minusN(N(a.p, env), N(b.p, env)), N(b.u, env))) < 1e-6 * (1 + norm(N(b.u, env))));
      } else if (a.t === "line" && b.t === "plane") {
        texts.push(`${S.say(a)} מוכל ב${S.say(b).slice(1)}`);
        const e = S.on(a.p, b);
        add(S.dot(b.n, a.u), W.zero, "כיוון הישר מאונך לנורמל:", `${S.dotTex(b.n, a.u)}=0`);
        add(e, W.zero, "נקודה של הישר נמצאת במישור:", `${W.tex(e)}=0`);
        checks.push((env) => near(dotN(N(b.n, env), N(a.u, env)), 0) && near(W.at(e, env), 0));
      } else throw new NoWay("על ישר או על מישור יכולים להיות נקודה, או ישר בתוך מישור");
      continue;
    }
    if (g.kind === "meet") {
      if (a.t !== "line" || b.t !== "line") throw new NoWay("נחתכים: צריך שני ישרים, למשל l, m");
      texts.push(`הישרים $${S.label(a)}$ ו-$${S.label(b)}$ נחתכים`);
      const help = spare.filter((h) => !used.includes(h));
      if (help.length > 1) {
        used.push(...help.slice(0, 2));
        const [t, s] = help;
        notes.aside(`בנקודת החיתוך הישרים נותנים אותה נקודה. לכל ישר יש פרמטר משלו`, `${S.tex(a.p)}+${t}${S.tex(a.u)}=${S.tex(b.p)}+${s}${S.tex(b.u)}`);
        a.p.forEach((c, i) => add(W.add(c, W.mul(W.letter(t), a.u[i])), W.add(b.p[i], W.mul(W.letter(s), b.u[i])), ""));
      } else add(S.dot(S.minus(b.p, a.p), S.cross(a.u, b.u)), W.zero, "שני הישרים במישור אחד, ולכן המכפלה המעורבת מתאפסת:");
      checks.push((env) => { const c = crossN(N(a.u, env), N(b.u, env)); return near(dotN(minusN(N(b.p, env), N(a.p, env)), c) / (norm(c) || 1), 0); });
      bans.push((env) => (norm(crossN(N(a.u, env), N(b.u, env))) < 1e-7 ? "הישרים מקבילים" : null));
      continue;
    }
    const [u, v] = [S.dir(a), S.dir(b)];
    bans.push((env) => (Math.min(norm(N(u, env)), norm(N(v, env))) < 1e-9 ? "התקבל וקטור אפס" : null));
    if (g.kind === "dot") {
      const f = W.read(typed(g.value, "הערך"));
      texts.push(`$${S.label(a)}\\cdot ${S.label(b)}=${W.tex(f)}$`);
      add(S.dot(u, v), f, "המכפלה הסקלרית:", `${S.dotTex(u, v)}=${W.tex(f)}`);
      checks.push((env) => near(dotN(N(u, env), N(v, env)), W.at(f, env)));
      continue;
    }
    if (g.kind === "angle") {
      const deg = Number(g.value);
      if (!(deg in DEGREES)) throw new NoWay("הזווית צריכה להיות 30, 45, 60, 90, 120, 135 או 150, כדי שהקוסינוס יהיה מדויק");
      texts.push(`הזווית בין ${both} היא $${deg}^{\\circ}$`);
      if (planes && deg > 90) throw new NoWay("זווית עם מישור היא עד 90 מעלות");
      const mixed = planes === 1;
      const [top, low] = mixed ? [DEGREES[deg][1] - DEGREES[deg][0], DEGREES[deg][1]] : DEGREES[deg];
      if (top === 0) add(S.dot(u, v), W.zero, "הזווית ישרה, ולכן המכפלה הסקלרית היא אפס:", `${S.dotTex(u, v)}=0`);
      else if (mixed && deg === 90) S.cross(u, v).forEach((c) => add(c, W.zero, "הישר מאונך למישור, ולכן הכיוון שלו מקביל לנורמל:", `${W.tex(c)}=0`));
      else {
        const line = planes || a.t === "line" || b.t === "line";
        notes.aside(mixed ? "הזווית בין ישר למישור: הסינוס שלה הוא הקוסינוס של הזווית עם הנורמל" : planes ? "הזווית בין מישורים היא הזווית בין הנורמלים" : "הזווית בין וקטורים לפי המכפלה הסקלרית", `\\frac{${bars(S.dot(u, v), !!line)}}{${W.tex(length(u))}\\cdot ${W.tex(length(v))}}=${mixed ? SIN[deg] : COS[deg]}`);
        add(W.times(W.pow(S.dot(u, v), 2), low), W.times(W.mul(S.dot(u, u), S.dot(v, v)), top), "כופלים במכנה ומעלים בריבוע (בסוף צריך לבדוק את הסימן):");
        if (!line) bans.push((env) => (Math.sign(dotN(N(u, env), N(v, env))) !== (deg < 90 ? 1 : -1) ? `הזווית יוצאת $${180 - deg}^{\\circ}$` : null));
      }
      checks.push((env) => {
        const [p, q] = [N(u, env), N(v, env)];
        const c = dotN(p, q) / norm(p) / norm(q);
        const goal = (deg * Math.PI) / 180;
        return mixed ? near(Math.abs(c), Math.sin(goal)) : planes || a.t === "line" || b.t === "line" ? near(Math.abs(c), Math.abs(Math.cos(goal))) : near(c, Math.cos(goal));
      });
      continue;
    }
    // perpendicular and parallel: with one plane they change places
    const upright = (g.kind === "perp") !== (planes === 1);
    texts.push(`${both} ${g.kind === "perp" ? "מאונכים" : "מקבילים"}`);
    if (upright) {
      const why = planes === 2 ? "המישורים מאונכים, ולכן גם הנורמלים שלהם מאונכים:" : planes ? "הישר מקביל למישור, ולכן הכיוון שלו מאונך לנורמל:" : "וקטורים מאונכים: המכפלה הסקלרית היא אפס:";
      add(S.dot(u, v), W.zero, why, `${S.dotTex(u, v)}=0`);
      checks.push((env) => near(dotN(N(u, env), N(v, env)), 0));
    } else {
      const why = planes === 2 ? "המישורים מקבילים, ולכן הנורמלים מקבילים" : planes ? "הישר מאונך למישור, ולכן הכיוון שלו מקביל לנורמל" : "וקטורים מקבילים";
      notes.aside(`${why}. היחס בין הרכיבים שווה, ולכן המכפלות באלכסון שוות`, `${S.tex(u)}\\parallel ${S.tex(v)}`);
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) add(W.mul(u[i], v[j]), W.mul(u[j], v[i]), "");
      checks.push((env) => norm(crossN(N(u, env), N(v, env))) < 1e-6 * (1 + norm(N(u, env)) * norm(N(v, env))));
    }
    if (g.kind === "parallel") {
      const p = [a, b].find((t) => t.t === "line") as Extract<Thing, { t: "line" }> | undefined;
      const q = [a, b].find((t) => t.t === "plane") as Extract<Thing, { t: "plane" }> | undefined;
      if (p && q) bans.push((env) => (Math.abs(W.at(S.on(p.p, q), env)) < 1e-9 ? "הישר מוכל במישור ולא מקביל לו" : null));
      if (a.t === "plane" && b.t === "plane") bans.push((env) => { const [m, n] = [N(a.n, env), N(b.n, env)]; const [d, e] = [W.at(a.d, env), W.at(b.d, env)]; return m.every((x, i) => near(x * e, n[i] * d)) ? "המישורים מתלכדים" : null; });
      if (a.t === "line" && b.t === "line") bans.push((env) => (norm(crossN(minusN(N(b.p, env), N(a.p, env)), N(a.u, env))) < 1e-9 ? "הישרים מתלכדים" : null));
    }
  }
  if (!equations.length) throw new NoWay("הנתונים מתקיימים לכל ערך של האותיות, ולכן אי אפשר למצוא אותן");
  const refuse = (env: Env) => (!S.holds(env) ? `לא מתאים לתנאי $${S.conds.map((c) => c.latex).join(",\\ ")}$` : (bans.map((b) => b(env)).find(Boolean) ?? null));
  const asked = find.split(/[,;\s]+/).filter(Boolean);
  const odd = asked.find((l) => !S.letters.includes(l));
  if (odd) throw new NoWay(`האות ${odd} לא נמצאת בשאלה`);
  const wanted = asked.length ? asked : S.letters;
  const good = findLetters(W, equations, [...used, ...wanted], notes, refuse, [...used, ...S.letters]);
  const only = good.map((g) => S.letters.filter((l) => g.found.has(W.slot(l))).map((l) => `${l}=${W.tex(g.found.get(W.slot(l))!)}`).join(",\\ "));
  const answer = [...new Set(only)].join("\\ \\lor\\ ");
  notes.aside("התשובה", answer);
  const verified = good.every((g) => checks.every((c) => c(g.env)));
  const missing = S.letters.filter((l) => !good.some((g) => g.found.has(W.slot(l))));
  return {
    question: `נתונים ${S.describe()}.${S.known()}\n${texts.join(". ")}.\nמצא את $${wanted.join(",\\ ")}$${wanted.length < S.letters.length ? ` (הבע באמצעות $${S.letters.filter((l) => !wanted.includes(l)).join(",\\ ")}$)` : ""}.`,
    steps: notes.steps, answer, verified, scene: S.scene(good[0].env),
    ...(missing.length ? { note: asked.length ? `הציור הוא עבור $${free(good[0].env, S.letters)}$.` : `אין מספיק נתונים כדי למצוא את $${missing.join(",\\ ")}$. בציור: $${free(good[0].env, missing)}$.` } : good.length > 1 ? { note: "הציור מתאים לפתרון הראשון." } : {}),
  };
}

// ---------- questions in letters ----------
export function spaceInLetters(task: SpaceTask, defs: string, who: string, known: string, by = ""): SpaceLetters {
  const S = new Space(defs, [], known);
  const { W, notes } = S;
  const letter = by.trim() || S.letters[0];
  if (!S.letters.includes(letter)) throw new NoWay(`האות ${letter} לא נמצאת בשאלה`);
  const samples = W.samples;
  let verified = true;
  let answer = "";
  let ask = "";
  let marks: Scene = { points: [] };
  let env = S.nice();
  const check = (f: (e: Env) => number, g: (e: Env) => number) => { for (const e of samples.slice(0, 12)) { const [a, b] = [f(e), g(e)]; if (Number.isFinite(a) || Number.isFinite(b)) verified &&= Math.abs(a - b) < 1e-6 * (1 + Math.abs(a)); } };
  const N = (u: F3, e: Env) => S.num3(u, e);
  /** |f| without the bars when its sign is known. */
  const abs = (f: Frac) => { const s = samples.map((e) => Math.sign(W.at(f, e))); return s.every((x) => x >= 0) ? W.tex(f) : s.every((x) => x <= 0) ? W.tex(W.times(f, -1)) : `\\left|${W.tex(f)}\\right|`; };
  const root = (f: Frac) => W.clean(W.sqrt(f));
  /** |f| / √g */
  const over = (f: Frac, g: Frac) => { const r = root(g); const n = W.numberOf(r); if (n !== null && Math.abs(n - Math.round(n)) < 1e-12) return abs(W.clean(W.div(f, r))); const k = abs(f); return `\\frac{${k}}{${W.tex(r)}}`; };
  /** The values of the letter where all of these are zero. */
  const where = (list: readonly Frac[]): { latex: string; value: Frac; env: Env }[] | "always" => {
    const live = list.filter((f) => !W.isZero(f));
    if (!live.length) return "always";
    if (live.some((f) => !W.usesF(f, W.slot(letter)))) return [];
    const inside = new Notes();
    let found: ReturnType<typeof eliminate>;
    try { found = eliminate(W, live.map((value, i) => ({ value, name: `משוואה (${i + 1})` })), [W.slot(letter)], inside); } catch (e) { if (e instanceof NoWay) throw new NoWay(`לא הצלחתי למצוא את ${letter} בדרך אלגברית`); throw e; }
    const rest = S.letters.filter((l) => l !== letter);
    return found.flatMap((s) => {
      const v = s.get(W.slot(letter));
      const at = v && niceSamples(rest).slice(0, 200).map((e) => valuesOf(W, s, S.letters, e)).find((e) => Object.values(e).every(Number.isFinite) && S.holds(e));
      return v && at ? [{ latex: `${letter}=${W.tex(v)}`, value: v, env: at }] : [];
    });
  };
  const put = (f: Frac, v: Frac) => W.clean(W.put(f, W.slot(letter), v));
  const differ = (xs: { latex: string }[]) => (xs.length ? xs.map((x) => x.latex.replace("=", "\\ne ")).join(",\\ ") : "");
  const when = (xs: { latex: string }[]) => (xs.length ? `כאשר $${differ(xs)}$` : `לכל $${letter}$`);

  if (task === "area" || task === "volume" || task === "plane") {
    const pts = S.points(who, task === "volume" ? 4 : 3);
    const names = [...who.replace(/[,\s]/g, "")];
    const [u, v, w] = pts.slice(1).map((p) => S.minus(p, pts[0]));
    const c = S.cross(u, v);
    if (S.zero(c)) throw new NoWay(`הנקודות ${names.slice(0, 3).join(", ")} על ישר אחד לכל ערך של האותיות`);
    notes.aside("הווקטורים", names.slice(1).map((n, i) => `\\overrightarrow{${names[0]}${n}}=${S.tex([u, v, w][i])}`).join(",\\quad "));
    notes.aside("המכפלה הווקטורית מאונכת לשניהם", `\\overrightarrow{${names[0]}${names[1]}}\\times \\overrightarrow{${names[0]}${names[2]}}=${S.tex(c)}`);
    const segments = names.slice(0, 3).map((_, i) => [i, (i + 1) % 3]).concat(task === "volume" ? [[0, 3], [1, 3], [2, 3]] : []).map(([i, j]) => ({ a: N(pts[i], env), b: N(pts[j], env) }));
    marks = { points: [], segments };
    if (task === "plane") {
      const n = S.shorten(c);
      const d = W.clean(W.times(S.dot(n, pts[0]), -1));
      if (S.tex(n) !== S.tex(c)) notes.aside("מחלקים בגורם המשותף (הוא שונה מאפס), ומקבלים נורמל", `\\underline{n}=${S.tex(n)}`);
      notes.aside(`מציבים את $${names[0]}$ כדי למצוא את המספר החופשי`, `${S.dotTex(n, pts[0])}+d=0\\ \\Rightarrow\\ d=${W.tex(d)}`);
      answer = S.planeTex({ n, d });
      notes.aside("משוואת המישור", answer);
      const bad = where(c);
      if (bad !== "always" && bad.length) notes.tell(`כאשר $${bad.map((b) => b.latex).join("$ או $")}$ שלוש הנקודות על ישר אחד, ואין מישור יחיד.`);
      for (const p of pts) check((e) => dotN(N(n, e), N(p, e)) + W.at(d, e), () => 0);
      ask = `מצא את משוואת המישור $${names.join("")}$`;
    } else if (task === "area") {
      const q = S.dot(c, c);
      answer = `S=${W.tex(W.clean(W.times(root(q), 0.5)))}`;
      notes.aside("שטח המשולש הוא חצי מהאורך שלה", `S=\\frac{1}{2}\\sqrt{${S.squares(c)}}`);
      notes.aside("מפשטים", answer);
      check((e) => norm(crossN(N(u, e), N(v, e))) / 2, (e) => W.at(root(q), e) / 2);
      ask = `חשב את שטח המשולש $${names.join("")}$`;
    } else {
      const det = S.dot(c, w);
      const six = W.clean(W.div(det, W.num(6)));
      notes.aside("כופלים סקלרית בווקטור השלישי", `${S.dotTex(c, w)}=${W.tex(det)}`);
      answer = `V=${abs(six)}`;
      notes.aside("הנפח הוא שישית מהערך המוחלט", answer);
      const flat = where([det]);
      if (flat !== "always" && flat.length) notes.tell(`כאשר $${flat.map((b) => b.latex).join("$ או $")}$ ארבע הנקודות במישור אחד, והנפח הוא אפס.`);
      if (flat === "always") notes.tell("ארבע הנקודות במישור אחד לכל ערך של האותיות.");
      check((e) => Math.abs(dotN(crossN(N(u, e), N(v, e)), N(w, e))) / 6, (e) => Math.abs(W.at(six, e)));
      ask = `חשב את נפח הפירמידה $${names.join("")}$`;
    }
  } else if (task === "vectors") {
    const [a, b] = S.who(who, 2);
    const [u, v] = [S.dir(a), S.dir(b)];
    const [p, q] = [S.label(a), S.label(b)];
    if (S.zero(u) || S.zero(v)) throw new NoWay("אחד הווקטורים הוא וקטור האפס");
    if (p.startsWith("\\over") || q.startsWith("\\over")) notes.aside("הווקטורים", `${p}=${S.tex(u)},\\quad ${q}=${S.tex(v)}`);
    const [m, n, k] = [root(S.dot(u, u)), root(S.dot(v, v)), S.dot(u, v)];
    notes.aside("האורכים", `\\left|${p}\\right|=\\sqrt{${S.squares(u)}}=${W.tex(m)},\\qquad \\left|${q}\\right|=\\sqrt{${S.squares(v)}}=${W.tex(n)}`);
    notes.aside("המכפלה הסקלרית", `${p}\\cdot ${q}=${S.dotTex(u, v)}=${W.tex(k)}`);
    const right = where([k]);
    const c = W.clean(W.div(k, W.mul(m, n)));
    const cos = W.numberOf(c);
    if (cos !== null) { const deg = (Math.acos(cos) * 180) / Math.PI; answer = `\\alpha ${Math.abs(deg - Math.round(deg)) < 1e-9 ? "=" : "\\approx "}${Number(deg.toFixed(2))}^{\\circ}`; notes.aside("הזווית לא תלויה באותיות", `\\cos\\alpha=\\frac{${W.tex(k)}}{${W.tex(W.mul(m, n))}},\\qquad ${answer}`); } else {
      answer = `\\cos\\alpha=${W.isZero(k) ? "0" : `\\frac{${W.tex(k)}}{${W.tex(W.clean(W.mul(m, n)))}}`}`;
      notes.aside("הזווית ביניהם", answer);
      if (right !== "always") notes.tell(right.length ? `הם מאונכים כאשר $${right.map((x) => x.latex).join("$ או $")}$.` : `אין ערך של $${letter}$ שבו הם מאונכים.`);
      const along = where(S.cross(u, v));
      if (along !== "always") notes.tell(along.length ? `הם מקבילים כאשר $${along.map((x) => x.latex).join("$ או $")}$.` : `אין ערך של $${letter}$ שבו הם מקבילים.`);
    }
    check((e) => dotN(N(u, e), N(v, e)) / norm(N(u, e)) / norm(N(v, e)), (e) => W.at(c, e));
    ask = `חשב את האורכים של $${p}$ ו-$${q}$, את המכפלה הסקלרית ואת הזווית ביניהם`;
  } else if (task === "distance") {
    const [a, b] = S.who(who, 2);
    if (a.t !== "point" || b.t !== "plane") throw new NoWay("צריך נקודה ומישור, למשל A, p");
    const [e, q] = [S.on(a.p, b), S.dot(b.n, b.n)];
    notes.aside("הנורמל של המישור ואורכו", `\\underline{n}=${S.tex(b.n)},\\qquad \\left|\\underline{n}\\right|=\\sqrt{${S.squares(b.n)}}=${W.tex(root(q))}`);
    notes.aside("מציבים את הנקודה במשוואת המישור", W.tex(e));
    answer = `d=${over(e, q)}`;
    notes.aside("המרחק הוא הערך המוחלט של זה, חלקי אורך הנורמל", answer);
    const t = W.clean(W.times(W.div(e, q), -1));
    const foot = S.add(a.p, S.scale(t, b.n)).map((x) => W.clean(x)) as unknown as F3;
    notes.aside("ההיטל על המישור: יוצאים מהנקודה בכיוון הנורמל ומציבים במשוואה", `${S.tex(a.p)}+t${S.tex(b.n)},\\qquad t=${W.tex(t)}`);
    notes.aside("ההיטל הוא", `H${S.tex(foot)}`);
    const zero = where([e]);
    if (zero !== "always" && zero.length) notes.tell(`הנקודה נמצאת על המישור כאשר $${zero.map((x) => x.latex).join("$ או $")}$.`);
    answer += `,\\quad H${S.tex(foot)}`;
    check((x) => Math.abs(W.at(e, x)) / norm(N(b.n, x)), (x) => norm(minusN(N(a.p, x), N(foot, x))));
    env = S.nice((x) => Math.abs(W.at(e, x)) > 0.2);
    const [A, H] = [N(a.p, env), N(foot, env)];
    marks = { points: [{ p: H, name: "H" }], segments: [{ a: A, b: H, dashed: true }] };
    ask = `מצא את המרחק של $${a.name}$ מ${S.say(b)}, ואת ההיטל שלה עליו`;
  } else if (task === "linePlane") {
    const [a, b] = S.who(who, 2);
    const [l, p] = a.t === "line" ? [a, b] : [b, a];
    if (l.t !== "line" || p.t !== "plane") throw new NoWay("צריך ישר ומישור, למשל l, p");
    const [k, e] = [S.dot(p.n, l.u), S.on(l.p, p)];
    notes.aside("מכפלה סקלרית של הנורמל בכיוון הישר", `${S.dotTex(p.n, l.u)}=${W.tex(k)}`);
    const none = where([k]);
    const parts: string[] = [];
    if (none === "always") notes.tell("המכפלה תמיד אפס, ולכן הישר מקביל למישור או מוכל בו.");
    else if (!none.length) notes.tell("המכפלה לא מתאפסת, ולכן הישר תמיד חותך את המישור.");
    else notes.aside("היא מתאפסת כאשר", none.map((x) => x.latex).join("\\ \\lor\\ "));
    if (none !== "always") {
      const t = W.clean(W.times(W.div(e, k), -1));
      const P = S.add(l.p, S.scale(t, l.u)).map((x) => W.clean(x)) as unknown as F3;
      notes.aside(`${when(none)} יש נקודת חיתוך. מציבים את הישר במשוואת המישור`, `${W.tex(e)}+${S.box(k)}t=0\\ \\Rightarrow\\ t=${W.tex(t)}`);
      notes.aside("נקודת החיתוך", S.tex(P));
      parts.push(`${none.length ? `${differ(none)}:\\ ` : ""}${S.tex(P)}`);
      check((x) => { const y = W.at(k, x); return Math.abs(y) < 1e-9 ? NaN : dotN(N(p.n, x), N(P, x)) + W.at(p.d, x); }, (x) => (Math.abs(W.at(k, x)) < 1e-9 ? NaN : 0));
      env = S.nice((x) => Math.abs(W.at(k, x)) > 0.3);
      const point = N(P, env);
      if (point.every((x) => Math.abs(x) < 30)) marks = { points: [{ p: point, name: "" }] };
      for (const x of none) {
        const r = put(e, x.value);
        const inside = W.isZero(r);
        notes.aside(`כאשר $${x.latex}$: מציבים נקודה של הישר במשוואה`, `${W.tex(r)}${inside ? "=0" : "\\ne 0"}`);
        notes.tell(inside ? "הישר **מוכל במישור**." : W.numberOf(r) !== null ? "הישר **מקביל למישור**." : "הישר **מקביל למישור**. אם הביטוי שהתקבל הוא אפס, הישר מוכל במישור.");
        parts.push(`${x.latex}:\\ ${inside ? `${S.label(l)}\\subset ${S.label(p)}` : `${S.label(l)}\\parallel ${S.label(p)}`}`);
        verified &&= Math.abs(W.at(k, x.env)) < 1e-7 && inside === Math.abs(W.at(e, x.env)) < 1e-7;
      }
    } else {
      const inside = where([e]);
      if (inside === "always") notes.tell("גם הנקודה של הישר נמצאת במישור. הישר **מוכל במישור** תמיד.");
      else { notes.aside("מציבים נקודה של הישר במשוואה", `${W.tex(e)}`); notes.tell(inside.length ? `כאשר $${inside.map((x) => x.latex).join("$ או $")}$ הישר **מוכל במישור**, ואחרת הוא **מקביל** לו.` : "הביטוי לא מתאפס, ולכן הישר **מקביל למישור** תמיד."); }
      parts.push(inside === "always" ? `${S.label(l)}\\subset ${S.label(p)}` : inside.length ? `${inside.map((x) => x.latex).join("\\ \\lor\\ ")}:\\ ${S.label(l)}\\subset ${S.label(p)},\\quad ${differ(inside)}:\\ ${S.label(l)}\\parallel ${S.label(p)}` : `${S.label(l)}\\parallel ${S.label(p)}`);
    }
    const up = where(S.cross(p.n, l.u));
    if (up === "always") notes.tell("כיוון הישר מקביל לנורמל, ולכן הישר **מאונך למישור** תמיד.");
    else if (up.length) { notes.tell(`כאשר $${up.map((x) => x.latex).join("$ או $")}$ כיוון הישר מקביל לנורמל, והישר **מאונך למישור**.`); verified &&= up.every((x) => norm(crossN(N(p.n, x.env), N(l.u, x.env))) < 1e-7); }
    answer = parts.join(",\\quad ");
    ask = `מצא את המצב ההדדי של ${S.say(l)} ו${S.say(p)} לפי $${letter}$`;
  } else if (task === "planes") {
    const [a, b] = S.who(who, 2);
    if (a.t !== "plane" || b.t !== "plane") throw new NoWay("צריך שני מישורים, למשל p, q");
    const c = S.cross(a.n, b.n);
    const same = where(c);
    notes.aside("הנורמלים", `${S.tex(a.n)},\\qquad ${S.tex(b.n)}`);
    const parts: string[] = [];
    if (same === "always") {
      const i = b.n.findIndex((x) => !W.isZero(x));
      const e = W.sub(W.mul(a.d, b.n[i]), W.mul(b.d, a.n[i]));
      const one = where([e]);
      notes.tell(`הנורמלים מקבילים תמיד. ${one === "always" ? "גם המספרים החופשיים באותו יחס, והמישורים **מתלכדים**." : one.length ? `כאשר $${one.map((x) => x.latex).join("$ או $")}$ המישורים **מתלכדים**, ואחרת הם **מקבילים**.` : "המספרים החופשיים לא באותו יחס, והמישורים **מקבילים**."}`);
      parts.push(one !== "always" && one.length ? `${one.map((x) => x.latex).join("\\ \\lor\\ ")}:\\ ${S.label(a)}=${S.label(b)},\\quad ${differ(one)}:\\ ${S.label(a)}\\parallel ${S.label(b)}` : one === "always" ? `${S.label(a)}=${S.label(b)}` : `${S.label(a)}\\parallel ${S.label(b)}`);
    } else {
      notes.aside("הנורמלים מקבילים כאשר היחס בין הרכיבים שווה", same.length ? same.map((x) => x.latex).join("\\ \\lor\\ ") : "\\varnothing ");
      notes.tell(`${when(same)} הנורמלים לא מקבילים, והמישורים **נחתכים** בישר.`);
      const u = S.shorten(c);
      notes.aside("כיוון ישר החיתוך מאונך לשני הנורמלים", `\\underline{u}=${S.tex(u)}`);
      parts.push(`${same.length ? `${differ(same)}:\\ ` : ""}\\underline{u}=${S.tex(u)}`);
      check((x) => Math.abs(dotN(N(u, x), N(a.n, x))) + Math.abs(dotN(N(u, x), N(b.n, x))), () => 0);
      for (const x of same) {
        const [m, n] = [N(a.n, x.env), N(b.n, x.env)];
        const i = n.findIndex((y) => Math.abs(y) > 1e-9);
        const e = i < 0 ? W.one : put(W.sub(W.mul(a.d, b.n[i]), W.mul(b.d, a.n[i])), x.value);
        const one = W.isZero(e);
        notes.tell(`כאשר $${x.latex}$ הנורמלים מקבילים, והמישורים ${one ? "**מתלכדים**, כי גם המספרים החופשיים באותו יחס" : "**מקבילים**"}.`);
        parts.push(`${x.latex}:\\ ${one ? `${S.label(a)}=${S.label(b)}` : `${S.label(a)}\\parallel ${S.label(b)}`}`);
        verified &&= norm(crossN(m, n)) < 1e-6;
      }
      env = S.nice((x) => norm(N(c, x)) > 0.3);
    }
    const k = S.dot(a.n, b.n);
    const up = where([k]);
    if (up === "always") notes.tell("המכפלה הסקלרית של הנורמלים היא אפס, ולכן המישורים **מאונכים** תמיד.");
    else { notes.aside("המכפלה הסקלרית של הנורמלים", W.tex(k)); notes.tell(up.length ? `כאשר $${up.map((x) => x.latex).join("$ או $")}$ היא מתאפסת, והמישורים **מאונכים**.` : `אין ערך של $${letter}$ שבו המישורים מאונכים.`); if (up.length) parts.push(`${up.map((x) => x.latex).join("\\ \\lor\\ ")}:\\ ${S.label(a)}\\perp ${S.label(b)}`); }
    answer = parts.join(",\\quad ");
    ask = `מצא את המצב ההדדי של המישורים $${S.label(a)}$ ו-$${S.label(b)}$ לפי $${letter}$`;
  } else {
    const [a, b] = S.who(who, 2);
    if (a.t !== "line" || b.t !== "line") throw new NoWay("צריך שני ישרים, למשל l, m");
    const c = S.cross(a.u, b.u);
    const w = S.minus(b.p, a.p);
    const flat = where(c);
    const parts: string[] = [];
    notes.aside("כיווני הישרים", `${S.tex(a.u)},\\qquad ${S.tex(b.u)}`);
    const known = (x: { value: Frac }, f: F3) => f.map((y) => put(y, x.value)) as unknown as F3;
    if (flat === "always") {
      const one = where(S.cross(w, a.u));
      notes.tell(`הכיוונים מקבילים תמיד. ${one === "always" ? "גם נקודה של הישר השני נמצאת על הראשון, והישרים **מתלכדים**." : one.length ? `כאשר $${one.map((x) => x.latex).join("$ או $")}$ הישרים **מתלכדים**, ואחרת הם **מקבילים**.` : "הנקודה של הישר השני לא על הראשון, והישרים **מקבילים**."}`);
      parts.push(one !== "always" && one.length ? `${one.map((x) => x.latex).join("\\ \\lor\\ ")}:\\ ${S.label(a)}=${S.label(b)},\\quad ${differ(one)}:\\ ${S.label(a)}\\parallel ${S.label(b)}` : one === "always" ? `${S.label(a)}=${S.label(b)}` : `${S.label(a)}\\parallel ${S.label(b)}`);
    } else {
      if (!flat.length) notes.tell(`הכיוונים לא מקבילים לאף ערך של $${letter}$.`);
      for (const x of flat) {
        const one = S.zero(S.cross(known(x, w), known(x, a.u)));
        notes.tell(`כאשר $${x.latex}$ הכיוונים מקבילים, והישרים ${one ? "**מתלכדים**, כי נקודה של אחד מהם נמצאת על השני" : "**מקבילים**"}.`);
        parts.push(`${x.latex}:\\ ${one ? `${S.label(a)}=${S.label(b)}` : `${S.label(a)}\\parallel ${S.label(b)}`}`);
        verified &&= norm(crossN(N(a.u, x.env), N(b.u, x.env))) < 1e-6;
      }
      const det = S.dot(w, c);
      notes.aside(`${flat.length ? "בשאר המקרים " : ""}הישרים נחתכים כאשר הם במישור אחד: המכפלה המעורבת של שני הכיוונים והווקטור בין הנקודות מתאפסת`, `${S.tex(w)}\\cdot ${S.tex(c)}=${W.tex(det)}`);
      const meet = where([det]);
      const real = meet === "always" ? meet : meet.filter((x) => !flat.some((y) => y.latex === x.latex));
      // the point: p + t·u, where t comes from two of the coordinates
      const crossAt = (f: (y: F3) => F3) => {
        const [d, q, r] = [f(c), f(w), f(b.u)];
        const n = S.dot(d, d);
        const t = W.clean(W.div(S.dot(S.cross(q, r), d), n));
        return { t, p: S.add(f(a.p), S.scale(t, f(a.u))).map((y) => W.clean(y)) as unknown as F3 };
      };
      if (real === "always") {
        const { t, p } = crossAt((y) => y);
        notes.tell(`היא תמיד אפס, ולכן ${when(flat)} הישרים **נחתכים**.`);
        notes.aside("משווים שיעורים ומוצאים את הפרמטר של הישר הראשון ואת נקודת החיתוך", `t=${W.tex(t)},\\qquad ${S.tex(p)}`);
        parts.push(S.tex(p));
        check((x) => (norm(N(c, x)) < 1e-9 ? NaN : norm(crossN(minusN(N(p, x), N(b.p, x)), N(b.u, x)))), (x) => (norm(N(c, x)) < 1e-9 ? NaN : 0));
        marks = { points: [{ p: N(p, env), name: "" }] };
      } else {
        for (const x of real) {
          const { t, p } = crossAt((y) => known(x, y));
          notes.aside(`כאשר $${x.latex}$ הישרים **נחתכים**. משווים שיעורים ומקבלים`, `t=${W.tex(t)},\\qquad ${S.tex(p)}`);
          parts.push(`${x.latex}:\\ ${S.tex(p)}`);
          verified &&= norm(crossN(minusN(N(p, x.env), N(b.p, x.env)), N(b.u, x.env))) < 1e-6;
        }
        const rest = [...flat, ...real];
        notes.tell(`${rest.length ? `כאשר $${differ(rest)}$` : `לכל $${letter}$`} הישרים **מצטלבים**.`);
        parts.push(`${rest.length ? `${differ(rest)}:\\ ` : ""}\\text{מצטלבים}`);
        if (real.length) { env = real[0].env; const { p } = crossAt((y) => known(real[0], y)); marks = { points: [{ p: N(p, env), name: "" }] }; }
      }
    }
    answer = parts.join(",\\quad ");
    ask = `מצא את המצב ההדדי של הישרים $${S.label(a)}$ ו-$${S.label(b)}$ לפי $${letter}$`;
  }
  const others = S.letters.filter((l) => l !== letter);
  const byCases = task === "lines" || task === "planes" || task === "linePlane";
  return {
    question: `נתונים ${S.describe()}.${S.known()}\n${ask}${byCases ? "" : ` (הבע באמצעות $${S.letters.join(",\\ ")}$)`}.`,
    steps: notes.steps, answer, verified, scene: S.scene(env, marks),
    note: `הציור הוא עבור $${free(env, S.letters)}$.${byCases && others.length ? ` המקרים הם לפי $${letter}$, כאשר $${others.join(",\\ ")}$ כלליים.` : ""}`,
  };
}
