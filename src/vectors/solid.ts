import { add, letters as readLetters, mult, point, seg, sub, vertexLabel, type P } from "../draw/figures";
import { buildSolid, SOLIDS } from "../draw/solids";
import { gcd, fraction, Notes, NoWay } from "../steps/common";
import { arrow, chain, combo, degreesTex, eq, minus, parallel, paren, plus, root, solveLinear, times, under, W, zero, type Answer, type V3 } from "./common";

/** Vectors in a solid, by three vectors u, v, w that start at the vertex A. */

const r = String.raw;
export type Kind = "box" | "prism" | "pyramid" | "tetrahedron";
export interface Setup {
  kind: Kind;
  letters: string;
  /** |u|, |v|, |w| */
  lengths: V3;
  /** The angles (u, v), (u, w), (v, w) in degrees. */
  angles: V3;
  /** M on the segment SB, with SM:MB = k:l. Three letters are the meeting point of the medians. */
  points: { name: string; on: string; k: number; l: number }[];
}
/** The vertices by u, v, w, and the path to each one along the edges. */
const VERTICES: Record<Kind, { c: V3; path?: string[] }[]> = {
  box: [{ c: [0, 0, 0] }, { c: [1, 0, 0] }, { c: [1, 1, 0], path: ["01", "12"] }, { c: [0, 1, 0] }, { c: [0, 0, 1] }, { c: [1, 0, 1], path: ["01", "15"] }, { c: [1, 1, 1], path: ["01", "12", "26"] }, { c: [0, 1, 1], path: ["03", "37"] }],
  prism: [{ c: [0, 0, 0] }, { c: [1, 0, 0] }, { c: [0, 1, 0] }, { c: [0, 0, 1] }, { c: [1, 0, 1], path: ["01", "14"] }, { c: [0, 1, 1], path: ["02", "25"] }],
  pyramid: [{ c: [0, 0, 0] }, { c: [1, 0, 0] }, { c: [1, 1, 0], path: ["01", "12"] }, { c: [0, 1, 0] }, { c: [0, 0, 1] }],
  tetrahedron: [{ c: [0, 0, 0] }, { c: [1, 0, 0] }, { c: [0, 1, 0] }, { c: [0, 0, 1] }],
};
/** What u, v and w are in each solid. */
export const BASE: Record<Kind, readonly [number, number, number]> = { box: [1, 3, 4], prism: [1, 2, 3], pyramid: [1, 3, 4], tetrahedron: [1, 2, 3] };
/** The angles that the solid itself decides. */
export const FIXED: Record<Kind, readonly (number | null)[]> = { box: [90, 90, 90], prism: [null, 90, 90], pyramid: [null, null, null], tetrahedron: [null, null, null] };
export const namesOf = (kind: Kind, letters: string) => readLetters(letters, SOLIDS.find((s) => s.kind === kind)!.letters);

const NAMES = [under("u"), under("v"), under("w")];
const PAIRS = [[0, 1], [0, 2], [1, 2]] as const;
const byUvw = (c: V3) => combo(c.map((k, i) => [k, NAMES[i]] as const));
const isSum = (c: V3) => c.filter((k) => !zero(k)).length > 1 || c.some((k) => k < 0);
const wrap = (c: V3) => (isSum(c) ? r`\left(${byUvw(c)}\right)` : byUvw(c));

const PATH = "#e8590c";
export interface Place { name: string; c: V3 }

export class Solid {
  readonly names: string[];
  readonly places = new Map<string, V3>();
  private readonly how = new Map<string, () => void>();
  private readonly shown = new Set<string>();
  readonly notes = new Notes();
  /** u·v, u·w, v·w */
  readonly dots: V3;
  constructor(readonly setup: Setup) {
    this.names = namesOf(setup.kind, setup.letters);
    const A = this.names[0];
    VERTICES[setup.kind].forEach(({ c, path }, i) => {
      const name = this.names[i];
      this.places.set(name, c);
      // a whole edge says what its vector is, and needs no path
      if (path) this.how.set(name, () => this.notes.say("מסלול על המקצועות", `${arrow(A + name)}=${path.map(([a, b]) => arrow(this.names[+a] + this.names[+b])).join("+")}=${byUvw(c)}`));
    });
    if (setup.lengths.some((x) => !(x > 0))) throw new NoWay("האורכים של $\\underline{u}$, $\\underline{v}$ ו-$\\underline{w}$ צריכים להיות חיוביים");
    if (setup.angles.some((x) => !(x > 0 && x < 180))) throw new NoWay("הזוויות צריכות להיות בין 0° ל-180°");
    const cos = setup.angles.map((x) => { const c = Math.cos((x * Math.PI) / 180); return zero(c) ? 0 : c; });
    this.dots = PAIRS.map(([i, j], k) => setup.lengths[i] * setup.lengths[j] * cos[k]) as unknown as V3;
    if (1 + 2 * cos[0] * cos[1] * cos[2] - cos[0] ** 2 - cos[1] ** 2 - cos[2] ** 2 < 1e-9) throw new NoWay("אין גוף עם שלוש הזוויות האלה: שלושת הווקטורים יוצאים באותו מישור");
    for (const p of setup.points) this.addPoint(p);
  }
  private addPoint({ name, on, k, l }: Setup["points"][number]) {
    const A = this.names[0];
    if (!/^[A-Z]'?$/.test(name)) throw new NoWay(`שם של נקודה הוא אות אחת גדולה באנגלית, ולא "${name}"`);
    if (this.places.has(name)) throw new NoWay(`כבר יש נקודה בשם ${name}`);
    const ends = this.split(on);
    if (ends.length === 3) {
      const c = times(1 / 3, ends.reduce<V3>((s, x) => plus(s, x.c), [0, 0, 0]));
      this.places.set(name, c);
      this.how.set(name, () => {
        ends.forEach((x) => this.position(x.name));
        this.notes.say(`$${name}$ היא מפגש התיכונים במשולש $${on}$`, r`${arrow(A + name)}=\frac{1}{3}\left(${ends.filter((x) => x.name !== A).map((x) => arrow(A + x.name)).join("+")}\right)=${byUvw(c)}`);
      });
      return;
    }
    if (ends.length !== 2) throw new NoWay(`הנקודה ${name}: כותבים קטע כמו SB, או שלוש אותיות למפגש תיכונים`);
    if (!(k > 0 && l > 0)) throw new NoWay(`הנקודה ${name}: שני המספרים ביחס צריכים להיות חיוביים`);
    // a segment that ends at A is easier from A
    const back = ends[1].name === A;
    const [p, q] = back ? [ends[1], ends[0]] : ends;
    const d = minus(q.c, p.c);
    const t = (back ? l : k) / (k + l);
    const c = plus(p.c, d, t);
    this.places.set(name, c);
    this.how.set(name, () => {
      const why = zero(k - l) ? `$${name}$ היא אמצע $${on}$` : `$${ends[0].name}${name}:${name}${ends[1].name}=${W(k)}:${W(l)}$`;
      if (p.name === A) {
        this.position(q.name);
        this.notes.say(why, chain(arrow(A + name), combo([[t, arrow(A + q.name)]]), combo([[t, wrap(q.c)]]), byUvw(c)));
      } else {
        this.position(p.name);
        // along an edge, or parallel to one: SB' = w is known without the way to its end
        if (isSum(d)) this.position(q.name);
        this.notes.say(why, chain(arrow(A + name), `${arrow(A + p.name)}+${combo([[t, arrow(p.name + q.name)]])}`, `${byUvw(p.c)}+${combo([[t, wrap(d)]])}`, byUvw(c)));
      }
    });
  }
  /** "A'M" → the two points */
  split(text: string): Place[] {
    const found = text.replace(/\s/g, "").match(/[A-Z]'?/g) ?? [];
    if (!text.trim() || found.join("") !== text.replace(/\s/g, "")) throw new NoWay(`לא הצלחתי לקרוא את "${text}". כותבים שתי אותיות, למשל AB`);
    return found.map((name) => {
      const c = this.places.get(name);
      if (!c) throw new NoWay(`אין בגוף נקודה בשם ${name}`);
      return { name, c };
    });
  }
  pair(text: string, what: string): [Place, Place] {
    const p = this.split(text);
    if (p.length !== 2 || p[0].name === p[1].name) throw new NoWay(`בשדה ${what} כותבים שתי נקודות שונות, למשל AB`);
    return [p[0], p[1]];
  }
  /** Writes how the vector from A to the point is found, once. */
  position(name: string) {
    if (this.shown.has(name)) return;
    this.shown.add(name);
    this.how.get(name)?.();
  }
  /** XY by u, v, w. */
  express([x, y]: [Place, Place]): V3 {
    const A = this.names[0];
    const c = minus(y.c, x.c);
    this.position(x.name);
    this.position(y.name);
    if (x.name !== A) {
      if (y.name === A) this.notes.say("הווקטור הנגדי", `${arrow(x.name + A)}=-${arrow(A + x.name)}=${byUvw(c)}`);
      else this.notes.say(`עוברים דרך $${A}$`, chain(arrow(x.name + y.name), `${arrow(x.name + A)}+${arrow(A + y.name)}`, `-${wrap(x.c)}+${byUvw(y.c)}`.replace("+-", "-"), byUvw(c)));
    } else if (!this.how.has(y.name)) this.notes.say("לפי הסימון", `${arrow(A + y.name)}=${byUvw(c)}`);
    return c;
  }
  private told = new Set<number>();
  /** The scalar products of the base vectors that a and b need. */
  products(...pairs: [V3, V3][]) {
    const need = PAIRS.map((_, k) => k).filter((k) => { const [i, j] = PAIRS[k]; return !this.told.has(k) && pairs.some(([a, b]) => !zero(a[i] * b[j] + a[j] * b[i])); });
    need.forEach((k) => this.told.add(k));
    if (!need.length) return;
    const { lengths, angles } = this.setup;
    if (need.every((k) => zero(this.dots[k]))) {
      this.notes.aside("הווקטורים האלה מאונכים, ולכן המכפלה הסקלרית שלהם היא אפס", `${need.map((k) => r`${NAMES[PAIRS[k][0]]}\cdot ${NAMES[PAIRS[k][1]]}`).join("=")}=0`);
      return;
    }
    this.notes.aside("המכפלות הסקלריות בין וקטורי הבסיס", need.map((k) => { const [i, j] = PAIRS[k]; return r`${NAMES[i]}\cdot ${NAMES[j]}=${W(lengths[i])}\cdot ${W(lengths[j])}\cdot\cos ${W(angles[k])}^{\circ}=${W(this.dots[k])}`; }).join(r`,\qquad `));
  }
  dot(a: V3, b: V3): number {
    const { lengths } = this.setup;
    return a.reduce((s, x, i) => s + x * b[i] * lengths[i] ** 2, 0) + PAIRS.reduce((s, [i, j], k) => s + (a[i] * b[j] + a[j] * b[i]) * this.dots[k], 0);
  }
  /** a·b, first with letters and then with numbers. */
  dotLine(a: V3, b: V3): string {
    const { lengths } = this.setup;
    const terms = [...[0, 1, 2].map((i) => [a[i] * b[i], `|${NAMES[i]}|^2`, lengths[i] ** 2] as const), ...PAIRS.map(([i, j], k) => [a[i] * b[j] + a[j] * b[i], r`${NAMES[i]}\cdot ${NAMES[j]}`, this.dots[k]] as const)].filter(([k]) => !zero(k));
    if (!terms.length) return "=0";
    // what is multiplied by zero isn't written again
    const live = terms.filter(([, , v]) => !zero(v));
    const numbers = !live.length ? "0" : live.map(([k, , v], i) => `${k < 0 ? "-" : i ? "+" : ""}${zero(Math.abs(k) - 1) ? "" : r`${W(Math.abs(k))}\cdot `}${paren(v)}`).join("");
    return `=${chain(combo(terms.map(([k, name]) => [k, name] as const)), numbers, W(this.dot(a, b)))}`;
  }
  length(name: string, c: V3): number {
    this.products([c, c]);
    const s = this.dot(c, c);
    this.notes.say("ריבוע האורך: כופלים את הווקטור בעצמו", r`|${name}|^2=\left(${byUvw(c)}\right)^2${this.dotLine(c, c)}`);
    this.notes.say("האורך", `|${name}|=${root(s)}`);
    return Math.sqrt(s);
  }
  /** The solid with the points, and with the segments of the question. */
  drawing(segments: readonly [Place, Place][], extra: readonly Place[] = []) {
    const { kind, letters, points } = this.setup;
    return buildSolid({
      kind, letters, vectors: true, height: false, size: { w: 100, d: 100, h: 100 },
      extra: (o, ends) => {
        const put = (c: V3): P => c.reduce<P>((s, k, i) => add(s, mult(sub(ends[i], o), k)), o);
        const middle = put([0.4, 0.4, 0.4]);
        return [
          ...segments.map(([x, y]) => seg(put(x.c), put(y.c), { color: PATH, width: 2 })),
          ...[...points.map((p) => ({ name: p.name, c: this.places.get(p.name)! })), ...extra].flatMap(({ name, c }) => [point(put(c)), vertexLabel(put(c), name, middle)]),
        ];
      },
    });
  }
  /** What is given, as the exercise says it. */
  given(): string {
    const [A] = this.names;
    const { kind, lengths, angles, points } = this.setup;
    const solid = { box: "בתיבה", prism: "במנסרה ישרה", pyramid: "בפירמידה שבסיסה מקבילית", tetrahedron: "בפירמידה משולשת" }[kind];
    const all = kind === "pyramid" || kind === "tetrahedron" ? `${this.names.at(-1)}${this.names.slice(0, -1).join("")}` : this.names.join("");
    const marks = BASE[kind].map((i, k) => `$${arrow(A + this.names[i])}=${NAMES[k]}$`).join(", ");
    const sizes = lengths.map((x, i) => `$|${NAMES[i]}|=${W(x)}$`).join(", ");
    const open = FIXED[kind].flatMap((f, k) => (f === null ? [`$\\sphericalangle(${NAMES[PAIRS[k][0]]},${NAMES[PAIRS[k][1]]})=${W(angles[k])}^{\\circ}$`] : []));
    const where = points.map(({ name, on, k, l }) => {
      const p = this.split(on);
      return p.length === 3 ? `$${name}$ היא מפגש התיכונים במשולש $${on}$` : zero(k - l) ? `$${name}$ היא אמצע $${on}$` : `$${name}$ על $${on}$, ו-$${p[0].name}${name}:${name}${p[1].name}=${W(k)}:${W(l)}$`;
    });
    return `${solid} $${all}$ מסמנים ${marks}. נתון: ${[sizes, ...open].join(", ")}.${where.length ? ` ${where.join(". ")}.` : ""}`;
  }
}

const label = ([x, y]: [Place, Place]) => arrow(x.name + y.name);
const plain = ([x, y]: [Place, Place]) => x.name + y.name;
const finish = (s: Solid, asked: string, segments: [Place, Place][], verified = true, extra: Place[] = []): Answer => ({ question: `${s.given()}\n${asked}`, steps: s.notes.steps, verified, drawing: s.drawing(segments, extra) });

export function vector(setup: Setup, xy: string): Answer {
  const s = new Solid(setup);
  const p = s.pair(xy, "הווקטור");
  s.express(p);
  return finish(s, `הבע את הווקטור $${label(p)}$ בעזרת $${NAMES.join(",")}$.`, [p]);
}

export function length(setup: Setup, xy: string): Answer {
  const s = new Solid(setup);
  const p = s.pair(xy, "הקטע");
  const c = s.express(p);
  s.length(label(p), c);
  return finish(s, `חשב את אורך הקטע $${plain(p)}$.`, [p]);
}

export function angle(setup: Setup, one: string, two: string): Answer {
  const s = new Solid(setup);
  const [p, q] = [s.pair(one, "הווקטור הראשון"), s.pair(two, "הווקטור השני")];
  const [a, b] = [s.express(p), s.express(q)];
  s.products([a, b], [a, a], [b, b]);
  const d = s.dot(a, b);
  s.notes.say("המכפלה הסקלרית", r`${label(p)}\cdot ${label(q)}${s.dotLine(a, b)}`);
  const asked = `מצא את הזווית בין $${label(p)}$ ובין $${label(q)}$.`;
  if (zero(d)) {
    s.notes.tell("המכפלה הסקלרית היא אפס, ולכן **הווקטורים מאונכים**: הזווית היא $90^{\\circ}$.");
    return finish(s, asked, [p, q]);
  }
  const [la, lb] = [s.length(label(p), a), s.length(label(q), b)];
  const c = d / (la * lb);
  s.notes.say("הזווית לפי המכפלה הסקלרית", r`\cos\alpha=\frac{${label(p)}\cdot ${label(q)}}{|${label(p)}|\,|${label(q)}|}=\frac{${W(d)}}{${W(la)}\cdot ${W(lb)}}${eq(c)}`);
  s.notes.say("הזווית", r`\alpha${degreesTex((Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI)}`);
  return finish(s, asked, [p, q]);
}

/** A letter for a new point, that isn't used yet. */
const free = (s: Solid) => ["P", "Q", "R", "T", "X", "Y", "Z"].find((x) => !s.places.has(x)) ?? "P'";
/** t : (1 − t) with small whole numbers. */
function ratioText(t: number): string {
  const f = fraction(t, 60);
  if (!f) return `${W(t)}:${W(1 - t)}`;
  const [a, b] = [f[0], f[1] - f[0]];
  const g = gcd(a, b) || 1;
  return `${a / g}:${b / g}`;
}
/** Σ from three equations: the coefficients of u, v and w on both sides. */
const compare = (left: (i: number) => string, right: (i: number) => string) => r`\begin{cases}${[0, 1, 2].map((i) => `${NAMES[i]}:\\ ${left(i)}=${right(i)}`).join(r`\\`)}\end{cases}`;

export function crossLines(setup: Setup, one: string, two: string): Answer {
  const s = new Solid(setup);
  const [p, q] = [s.pair(one, "הישר הראשון"), s.pair(two, "הישר השני")];
  const [a, b] = [s.express(p), s.express(q)];
  const A = s.names[0];
  const X = free(s);
  const asked = `קבע אם הישרים $${plain(p)}$ ו-$${plain(q)}$ נחתכים. אם כן, מצא את נקודת החיתוך $${X}$ ואת היחס שבו היא מחלקת את הקטעים.`;
  if (parallel(a, b)) {
    const i = a.findIndex((x) => !zero(x));
    s.notes.say("הווקטורים מקבילים", `${label(q)}=${combo([[b[i] / a[i], label(p)]])}`);
    s.notes.tell(parallel(a, minus(q[0].c, p[0].c)) ? "יש להם גם נקודה משותפת, ולכן **כל הנקודות על ישר אחד**." : "ולכן **הישרים מקבילים** ואין להם נקודת חיתוך.");
    return finish(s, asked, [p, q]);
  }
  const from = (o: Place) => (o.name === A ? "" : `${byUvw(o.c)}+`);
  s.notes.say(`$${X}$ על הישר $${plain(p)}$`, `${arrow(A + X)}=${p[0].name === A ? "" : `${arrow(A + p[0].name)}+`}t${label(p)}=${from(p[0])}t\\left(${byUvw(a)}\\right)`);
  s.notes.say(`$${X}$ גם על הישר $${plain(q)}$`, `${arrow(A + X)}=${q[0].name === A ? "" : `${arrow(A + q[0].name)}+`}s${label(q)}=${from(q[0])}s\\left(${byUvw(b)}\\right)`);
  s.notes.say("ההצגה לפי $\\underline{u},\\underline{v},\\underline{w}$ היא יחידה, ולכן משווים מקדמים", compare((i) => combo([[p[0].c[i], ""], [a[i], "t"]]), (i) => combo([[q[0].c[i], ""], [b[i], "s"]])));
  const found = solveLinear([0, 1, 2].map((i) => [a[i], -b[i], q[0].c[i] - p[0].c[i]]), ["t", "s"], s.notes);
  if (!found) {
    s.notes.tell("אין $t$ ו-$s$ שמתאימים לשלוש המשוואות, ולכן **הישרים מצטלבים**.");
    return finish(s, asked, [p, q]);
  }
  const [t, k] = found;
  const c = plus(p[0].c, a, t);
  s.notes.say("נקודת החיתוך", `${arrow(A + X)}=${byUvw(c)}`);
  const at = (o: [Place, Place], v: number) => {
    if (v > 1e-9 && v < 1 - 1e-9) s.notes.say(`היחס על $${plain(o)}$`, `${o[0].name}${X}:${X}${o[1].name}=${ratioText(v)}`);
    else if (zero(v) || zero(v - 1)) s.notes.tell(`$${X}$ מתלכדת עם $${o[zero(v) ? 0 : 1].name}$.`);
    else s.notes.tell(`$${X}$ על ההמשך של $${plain(o)}$, ולא בתוך הקטע.`);
  };
  at(p, t);
  at(q, k);
  const good = zero(Math.max(...minus(c, plus(q[0].c, b, k)).map(Math.abs)));
  return finish(s, asked, [p, q], good, [{ name: X, c }]);
}

export function crossPlane(setup: Setup, one: string, plane: string): Answer {
  const s = new Solid(setup);
  const p = s.pair(one, "הישר");
  const three = s.split(plane);
  if (three.length !== 3) throw new NoWay("בשדה המישור כותבים שלוש נקודות, למשל SBD");
  const a = s.express(p);
  const [k, l, m] = three;
  const [e, f]: [[Place, Place], [Place, Place]] = [[k, l], [k, m]];
  const [b, c] = [s.express(e), s.express(f)];
  if (parallel(b, c)) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
  const A = s.names[0];
  const X = free(s);
  const asked = `מצא את נקודת החיתוך $${X}$ של הישר $${plain(p)}$ עם המישור $${plane.replace(/\s/g, "")}$.`;
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  if (zero(det)) {
    s.notes.tell("אפשר להציג את הכיוון של הישר בעזרת שני הכיוונים של המישור, ולכן **הישר מקביל למישור או מוכל בו**, ואין נקודת חיתוך אחת.");
    const [x, y] = solveLinear([0, 1, 2].map((i) => [b[i], c[i], a[i]]), [r`\alpha`, r`\beta`], s.notes)!;
    s.notes.say("ההצגה", `${label(p)}=${combo([[x, label(e)], [y, label(f)]])}`);
    return finish(s, asked, [p, e, f, [l, m]]);
  }
  const from = (o: Place) => (o.name === A ? "" : `${arrow(A + o.name)}+`);
  s.notes.say(`$${X}$ על הישר`, `${arrow(A + X)}=${from(p[0])}t${label(p)}`);
  s.notes.say(`$${X}$ במישור`, r`${arrow(A + X)}=${from(k)}\alpha ${label(e)}+\beta ${label(f)}`);
  s.notes.say("ההצגה לפי $\\underline{u},\\underline{v},\\underline{w}$ היא יחידה, ולכן משווים מקדמים", compare((i) => combo([[p[0].c[i], ""], [a[i], "t"]]), (i) => combo([[k.c[i], ""], [b[i], r`\alpha`], [c[i], r`\beta`]])));
  const [t, x, y] = solveLinear([0, 1, 2].map((i) => [a[i], -b[i], -c[i], k.c[i] - p[0].c[i]]), ["t", r`\alpha`, r`\beta`], s.notes)!;
  const at = plus(p[0].c, a, t);
  s.notes.say("נקודת החיתוך", `${arrow(A + X)}=${byUvw(at)}`);
  if (t > 1e-9 && t < 1 - 1e-9) s.notes.say(`היחס על $${plain(p)}$`, `${p[0].name}${X}:${X}${p[1].name}=${ratioText(t)}`);
  else if (!zero(t) && !zero(t - 1)) s.notes.tell(`$${X}$ על ההמשך של $${plain(p)}$, ולא בתוך הקטע.`);
  return finish(s, asked, [p, e, f, [l, m]], zero(Math.max(...minus(at, plus(plus(k.c, b, x), c, y)).map(Math.abs))), [{ name: X, c: at }]);
}

export function normalTo(setup: Setup, one: string, plane: string): Answer {
  const s = new Solid(setup);
  const p = s.pair(one, "הישר");
  const three = s.split(plane);
  if (three.length !== 3) throw new NoWay("בשדה המישור כותבים שלוש נקודות, למשל ABC");
  const [k, l, m] = three;
  const [e, f]: [[Place, Place], [Place, Place]] = [[k, l], [k, m]];
  const [a, b, c] = [s.express(p), s.express(e), s.express(f)];
  if (parallel(b, c)) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
  s.notes.tell("ישר מאונך למישור כשהוא מאונך לשני ישרים נחתכים בו. בודקים שתי מכפלות סקלריות.");
  s.products([a, b], [a, c]);
  s.notes.say("המכפלה הראשונה", r`${label(p)}\cdot ${label(e)}${s.dotLine(a, b)}`);
  s.notes.say("המכפלה השנייה", r`${label(p)}\cdot ${label(f)}${s.dotLine(a, c)}`);
  const good = zero(s.dot(a, b)) && zero(s.dot(a, c));
  s.notes.tell(good ? `שתי המכפלות הן אפס, ולכן **$${plain(p)}$ מאונך למישור $${plane.replace(/\s/g, "")}$**.` : `לא שתי המכפלות הן אפס, ולכן **$${plain(p)}$ לא מאונך למישור $${plane.replace(/\s/g, "")}$**.`);
  return finish(s, `בדוק אם $${plain(p)}$ מאונך למישור $${plane.replace(/\s/g, "")}$.`, [p, e, f, [l, m]]);
}
