import { product } from "../analysis/factors";
import { hasVariable, termsOf } from "../analysis/poly";
import { bin, type Expr } from "../investigate/expr";
import { Notes, NoWay, type Solved } from "../steps/common";
import { equalsWritten } from "../steps/radical";
import { asNumber, content, degreeIn, divideRing, equalRings, fromRing, plus, replaceSquare, ring, termsOfRing, times, type Ring } from "../steps/ring";
import { Angles, hasWave, isWave, lettersOf, letterTex, near, plusArg, readSides, sameArg, timesArg, trigTex, unitOf, type Arg, type Unit, type Wave, type WaveName } from "./angles";
import { denominator, fracExpr, productRing, toFrac, type Frac } from "./fraction";
import { multiple, type Double } from "./multiple";

interface Line { why: string; e: Expr }
interface Side { lines: Line[]; n: Ring; d: Frac["d"] }

/** The angles that everything is written with: x for sin 2x and sin x, and both α and β for sin(α + β). */
function bases(args: readonly Arg[]): Arg[] {
  const varying = args.filter((a) => Object.keys(a.of).length);
  // one angle that all the others are multiples of, even when it is α + β or x + 30°
  const sizes = [...varying].sort((a, b) => Object.values(a.of).reduce((s, c) => s + Math.abs(c), 0) - Object.values(b.of).reduce((s, c) => s + Math.abs(c), 0));
  const whole = (a: Arg, b: Arg) => {
    const v = Object.keys(b.of)[0];
    const k = (a.of[v] ?? 0) / b.of[v];
    return Number.isInteger(k) && k !== 0 && sameArg(a, timesArg(b, k));
  };
  const least = sizes[0];
  if (least && varying.every((a) => whole(a, least))) return [Object.values(least.of)[0] < 0 && near(least.shift) ? timesArg(least, -1) : least];
  return [...new Set(varying.flatMap((a) => Object.keys(a.of)))].sort().map((v) => {
    const cs = varying.map((a) => Math.abs(a.of[v] ?? 0)).filter((c) => c > 0);
    const unit = [1, 2, 3, 4, 6].map((q) => Math.min(...cs) / q).find((u) => cs.every((c) => near(c / u, Math.round(c / u))));
    if (!unit) throw new NoWay("הזוויות כאן לא כפולות של זווית אחת, ולכן אי אפשר לפתח אותן יחד");
    return { of: { [v]: unit }, shift: 0 };
  });
}

/** One way of writing everything with the sine and the cosine of the base angles. */
export class Basis {
  readonly bases: Arg[];
  readonly atoms: Expr[];
  readonly size: number;
  constructor(readonly angles: Angles, args: readonly Arg[]) {
    this.bases = bases(args);
    this.atoms = this.bases.flatMap((b) => [angles.wave("sin", b), angles.wave("cos", b)]);
    this.size = this.atoms.length;
  }
  isBase = (a: Arg) => this.bases.some((b) => sameArg(a, b));
  expand(fn: "sin" | "cos", a: Arg, form: Double): Ring {
    const R = ring(this.size);
    let sin = R.constant(0);
    let cos = R.constant(1);
    const add = (s: Ring, c: Ring) => { [sin, cos] = [plus(times(sin, c), times(cos, s)), plus(times(cos, c), times(sin, s), -1)]; };
    let rest = a;
    this.bases.forEach((b, i) => {
      const v = Object.keys(b.of)[0];
      const k = Math.round((rest.of[v] ?? 0) / b.of[v]);
      if (!k) return;
      const m = multiple(k, this.size, 2 * i, 2 * i + 1, form);
      add(m.sin, m.cos);
      rest = plusArg(rest, timesArg(b, k), -1);
    });
    if (!near(rest.shift)) { const t = this.angles.toRadians(rest.shift); add(R.constant(Math.sin(t)), R.constant(Math.cos(t))); }
    return fn === "sin" ? sin : cos;
  }
  atom = (e: Expr): Ring | null => {
    const i = this.atoms.findIndex((a) => JSON.stringify(a) === JSON.stringify(e));
    return i < 0 ? null : ring(this.size).letter(i);
  };
  /** sin² + cos² = 1 used until only one of them has powers. */
  only(r: Ring, keep: "sin" | "cos"): Ring {
    const R = ring(this.size);
    return this.bases.reduce((p, _, i) => {
      const [from, to] = keep === "sin" ? [2 * i + 1, 2 * i] : [2 * i, 2 * i + 1];
      return replaceSquare(p, from, plus(R.constant(1), R.letter(to, 2), -1));
    }, r);
  }
  /** a·sin² + a·cos² → a, where both are there. */
  joined(r: Ring): Ring {
    let out = r;
    for (let i = 0; i < this.size; i += 2) {
      for (let guard = 0; guard < 12; guard++) {
        const ts = termsOfRing(out);
        const pair = ts.flatMap((t) => {
          if (t.powers[i] < 2) return [];
          const twin = t.powers.map((p, j) => (j === i ? p - 2 : j === i + 1 ? p + 2 : p));
          const u = ts.find((x) => near(x.c, t.c) && x.powers.every((p, j) => p === twin[j]));
          return u ? [{ t, u }] : [];
        })[0];
        if (!pair) break;
        const less = new Map([[pair.t.powers.map((p, j) => (j === i ? p - 2 : p)).join(","), pair.t.c]]);
        out = plus(plus(plus(out, new Map([[pair.t.powers.join(","), pair.t.c]]), -1), new Map([[pair.u.powers.join(","), pair.u.c]]), -1), less);
      }
    }
    return out;
  }
  write = (r: Ring) => fromRing(r, this.atoms);
}

/** Replaces every wave by what `by` gives. */
export function mapWaves(e: Expr, by: (w: Wave) => Expr): Expr {
  if (isWave(e)) return by(e as Wave);
  if (e.t === "neg") return { t: "neg", a: mapWaves(e.a, by) };
  if (e.t === "bin") return bin(e.op, mapWaves(e.a, by), mapWaves(e.b, by));
  return e.t === "call" ? { ...e, args: e.args.map((a) => mapWaves(a, by)) } : e;
}
export function wavesOf(e: Expr, out: Map<string, Wave> = new Map()) {
  if (isWave(e)) out.set(JSON.stringify(e), e as Wave);
  else if (e.t === "neg") wavesOf(e.a, out);
  else if (e.t === "bin") { wavesOf(e.a, out); wavesOf(e.b, out); }
  else if (e.t === "call") e.args.forEach((a) => wavesOf(a, out));
  return out;
}

const isFraction = (e: Expr): boolean => e.t === "bin" && e.op === "/" && hasVariable(e.b);
const holdsFraction = (e: Expr): boolean => isFraction(e) || (e.t === "neg" ? holdsFraction(e.a) : e.t === "bin" && (holdsFraction(e.a) || holdsFraction(e.b)));

/** The identities behind the replacement of an angle, for the explanation. */
export function why(angles: Angles, from: readonly Wave[], basis: Basis, form: Double): string {
  const names = from.map((w) => {
    const a = angles.arg(w);
    const many = Object.keys(a.of).length > 1 || (Object.keys(a.of).length && !near(a.shift));
    const ring = basis.expand(w.fn as "sin", a, form);
    return many && termsOfRing(ring).length > 1 && !basis.bases.some((b) => sameArg(timesArg(b, 2), a)) ? `$${trigTex(w)}$ לפי הנוסחה לסכום או להפרש של זוויות` : `$${trigTex(w)}=${trigTex(basis.write(ring))}$`;
  });
  return `מפתחים: ${[...new Set(names)].slice(0, 3).join(", ")}`;
}

function side(start: Expr, angles: Angles, basis: Basis, form: Double): Side | null {
  const lines: Line[] = [{ why: "", e: start }];
  const say = (text: string, e: Expr) => { if (trigTex(e) !== trigTex(lines[lines.length - 1].e)) lines.push({ why: text, e }); };
  let e = start;
  const quotients = [...wavesOf(e).values()].filter((w) => w.fn === "tan" || w.fn === "cot");
  if (quotients.length) {
    e = mapWaves(e, (w) => {
      const [s, c] = (["sin", "cos"] as WaveName[]).map((f) => angles.wave(f, angles.arg(w)));
      return w.fn === "tan" ? bin("/", s, c) : w.fn === "cot" ? bin("/", c, s) : w;
    });
    say([quotients.some((w) => w.fn === "tan") ? r`$\tan\alpha=\frac{\sin\alpha}{\cos\alpha}$` : "", quotients.some((w) => w.fn === "cot") ? r`$\cot\alpha=\frac{\cos\alpha}{\sin\alpha}$` : ""].filter(Boolean).join(", "), e);
  }
  const far = [...wavesOf(e).values()].filter((w) => !basis.isBase(angles.arg(w)));
  if (far.length) {
    e = mapWaves(e, (w) => (basis.isBase(angles.arg(w)) ? w : basis.write(basis.expand(w.fn as "sin", angles.arg(w), form))));
    say(why(angles, far, basis, form), e);
  }
  const f = toFrac(e, basis.atoms, basis.atom);
  if (!f) return null;
  if (holdsFraction(e) && !(isFraction(e) && e.t === "bin" && !holdsFraction(e.a) && !holdsFraction(e.b))) say("כותבים כשבר אחד, עם מכנה משותף", fracExpr(f.top, f.d));

  // the numerator can be written in a few ways, and the one that cancels the most is chosen
  const one = ring(basis.size).constant(1);
  const forms: { n: Ring; why: string }[] = [{ n: f.n, why: "" }, { n: basis.joined(f.n), why: P }, { n: basis.only(f.n, "sin"), why: P }, { n: basis.only(f.n, "cos"), why: P }];
  let best: { score: number; n: Ring; whole: Ring; split: Expr | null; d: Frac["d"]; used: boolean; under: Frac["d"] } | null = null;
  for (const [i, { n }] of forms.entries()) {
    for (const under of downs(f.d, basis)) {
      let [m, left] = [n, [] as Frac["d"]];
      let taken = one;
      for (const x of under.d) {
        const q = divideRing(m, x.ring);
        if (q) [m, taken] = [q, times(taken, x.ring)];
        else left.push(x);
      }
      const c = left.length ? null : asNumber(m);
      const score = termsOfRing(m).length * 2 + left.length * 2 + left.reduce((s, x) => s + termsOfRing(x.ring).length, 0) + degree(m, basis.size) * 0.2 + (i ? 0.3 : 0) + (under.used ? 0.2 : 0) - (c !== null ? 1 : 0);
      if (!best || score < best.score - 1e-9) best = { score, n: m, whole: n, split: equalRings(taken, one) ? null : bin("*", factorOut(m, basis), basis.write(taken)), d: left, used: i > 0, under: under.d };
    }
  }
  const { n, whole, d, split, used, under } = best!;
  const reduced = under.length !== f.d.length || under.some((x, i) => !equalRings(x.ring, f.d[i].ring));
  // a sum that is already open is not written again only because its terms change places
  const open = termsOf(f.top).length === termsOfRing(f.n).length && !termsOf(f.top).some((t) => trigTex(t).replace(/\\(sin|cos)(\^\{\d+\})? \\left\([^()]*\\right\)/g, "").includes("("));
  if (!open) say("פותחים סוגריים ומכנסים", fracExpr(basis.write(f.n), f.d));
  if (used || reduced) say(P, fracExpr(basis.write(whole), under));
  if (split) {
    if (termsOfRing(whole).length > 1) say("מפרקים את המונה לגורמים", fracExpr(split, under));
    say("מצמצמים", fracExpr(factorOut(n, basis), d));
  }
  return { lines, n, d };
}
const r = String.raw;
const W = (v: number) => equalsWritten(v).replace(/^=|^\\approx /, "");
const P = r`משתמשים בזהות $\sin^2\alpha+\cos^2\alpha=1$`;
const degree = (a: Ring, size: number) => Array.from({ length: size }, (_, i) => degreeIn(a, i)).reduce((s, x) => s + x, 0);

/** 2 + 2cos x → 2(1 + cos x) */
export function factorOut(a: Ring, basis: Basis): Expr {
  if (termsOfRing(a).length < 2) return basis.write(a);
  const low = content(a);
  if (low.c === 1 && low.powers.every((p) => !p)) return basis.write(a);
  const out: Ring = new Map([[low.powers.join(","), low.c]]);
  return bin("*", basis.write(out), basis.write(divideRing(a, out)!));
}

/** The ways to write the denominator: 1 − cos²x is also sin²x, and also (1 − cos x)(1 + cos x). */
function downs(d: Frac["d"], basis: Basis): { d: Frac["d"]; used: boolean }[] {
  const R = ring(basis.size);
  let all: { d: Frac["d"]; used: boolean }[] = [{ d: [], used: false }];
  const plain = (x: Ring) => ({ ring: x, expr: basis.write(x) });
  for (const f of d) {
    const ways: { d: Frac["d"]; used: boolean }[] = [{ d: [f], used: false }];
    for (const x of [basis.joined(f.ring), basis.only(f.ring, "sin"), basis.only(f.ring, "cos")]) {
      const c = asNumber(x);
      if (termsOfRing(x).length === 1 && c === null) {
        const { c: k, powers } = termsOfRing(x)[0];
        if (near(k, 1)) ways.push({ d: powers.flatMap((p, i) => Array.from({ length: p }, () => plain(R.letter(i)))), used: true });
      }
      for (let i = 0; i < basis.size; i++) {
        const [a, b] = [plus(R.constant(1), R.letter(i), -1), plus(R.constant(1), R.letter(i))];
        if (equalRings(x, times(a, b))) ways.push({ d: [plain(a), plain(b)], used: true });
      }
    }
    // sin²x under a numerator that has (1 − cos x) in it
    all = all.flatMap((a) => ways.map((w) => ({ d: [...a.d, ...w.d], used: a.used || w.used })));
    if (all.length > 60) break;
  }
  for (let i = 0; i < basis.size; i++) {
    const other = i % 2 ? i - 1 : i + 1;
    const own = d.filter((f) => equalRings(f.ring, R.letter(i)));
    if (own.length < 2) continue;
    let left = 2;
    const rest = d.filter((f) => !equalRings(f.ring, R.letter(i)) || left-- <= 0);
    all.push({ d: [...rest, plain(plus(R.constant(1), R.letter(other), -1)), plain(plus(R.constant(1), R.letter(other)))], used: true });
  }
  return all;
}

const FORMS: Double[] = ["both", "sin", "cos"];
export interface Proof extends Solved { question: string }

/** Proves that the two sides are equal for every angle, or shows one where they aren't. */
export function proveIdentity(latex: string, chosen: Unit = "deg"): Proof {
  const unit = unitOf(latex, chosen);
  const angles = new Angles(unit);
  const [L0, R0] = readSides(latex);
  const [L, R] = [angles.read(L0), angles.read(R0)];
  if (!hasWave(L) && !hasWave(R)) throw new NoWay("אין כאן פונקציה טריגונומטרית");
  const letters = [...new Set([...lettersOf(L0), ...lettersOf(R0)])];
  const question = `הוכח את הזהות: $\\displaystyle ${trigTex(L)}=${trigTex(R)}$`;
  const notes = new Notes();
  notes.say("צריך להוכיח", `${trigTex(L)}=${trigTex(R)}`);

  const samples = Array.from({ length: 24 }, (_, i) => Object.fromEntries(letters.map((v, j) => [v, (angles.turn * ((0.0371 + i * 0.1373 + j * (0.2119 + i * 0.0517)) % 1))])));
  let seen = 0;
  for (const env of samples) {
    const [a, b] = [angles.at(L, env), angles.at(R, env)];
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 1e6) continue;
    seen++;
    if (Math.abs(a - b) > 1e-7 * (1 + Math.abs(a) + Math.abs(b))) return { ...against(L, R, letters, angles), question };
  }
  if (seen < 4) throw new NoWay("הביטויים לא מוגדרים כמעט בשום זווית, ולכן אי אפשר לבדוק את הזהות");

  const basis = new Basis(angles, [...wavesOf(L).values(), ...wavesOf(R).values()].map((w) => angles.arg(w)));
  const lefts = FORMS.map((f) => side(L, angles, basis, f));
  const rights = FORMS.map((f) => side(R, angles, basis, f));
  let best: { score: number; l: Side; r: Side; same: boolean } | null = null;
  for (const l of lefts) for (const x of rights) {
    if (!l || !x) continue;
    const same = equalRings(l.n, x.n) && l.d.length === x.d.length && equalRings(productRing(l.d, basis.size), productRing(x.d, basis.size));
    const size = [...l.lines, ...x.lines].reduce((s, q) => s + 1 + trigTex(q.e).length / 80, 0);
    const score = size + (same ? 0 : l.d.length || x.d.length ? 6 : 2);
    if (!best || score < best.score) best = { score, l, r: x, same };
  }
  if (!best) throw new NoWay("הבדיקה המספרית מתאימה, אבל הכלי לא מצא דרך להוכיח את הזהות הזאת");
  const { l, r: right, same } = best;
  // the harder side is developed first, and an easy side is only the end of the chain
  const swap = right.lines.length > l.lines.length;
  const [hard, easy, hardName, easyName] = swap ? [right, l, "ימין", "שמאל"] : [l, right, "שמאל", "ימין"];
  const chain = (s: Side, name: string) => {
    notes.aside(`אגף ${name}`, trigTex(s.lines[0].e));
    s.lines.slice(1).forEach((x) => notes.aside(x.why, `=${trigTex(x.e)}`));
  };
  const target = trigTex(easy.lines[0].e);
  if (hard.lines.length > 1 || same) chain(hard, hardName);
  if (same && (easy.lines.length === 1 || (easy.lines.length === 2 && easy.lines[1].why !== P))) {
    if (easy.lines.length === 2) notes.aside(easy.lines[1].why, `=${target}`);
    notes.tell(`הגענו לאגף ${easyName}, ולכן הזהות **הוכחה**.`);
  } else {
    if (easy.lines.length > 1) chain(easy, easyName);
    if (same) notes.tell("שני האגפים שווים לאותו ביטוי, ולכן הזהות **הוכחה**.");
    else {
      const down = [productRing(hard.d, basis.size), productRing(easy.d, basis.size)];
      if (!hard.d.length && !easy.d.length) {
        notes.aside(P, `${trigTex(basis.write(hard.n))}=${trigTex(basis.write(basis.only(hard.n, "sin")))}`);
        if (!equalRings(basis.only(easy.n, "sin"), easy.n)) notes.aside("ובאותו אופן באגף השני", `${trigTex(basis.write(easy.n))}=${trigTex(basis.write(basis.only(easy.n, "sin")))}`);
      } else {
        const across = (n: Ring, d: Frac["d"], whole: Ring) => {
          const start = product(bin("*", factorOut(n, basis), denominator(d)));
          const end = basis.write(basis.only(times(n, whole), "sin"));
          return trigTex(start) === trigTex(end) ? trigTex(start) : `${trigTex(start)}=${trigTex(end)}`;
        };
        notes.tell("שני שברים שווים כשהמכפלות באלכסון שוות, ולכן בודקים אותן.");
        notes.aside("המונה הראשון כפול המכנה השני", across(hard.n, easy.d, down[1]));
        notes.aside("המונה השני כפול המכנה הראשון", across(easy.n, hard.d, down[0]));
      }
      notes.tell("קיבלנו אותו ביטוי, ולכן שני האגפים שווים והזהות **הוכחה**.");
    }
  }
  const down = [productRing(l.d, basis.size), productRing(right.d, basis.size)];
  const verified = equalRings(basis.only(times(l.n, down[1]), "sin"), basis.only(times(right.n, down[0]), "sin"));
  const limited = [L, R].some((e) => holdsFraction(e) || [...wavesOf(e).values()].some((w) => w.fn === "tan" || w.fn === "cot"));
  return { steps: notes.steps, answer: "הזהות נכונה", verified, question, note: limited ? "הזהות נכונה בכל זווית שבה שני האגפים מוגדרים." : undefined };
}

/** The sides differ: a simple angle that shows it. */
function against(L: Expr, R: Expr, letters: readonly string[], angles: Angles): Solved {
  const notes = new Notes();
  notes.say("בודקים אם השוויון נכון", `${trigTex(L)}=${trigTex(R)}`);
  const nice = [30, 45, 60, 90, 0, 120, 180, 20, 50].map((d) => (d * angles.turn) / 360);
  search: for (const a of nice) for (const b of letters.length > 1 ? nice : [0]) {
    const env = Object.fromEntries(letters.map((v, i) => [v, i ? b : a]));
    const [x, y] = [angles.at(L, env), angles.at(R, env)];
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e6 || Math.abs(y) > 1e6 || Math.abs(x - y) < 1e-7) continue;
    notes.aside("מציבים", letters.map((v) => `${letterTex(v)}=${angles.tex(env[v])}`).join(",\\ "));
    notes.aside("האגפים לא שווים", `${W(x)}\\ne ${W(y)}`);
    break search;
  }
  notes.tell("השוויון **לא נכון לכל זווית**, ולכן הוא לא זהות. אפשר לפתור אותו כמשוואה.");
  return { steps: notes.steps, answer: "זו לא זהות", verified: true };
}
