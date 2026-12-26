import { polyAt } from "../analysis/poly";
import type { Skeleton } from "../probability/shapes";
import { fraction, gcd, Notes, NoWay, type Solved } from "../steps/common";
import { baseArrows, bodyOf, givenText, missing, placeAxes, readMade, type Body, type Frame, type Made, type Three } from "./basis";
import { arrow, chain, combo, minus, parallel, paren, plus, solveLinear, times, under, W, zero, type V3 } from "./common";
import { drawSolid, PENS } from "./scene";

/** Lines and planes that cross in a solid, by three vectors u, v, w that start at one vertex. */

const r = String.raw;
export interface CrossInput {
  frame: Frame;
  letters?: string;
  /** As in basis.ts: "M=BC 1:2; N=SC; G=SAB". */
  points: string;
  /** Null: not given. Where lines cross doesn't depend on them. */
  lengths: Three | null;
  angles: Three;
}
export interface CrossAnswer extends Solved { question: string; drawing: Skeleton[] }

const NAMES = [under("u"), under("v"), under("w")];
const PAIRS = [[0, 1], [0, 2], [1, 2]] as const;
const byUvw = (c: V3) => combo(c.map((k, i) => [k, NAMES[i]] as const));
const isSum = (c: V3) => c.filter((k) => !zero(k)).length > 1 || c.some((k) => k < 0);
const wrap = (c: V3) => (isSum(c) ? r`\left(${byUvw(c)}\right)` : byUvw(c));

interface Place { name: string; c: V3 }

class Solid {
  readonly body: Body;
  readonly places = new Map<string, V3>();
  private readonly made: Made[];
  private readonly how = new Map<string, () => void>();
  private readonly shown = new Set<string>();
  readonly notes = new Notes();
  /** u·v, u·w, v·w */
  private readonly dots: V3;
  constructor(readonly setup: CrossInput) {
    this.body = bodyOf(setup.frame, setup.letters);
    const { O, at, ways } = this.body;
    for (const name of this.body.names) {
      const c = at[name].map((p) => polyAt(p, 0)) as unknown as V3;
      this.places.set(name, c);
      const way = ways[name];
      // a whole edge says what its vector is, and needs no path
      if (way) this.how.set(name, () => this.notes.say("מסלול על המקצועות", `${arrow(O + name)}=${way.slice(1).map((x, j) => arrow(way[j] + x)).join("+")}=${byUvw(c)}`));
    }
    const { cos, len } = placeAxes(setup.lengths, setup.angles);
    this.dots = PAIRS.map(([i, j], k) => len[i] * len[j] * cos[k]) as unknown as V3;
    this.made = readMade(setup.points, this.body);
    for (const m of this.made) this.addPoint(m);
  }
  private addPoint({ name, ends: names, ratio }: Made) {
    const { O } = this.body;
    const on = names.join("");
    if (ratio === "t") throw new NoWay(`הנקודה ${name}: בשאלה הזאת היחס צריך להיות מספרים, למשל 1:2`);
    const ends = this.split(on);
    if (ends.length === 3) {
      const c = times(1 / 3, ends.reduce<V3>((s, x) => plus(s, x.c), [0, 0, 0]));
      this.places.set(name, c);
      this.how.set(name, () => {
        ends.forEach((x) => this.position(x.name));
        this.notes.say(`$${name}$ היא מפגש התיכונים במשולש $${on}$`, r`${arrow(O + name)}=\frac{1}{3}\left(${ends.filter((x) => x.name !== O).map((x) => arrow(O + x.name)).join("+")}\right)=${byUvw(c)}`);
      });
      return;
    }
    const [k, l] = ratio ?? [1, 1];
    // a segment that ends at the first vertex is easier from there
    const back = ends[1].name === O;
    const [p, q] = back ? [ends[1], ends[0]] : ends;
    const d = minus(q.c, p.c);
    const t = (back ? l : k) / (k + l);
    const c = plus(p.c, d, t);
    this.places.set(name, c);
    this.how.set(name, () => {
      const why = zero(k - l) ? `$${name}$ היא אמצע $${on}$` : `$${ends[0].name}${name}:${name}${ends[1].name}=${W(k)}:${W(l)}$`;
      if (p.name === O) {
        this.position(q.name);
        this.notes.say(why, chain(arrow(O + name), combo([[t, arrow(O + q.name)]]), combo([[t, wrap(q.c)]]), byUvw(c)));
      } else {
        this.position(p.name);
        // along an edge, or parallel to one: SB' = w is known without the way to its end
        if (isSum(d)) this.position(q.name);
        this.notes.say(why, chain(arrow(O + name), `${arrow(O + p.name)}+${combo([[t, arrow(p.name + q.name)]])}`, `${byUvw(p.c)}+${combo([[t, wrap(d)]])}`, byUvw(c)));
      }
    });
  }
  /** "A'M" → the two points */
  private split(text: string): Place[] {
    const clean = text.replace(/\s/g, "").replace(/[′’]/g, "'");
    const found = clean.match(/[A-Z]'?/g) ?? [];
    if (!clean || found.join("") !== clean) throw new NoWay(`לא הצלחתי לקרוא את "${text}". כותבים אותיות גדולות באנגלית, למשל AB`);
    return found.map((name) => {
      const c = this.places.get(name);
      if (!c) throw missing(name, [...this.places.keys()]);
      return { name, c };
    });
  }
  pair(text: string, what: string): [Place, Place] {
    const p = this.split(text);
    if (p.length !== 2 || p[0].name === p[1].name) throw new NoWay(`בשדה ${what} כותבים שתי נקודות שונות, למשל AB`);
    return [p[0], p[1]];
  }
  three(text: string): [Place, Place, Place] {
    const p = this.split(text);
    if (p.length !== 3) throw new NoWay("בשדה המישור כותבים שלוש נקודות, למשל ABC");
    if (parallel(minus(p[1].c, p[0].c), minus(p[2].c, p[0].c))) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
    return [p[0], p[1], p[2]];
  }
  /** Writes how the vector to the point is found, once. */
  private position(name: string) {
    if (this.shown.has(name)) return;
    this.shown.add(name);
    this.how.get(name)?.();
  }
  /** XY by u, v, w. */
  express([x, y]: [Place, Place]): V3 {
    const { O } = this.body;
    const c = minus(y.c, x.c);
    this.position(x.name);
    this.position(y.name);
    if (x.name !== O) {
      if (y.name === O) this.notes.say("הווקטור הנגדי", `${arrow(x.name + O)}=-${arrow(O + x.name)}=${byUvw(c)}`);
      else this.notes.say(`עוברים דרך $${O}$`, chain(arrow(x.name + y.name), `${arrow(x.name + O)}+${arrow(O + y.name)}`, `-${wrap(x.c)}+${byUvw(y.c)}`.replace("+-", "-"), byUvw(c)));
    } else if (!this.how.has(y.name)) this.notes.say("לפי הסימון", `${arrow(O + y.name)}=${byUvw(c)}`);
    return c;
  }
  /** The scalar products of the base vectors that these pairs need. */
  products(...pairs: [V3, V3][]) {
    const need = PAIRS.map((_, k) => k).filter((k) => { const [i, j] = PAIRS[k]; return pairs.some(([a, b]) => !zero(a[i] * b[j] + a[j] * b[i])); });
    if (!need.length) return;
    const { lengths, angles } = this.setup;
    if (need.every((k) => zero(this.dots[k]))) {
      this.notes.aside("הווקטורים האלה מאונכים, ולכן המכפלה הסקלרית שלהם היא אפס", `${need.map((k) => r`${NAMES[PAIRS[k][0]]}\cdot ${NAMES[PAIRS[k][1]]}`).join("=")}=0`);
      return;
    }
    this.notes.aside("המכפלות הסקלריות בין וקטורי הבסיס", need.map((k) => { const [i, j] = PAIRS[k]; return r`${NAMES[i]}\cdot ${NAMES[j]}=${W(lengths![i])}\cdot ${W(lengths![j])}\cdot\cos ${W(angles[k])}^{\circ}=${W(this.dots[k])}`; }).join(r`,\qquad `));
  }
  dot(a: V3, b: V3): number {
    const lengths = this.setup.lengths!;
    return a.reduce((s, x, i) => s + x * b[i] * lengths[i] ** 2, 0) + PAIRS.reduce((s, [i, j], k) => s + (a[i] * b[j] + a[j] * b[i]) * this.dots[k], 0);
  }
  /** a·b, first with letters and then with numbers. */
  dotLine(a: V3, b: V3): string {
    const lengths = this.setup.lengths!;
    const terms = [...[0, 1, 2].map((i) => [a[i] * b[i], `|${NAMES[i]}|^2`, lengths[i] ** 2] as const), ...PAIRS.map(([i, j], k) => [a[i] * b[j] + a[j] * b[i], r`${NAMES[i]}\cdot ${NAMES[j]}`, this.dots[k]] as const)].filter(([k]) => !zero(k));
    if (!terms.length) return "=0";
    // what is multiplied by zero isn't written again
    const live = terms.filter(([, , v]) => !zero(v));
    const numbers = !live.length ? "0" : live.map(([k, , v], i) => `${k < 0 ? "-" : i ? "+" : ""}${zero(Math.abs(k) - 1) ? "" : r`${W(Math.abs(k))}\cdot `}${paren(v)}`).join("");
    return `=${chain(combo(terms.map(([k, name]) => [k, name] as const)), numbers, W(this.dot(a, b)))}`;
  }
  /** The lines of the question, the sides of its plane, and a point that was found. */
  finish(asked: string, answer: string, { lines, plane = [], found }: Drawn, verified = true): CrossAnswer {
    const { lengths, angles } = this.setup;
    const { axes } = placeAxes(lengths, angles);
    const put = (c: V3): V3 => [0, 1, 2].map((j) => c.reduce((s, k, i) => s + k * axes[i][j], 0)) as unknown as V3;
    const { names, faces } = this.body;
    const sides = plane.map((x, i) => [x, plane[(i + 1) % plane.length]] as const);
    // the point may be on the line but not between its ends
    const beyond = found ? lines.flatMap(([x, y]) => { const [a, b] = [minus(y.c, x.c), minus(found.c, x.c)]; const i = a.findIndex((v) => !zero(v)); const t = b[i] / a[i]; return t < -1e-9 ? [x] : t > 1 + 1e-9 ? [y] : []; }) : [];
    const drawing = drawSolid({
      vertices: Object.fromEntries(names.map((n) => [n, put(this.places.get(n)!)])), faces,
      points: Object.fromEntries([...this.made.map((m) => [m.name, put(this.places.get(m.name)!)]), ...(found ? [[found.name, put(found.c)]] : [])]),
      segments: [
        ...baseArrows(this.body),
        ...sides.map(([x, y]) => ({ from: x.name, to: y.name, color: PENS.third })),
        ...lines.map(([x, y]) => ({ from: x.name, to: y.name, color: PENS.second })),
        ...beyond.map((x) => ({ from: x.name, to: found!.name, color: PENS.second, dashed: true })),
      ],
    });
    return { question: `${givenText(this.body, this.made, lengths, angles)}${asked}`, steps: this.notes.steps, answer, verified, drawing };
  }
}
interface Drawn { lines: [Place, Place][]; plane?: Place[]; found?: Place }

const label = ([x, y]: [Place, Place]) => arrow(x.name + y.name);
const plain = (p: Place[]) => p.map((x) => x.name).join("");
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
/** Three equations: the coefficients of u, v and w on both sides. */
const compare = (left: (i: number) => string, right: (i: number) => string) => r`\begin{cases}${[0, 1, 2].map((i) => `${NAMES[i]}:\\ ${left(i)}=${right(i)}`).join(r`\\`)}\end{cases}`;
/** Where the point X stands on a line, when it's t of the way. Returns the ratio, when there is one. */
function stands(s: Solid, X: string, o: [Place, Place], t: number): string {
  if (t > 1e-9 && t < 1 - 1e-9) {
    const ratio = `${o[0].name}${X}:${X}${o[1].name}=${ratioText(t)}`;
    s.notes.say(`היחס על $${plain(o)}$`, ratio);
    return ratio;
  }
  if (zero(t) || zero(t - 1)) s.notes.tell(`$${X}$ מתלכדת עם $${o[zero(t) ? 0 : 1].name}$.`);
  else s.notes.tell(`$${X}$ על ההמשך של $${plain(o)}$, ולא בתוך הקטע.`);
  return "";
}

export function crossLines(setup: CrossInput, one: string, two: string): CrossAnswer {
  const s = new Solid(setup);
  const [p, q] = [s.pair(one, "הישר הראשון"), s.pair(two, "הישר השני")];
  const [a, b] = [s.express(p), s.express(q)];
  const { O } = s.body;
  const X = free(s);
  const asked = `קבע אם הישרים $${plain(p)}$ ו-$${plain(q)}$ נחתכים. אם כן, מצא את נקודת החיתוך $${X}$ ואת היחס שבו היא מחלקת את הקטעים.`;
  if (parallel(a, b)) {
    const i = a.findIndex((x) => !zero(x));
    s.notes.say("הווקטורים מקבילים", `${label(q)}=${combo([[b[i] / a[i], label(p)]])}`);
    const same = parallel(a, minus(q[0].c, p[0].c));
    s.notes.tell(same ? "יש להם גם נקודה משותפת, ולכן **כל הנקודות על ישר אחד**." : "ולכן **הישרים מקבילים** ואין להם נקודת חיתוך.");
    return s.finish(asked, same ? "הנקודות על ישר אחד" : r`${plain(p)}\parallel ${plain(q)}`, { lines: [p, q] });
  }
  const from = (o: Place) => (o.name === O ? "" : `${byUvw(o.c)}+`);
  s.notes.say(`$${X}$ על הישר $${plain(p)}$`, `${arrow(O + X)}=${p[0].name === O ? "" : `${arrow(O + p[0].name)}+`}t${label(p)}=${from(p[0])}t\\left(${byUvw(a)}\\right)`);
  s.notes.say(`$${X}$ גם על הישר $${plain(q)}$`, `${arrow(O + X)}=${q[0].name === O ? "" : `${arrow(O + q[0].name)}+`}s${label(q)}=${from(q[0])}s\\left(${byUvw(b)}\\right)`);
  s.notes.say("ההצגה לפי $\\underline{u},\\underline{v},\\underline{w}$ היא יחידה, ולכן משווים מקדמים", compare((i) => combo([[p[0].c[i], ""], [a[i], "t"]]), (i) => combo([[q[0].c[i], ""], [b[i], "s"]])));
  const found = solveLinear([0, 1, 2].map((i) => [a[i], -b[i], q[0].c[i] - p[0].c[i]]), ["t", "s"], s.notes);
  if (!found) {
    s.notes.tell("אין $t$ ו-$s$ שמתאימים לשלוש המשוואות, ולכן **הישרים מצטלבים**.");
    return s.finish(asked, "הישרים מצטלבים", { lines: [p, q] });
  }
  const [t, k] = found;
  const c = plus(p[0].c, a, t);
  s.notes.say("נקודת החיתוך", `${arrow(O + X)}=${byUvw(c)}`);
  const ratios = [stands(s, X, p, t), stands(s, X, q, k)].filter(Boolean);
  const good = zero(Math.max(...minus(c, plus(q[0].c, b, k)).map(Math.abs)));
  return s.finish(asked, [`${arrow(O + X)}=${byUvw(c)}`, ...ratios].join(",\\ "), { lines: [p, q], found: { name: X, c } }, good);
}

export function crossPlane(setup: CrossInput, one: string, plane: string): CrossAnswer {
  const s = new Solid(setup);
  const p = s.pair(one, "הישר");
  const three = s.three(plane);
  const [k, l, m] = three;
  const a = s.express(p);
  const [e, f]: [[Place, Place], [Place, Place]] = [[k, l], [k, m]];
  const [b, c] = [s.express(e), s.express(f)];
  const { O } = s.body;
  const X = free(s);
  const asked = `מצא את נקודת החיתוך $${X}$ של הישר $${plain(p)}$ עם המישור $${plain(three)}$.`;
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  if (zero(det)) {
    s.notes.tell("אפשר להציג את הכיוון של הישר בעזרת שני הכיוונים של המישור, ולכן **הישר מקביל למישור או מוכל בו**, ואין נקודת חיתוך אחת.");
    const [x, y] = solveLinear([0, 1, 2].map((i) => [b[i], c[i], a[i]]), [r`\alpha`, r`\beta`], s.notes)!;
    s.notes.say("ההצגה", `${label(p)}=${combo([[x, label(e)], [y, label(f)]])}`);
    return s.finish(asked, "אין נקודת חיתוך אחת", { lines: [p], plane: three });
  }
  const from = (o: Place) => (o.name === O ? "" : `${arrow(O + o.name)}+`);
  s.notes.say(`$${X}$ על הישר`, `${arrow(O + X)}=${from(p[0])}t${label(p)}`);
  s.notes.say(`$${X}$ במישור`, r`${arrow(O + X)}=${from(k)}\alpha ${label(e)}+\beta ${label(f)}`);
  s.notes.say("ההצגה לפי $\\underline{u},\\underline{v},\\underline{w}$ היא יחידה, ולכן משווים מקדמים", compare((i) => combo([[p[0].c[i], ""], [a[i], "t"]]), (i) => combo([[k.c[i], ""], [b[i], r`\alpha`], [c[i], r`\beta`]])));
  const [t, x, y] = solveLinear([0, 1, 2].map((i) => [a[i], -b[i], -c[i], k.c[i] - p[0].c[i]]), ["t", r`\alpha`, r`\beta`], s.notes)!;
  const at = plus(p[0].c, a, t);
  s.notes.say("נקודת החיתוך", `${arrow(O + X)}=${byUvw(at)}`);
  const ratio = stands(s, X, p, t);
  const good = zero(Math.max(...minus(at, plus(plus(k.c, b, x), c, y)).map(Math.abs)));
  return s.finish(asked, [`${arrow(O + X)}=${byUvw(at)}`, ratio].filter(Boolean).join(",\\ "), { lines: [p], plane: three, found: { name: X, c: at } }, good);
}

export function normalTo(setup: CrossInput, one: string, plane: string): CrossAnswer {
  if (!setup.lengths) throw new NoWay("כדי לבדוק אם ישר מאונך למישור צריך אורכים וזוויות. בוחרים למטה \"נתונים\"");
  const s = new Solid(setup);
  const p = s.pair(one, "הישר");
  const three = s.three(plane);
  const [k, l, m] = three;
  const [e, f]: [[Place, Place], [Place, Place]] = [[k, l], [k, m]];
  const [a, b, c] = [s.express(p), s.express(e), s.express(f)];
  s.notes.tell("ישר מאונך למישור כשהוא מאונך לשני ישרים נחתכים בו. בודקים שתי מכפלות סקלריות.");
  s.products([a, b], [a, c]);
  s.notes.say("המכפלה הראשונה", r`${label(p)}\cdot ${label(e)}${s.dotLine(a, b)}`);
  s.notes.say("המכפלה השנייה", r`${label(p)}\cdot ${label(f)}${s.dotLine(a, c)}`);
  const good = zero(s.dot(a, b)) && zero(s.dot(a, c));
  const [line, flat] = [plain(p), plain(three)];
  s.notes.tell(good ? `שתי המכפלות הן אפס, ולכן **$${line}$ מאונך למישור $${flat}$**.` : `לא שתי המכפלות הן אפס, ולכן **$${line}$ לא מאונך למישור $${flat}$**.`);
  return s.finish(`בדוק אם $${line}$ מאונך למישור $${flat}$.`, good ? r`${line}\perp ${flat}` : r`${line}\not\perp ${flat}`, { lines: [p], plane: three });
}
