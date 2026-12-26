import { nice, readNumber } from "../draw/nice";
import type { P } from "../draw/figures";
import type { Triangle } from "../draw/triangle";
import type { Step } from "../linalg/answers";
import { inner, nameOf, quadrilateral, readData, readKey, side, type Key, type Shape } from "../plane/shape";
import { solvePlane, type Plane, type PlaneAsk } from "../plane/solve";
import { CALCS, calculate, type CalcKind, type Solved as Calculated } from "../proofs/calc";
import { Notes, NoWay } from "../steps/common";
import { lengthOf, sameWay, working, type Way } from "./common";

/** A calculation in a shape by the other laws, or with coordinates. */
const r = String.raw;
const rad = (d: number) => (d * Math.PI) / 180;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(a) + Math.abs(b));
const COSINES = /הקוסינוסים|פיתגורס/;
const SINES = /הסינוסים/;
const spelled = (s: string) => s.replace(/\s/g, "");

export const planeWays = (ask: PlaneAsk, main: Plane): Way[] => (main.numbers ? [] : [...lawWays(ask, main), ...working([() => coordinates(ask, main)])]);

/** The laws used, by the reasons of the steps. */
const laws = (steps: readonly Step[]) => { const all = steps.map((s) => s.why ?? "").join(); return { cosines: COSINES.test(all), sines: SINES.test(all) }; };

function lawWays(ask: PlaneAsk, main: Plane): Way[] {
  const bans: PlaneAsk["without"][] = [
    (k, why) => k[0] === "a" && COSINES.test(why),
    (_, why) => COSINES.test(why),
    (_, why) => SINES.test(why),
  ];
  const ways = working([
    () => quadratic(ask, main),
    ...bans.map((without) => (): Way | null => {
      const p = solvePlane({ ...ask, without });
      if (sameWay(p.steps, main.steps)) return null;
      const [a, b] = [laws(main.steps), laws(p.steps)];
      const extra = b.sines && !a.sines ? "עם משפט הסינוסים" : b.cosines && !a.cosines ? "עם משפט הקוסינוסים" : !b.cosines && a.cosines ? "בלי משפט הקוסינוסים" : !b.sines && a.sines ? "בלי משפט הסינוסים" : "";
      if (!extra) return null;
      const [n, m] = [lengthOf(main.steps), lengthOf(p.steps)];
      const angle = b.sines && !a.sines ? " זווית ממשפט הסינוסים יכולה להיות חדה או קהה, ולכן צריך לבדוק. הקוסינוס קובע אותה לבד." : b.cosines && !a.cosines ? " הקוסינוס קובע לבד אם הזווית חדה או קהה." : "";
      return { title: extra, steps: p.steps, verified: p.verified && spelled(p.answer) === spelled(main.answer), compare: `${n < m ? "כאן הדרך הראשונה קצרה יותר." : n > m ? "כאן הדרך הזאת קצרה יותר." : "כאן שתי הדרכים באותו אורך."}${angle}` };
    }),
  ]);
  const different = ways.filter((w, i) => ways.findIndex((x) => sameWay(x.steps, w.steps) || x.title === w.title) === i);
  return different.sort((x, y) => lengthOf(x.steps) - lengthOf(y.steps)).slice(0, 2);
}

/** Two sides and an angle that isn't between them: the law of cosines is a quadratic equation for the third side. */
function quadratic(ask: PlaneAsk, main: Plane): Way | null {
  if (ask.shape !== "triangle" || !main.at) return null;
  const { givens, unit } = readData(ask.data, ask.shape, readNumber);
  const angle = givens.find((g) => g.key[0] === "a");
  const sides = givens.filter((g) => g.key[0] === "s");
  if (givens.length !== 3 || !angle || sides.length !== 2 || unit) return null;
  const V = angle.key[3];
  const front = sides.find((s) => !s.key.includes(V));
  const beside = sides.find((s) => s.key.includes(V, 2));
  if (!front || !beside) return null;
  const third = ["AB", "AC", "BC"].map((s) => side(s[0], s[1])).find((k) => k !== front.key && k !== beside.key)!;
  const [a, b, c] = [front, beside, { key: third }].map((s) => nameOf(s.key));
  const cos = Math.cos(rad(angle.value));
  const D = front.value ** 2 - beside.value ** 2 * (1 - cos * cos);
  const xs = [beside.value * cos + Math.sqrt(Math.max(0, D)), beside.value * cos - Math.sqrt(Math.max(0, D))];
  const notes = new Notes();
  const N = (v: number) => nice(v).latex;
  const E = (v: number) => `${nice(v).exact ? "=" : r`\approx `}${N(v)}`;
  notes.aside(`משפט הקוסינוסים מול הזווית הנתונה, עם $${c}$ כנעלם`, r`${a}^2=${b}^2+${c}^2-2\cdot ${b}\cdot ${c}\cdot\cos ${N(angle.value)}^{\circ}`);
  notes.aside("מציבים", r`${N(front.value)}^2=${N(beside.value)}^2+${c}^2-2\cdot ${N(beside.value)}\cdot ${c}\cdot\cos ${N(angle.value)}^{\circ}`);
  const [p, q] = [-2 * beside.value * cos, beside.value ** 2 - front.value ** 2];
  const signed = (v: number, tail: string) => (Math.abs(v) < 1e-12 ? "" : `${v < 0 ? "-" : "+"}${N(Math.abs(v)) === "1" && tail ? "" : N(Math.abs(v))}${tail && r`\cdot ${tail}`}`);
  notes.aside("זו משוואה ריבועית", `${c}^2${signed(p, c)}${signed(q, "")}=0`.replace(/([+-])\\cdot /g, "$1"));
  notes.aside("פותרים", xs.map((x, i) => `${c}_{${i + 1}}${E(x)}`).join(r`,\quad `));
  const real = measure(main.at, third);
  if (!xs.some((x) => near(x, real))) return null;
  notes.tell(xs[1] <= 1e-9 ? "אורך הוא חיובי, ולכן מתאים רק הפתרון הראשון." : `שני הפתרונות חיוביים, ולכן יש **שני** משולשים. ממשיכים עם $${c}${E(real)}$.`);
  // from here it's a triangle with three sides
  const rest = solvePlane({ ...ask, data: ["AB", "AC", "BC"].map((s) => `${s}=${measure(main.at!, side(s[0], s[1]))}`).join(", "), target: ask.target.split(/[,;]/).filter((t) => readKey(t, "triangle") !== third).join(",") || "S" });
  const more = ask.target.split(/[,;]/).some((t) => t.trim() && readKey(t, "triangle") !== third);
  if (more) notes.steps.push(...rest.steps.slice(0, -1));
  notes.aside("התשובה", main.answer);
  return {
    title: "משפט הקוסינוסים כמשוואה", steps: notes.steps, verified: near(real ** 2 + p * real + q, 0) && (!more || rest.verified),
    compare: "כאן משפט הסינוסים קצר יותר כשמחפשים זווית. כשמחפשים את הצלע השלישית הדרך הזאת ישירה יותר, והיא מראה מיד כמה משולשים יש.",
  };
}

// ---------- coordinates ----------

type XY = [number, number];
const dist = (a: XY | P, b: XY | P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function measure(at: Record<string, P>, k: Key): number {
  const s = k.slice(2);
  if (k[0] === "s") return dist(at[s[0]], at[s[1]]);
  const [p, v, q] = s;
  return (Math.acos(Math.max(-1, Math.min(1, (dist(at[p], at[v]) ** 2 + dist(at[q], at[v]) ** 2 - dist(at[p], at[q]) ** 2) / (2 * dist(at[p], at[v]) * dist(at[q], at[v]))))) * 180) / Math.PI;
}
interface Option {
  /** The vertex at the origin, and the one on the axis. */
  O: string; X: string;
  needs: Key[];
  /** Writes where the other points are. */
  build: (put: Placer) => void;
}
interface Placer { notes: Notes; m: (k: Key) => number; at: Record<string, XY>; set: (name: string, why: string, how: string, line?: string) => void; N: (v: number) => string; D: (v: number) => string }

function coordinates(ask: PlaneAsk, main: Plane): Way | null {
  const { shape } = ask;
  const at = main.at;
  if (!at) return null;
  const { givens, unit } = readData(ask.data, shape, readNumber);
  const U = (s: string) => (!unit ? s : s === "0" ? s : s === "1" ? unit : `${s}${unit}`);
  const N = (v: number) => U(nice(v).latex);
  const E = (v: number) => `${nice(v).exact ? "=" : r`\approx `}${N(v)}`;
  const D = (v: number) => r`${Number(v.toFixed(2))}^{\circ}`;
  const targets = ask.target.split(/[,;]/).map((s) => s.trim()).filter(Boolean).map((s) => readKey(s, shape)).filter((t) => !givens.some((g) => g.key === t));
  if (targets.some((t) => t[0] === "R" && t !== "R:ABC")) return null;
  const has = (k: Key) => givens.some((g) => g.key === k);
  const angleOf = (v: string, p: string, q: string): Key => readKey(`${p}${v}${q}`, shape);
  const withD = shape !== "triangle" && targets.some((t) => t.slice(2).includes("D"));

  const options: Option[] = [];
  const polar = (O: string, X: string, Q: string): Option => {
    const [l, g] = [side(O, Q), angleOf(O, X, Q)];
    return {
      O, X, needs: [side(O, X), l, g],
      build: ({ set, m }) => set(Q, `מהנקודה $${O}$ הולכים מרחק $${nameOf(l)}$ בזווית של $${D(m(g))}$ מהציר`, r`\left(${N(m(l))}\cos ${D(m(g))},\ ${N(m(l))}\sin ${D(m(g))}\right)`),
    };
  };
  const circles = (O: string, X: string, Q: string): Option => ({
    O, X, needs: [side(O, X), side(O, Q), side(X, Q)],
    build: ({ set, m, at: xy }) => {
      const [w, a, b] = [side(O, X), side(O, Q), side(X, Q)].map(m);
      const sq = (v: number) => (/^[\d.]+$|^[a-z]$/.test(N(v)) ? `${N(v)}^2` : r`\left(${N(v)}\right)^2`);
      const [x, y] = xy[Q];
      const u2 = unit ? `${unit}^2` : "";
      set(Q, `$${Q}$ נמצאת במרחק $${N(a)}$ מ-$${O}$ ובמרחק $${N(b)}$ מ-$${X}$`, "", r`\begin{cases} x^2+y^2=${sq(a)} \\ \left(x-${N(w)}\right)^2+y^2=${sq(b)} \end{cases}`);
      const k = a * a - b * b + w * w;
      set(Q, "מחסרים את המשוואות, ו-$y^2$ מצטמצם", "", r`${2 * w === Math.round(2 * w) ? `${2 * w}${unit}` : r`2\cdot ${N(w)}`}x=${nice(k).latex}${u2}\ \Rightarrow\ x${E(x)}`);
      set(Q, "מציבים במשוואה הראשונה. בוחרים $y$ חיובי", "", r`y=\sqrt{${sq(a)}-${sq(x)}}${E(y)}`);
    },
  });
  const tangents = (O: string, X: string, Q: string): Option => ({
    O, X, needs: [side(O, X), angleOf(O, X, Q), angleOf(X, O, Q)],
    build: ({ set, m, at: xy }) => {
      const [w, g, h] = [m(side(O, X)), m(angleOf(O, X, Q)), m(angleOf(X, O, Q))];
      if (near(g, 90) || near(h, 90)) throw new NoWay("90");
      const slope = (v: number) => nice(v).latex;
      const [s, t] = [Math.tan(rad(g)), -Math.tan(rad(h))];
      set(Q, `הישרים $${O}${Q}$ ו-$${X}${Q}$: השיפוע הוא הטנגנס של הזווית עם הציר`, "", r`y=${slope(s)}\,x,\qquad y=${slope(t)}\left(x-${N(w)}\right)`);
      set(Q, `$${Q}$ היא נקודת החיתוך של הישרים`, "", r`x${E(xy[Q][0])},\qquad y${E(xy[Q][1])}`);
    },
  });
  /** An angle at the origin, and the side in front of it: a circle that meets the axis. */
  const meets = (O: string, X: string, Q: string): Option => ({
    O, X, needs: [side(O, Q), angleOf(O, X, Q), side(X, Q)],
    build: ({ set, m, at: xy }) => {
      const [l, g, b] = [m(side(O, Q)), m(angleOf(O, X, Q)), m(side(X, Q))];
      const [x, y] = xy[Q];
      set(Q, `מהנקודה $${O}$ הולכים מרחק $${O < Q ? O + Q : Q + O}$ בזווית של $${D(g)}$ מהציר`, r`\left(${N(l)}\cos ${D(g)},\ ${N(l)}\sin ${D(g)}\right)`);
      const root = Math.sqrt(Math.max(0, b * b - y * y));
      set(X, `$${X}(t,0)$ על הציר, במרחק $${N(b)}$ מ-$${Q}$`, "", r`\left(t-${N(x)}\right)^2+${/^[\d.]+$/.test(N(y)) ? N(y) : r`\left(${N(y)}\right)`}^2=${N(b)}^2\ \Rightarrow\ t_1${E(x + root)},\quad t_2${E(x - root)}`);
      set(X, x - root > 1e-9 ? "שני הפתרונות חיוביים, ולכן יש שני משולשים. כאן ממשיכים עם" : "$t$ צריך להיות חיובי", "", `${X}${nice(xy[X][0]).exact ? "=" : "\\approx "}\\left(${N(xy[X][0])},\\ 0\\right)`);
    },
  });

  if (!quadrilateral(shape)) {
    const bases: [string, string, string][] = shape === "triangle" ? [["A", "B", "C"], ["A", "C", "B"], ["B", "C", "A"], ["B", "A", "C"], ["C", "A", "B"], ["C", "B", "A"]] : [["B", "C", "A"], ["C", "B", "A"]];
    for (const [O, X, Q] of bases) for (const make of [polar, circles, tangents, ...(shape === "triangle" ? [meets] : [])]) {
      const o = make(O, X, Q);
      options.push(!withD ? o : {
        ...o, needs: [...o.needs, ...(shape === "median" || shape === "altitude" ? [] : [side(O, "D")])],
        build: (put) => {
          o.build(put);
          const { set, m, at: xy } = put;
          if (shape === "median") set("D", "$D$ היא אמצע $BC$", r`\left(\frac{${N(m("s:BC"))}}{2},\ 0\right)`);
          else if (shape === "altitude") set("D", "$D$ על הציר, בדיוק מתחת ל-$A$", r`\left(${N(xy.D[0])},\ 0\right)`);
          else set("D", `$D$ על הציר, במרחק $${nameOf(side(O, "D"))}$ מ-$${O}$`, r`\left(${N(xy.D[0])},\ 0\right)`);
        },
      });
    }
  } else {
    // AB on the axis
    const viaA = polar("A", "B", "C");
    const viaB: Option = {
      O: "A", X: "B", needs: ["s:AB", "s:BC", "a:ABC"],
      build: ({ set, m }) => set("C", `מהנקודה $B$ הולכים מרחק $BC$ בזווית של $${D(m("a:ABC"))}$ לכיוון $A$`, r`\left(${N(m("s:AB"))}-${N(m("s:BC"))}\cos ${D(m("a:ABC"))},\ ${N(m("s:BC"))}\sin ${D(m("a:ABC"))}\right)`),
    };
    for (const c of [viaA, viaB]) {
      if (!withD) { options.push(c); continue; }
      if (shape === "parallelogram") options.push({ ...c, build: (put) => { c.build(put); put.set("D", "במקבילית $\\overrightarrow{AD}=\\overrightarrow{BC}$", r`\left(${N(put.at.C[0])}-${N(put.at.B[0])},\ ${N(put.at.C[1])}\right)`); } });
      const d = polar("A", "B", "D");
      options.push({ ...c, needs: [...new Set([...c.needs, ...d.needs])], build: (put) => { c.build(put); d.build(put); } });
    }
  }

  // the option with the least to find before it
  const tries = options.flatMap((o) => {
    const missing = o.needs.filter((k) => !has(k));
    if (missing.some((k) => targets.includes(k))) return [];
    try {
      const before = missing.length ? solvePlane({ ...ask, target: missing.map((k) => k.slice(2)).join(", ") }) : null;
      if (before && (!before.at || targets.some((t) => before.used.includes(t)) || Object.keys(at).some((n) => !near(dist(before.at![n], before.at!.A), dist(at[n], at.A))))) return [];
      return [{ o, before, cost: before ? lengthOf(before.steps) : 0 }];
    } catch { return []; }
  }).sort((x, y) => x.cost - y.cost);

  for (const { o, before } of tries) {
    try { return write(o, before); } catch { /* the next one */ }
  }
  return null;

  function write({ O, X, build }: Option, before: Plane | null): Way {
    const notes = new Notes();
    if (before) {
      notes.tell("קודם מוצאים את מה שצריך כדי למקם את הנקודות.");
      notes.steps.push(...before.steps.slice(0, -1));
    }
    // the measured points, turned so that O is the origin and X is on the axis
    const w = dist(at![O], at![X]);
    const [ux, uy] = [(at![X][0] - at![O][0]) / w, (at![X][1] - at![O][1]) / w];
    const xy: Record<string, XY> = Object.fromEntries(Object.entries(at!).map(([n, p]) => { const [x, y] = [p[0] - at![O][0], p[1] - at![O][1]]; return [n, [x * ux + y * uy, Math.abs(x * uy - y * ux)]]; }));
    const m = (k: Key) => measure(at!, k);
    const P = (n: string) => r`\left(${N(xy[n][0])},\ ${N(xy[n][1])}\right)`;
    const known = has(side(O, X)) || before?.used.includes(side(O, X));
    notes.aside(`שמים את $${O}$ בראשית ואת $${X}$ על ציר $x$`, known ? r`${O}=(0,\ 0),\qquad ${X}=\left(${N(w)},\ 0\right)` : r`${O}=(0,\ 0),\qquad ${X}=(t,\ 0)`);
    const set: Placer["set"] = (name, why, how, line) => {
      if (line !== undefined) return notes.aside(why, line);
      const same = spelled(how) === spelled(P(name));
      notes.aside(why, `${name}=${how}${same ? "" : `${nice(xy[name][0]).exact && nice(xy[name][1]).exact ? "=" : r`\approx `}${P(name)}`}`);
    };
    build({ notes, m, at: xy, set, N, D });

    const gap = (a: number, b: number) => { const s = N(b); return !b ? N(a) : `${N(a)}${b < 0 ? "+" : "-"}${b < 0 ? N(-b) : s}`; };
    const sq = (a: number, b: number) => {
      if (Math.abs(a - b) < 1e-12) return "0^2";
      const one = !b ? N(Math.abs(a)) : !a ? N(Math.abs(b)) : "";
      return /^[\d.]+$|^[a-z]$/.test(one) ? `${one}^2` : r`\left(${one || gap(a, b)}\right)^2`;
    };
    const found: number[] = [];
    const area = (t: string): number => {
      const [p, q, s] = [...t].map((n) => xy[n]);
      const base = [...t].filter((n) => Math.abs(xy[n][1]) < 1e-9);
      const u2 = unit ? `${unit}^2` : "";
      const v = Math.abs((q[0] - p[0]) * (s[1] - p[1]) - (s[0] - p[0]) * (q[1] - p[1])) / 2;
      const E2 = `${nice(v).exact ? "=" : r`\approx `}${nice(v).latex}${u2}`;
      if (base.length > 1) {
        const top = [...t].find((n) => !base.includes(n))!;
        const b = Math.abs(xy[base[0]][0] - xy[base[1]][0]);
        notes.aside(`הבסיס על הציר, והגובה הוא שיעור ה-$y$ של $${top}$`, r`S_{${t}}=\frac{${N(b)}\cdot ${N(xy[top][1])}}{2}${E2}`);
      } else {
        const [a, b] = [...t].filter((n) => n !== O);
        if (!t.includes(O)) throw new NoWay("area");
        notes.aside("שטח משולש שקודקוד אחד שלו בראשית", r`S_{${t}}=\frac{1}{2}\left|x_{${a}}y_{${b}}-x_{${b}}y_{${a}}\right|=\frac{1}{2}\left|${N(xy[a][0])}\cdot ${N(xy[b][1])}-${wrap(N(xy[b][0]))}\cdot ${N(xy[a][1])}\right|${E2}`);
      }
      return v;
    };
    for (const t of targets) {
      const s = t.slice(2);
      if (t[0] === "s") {
        const [p, q] = [xy[s[0]], xy[s[1]]];
        const v = dist(p, q);
        const flat = Math.abs(p[1]) < 1e-9 && Math.abs(q[1]) < 1e-9;
        notes.aside(flat ? "שתי הנקודות על הציר" : "מרחק בין שתי נקודות", flat ? `${s}${Math.min(p[0], q[0]) > 1e-9 ? `=${gap(Math.max(p[0], q[0]), Math.min(p[0], q[0]))}` : ""}${E(v)}` : r`${s}=\sqrt{${sq(p[0], q[0])}+${sq(p[1], q[1])}}${E(v)}`);
        found.push(v);
      } else if (t[0] === "a") {
        const [p, v, q] = s;
        const vec = (n: string): XY => [xy[n][0] - xy[v][0], xy[n][1] - xy[v][1]];
        const [a, b] = [vec(p), vec(q)];
        const dot = a[0] * b[0] + a[1] * b[1];
        const c = dot / (Math.hypot(...a) * Math.hypot(...b));
        const g = (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
        const show = (x: XY) => r`\left(${N(x[0])},\ ${N(x[1])}\right)`;
        notes.aside(`הווקטורים מ-$${v}$`, r`\overrightarrow{${v}${p}}=${show(a)},\qquad \overrightarrow{${v}${q}}=${show(b)}`);
        const u2 = unit ? `${unit}^2` : "";
        notes.aside("הזווית לפי המכפלה הסקלרית", r`\begin{aligned}&\cos ${nameOf(t)}=\frac{\overrightarrow{${v}${p}}\cdot\overrightarrow{${v}${q}}}{\left|\overrightarrow{${v}${p}}\right|\left|\overrightarrow{${v}${q}}\right|}=\frac{${nice(dot).latex}${u2}}{${N(Math.hypot(...a))}\cdot ${N(Math.hypot(...b))}}${nice(c, 4).exact ? "=" : r`\approx `}${nice(c, 4).latex}\\[4pt] &${nameOf(t)}${Math.abs(g - Number(g.toFixed(2))) < 1e-7 ? "=" : r`\approx `}${D(g)}\end{aligned}`);
        found.push(g);
      } else if (t[0] === "S") {
        if (s === "ABCD") {
          const [x, y] = [area("ABC"), area("ACD")];
          notes.aside("השטח כולו הוא סכום השטחים", `S_{ABCD}=S_{ABC}+S_{ACD}${nice(x + y).exact ? "=" : r`\approx `}${nice(x + y).latex}${unit ? `${unit}^2` : ""}`);
          found.push(x + y);
        } else found.push(area(s));
      } else {
        // the centre is above the middle of the side on the axis, at the same distance from the third vertex
        const third = ["A", "B", "C"].find((n) => n !== O && n !== X)!;
        const [x, y] = xy[third];
        const h = w / 2;
        const k = (x * x + y * y - 2 * h * x) / (2 * y);
        const R = Math.hypot(h, k);
        notes.aside(`מרכז המעגל $M$ נמצא על האנך האמצעי ל-$${O}${X}$, ומרחקו מ-$${O}$ ומ-$${third}$ שווה`, r`M=\left(${N(h)},\ k\right),\qquad ${sq(h, 0)}+k^2=${sq(x, h)}+\left(${N(y)}-k\right)^2\ \Rightarrow\ k${E(k)}`);
        notes.aside("הרדיוס", r`R=\sqrt{${sq(h, 0)}+${sq(k, 0)}}${E(R)}`);
        found.push(R);
      }
    }
    notes.aside("התשובה", main.answer);
    const [a, b] = [lengthOf(main.steps), lengthOf(notes.steps)];
    const verified = targets.every((t, i) => near(found[i], t[0] === "s" || t[0] === "a" ? m(t) : value(main, t)));
    return {
      title: "עם מערכת צירים", steps: notes.steps, verified,
      compare: a > b ? "כאן הצירים קצרים יותר: אחרי שממקמים את הנקודות נשאר רק מרחק." : inner(shape as Shape) && withD
        ? "כאן הדרך הראשונה קצרה יותר. הצירים טובים כשיש נקודה באמצע הצורה: אחרי שיודעים את שיעורי הנקודות אפשר לחשב כל אורך וכל זווית."
        : "כאן הדרך הראשונה קצרה יותר. בצירים לא צריך לבחור משפט, אבל יש יותר חישובים.",
    };
  }
}
const wrap = (s: string) => (s.startsWith("-") ? r`\left(${s}\right)` : s);
/** An area or a radius from the points. */
function value(main: Plane, t: Key): number {
  const at = main.at!;
  const area = (s: string) => { const [p, q, u] = [...s].map((n) => at[n]); return Math.abs((q[0] - p[0]) * (u[1] - p[1]) - (u[0] - p[0]) * (q[1] - p[1])) / 2; };
  if (t[0] === "S") return t === "S:ABCD" ? area("ABC") + area("ACD") : area(t.slice(2));
  return (dist(at.A, at.B) * dist(at.B, at.C) * dist(at.A, at.C)) / (4 * area("ABC"));
}

// ---------- the triangle solver, and calculations by a theorem ----------

/** The triangle solver writes a, b, c and Greek letters. */
export function triangleWays(given: Partial<Triangle>, steps: readonly Step[], second: boolean): Way[] {
  const NAMES = { a: "BC", b: "AC", c: "AB", A: "BAC", B: "ABC", C: "ACB" } as const;
  const parts = Object.keys(NAMES) as (keyof Triangle)[];
  const data = parts.filter((p) => given[p] !== undefined).map((p) => `${NAMES[p]}=${given[p]}`).join(", ");
  const target = parts.filter((p) => given[p] === undefined).map((p) => NAMES[p]).join(", ");
  try {
    const ask: PlaneAsk = { shape: "triangle", data, target, obtuse: second };
    const main = solvePlane(ask);
    const back = (s: string | undefined) => s && s
      .replace(/\\sphericalangle (BAC|ABC|ACB)/g, (_, x: string) => ({ BAC: r`\alpha`, ABC: r`\beta`, ACB: r`\gamma` })[x]!)
      .replace(/(?<!\\overrightarrow\{)(?<![A-Z])(AB|AC|BC)(?![A-Z])/g, (x) => ({ BC: "a", AC: "b", AB: "c" })[x]!);
    return planeWays(ask, main).map((w) => ({ ...w, steps: w.steps.map((s) => ({ ...s, ...(s.why ? { why: back(s.why) } : {}), ...(s.text ? { text: back(s.text) } : {}), ...(s.latex ? { latex: back(s.latex) } : {}) })) })).filter((w) => !sameWay(w.steps, steps));
  } catch {
    return [];
  }
}

/** Where a theorem's figure is one that the plane solver knows: the letters there, for the letters here. */
const AS_PLANE: Partial<Record<CalcKind, { shape: Shape; to: Record<string, string>; more: string }>> = {
  bisector: { shape: "bisector", to: { A: "A", B: "B", C: "C", D: "D" }, more: "" },
  altitude: { shape: "altitude", to: { C: "A", A: "B", B: "C", D: "D" }, more: "BAC=90" },
  hypotenuse: { shape: "median", to: { C: "A", A: "B", B: "C", D: "D" }, more: "BAC=90" },
};
export function calcWays(id: CalcKind, data: string, target: string, main: Calculated): Way[] {
  const calc = CALCS.find((c) => c.id === id)!;
  const said = (steps: readonly Step[]) => new Set(steps.map((s) => s.why ?? ""));
  const mine = said(main.steps);
  const theorem = (i: number) => /[*^]/.test(calc.relations[i].zero);
  const used = calc.relations.flatMap((x, i) => (theorem(i) && mine.has(x.why) ? [i] : []));
  const relations = working(used.map((i) => () => {
    const other = calculate(id, data, target, [i]);
    if (sameWay(other.steps, main.steps) || spelled(other.answer) !== spelled(main.answer)) return null;
    const fresh = calc.relations.map((x) => x.why).find((why) => why !== "חיבור קטעים" && !mine.has(why) && said(other.steps).has(why)) ;
    if (!fresh) return null;
    const [a, b] = [lengthOf(main.steps), lengthOf(other.steps)];
    return { title: `לפי ${fresh}`, steps: other.steps, verified: other.verified, compare: a < b ? "כאן הדרך הראשונה קצרה יותר. שתי הדרכים משתמשות באותו ציור ובמשפטים אחרים." : a > b ? "כאן הדרך הזאת קצרה יותר." : "כאן שתי הדרכים באותו אורך. כדאי לבחור במשפט שבו הנעלם מופיע פעם אחת." };
  })).sort((x, y) => lengthOf(x.steps) - lengthOf(y.steps)).slice(0, 1);

  const as = AS_PLANE[id];
  if (!as) return relations;
  const from = Object.fromEntries(Object.entries(as.to).map(([a, b]) => [b, a]));
  const go = (s: string) => [...s].map((c) => as.to[c] ?? c).join("");
  const nameHere = (s: string) => { const t = [...s].map((c) => from[c]).join(""); return s.length !== 2 ? t : calc.names.find((n) => n === t || n === [...t].reverse().join("")) ?? t; };
  const back = (s: string | undefined) => s && s.replace(/(?<![a-zA-Z\\])[A-D]{1,4}(?![a-zA-Z])/g, nameHere);
  const parts = data.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((x) => x.split("="));
  if (parts.some((p) => p.length !== 2 || /[x:]/.test(p.join("")))) return relations;
  const ask: PlaneAsk = { shape: as.shape, data: [...parts.map(([n, v]) => `${go(n.trim())}=${v}`), ...(as.more ? [as.more] : [])].join(", "), target: target.split(/[,;]/).map((t) => go(t.trim())).join(", "), obtuse: false };
  const rename = (steps: readonly Step[]) => steps.map((s) => ({ ...s, ...(s.why ? { why: back(s.why) } : {}), ...(s.text ? { text: back(s.text) } : {}), ...(s.latex ? { latex: back(s.latex) } : {}) }));
  const exact = (s: string) => spelled(s).replace(/\\approx[\d.]+[a-z]?|\\quad/g, "").replace(/\\,|,\\/g, ",");
  // the two tools must agree
  const solve = () => { const p = solvePlane(ask); return exact(back(p.answer)!) === exact(main.answer) ? p : null; };
  return [...relations, ...working([
    () => {
      const plane = id === "bisector" ? solve() : null;
      if (!plane || !laws(plane.steps).cosines) return null;
      return {
        title: "לפי משפט הקוסינוסים", steps: rename(plane.steps), verified: plane.verified,
        compare: lengthOf(plane.steps) < lengthOf(main.steps) ? "כאן הדרך הזאת קצרה יותר." : "כאן הדרך הראשונה נוחה יותר: היא מדויקת ולא צריך בה זוויות. הדרך הזאת מתאימה גם כשאין משפט מוכן.",
      };
    },
    () => { const plane = solve(); const axes = plane && coordinates(ask, plane); return axes && { ...axes, steps: rename(axes.steps) }; },
  ])];
}
