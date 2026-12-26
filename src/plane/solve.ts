import { angleMark, centroid, polygon, rightAngle, seg, sideLabel, vertexLabel, type P } from "../draw/figures";
import { nice, readNumber } from "../draw/nice";
import { circle, COLORS, text, type Skeleton } from "../probability/shapes";
import { hasVariable } from "../analysis/poly";
import { evaluate } from "../investigate/expr";
import { Notes, NoWay, tex, type Solved } from "../steps/common";
import type { Step } from "../linalg/answers";
import { linksOf } from "./links";
import { findLetter, letterIs, readLetter, type Numbers } from "./letter";
import { angle, inner, nameOf, points, quadrilateral, radius, readData, readKey, side, triangles, type Given, type Key, type Shape } from "./shape";

export interface PlaneAsk {
  shape: Shape;
  data: string;
  /** What to find: AD, ACB, S or R. Several with commas. */
  target: string;
  /** When the law of sines leaves two angles, take the obtuse one. */
  obtuse: boolean;
  /** 4 units don't learn the law of cosines, so everything has to come from the law of sines. */
  sinesOnly?: boolean;
  /** Steps that another way does without, by their key and their reason. */
  without?: (key: Key, why: string) => boolean;
}
export interface Plane extends Solved {
  question: string;
  sketch: Skeleton[];
  /** There are two shapes with this data. */
  two: boolean;
  /** The points that were measured (y goes down), and everything that was calculated on the way. */
  at: Record<string, P> | null;
  used: Key[];
  /** The data had an unknown, and these are the numbers in its place. */
  numbers?: string;
}
interface Fact { v: number; steps: Step[]; from: Key[] }
interface Found extends Fact { key: Key; /** The other angle with the same sine. */ other?: number }

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (x: number) => (x * 180) / Math.PI;
const cos = (d: number) => Math.cos(rad(d));
const sin = (d: number) => Math.sin(rad(d));
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e * (1 + Math.abs(a) + Math.abs(b));
/** Rounding on the way gives 59.99999: put it back. */
const settle = (v: number) => (Math.abs(v - Math.round(v * 100) / 100) < 1e-9 ? Math.round(v * 100) / 100 : v);

export function solvePlane(ask: PlaneAsk): Plane {
  const { shape } = ask;
  let error: unknown;
  try {
    const { givens, unit } = readData(ask.data, shape, readNumber);
    return solveNumbers(ask, givens, unit, targetsOf(ask, givens));
  } catch (e) {
    if (!(e instanceof NoWay)) throw e;
    error = e;
  }
  // x, x + 2, AB + BC = 17
  const data = readLetter(ask.data, shape);
  if (!data) throw error;
  const names = ask.target.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const wanted = names.filter((s) => s !== data.v);
  const fixed: Given[] = [...data.known].flatMap(([key, e]) => (hasVariable(e) ? [] : [{ key, value: evaluate(e, {}) }]));
  const targets = wanted.length ? targetsOf({ ...ask, target: wanted.join(",") }, fixed) : [];
  if (!names.length) throw new NoWay(`צריך לכתוב מה מחפשים, למשל ${data.v} או S`);
  const attemptWith = (givens: Given[]) => { try { return solveNumbers(ask, givens, "", targets.filter((t) => !givens.some((g) => g.key === t))); } catch (e) { if (e instanceof NoWay) return null; throw e; } };
  const possible = (givens: Given[]) => { const p = attemptWith(givens); return !!p && (p.verified || !p.at); };
  const found = findLetter(data, shape, explored(ask, fixed), !!ask.sinesOnly, possible);
  if (!found.options.length) throw new NoWay(`אין צורה כזאת עם ${data.v}=${data.value}`);
  const [first, ...others] = found.options;
  const given = Number.isNaN(first.value) ? new Map<Key, string>() : new Map([...data.known].map(([k, e]) => [k, tex(e)]));
  const main = solveNumbers(ask, first.givens, "", targets.filter((t) => !data.known.has(t)), given);
  const L = (k: Key, v: number) => `${nameOf(k)}${nice(v).exact || k[0] === "a" ? "=" : "\\approx "}${k[0] === "a" ? `${Number(v.toFixed(2))}^{\\circ}` : nice(v).latex}`;
  const notes = new Notes();
  notes.steps.push(...found.steps);
  if (others.length) notes.tell(`יש **${found.options.length === 2 ? "שתי" : found.options.length}** צורות שמתאימות: ${found.options.map((o) => `$${letterIs(data.v, o.latex)}$`).join(", ")}. כאן ממשיכים עם הראשונה. כדי לפתור את השנייה מוסיפים לנתונים ${data.v}=${Number(others[0].value.toFixed(4))}.`);
  const lengths = first.givens.filter((g) => hasVariable(data.known.get(g.key)!)).map((g) => L(g.key, g.value));
  if (lengths.length && !Number.isNaN(first.value)) notes.aside("מציבים את הנעלם", lengths.join(",\\quad "));
  const known = targets.filter((t) => data.known.has(t)).map((t) => L(t, first.givens.find((g) => g.key === t)!.value));
  const x = names.includes(data.v) ? found.options.map((o) => letterIs(data.v, o.latex)) : [];
  const answer = [...x, ...known, ...(main.answer ? [main.answer] : [])].join(",\\quad ");
  const what = [...(names.includes(data.v) ? [`$${data.v}$`] : []), ...targets.map(whatIs)].join(" ואת ");
  return {
    ...main, question: `${INTRO[shape]}.\nנתון: ${data.shown.map((s) => `$${s}$`).join(", ")}.\nמצא את ${what}.`,
    steps: [...notes.steps, ...main.steps.filter((s) => s.why !== "התשובה"), { why: "התשובה", latex: answer }], answer,
    numbers: first.givens.map((g) => `${g.key.slice(2)}=${g.value}`).join(", "),
  };
}

function targetsOf(ask: PlaneAsk, givens: readonly Given[]): Key[] {
  const targets = ask.target.split(/[,;]/).map((s) => s.trim()).filter(Boolean).map((s) => readKey(s, ask.shape));
  if (!targets.length) throw new NoWay("צריך לכתוב מה מחפשים, למשל AD או ACB");
  const fresh = targets.filter((t) => !givens.some((g) => g.key === t));
  if (!fresh.length) throw new NoWay("מה שמחפשים כבר נתון");
  return fresh;
}
/** Everything that the numbers alone give. */
function explored(ask: PlaneAsk, givens: Given[]): Numbers {
  const e = new Engine(ask.shape, givens, "", ask.obtuse, ask.sinesOnly);
  e.explore();
  return e.known;
}
const whatIs = (t: Key) => (t[0] === "S" ? `השטח $${nameOf(t)}$` : t[0] === "R" ? "רדיוס המעגל החוסם $R$" : `$${nameOf(t)}$`);
const INTRO: Record<Shape, string> = {
  triangle: "במשולש $ABC$", line: "במשולש $ABC$ הנקודה $D$ נמצאת על הצלע $BC$", bisector: "במשולש $ABC$ הקטע $AD$ חוצה את הזווית $A$ ($D$ על $BC$)", median: "במשולש $ABC$ הקטע $AD$ הוא תיכון לצלע $BC$", altitude: "במשולש $ABC$ הקטע $AD$ הוא גובה לצלע $BC$",
  quad: "נתון המרובע $ABCD$", cyclic: "המרובע $ABCD$ חסום במעגל", parallelogram: "נתונה המקבילית $ABCD$", trapezoid: "נתון הטרפז $ABCD$ ($AB\\parallel CD$)", isosceles: "נתון טרפז שווה שוקיים $ABCD$ ($AB\\parallel CD$, $AD=BC$)",
};

function solveNumbers(ask: PlaneAsk, givens: Given[], unit: string, fresh: Key[], labels: ReadonlyMap<Key, string> = new Map()): Plane {
  const { shape } = ask;
  const attempt = (obtuse: boolean) => {
    try {
      const e = new Engine(shape, givens, unit, obtuse, ask.sinesOnly, ask.without);
      e.run(fresh);
      const own = e.place();
      const at = own ?? anyShape(ask, givens, unit, obtuse, fresh, e);
      return { e, at, ok: at !== null && e.fits(at, givens), error: null, loose: !own && !!at };
    } catch (error) {
      if (!(error instanceof NoWay)) throw error;
      return { e: null, at: null, ok: false, error, loose: false };
    }
  };
  const tries = [attempt(ask.obtuse), attempt(!ask.obtuse)];
  const ambiguous = tries.some((t) => t.e?.doubt);
  // an angle that doesn't close the shape is dropped for the other one
  const best = tries[0].ok || !tries[1].ok ? tries[0] : tries[1];
  if (!best.e) throw best.error!;
  const { e, at } = best;
  const two = ambiguous && tries[0].ok && tries[1].ok && fresh.some((t) => !near(tries[0].e!.known.get(t)!.v, tries[1].e!.known.get(t)!.v));

  const L = (k: Key, v: number) => (k[0] === "a" ? e.D(v) : e.N(v));
  const what = fresh.map(whatIs).join(" ואת ");
  const question = `${INTRO[shape]}.\nנתון: ${givens.map((g) => `$${nameOf(g.key)}${g.key[0] === "S" ? e.eqOf(g.key, g.value).replace(/\\approx.*$/, "") : `=${L(g.key, g.value)}`}$`).join(", ")}.\nמצא את ${what}.`;
  const notes = new Notes();
  if (two) notes.tell(`לנתונים האלה מתאימות **שתי** צורות: עם זווית חדה ועם זווית קהה. כאן פותרים את המקרה ה${ask.obtuse ? "קהה" : "חד"}, ואת השני אפשר לבחור בכלי.`);
  const way = e.way(fresh);
  notes.steps.push(...way.steps);
  const answer = fresh.map((t) => `${nameOf(t)}${e.eq(t)}`).join(",\\quad ");
  if (fresh.length) notes.aside("התשובה", answer);
  const measured = at ? fresh.every((t) => near(e.measure(at, t), e.known.get(t)!.v, 1e-5)) : false;
  return {
    question, steps: notes.steps, answer, two, at, used: way.used,
    verified: best.ok && measured,
    note: best.loose ? "הנתונים מספיקים לתשובה, אבל לא קובעים את כל הצורה. הציור הוא דוגמה אחת שמתאימה." : fresh.some((t) => !e.exact(t)) ? "המספרים מעוגלים בתצוגה בלבד. החישוב נמשך עם הערך המלא." : undefined,
    sketch: at ? draw(shape, at, givens, fresh, e, labels) : [],
  };
}

/** The answer is known and the shape isn't: BC from an area and a height. One of the shapes that fit, to draw and to measure on. */
function anyShape(ask: PlaneAsk, givens: Given[], unit: string, obtuse: boolean, fresh: Key[], known: Engine) {
  for (const key of ["a:ABC", "a:BAC", "a:ACD", "a:CAD", "a:BAD", "s:AB"] as Key[]) for (const value of key[0] === "s" ? [10] : [60, 45, 75, 32, 105]) {
    if (known.known.has(key)) continue;
    const e = new Engine(ask.shape, [...givens, { key, value }], unit, obtuse);
    try { e.run(fresh); } catch (error) { if (error instanceof NoWay) continue; throw error; }
    const at = e.place();
    if (at && e.fits(at, [...givens, { key, value }])) return at;
  }
  return null;
}

/** The law on one line and the result under it: together they are too wide for the panel. */
function twoLines(step: Step): Step {
  const [law, ...result] = step.latex?.split("\\ \\Rightarrow\\ ") ?? [];
  return result.length ? { ...step, latex: `\\begin{aligned}&${law}\\\\[4pt] &${result.join("\\ \\Rightarrow\\ ")}\\end{aligned}` } : step;
}

class Engine {
  readonly known = new Map<Key, Fact>();
  /** An angle was chosen from two. */
  doubt = false;
  constructor(private shape: Shape, givens: Given[], private unit: string, private obtuse: boolean, private sinesOnly = false, private without?: PlaneAsk["without"]) {
    for (const g of givens) this.known.set(g.key, { v: g.value, steps: [], from: [] });
  }

  // ---------- writing ----------

  N = (v: number) => {
    const s = nice(v).latex;
    return !this.unit ? s : s === "1" ? this.unit : `${s}${this.unit}`;
  };
  D = (d: number) => `${Number(d.toFixed(2))}^{\\circ}`;
  private sq = (v: number) => { const s = this.N(v); return /^[\d.]+$|^[a-z]$/.test(s) ? `${s}^2` : `\\left(${s}\\right)^2`; };
  exact(k: Key) { const v = this.known.get(k)!.v; return k[0] === "a" ? Math.abs(v - Number(v.toFixed(2))) < 1e-7 : k[0] === "S" ? nice(v).exact : nice(v).exact; }
  eqOf(k: Key, v: number) {
    if (k[0] === "a") return `${Math.abs(v - Number(v.toFixed(2))) < 1e-7 ? "=" : "\\approx "}${this.D(v)}`;
    const s = k[0] === "S" ? `${nice(v).latex}${this.unit ? `${this.unit}^2` : ""}` : this.N(v);
    const n = nice(v);
    // √39 with its size
    const size = n.exact && /sqrt/.test(n.latex) ? `\\approx ${Number(v.toFixed(3))}${this.unit}${k[0] === "S" && this.unit ? "^2" : ""}` : "";
    return `${n.exact ? "=" : "\\approx "}${s}${size}`;
  }
  areaOf = (v: number) => `${nice(v).latex}${this.unit ? `${this.unit}^2` : ""}`;
  eq = (k: Key) => this.eqOf(k, this.known.get(k)!.v);
  private v = (k: Key) => this.known.get(k)?.v;

  // ---------- finding ----------

  run(targets: readonly Key[], all_ = false) {
    for (let round = 0; round < 24; round++) {
      const done = !all_ && targets.every((t) => this.known.has(t)) && this.place() !== null;
      if (done) return;
      const all = this.candidates().filter((c) => !this.without?.(c.key, c.steps.map((s) => s.why ?? "").join()) && (!this.sinesOnly || !c.steps.some((s) => /קוסינוס/.test(`${s.why ?? ""}${s.text ?? ""}`))));
      const sure = all.filter((c) => c.other === undefined);
      const doubtful = all.filter((c) => c.other !== undefined);
      const next = sure.length || all_ ? sure : doubtful.slice(0, 1);
      if (!next.length) break;
      if (!sure.length) this.doubt = true;
      for (const c of next) {
        if (this.known.has(c.key)) continue;
        if (!(c.v > 1e-9) || (c.key[0] === "a" && c.v > 180 - 1e-9)) throw new NoWay("אין צורה עם הנתונים האלה");
        this.known.set(c.key, { v: settle(c.v), steps: c.steps, from: c.from });
      }
    }
    if (!targets.every((t) => this.known.has(t))) throw new NoWay(this.sinesOnly ? "הנתונים לא מספיקים, או שצריך כאן את משפט הקוסינוסים, שלא נמצא בתוכנית של 4 יחידות" : "הנתונים לא מספיקים, או שצריך כאן דרך שהכלי לא מכיר. אפשר להוסיף נתון");
  }

  /** Finds all that it can, and doesn't mind when the shape isn't determined. */
  explore() {
    try { this.run([], true); } catch (error) { if (!(error instanceof NoWay)) throw error; }
  }

  private candidates(): Found[] {
    const { shape } = this;
    const out: Found[] = [];
    const add = (key: Key, v: number, from: Key[], steps: Step[], other?: number) => { if (!this.known.has(key)) out.push({ key, v, from, steps, ...(other === undefined ? {} : { other }) }); };
    const V = this.v;
    const A = (p: string, q: string, r: string) => angle(p, q, r, shape);
    const equal = (a: Key, b: Key, why: string) => {
      for (const [x, y] of [[a, b], [b, a]]) if (V(x) !== undefined) add(y, V(x)!, [x], [{ why, latex: `${nameOf(y)}=${nameOf(x)}=${x[0] === "a" ? this.D(V(x)!) : this.N(V(x)!)}` }]);
    };
    const W = (k: Key) => (k[0] === "a" ? this.D(V(k)!) : this.N(V(k)!));
    /** part + part = whole */
    const sum = (a: Key, b: Key, whole: Key | number, why: string) => {
      const t = typeof whole === "number" ? whole : V(whole);
      const T = typeof whole === "number" ? `${whole}^{\\circ}` : t === undefined ? "" : W(whole);
      const [p, q] = [V(a), V(b)];
      if (t !== undefined && p !== undefined) add(b, t - p, [a, ...(typeof whole === "number" ? [] : [whole])], [{ why, latex: `${nameOf(b)}=${T}-${W(a)}${this.eqOf(b, t - p)}` }]);
      if (t !== undefined && q !== undefined) add(a, t - q, [b, ...(typeof whole === "number" ? [] : [whole])], [{ why, latex: `${nameOf(a)}=${T}-${W(b)}${this.eqOf(a, t - q)}` }]);
      if (typeof whole !== "number" && p !== undefined && q !== undefined) add(whole, p + q, [a, b], [{ why, latex: `${nameOf(whole)}=${W(a)}+${W(b)}${this.eqOf(whole, p + q)}` }]);
    };

    // ---------- the shape ----------
    const links = linksOf(shape);
    links.equal.forEach(([a, b, why]) => equal(a, b, why));
    for (const [half, whole, why] of links.halves) {
      if (V(whole) !== undefined) add(half, V(whole)! / 2, [whole], [{ why, latex: `${nameOf(half)}=\\frac{${W(whole)}}{2}${this.eqOf(half, V(whole)! / 2)}` }]);
      if (V(half) !== undefined) add(whole, V(half)! * 2, [half], [{ why, latex: `${nameOf(whole)}=2\\cdot ${W(half)}${this.eqOf(whole, V(half)! * 2)}` }]);
    }
    if (inner(shape)) {
      // the same height from A, so the areas are like the bases
      const [bd, dc, whole] = [side("B", "D"), side("C", "D"), side("B", "C")];
      const why = "לשני המשולשים אותו גובה מ-$A$, ולכן יחס השטחים הוא יחס הבסיסים";
      const [s1, s2, x1, x2, x] = [V("S:ABD"), V("S:ACD"), V(bd), V(dc), V(whole)];
      if (s1 !== undefined && s2 !== undefined) {
        const ratio = (v: number, end: string) => [{ why, latex: `\\frac{BD}{DC}=\\frac{S_{ABD}}{S_{ACD}}=\\frac{${this.areaOf(s1)}}{${this.areaOf(s2)}}\\ \\Rightarrow\\ ${end}${this.eqOf(bd, v)}` }];
        if (x !== undefined) add(bd, (x * s1) / (s1 + s2), ["S:ABD", "S:ACD", whole], ratio((x * s1) / (s1 + s2), `BD=${W(whole)}\\cdot\\frac{${this.areaOf(s1)}}{${this.areaOf(s1)}+${this.areaOf(s2)}}`));
        if (x1 !== undefined) add(dc, (x1 * s2) / s1, ["S:ABD", "S:ACD", bd], ratio((x1 * s2) / s1, `DC=\\frac{${W(bd)}\\cdot ${this.areaOf(s2)}}{${this.areaOf(s1)}}`));
        if (x2 !== undefined) add(bd, (x2 * s1) / s2, ["S:ABD", "S:ACD", dc], ratio((x2 * s1) / s2, `BD=\\frac{${W(dc)}\\cdot ${this.areaOf(s1)}}{${this.areaOf(s2)}}`));
      }
      if (x1 !== undefined && x2 !== undefined) for (const [p, q, y1, y2, known] of [["S:ABD", "S:ACD", x1, x2, s1], ["S:ACD", "S:ABD", x2, x1, s2]] as [Key, Key, number, number, number | undefined][]) {
        if (known !== undefined) add(q, (known * y2) / y1, [p, bd, dc], [{ why, latex: `\\frac{${nameOf(q)}}{${nameOf(p)}}=\\frac{${this.N(y2)}}{${this.N(y1)}}\\ \\Rightarrow\\ ${nameOf(q)}=${this.areaOf(known)}\\cdot\\frac{${this.N(y2)}}{${this.N(y1)}}${this.eqOf(q, (known * y2) / y1)}` }]);
      }
      if (shape === "bisector") {
        const [ab, ac, bd, dc, bc] = [side("A", "B"), side("A", "C"), side("B", "D"), side("C", "D"), side("B", "C")];
        // BD : DC = AB : AC
        const theorem = "משפט חוצה הזווית: $\\frac{BD}{DC}=\\frac{AB}{AC}$";
        const four = (x: Key, y: Key, a: Key, b: Key) => { if (V(y) !== undefined && V(a) !== undefined && V(b) !== undefined) add(x, (V(y)! * V(a)!) / V(b)!, [y, a, b], [{ why: theorem, latex: `${nameOf(x)}=\\frac{${W(y)}\\cdot ${W(a)}}{${W(b)}}${this.eqOf(x, (V(y)! * V(a)!) / V(b)!)}` }]); };
        four(bd, dc, ab, ac); four(dc, bd, ac, ab); four(ab, ac, bd, dc); four(ac, ab, dc, bd);
        if (V(bc) !== undefined && V(ab) !== undefined && V(ac) !== undefined) {
          const x = (V(bc)! * V(ab)!) / (V(ab)! + V(ac)!);
          add(bd, x, [bc, ab, ac], [{ why: theorem, latex: `\\frac{BD}{${W(bc)}-BD}=\\frac{${W(ab)}}{${W(ac)}}\\ \\Rightarrow\\ BD${this.eqOf(bd, x)}` }]);
        }
      }
      if (shape === "median") {
        const [bd, bc, ab, ac, ad] = [side("B", "D"), side("B", "C"), side("A", "B"), side("A", "C"), side("A", "D")];
        // the law of cosines in both triangles, and cos(180° − α) = −cos α
        const [b, c, d, x] = [V(ab), V(ac), V(ad), V(bd)];
        const lines = (last: string): Step[] => [
          { text: "אין משולש אחד עם שלושה נתונים. לכן כותבים את משפט הקוסינוסים בשני המשולשים, ומחברים. $\\cos\\sphericalangle ADC=-\\cos\\sphericalangle ADB$, ולכן האיברים עם הקוסינוס מצטמצמים." },
          { why: "במשולשים $ABD$ ו-$ACD$", latex: "\\begin{aligned}AB^2&=AD^2+BD^2-2\\cdot AD\\cdot BD\\cos\\sphericalangle ADB\\\\ AC^2&=AD^2+DC^2+2\\cdot AD\\cdot DC\\cos\\sphericalangle ADB\\end{aligned}" },
          { why: "מחברים את המשוואות. $BD=DC$", latex: `AB^2+AC^2=2AD^2+2BD^2${last}` },
        ];
        if (b !== undefined && c !== undefined && d !== undefined && x === undefined && V(bc) === undefined) {
          const s = (b * b + c * c - 2 * d * d) / 2;
          if (s <= 0) throw new NoWay("אין משולש כזה: התיכון ארוך מדי");
          add(bd, Math.sqrt(s), [ab, ac, ad], [...lines(""), { why: "מציבים", latex: `${this.sq(b)}+${this.sq(c)}=2\\cdot ${this.sq(d)}+2BD^2\\ \\Rightarrow\\ BD${this.eqOf(bd, Math.sqrt(s))}` }]);
        }
        if (d !== undefined && x !== undefined) for (const [k, o] of [[ab, ac], [ac, ab]]) {
          const w = V(o);
          if (w === undefined || V(k) !== undefined) continue;
          const s = 2 * d * d + 2 * x * x - w * w;
          if (s > 0) add(k, Math.sqrt(s), [o, ad, bd], [...lines(""), { why: "מציבים", latex: `${nameOf(k)}^2=2\\cdot ${this.sq(d)}+2\\cdot ${this.sq(x)}-${this.sq(w)}\\ \\Rightarrow\\ ${nameOf(k)}${this.eqOf(k, Math.sqrt(s))}` }]);
        }
      }
      if (shape === "altitude") for (const q of ["B", "C"]) add(A("A", "D", q), 90, [], [{ why: "$AD$ גובה", latex: `${nameOf(A("A", "D", q))}=90^{\\circ}` }]);
      if (shape === "altitude") {
        const [S, x, y] = ["S:ABC", side("B", "C"), side("A", "D")];
        const why = "שטח המשולש: חצי מכפלת הצלע בגובה";
        const [s0, x0, y0] = [S, x, y].map(V);
        if (x0 !== undefined && y0 !== undefined) add(S, (x0 * y0) / 2, [x, y], [{ why, latex: `S_{ABC}=\\frac{${W(x)}\\cdot ${W(y)}}{2}${this.eqOf(S, (x0 * y0) / 2)}` }]);
        for (const [p, q, q0] of [[x, y, y0], [y, x, x0]] as [Key, Key, number | undefined][]) if (s0 !== undefined && q0 !== undefined) add(p, (2 * s0) / q0, [S, q], [{ why, latex: `${nameOf(p)}=\\frac{2S}{${nameOf(q)}}=\\frac{2\\cdot ${this.areaOf(s0)}}{${W(q)}}${this.eqOf(p, (2 * s0) / q0)}` }]);
      }
    }
    if (quadrilateral(shape)) {
      const [ab, bc, cd, ad, ac] = [side("A", "B"), side("B", "C"), side("C", "D"), side("A", "D"), side("A", "C")];
      const [B, Dd, wholeA] = [A("A", "B", "C"), A("A", "D", "C"), A("B", "A", "D")];
      if (shape === "cyclic" || shape === "isosceles") {
        // the four sides: one equation for the diagonal, from the two triangles
        const [p, q, r, s] = [ab, bc, cd, ad].map(V);
        if (p && q && r && s && V(ac) === undefined && V(B) === undefined && V(Dd) === undefined) {
          const c = (p * p + q * q - r * r - s * s) / (2 * (p * q + r * s));
          if (Math.abs(c) >= 1) throw new NoWay("אין מרובע חסום עם הצלעות האלה");
          add(B, deg(Math.acos(c)), [ab, bc, cd, ad], [
            { text: "אין משולש אחד עם שלושה נתונים. לכן כותבים את $AC^2$ בשתי דרכים: ממשפט הקוסינוסים במשולש $ABC$ ובמשולש $ACD$. הזוויות $B$ ו-$D$ משלימות ל-$180^{\\circ}$, ולכן $\\cos D=-\\cos B$." },
            { why: "משווים", latex: `${this.sq(p)}+${this.sq(q)}-2\\cdot ${this.N(p)}\\cdot ${this.N(q)}\\cos B=${this.sq(r)}+${this.sq(s)}+2\\cdot ${this.N(r)}\\cdot ${this.N(s)}\\cos B` },
            { why: "מבודדים את הקוסינוס", latex: `\\cos B=\\frac{${this.sq(p)}+${this.sq(q)}-${this.sq(r)}-${this.sq(s)}}{2\\left(${this.N(p)}\\cdot ${this.N(q)}+${this.N(r)}\\cdot ${this.N(s)}\\right)}${number(c)}` },
            { why: "הזווית", latex: `${nameOf(B)}${this.eqOf(B, deg(Math.acos(c)))}` },
          ]);
        }
      }
      if (shape === "parallelogram") {
        // the law of cosines in ABC and in ABD, where the cosines cancel
        const [d1, d2] = [side("A", "C"), side("B", "D")];
        const free = [d1, d2, ab, bc].filter((k) => V(k) === undefined);
        if (free.length === 1 && [B, wholeA].every((k) => V(k) === undefined)) {
          const x = free[0];
          const q = (k: Key) => V(k)! ** 2;
          const v2 = x === d1 ? 2 * q(ab) + 2 * q(bc) - q(d2) : x === d2 ? 2 * q(ab) + 2 * q(bc) - q(d1) : (q(d1) + q(d2)) / 2 - q(x === ab ? bc : ab);
          if (v2 <= 0) throw new NoWay("אין מקבילית עם האורכים האלה");
          const w = (k: Key) => (k === x ? `${nameOf(k)}^2` : this.sq(V(k)!));
          add(x, Math.sqrt(v2), [d1, d2, ab, bc].filter((k) => k !== x), [
            { why: "משפט הקוסינוסים במשולשים $ABC$ ו-$ABD$. הזוויות $A$ ו-$B$ משלימות ל-$180^{\\circ}$, ולכן בחיבור הקוסינוס מצטמצם", latex: "AC^2+BD^2=2AB^2+2BC^2" },
            { why: "מציבים", latex: `${w(d1)}+${w(d2)}=2\\cdot ${w(ab)}+2\\cdot ${w(bc)}\\ \\Rightarrow\\ ${nameOf(x)}${this.eqOf(x, Math.sqrt(v2))}` },
          ]);
        }
      }
      if (shape === "trapezoid" || shape === "isosceles") {
        const [p, r] = [V(ab), V(cd)];
        const gap = p !== undefined && r !== undefined ? Math.abs(p - r) : 0;
        const [long, short] = p !== undefined && r !== undefined && p > r ? [ab, cd] : [cd, ab];
        // the legs and the difference of the bases are the sides of a triangle
        if (gap > 1e-9 && V(ad) !== undefined && V(bc) !== undefined && [B, Dd, wholeA].every((k) => V(k) === undefined)) {
          const [x, y] = [V(ad)!, V(bc)!];
          const [corner, line] = long === ab ? [wholeA, ["C", "DA", "AB", "BC"]] : [Dd, ["B", "AD", "CD", "BC"]];
          const q = (gap * gap + x * x - y * y) / (2 * gap * x);
          if (Math.abs(q) >= 1) throw new NoWay("אין טרפז עם הצלעות האלה");
          const g = deg(Math.acos(q));
          add(corner, g, [ab, bc, cd, ad], [
            { text: `אין משולש אחד עם שלושה נתונים. לכן מעבירים מ-$${line[0]}$ ישר מקביל ל-$${line[1]}$, שפוגש את $${line[2]}$ בנקודה $E$. נוצרת מקבילית, ולכן במשולש $${line[0]}E${long === ab ? "B" : "C"}$ הצלעות הן שתי השוקיים וההפרש בין הבסיסים.` },
            { why: "ההפרש בין הבסיסים", latex: `${nameOf(long)}-${nameOf(short)}=${W(long)}-${W(short)}=${this.N(gap)}` },
            { why: `משפט הקוסינוסים במשולש הזה. הזווית ליד $E$ שווה ל-$${nameOf(corner)}$ (זוויות מתאימות)`, latex: `\\cos ${nameOf(corner)}=\\frac{${this.sq(gap)}+${this.sq(x)}-${this.sq(y)}}{2\\cdot ${this.N(gap)}\\cdot ${this.N(x)}}${number(q)}\\ \\Rightarrow\\ ${nameOf(corner)}${this.eqOf(corner, g)}` },
          ]);
        }
        const [S, h] = ["S:ABCD", V("S:ABCD")];
        if (p !== undefined && r !== undefined) for (const [leg, g, t] of [[ad, wholeA, "A"], [bc, B, "B"]] as [Key, Key, string][]) if (V(leg) !== undefined && V(g) !== undefined) {
          const high = V(leg)! * sin(V(g)!);
          const v = ((p + r) * high) / 2;
          add(S, v, [ab, cd, leg, g], [
            ...(near(V(g)!, 90) ? [] : [{ why: `הגובה, במשולש ישר הזווית שליד $${t}$`, latex: `h=${nameOf(leg)}\\cdot\\sin ${nameOf(g)}=${W(leg)}\\cdot\\sin ${W(g)}${this.eqOf(ab, high)}` }]),
            { why: "שטח טרפז", latex: `S_{ABCD}=\\frac{\\left(AB+CD\\right)\\cdot h}{2}=\\frac{\\left(${W(ab)}+${W(cd)}\\right)\\cdot ${this.N(high)}}{2}${this.eqOf(S, v)}` },
          ]);
        }
        if (h !== undefined && p !== undefined && r !== undefined) {
          const high = (2 * h) / (p + r);
          const how: Step = { why: "שטח טרפז: מהשטח ומהבסיסים מוצאים את הגובה $h$", latex: `h=\\frac{2S}{AB+CD}=\\frac{2\\cdot ${this.areaOf(h)}}{${W(ab)}+${W(cd)}}${this.eqOf(ab, high)}` };
          for (const [leg, g, t] of [[ad, wholeA, "A"], [bc, B, "B"]] as [Key, Key, string][]) {
            const angleBy = `h=${nameOf(leg)}\\cdot\\sin ${nameOf(g)}`;
            if (V(leg) === undefined && V(g) !== undefined) add(leg, high / sin(V(g)!), [S, ab, cd, g], [how, { why: `במשולש ישר הזווית שליד $${t}$`, latex: `${angleBy}\\ \\Rightarrow\\ ${nameOf(leg)}=\\frac{${this.N(high)}}{\\sin ${W(g)}}${this.eqOf(leg, high / sin(V(g)!))}` }]);
          }
        }
        // both legs have the same shadow on the long base
        if (shape === "isosceles" && gap > 1e-9 && V(ad) !== undefined && V(wholeA) === undefined) {
          const q = (p! - r!) / 2 / V(ad)!;
          if (Math.abs(q) >= 1) throw new NoWay("אין טרפז עם הצלעות האלה");
          const g = deg(Math.acos(q));
          add(wholeA, g, [ab, cd, ad], [{ why: "מורידים גבהים מ-$C$ ומ-$D$. ההיטל של כל שוק הוא חצי מההפרש בין הבסיסים", latex: `\\cos ${nameOf(wholeA)}=\\frac{${W(ab)}-${W(cd)}}{2\\cdot ${W(ad)}}${number(q)}\\ \\Rightarrow\\ ${nameOf(wholeA)}${this.eqOf(wholeA, g)}` }]);
        }
        if (shape === "isosceles" && gap > 1e-9 && V(ad) === undefined && V(wholeA) !== undefined && Math.abs(cos(V(wholeA)!)) > 1e-9) {
          const l = (p! - r!) / 2 / cos(V(wholeA)!);
          add(ad, l, [ab, cd, wholeA], [{ why: "מורידים גבהים מ-$C$ ומ-$D$. ההיטל של כל שוק הוא חצי מההפרש בין הבסיסים", latex: `AD=\\frac{${W(ab)}-${W(cd)}}{2\\cos ${W(wholeA)}}${this.eqOf(ad, l)}` }]);
        }
      }
    }
    links.sums.forEach(([a, b, whole, why]) => sum(a, b, whole, why));

    // ---------- every triangle ----------
    for (const t of triangles(shape)) {
      const ps = [...t];
      const ang = (i: number) => A(ps[(i + 1) % 3], ps[i], ps[(i + 2) % 3]);
      const opp = (i: number) => side(ps[(i + 1) % 3], ps[(i + 2) % 3]);
      const three = [0, 1, 2];
      const known = three.filter((i) => V(ang(i)) !== undefined);
      if (known.length === 3 && !near(known.reduce((s, i) => s + V(ang(i))!, 0), 180)) throw new NoWay("הזוויות לא מסתדרות: אין צורה כזאת");
      if (known.length === 2) {
        const last = three.find((i) => !known.includes(i))!;
        const v = 180 - V(ang(known[0]))! - V(ang(known[1]))!;
        add(ang(last), v, known.map(ang), [{ why: `סכום הזוויות במשולש $${t}$`, latex: `${nameOf(ang(last))}=180^{\\circ}-${W(ang(known[0]))}-${W(ang(known[1]))}${this.eqOf(ang(last), v)}` }]);
      }
      const sides = three.filter((i) => V(opp(i)) !== undefined);
      if (sides.length === 3) {
        const [x, y, z] = three.map((i) => V(opp(i))!);
        if (x + y <= z || y + z <= x || x + z <= y) throw new NoWay(`אין משולש ${t} עם הצלעות האלה`);
      }
      for (const i of three) {
        const [j, k] = [(i + 1) % 3, (i + 2) % 3];
        const [a, b, c] = [opp(i), opp(j), opp(k)];
        // two sides and the angle between them
        if (V(b) !== undefined && V(c) !== undefined && V(ang(i)) !== undefined) {
          const [y, z, g] = [V(b)!, V(c)!, V(ang(i))!];
          const v = Math.sqrt(y * y + z * z - 2 * y * z * cos(g));
          if (V(a) === undefined) {
            const right = near(g, 90);
            add(a, v, [b, c, ang(i)], [{ why: right ? `משפט פיתגורס במשולש $${t}$` : `משפט הקוסינוסים במשולש $${t}$`, latex: `${nameOf(a)}^2=${this.sq(y)}+${this.sq(z)}${right ? "" : `-2\\cdot ${this.N(y)}\\cdot ${this.N(z)}\\cdot\\cos ${this.D(g)}`}\\ \\Rightarrow\\ ${nameOf(a)}${this.eqOf(a, v)}` }]);
          }
          const S = `S:${t}`;
          const size = (y * z * sin(g)) / 2;
          add(S, size, [b, c, ang(i)], [{ why: `שטח המשולש $${t}$: חצי מכפלת שתי צלעות בסינוס הזווית שביניהן`, latex: `${nameOf(S)}=\\frac{${this.N(y)}\\cdot ${this.N(z)}\\cdot\\sin ${this.D(g)}}{2}${this.eqOf(S, size)}` }]);
        }
        const S = `S:${t}`;
        if (V(S) !== undefined) {
          const why = `שטח המשולש $${t}$: חצי מכפלת שתי צלעות בסינוס הזווית שביניהן`;
          // a side from the area
          for (const [x, y] of [[b, c], [c, b]]) if (V(x) === undefined && V(y) !== undefined && V(ang(i)) !== undefined) {
            const v = (2 * V(S)!) / (V(y)! * sin(V(ang(i))!));
            add(x, v, [S, y, ang(i)], [{ why, latex: `${this.areaOf(V(S)!)}=\\frac{${nameOf(x)}\\cdot ${W(y)}\\cdot\\sin ${W(ang(i))}}{2}\\ \\Rightarrow\\ ${nameOf(x)}=\\frac{2\\cdot ${this.areaOf(V(S)!)}}{${W(y)}\\cdot\\sin ${W(ang(i))}}${this.eqOf(x, v)}` }]);
          }
          // the angle from the area: there are two
          if (V(b) !== undefined && V(c) !== undefined && V(ang(i)) === undefined) {
            const q = (2 * V(S)!) / (V(b)! * V(c)!);
            if (q > 1 + 1e-9) throw new NoWay("השטח גדול מדי: עם הצלעות האלה אין משולש כזה");
            const acute = deg(Math.asin(Math.min(1, q)));
            const line: Step = { why, latex: `${this.areaOf(V(S)!)}=\\frac{${W(b)}\\cdot ${W(c)}\\cdot\\sin ${nameOf(ang(i))}}{2}\\ \\Rightarrow\\ \\sin ${nameOf(ang(i))}=\\frac{2\\cdot ${this.areaOf(V(S)!)}}{${W(b)}\\cdot ${W(c)}}${number(q)}` };
            if (acute > 90 - 1e-6) add(ang(i), 90, [S, b, c], [line, { why: "סינוס 1 מתאים רק לזווית ישרה", latex: `${nameOf(ang(i))}=90^{\\circ}` }]);
            else {
              const v = this.obtuse ? 180 - acute : acute;
              add(ang(i), v, [S, b, c], [line, { why: `יש שתי זוויות עם הסינוס הזה, ${this.D(acute).replace("^{\\circ}", "°")} ו-${this.D(180 - acute).replace("^{\\circ}", "°")}. לוקחים את ה${this.obtuse ? "קהה" : "חדה"}`, latex: `${nameOf(ang(i))}${this.eqOf(ang(i), v)}` }], 180 - v);
            }
          }
        }
        // three sides
        if (sides.length === 3 && V(ang(i)) === undefined) {
          const [x, y, z] = [V(a)!, V(b)!, V(c)!];
          const q = (y * y + z * z - x * x) / (2 * y * z);
          const g = deg(Math.acos(Math.max(-1, Math.min(1, q))));
          add(ang(i), g, [a, b, c], [{ why: `משפט הקוסינוסים במשולש $${t}$`, latex: `\\cos ${nameOf(ang(i))}=\\frac{${this.sq(y)}+${this.sq(z)}-${this.sq(x)}}{2\\cdot ${this.N(y)}\\cdot ${this.N(z)}}${number(q)}\\ \\Rightarrow\\ ${nameOf(ang(i))}${this.eqOf(ang(i), g)}` }]);
        }
        // a side and the angle in front of it
        if (V(a) === undefined || V(ang(i)) === undefined) continue;
        const ratio = V(a)! / sin(V(ang(i))!);
        const R = radius(t, shape);
        add(R, ratio / 2, [a, ang(i)], [{ why: "משפט הסינוסים: צלע חלקי סינוס הזווית שמולה הוא $2R$", latex: `2R=\\frac{${W(a)}}{\\sin ${W(ang(i))}}\\ \\Rightarrow\\ ${nameOf(R)}${this.eqOf(R, ratio / 2)}` }]);
        for (const o of [j, k]) {
          const [s, g] = [opp(o), ang(o)];
          const law = `משפט הסינוסים במשולש $${t}$`;
          if (V(s) === undefined && V(g) !== undefined) {
            const v = ratio * sin(V(g)!);
            const right = near(V(ang(i))!, 90);
            add(s, v, [a, ang(i), g], [{ why: right ? `במשולש ישר זווית $${t}$` : law, latex: right ? `\\sin ${W(g)}=\\frac{${nameOf(s)}}{${nameOf(a)}}\\ \\Rightarrow\\ ${nameOf(s)}=${W(a)}\\cdot\\sin ${W(g)}${this.eqOf(s, v)}` : `\\frac{${nameOf(s)}}{\\sin ${W(g)}}=\\frac{${W(a)}}{\\sin ${W(ang(i))}}\\ \\Rightarrow\\ ${nameOf(s)}=\\frac{${W(a)}\\cdot\\sin ${W(g)}}{\\sin ${W(ang(i))}}${this.eqOf(s, v)}` }]);
          }
          if (V(s) !== undefined && V(g) === undefined) {
            const q = V(s)! / ratio;
            if (q > 1 + 1e-9) throw new NoWay(`אין משולש ${t} כזה: הסינוס יוצא גדול מ-1`);
            const acute = deg(Math.asin(Math.min(1, q)));
            const other = 180 - acute;
            const single = acute > 90 - 1e-6 || V(s)! <= V(a)! * (1 + 1e-9) || V(ang(i))! >= 90 || other + V(ang(i))! >= 180 - 1e-9;
            const line = `\\frac{${W(s)}}{\\sin ${nameOf(g)}}=\\frac{${W(a)}}{\\sin ${W(ang(i))}}\\ \\Rightarrow\\ \\sin ${nameOf(g)}=\\frac{${W(s)}\\cdot\\sin ${W(ang(i))}}{${W(a)}}${number(q)}`;
            if (single) add(g, acute, [a, ang(i), s], [{ why: law, latex: line }, { why: acute > 90 - 1e-6 ? "סינוס 1 מתאים רק לזווית ישרה" : `הזווית חדה, כי היא לא מול הצלע הגדולה: $${nameOf(s)}\\le ${nameOf(a)}$`, latex: `${nameOf(g)}${this.eqOf(g, acute)}` }]);
            else {
              const v = this.obtuse ? other : acute;
              add(g, v, [a, ang(i), s], [{ why: law, latex: line }, { why: `יש שתי זוויות עם הסינוס הזה, ${this.D(acute).replace("^{\\circ}", "°")} ו-${this.D(other).replace("^{\\circ}", "°")}. לוקחים את ה${this.obtuse ? "קהה" : "חדה"}`, latex: `${nameOf(g)}${this.eqOf(g, v)}` }], this.obtuse ? acute : other);
            }
          }
        }
      }
      // the radius and an angle, or the radius and a side
      const R = radius(t, shape);
      if (V(R) !== undefined) for (const i of three) {
        const [s, g] = [opp(i), ang(i)];
        if (V(s) === undefined && V(g) !== undefined) { const v = 2 * V(R)! * sin(V(g)!); add(s, v, [R, g], [{ why: "משפט הסינוסים, עם הרדיוס", latex: `${nameOf(s)}=2R\\sin ${W(g)}=2\\cdot ${W(R)}\\cdot\\sin ${W(g)}${this.eqOf(s, v)}` }]); }
        if (V(s) !== undefined && V(g) === undefined) {
          const q = V(s)! / (2 * V(R)!);
          if (q > 1 + 1e-9) throw new NoWay("הצלע ארוכה מהקוטר, ולכן אין מעגל כזה");
          const acute = deg(Math.asin(Math.min(1, q)));
          const v = this.obtuse ? 180 - acute : acute;
          add(g, v, [R, s], [{ why: "משפט הסינוסים, עם הרדיוס", latex: `\\sin ${nameOf(g)}=\\frac{${W(s)}}{2\\cdot ${W(R)}}${number(q)}` }, { why: `לוקחים את הזווית ה${this.obtuse ? "קהה" : "חדה"}`, latex: `${nameOf(g)}${this.eqOf(g, v)}` }], 180 - v);
        }
      }
    }
    return out;

    function number(q: number) { const n = nice(q, 4); return `${n.exact ? "=" : "\\approx "}${n.latex}`; }
  }

  /** Only the steps that lead to what was asked, in order. */
  way(targets: readonly Key[]): { steps: Step[]; used: Key[] } {
    const need = new Set<Key>();
    const mark = (k: Key) => { if (need.has(k)) return; need.add(k); this.known.get(k)!.from.forEach(mark); };
    targets.forEach(mark);
    const used = [...this.known].filter(([k]) => need.has(k));
    return { steps: used.flatMap(([, f]) => f.steps.map(twoLines)), used: used.map(([k]) => k) };
  }

  // ---------- the picture, and the check ----------

  /** The points, from the sides and the angles that were found. */
  place(): Record<string, P> | null {
    const V = this.v;
    const A = (p: string, q: string, r: string) => V(angle(p, q, r, this.shape));
    const [ab, ac, a1] = [V(side("A", "B")), V(side("A", "C")), A("B", "A", "C")];
    const bySide = (): Record<string, P> | null => {
      // from the angles at A and at B, without the diagonal AC
      const [bc, d, g, h] = [V(side("B", "C")), V(side("A", "D")), A("B", "A", "D"), A("A", "B", "C")];
      if (!quadrilateral(this.shape) || ab === undefined || bc === undefined || d === undefined || g === undefined || h === undefined) return null;
      return { A: [0, 0], B: [ab, 0], C: [ab - bc * cos(h), -bc * sin(h)], D: [d * cos(g), -d * sin(g)] };
    };
    if (ab === undefined || ac === undefined || a1 === undefined) return bySide();
    const up = (l: number, g: number): P => [l * cos(g), -l * sin(g)];
    if (!quadrilateral(this.shape)) {
      const bc = V(side("B", "C"));
      const b = A("A", "B", "C");
      if (bc === undefined || b === undefined) return null;
      const out: Record<string, P> = { B: [0, 0], C: [bc, 0], A: up(ab, b) };
      if (inner(this.shape)) {
        const bd = V(side("B", "D"));
        if (bd === undefined) return null;
        out.D = [bd, 0];
      }
      return out;
    }
    const [ad, a2] = [V(side("A", "D")), A("C", "A", "D")];
    if (ad === undefined || a2 === undefined || a1 + a2 >= 180) return bySide();
    // AB lies at the bottom
    return { A: [0, 0], B: [ab, 0], C: up(ac, a1), D: up(ad, a1 + a2) };
  }
  measure(at: Record<string, P>, k: Key): number {
    const d = (p: string, q: string) => Math.hypot(at[p][0] - at[q][0], at[p][1] - at[q][1]);
    const [kind, s] = k.split(":");
    if (kind === "s") return d(s[0], s[1]);
    if (kind === "a") { const [p, v, q] = s; return deg(Math.acos((d(p, v) ** 2 + d(q, v) ** 2 - d(p, q) ** 2) / (2 * d(p, v) * d(q, v)))); }
    if (kind === "S") return Math.abs([...s].reduce((t, p, i) => { const q = s[(i + 1) % s.length]; return t + at[p][0] * at[q][1] - at[q][0] * at[p][1]; }, 0)) / 2;
    return d(s[0], s[1]) * d(s[1], s[2]) * d(s[0], s[2]) / (4 * this.measure(at, `S:${s}`));
  }
  /** Every given number, and what the shape promises. */
  fits(at: Record<string, P>, givens: readonly Given[]): boolean {
    const m = (k: Key) => this.measure(at, k);
    const eq = (a: number, b: number) => near(a, b, 1e-5);
    const { shape } = this;
    const promise: Record<Shape, () => boolean> = {
      triangle: () => true,
      line: () => at.D[0] > 0 && at.D[0] < at.C[0],
      bisector: () => eq(m("a:BAD"), m("a:CAD")),
      median: () => eq(m("s:BD"), m("s:CD")),
      altitude: () => eq(m("a:ADB"), 90),
      quad: () => true,
      cyclic: () => eq(m("a:ABC") + m("a:ADC"), 180),
      parallelogram: () => eq(m("s:AB"), m("s:CD")) && eq(m("s:BC"), m("s:AD")),
      trapezoid: () => eq(m("a:BAC"), m("a:ACD")),
      isosceles: () => eq(m("a:BAC"), m("a:ACD")) && eq(m("s:BC"), m("s:AD")),
    };
    const convex = !quadrilateral(shape) || (m("a:BAC") + m("a:CAD") < 180 && m("a:ACB") + m("a:ACD") < 180);
    return convex && promise[shape]() && givens.every((g) => eq(m(g.key), g.value)) && [...this.known].every(([k, f]) => eq(m(k), f.v));
  }
}

/** The text of a label: x+2, 3√2. */
const letter = (latex: string) => latex.replace(/\\sqrt\{([^}]*)\}/g, "√$1").replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2").replace(/\\left|\\right|\s|[{}]/g, "");
/** The givens on the picture, and a question mark on what is looked for. */
function draw(shape: Shape, at: Record<string, P>, givens: readonly Given[], targets: readonly Key[], e: Engine, names: ReadonlyMap<Key, string>): Skeleton[] {
  const all = Object.values(at);
  const size = Math.max(...[0, 1].map((i) => Math.max(...all.map((p) => p[i])) - Math.min(...all.map((p) => p[i]))));
  const k = 320 / size;
  const Q = Object.fromEntries(Object.entries(at).map(([n, p]) => [n, [p[0] * k, p[1] * k] as P]));
  const outline = quadrilateral(shape) ? ["A", "B", "C", "D"] : ["A", "B", "C"];
  const middle = centroid(outline.map((n) => Q[n]));
  const out: Skeleton[] = [polygon(outline.map((n) => Q[n]))];
  if (inner(shape)) out.push(seg(Q.A, Q.D));
  if (quadrilateral(shape)) {
    const used = [...givens.map((g) => g.key), ...targets].some((k) => /^(s:BD|[aS]:(ABD|BDA|ADB|CBD|DBC|BDC|BCD|DAB))$/.test(k) && !/^a:(BCD|DAB)$/.test(k)) || e.way(targets).used.includes("s:BD");
    const other = [...givens.map((g) => g.key), ...targets].some((k) => /^(s:AC|[aS]:(ABC|ACD|BAC|CAD|ACB))$/.test(k) && k !== "a:ABC") || e.way(targets).used.includes("s:AC");
    if (used) out.push(seg(Q.B, Q.D));
    if (other || !used) out.push(seg(Q.A, Q.C));
  }
  // the circle, when the exercise is about it
  if (shape === "cyclic" || [...givens.map((g) => g.key), ...targets].includes("R:ABC")) {
    const R = e.measure(Q, "R:ABC");
    const [[ax, ay], [bx, by], [cx, cy]] = [Q.A, Q.B, Q.C];
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const [a2, b2, c2] = [Q.A, Q.B, Q.C].map(([x, y]) => x * x + y * y);
    out.push(circle((a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d, R, { stroke: COLORS.muted, strokeWidth: 1 }));
  }
  for (const n of points(shape)) out.push(vertexLabel(Q[n], n, inner(shape) && n === "D" ? Q.A : middle));
  const plain = (v: number) => { const s = nice(v, 2).text; const u = e.N(1); return u === "1" ? s : s === "1" ? u : `${s}${u}`; };
  const labels = [...givens.map((g) => [g.key, names.has(g.key) ? letter(names.get(g.key)!) + (g.key[0] === "a" ? "°" : "") : g.key[0] === "a" ? `${Number(g.value.toFixed(2))}°` : plain(g.value)] as const), ...targets.filter((t) => t[0] === "s" || t[0] === "a").map((t) => [t, "?"] as const)];
  // bigger arcs for the whole angle, so that they don't fall on the parts
  for (const [key, value] of labels) {
    const s = key.slice(2);
    if (key[0] === "s") {
      const cross = (quadrilateral(shape) && (s === "AC" || s === "BD")) || (inner(shape) && s === "AD");
      const whole = inner(shape) && s === "BC";
      if (whole) { const y = Math.max(Q.B[1], Q.C[1]) + 46; out.push(seg([Q.B[0], y], [Q.C[0], y], { color: COLORS.muted, width: 1 }), text((Q.B[0] + Q.C[0]) / 2, y + 14, value, { size: 18, color: COLORS.prob })); }
      else out.push(sideLabel(Q[s[0]], Q[s[1]], value, cross ? Q.B : middle, value === "?" ? COLORS.result : COLORS.prob));
    } else if (key[0] === "a") {
      const [p, v, q] = [...s].map((n) => Q[n]);
      const wide = s === "BAD" || s === "BCD" ? quadrilateral(shape) : inner(shape) && s === "BAC";
      if (value === "90°") out.push(rightAngle(v, p, q));
      else out.push(...angleMark(v, p, q, { r: wide ? 40 : 24, label: value, color: value === "?" ? COLORS.result : COLORS.sets[1] }));
    }
  }
  if (shape === "altitude" && !givens.some((g) => g.key === "a:ADB" || g.key === "a:ADC")) out.push(rightAngle(Q.D, Q.A, Q.C));
  return out;
}
