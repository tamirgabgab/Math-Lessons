import { angleMark, centroid, polygon, rightAngle, seg, sideLabel, vertexLabel, type P } from "../draw/figures";
import { nice, readNumber } from "../draw/nice";
import { circle, COLORS, text, type Skeleton } from "../probability/shapes";
import { Notes, NoWay, type Solved } from "../steps/common";
import type { Step } from "../linalg/answers";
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
  const { givens, unit } = readData(ask.data, shape, readNumber);
  const targets = ask.target.split(/[,;]/).map((s) => s.trim()).filter(Boolean).map((s) => readKey(s, shape));
  if (!targets.length) throw new NoWay("צריך לכתוב מה מחפשים, למשל AD או ACB");
  const fresh = targets.filter((t) => !givens.some((g) => g.key === t));
  if (!fresh.length) throw new NoWay("מה שמחפשים כבר נתון");
  const attempt = (obtuse: boolean) => {
    try {
      const e = new Engine(shape, givens, unit, obtuse, ask.sinesOnly, ask.without);
      e.run(fresh);
      const at = e.place();
      return { e, at, ok: at !== null && e.fits(at, givens), error: null };
    } catch (error) {
      if (!(error instanceof NoWay)) throw error;
      return { e: null, at: null, ok: false, error };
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
  const what = fresh.map((t) => (t[0] === "S" ? `השטח $${nameOf(t)}$` : t[0] === "R" ? "רדיוס המעגל החוסם $R$" : `$${nameOf(t)}$`)).join(" ואת ");
  const intro: Record<Shape, string> = {
    triangle: "במשולש $ABC$", line: "במשולש $ABC$ הנקודה $D$ נמצאת על הצלע $BC$", bisector: "במשולש $ABC$ הקטע $AD$ חוצה את הזווית $A$ ($D$ על $BC$)", median: "במשולש $ABC$ הקטע $AD$ הוא תיכון לצלע $BC$", altitude: "במשולש $ABC$ הקטע $AD$ הוא גובה לצלע $BC$",
    quad: "במרובע $ABCD$ העבירו את האלכסון $AC$", cyclic: "המרובע $ABCD$ חסום במעגל", parallelogram: "במקבילית $ABCD$ העבירו את האלכסון $AC$", trapezoid: "בטרפז $ABCD$ ($AB\\parallel CD$) העבירו את האלכסון $AC$", isosceles: "בטרפז שווה שוקיים $ABCD$ ($AB\\parallel CD$, $AD=BC$) העבירו את האלכסון $AC$",
  };
  const question = `${intro[shape]}.\nנתון: ${givens.map((g) => `$${nameOf(g.key)}=${L(g.key, g.value)}$`).join(", ")}.\nמצא את ${what}.`;
  const notes = new Notes();
  if (two) notes.tell(`לנתונים האלה מתאימות **שתי** צורות: עם זווית חדה ועם זווית קהה. כאן פותרים את המקרה ה${ask.obtuse ? "קהה" : "חד"}, ואת השני אפשר לבחור בכלי.`);
  const way = e.way(fresh);
  notes.steps.push(...way.steps);
  const answer = fresh.map((t) => `${nameOf(t)}${e.eq(t)}`).join(",\\quad ");
  notes.aside("התשובה", answer);
  const measured = at ? fresh.every((t) => near(e.measure(at, t), e.known.get(t)!.v, 1e-5)) : false;
  return {
    question, steps: notes.steps, answer, two, at, used: way.used,
    verified: best.ok && measured,
    note: fresh.some((t) => !e.exact(t)) ? "המספרים מעוגלים בתצוגה בלבד. החישוב נמשך עם הערך המלא." : undefined,
    sketch: at ? draw(shape, at, givens, fresh, e) : [],
  };
}

/** The law on one line and the result under it: together they are too wide for the panel. */
function twoLines(step: Step): Step {
  const [law, ...result] = step.latex?.split("\\ \\Rightarrow\\ ") ?? [];
  return result.length ? { ...step, latex: `\\begin{aligned}&${law}\\\\[4pt] &${result.join("\\ \\Rightarrow\\ ")}\\end{aligned}` } : step;
}

class Engine {
  known = new Map<Key, Fact>();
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
  eq = (k: Key) => this.eqOf(k, this.known.get(k)!.v);
  private v = (k: Key) => this.known.get(k)?.v;

  // ---------- finding ----------

  run(targets: readonly Key[]) {
    for (let round = 0; round < 24; round++) {
      const done = targets.every((t) => this.known.has(t)) && this.place() !== null;
      if (done) return;
      const all = this.candidates().filter((c) => !this.without?.(c.key, c.steps.map((s) => s.why ?? "").join()) && (!this.sinesOnly || !c.steps.some((s) => /קוסינוס/.test(`${s.why ?? ""}${s.text ?? ""}`))));
      const sure = all.filter((c) => c.other === undefined);
      const doubtful = all.filter((c) => c.other !== undefined);
      const next = sure.length ? sure : doubtful.slice(0, 1);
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
    if (inner(shape)) {
      sum(A("A", "D", "B"), A("A", "D", "C"), 180, "זוויות צמודות");
      if (shape === "bisector") {
        equal(A("B", "A", "D"), A("C", "A", "D"), "חוצה זווית מחלק אותה לשתי זוויות שוות");
        const [whole, half] = [A("B", "A", "C"), A("B", "A", "D")];
        if (V(whole) !== undefined) add(half, V(whole)! / 2, [whole], [{ why: "חוצה זווית", latex: `${nameOf(half)}=\\frac{${W(whole)}}{2}${this.eqOf(half, V(whole)! / 2)}` }]);
        if (V(half) !== undefined) add(whole, V(half)! * 2, [half], [{ why: "חוצה זווית", latex: `${nameOf(whole)}=2\\cdot ${W(half)}${this.eqOf(whole, V(half)! * 2)}` }]);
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
        const [bd, dc, bc, ab, ac, ad] = [side("B", "D"), side("C", "D"), side("B", "C"), side("A", "B"), side("A", "C"), side("A", "D")];
        equal(bd, dc, "$D$ היא אמצע $BC$");
        if (V(bc) !== undefined) add(bd, V(bc)! / 2, [bc], [{ why: "$D$ היא אמצע $BC$", latex: `BD=DC=\\frac{${W(bc)}}{2}${this.eqOf(bd, V(bc)! / 2)}` }]);
        if (V(bd) !== undefined) add(bc, V(bd)! * 2, [bd], [{ why: "$D$ היא אמצע $BC$", latex: `BC=2\\cdot ${W(bd)}${this.eqOf(bc, V(bd)! * 2)}` }]);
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
      sum(A("B", "A", "D"), A("C", "A", "D"), A("B", "A", "C"), "הזווית כולה היא סכום החלקים");
      sum(side("B", "D"), side("C", "D"), side("B", "C"), "הצלע כולה היא סכום החלקים");
    }
    if (quadrilateral(shape)) {
      const [ab, bc, cd, ad, ac] = [side("A", "B"), side("B", "C"), side("C", "D"), side("A", "D"), side("A", "C")];
      const [B, Dd, wholeA, wholeC] = [A("A", "B", "C"), A("A", "D", "C"), A("B", "A", "D"), A("B", "C", "D")];
      const [bac, cad, acb, acd] = [A("B", "A", "C"), A("C", "A", "D"), A("A", "C", "B"), A("A", "C", "D")];
      if (shape === "cyclic" || shape === "isosceles") {
        const why = shape === "cyclic" ? "במרובע חסום סכום זוויות נגדיות הוא $180^{\\circ}$" : "בטרפז שווה שוקיים סכום זוויות נגדיות הוא $180^{\\circ}$";
        sum(B, Dd, 180, why);
        sum(wholeA, wholeC, 180, why);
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
        equal(ab, cd, "במקבילית הצלעות הנגדיות שוות");
        equal(bc, ad, "במקבילית הצלעות הנגדיות שוות");
        equal(B, Dd, "במקבילית הזוויות הנגדיות שוות");
        equal(bac, acd, "זוויות מתחלפות בין מקבילים");
        equal(acb, cad, "זוויות מתחלפות בין מקבילים");
        sum(B, wholeA, 180, "זוויות סמוכות במקבילית משלימות ל-$180^{\\circ}$");
      }
      if (shape === "trapezoid" || shape === "isosceles") {
        equal(bac, acd, "זוויות מתחלפות בין המקבילים $AB$ ו-$CD$");
        sum(wholeA, Dd, 180, "זוויות חד־צדדיות בין המקבילים משלימות ל-$180^{\\circ}$");
        sum(B, wholeC, 180, "זוויות חד־צדדיות בין המקבילים משלימות ל-$180^{\\circ}$");
      }
      if (shape === "isosceles") {
        equal(bc, ad, "השוקיים שוות");
        equal(wholeA, B, "זוויות הבסיס שוות");
      }
      sum(bac, cad, wholeA, "הזווית כולה היא סכום החלקים");
      sum(acb, acd, wholeC, "הזווית כולה היא סכום החלקים");
    }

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
          const area = (y * z * sin(g)) / 2;
          add(S, area, [b, c, ang(i)], [{ why: `שטח המשולש $${t}$: חצי מכפלת שתי צלעות בסינוס הזווית שביניהן`, latex: `${nameOf(S)}=\\frac{${this.N(y)}\\cdot ${this.N(z)}\\cdot\\sin ${this.D(g)}}{2}${this.eqOf(S, area)}` }]);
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
    const [s1, s2] = ["S:ABC", "S:ACD"].map(V);
    if (quadrilateral(shape) && s1 !== undefined && s2 !== undefined) add("S:ABCD", s1 + s2, ["S:ABC", "S:ACD"], [{ why: "שטח המרובע הוא סכום שטחי המשולשים", latex: `S_{ABCD}=S_{ABC}+S_{ACD}${this.eqOf("S:ABCD", s1 + s2)}` }]);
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
    if (ab === undefined || ac === undefined || a1 === undefined) return null;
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
    if (ad === undefined || a2 === undefined || a1 + a2 >= 180) return null;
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

/** The givens on the picture, and a question mark on what is looked for. */
function draw(shape: Shape, at: Record<string, P>, givens: readonly Given[], targets: readonly Key[], e: Engine): Skeleton[] {
  const all = Object.values(at);
  const size = Math.max(...[0, 1].map((i) => Math.max(...all.map((p) => p[i])) - Math.min(...all.map((p) => p[i]))));
  const k = 320 / size;
  const Q = Object.fromEntries(Object.entries(at).map(([n, p]) => [n, [p[0] * k, p[1] * k] as P]));
  const outline = quadrilateral(shape) ? ["A", "B", "C", "D"] : ["A", "B", "C"];
  const middle = centroid(outline.map((n) => Q[n]));
  const out: Skeleton[] = [polygon(outline.map((n) => Q[n]))];
  if (inner(shape)) out.push(seg(Q.A, Q.D));
  if (quadrilateral(shape)) out.push(seg(Q.A, Q.C));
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
  const labels = [...givens.map((g) => [g.key, g.key[0] === "a" ? `${Number(g.value.toFixed(2))}°` : plain(g.value)] as const), ...targets.filter((t) => t[0] === "s" || t[0] === "a").map((t) => [t, "?"] as const)];
  // bigger arcs for the whole angle, so that they don't fall on the parts
  for (const [key, value] of labels) {
    const s = key.slice(2);
    if (key[0] === "s") {
      const cross = (quadrilateral(shape) && s === "AC") || (inner(shape) && s === "AD");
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
