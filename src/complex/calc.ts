import type { Curve } from "../analytic/curve";
import { buildGauss } from "../draw/complex";
import type { Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import type { Skeleton } from "../probability/shapes";
import { Notes, NoWay } from "../steps/common";
import { unit,
  abs, add, arg, C, cis, cisAngle, conj, cx, degreesTex, div, eq, eqCis, eqDegrees, eqReal, hasZ, isNone, isReal, joined, literal, mul, near, paren, polar, power, show, sq, sqC, value, W, zero, type Complex,
} from "./number";

/** A calculation with complex numbers, one operation in each line, and the polar form. */

export interface Answer {
  question: string;
  steps: Step[];
  verified: boolean;
  drawing?: Skeleton[];
  /** The solutions of an equation. */
  roots?: Complex[];
  /** The curve of a locus. */
  curve?: Curve;
}
const r = String.raw;
/** A number, and the polar form when it is written or known. */
export interface Known { z: Complex; polar?: { r: number; d: number } }
const known = (e: Expr): boolean => literal(e) || polarOf(e) !== null;
/** 2cis60, cis 60, 3(cos 60° + i sin 60°) */
function polarOf(e: Expr): { r: number; d: number } | null {
  if (e.t === "call" && e.fn === "cis") return { r: 1, d: cisAngle(e.args[0]) };
  if (e.t !== "bin") return null;
  if (e.op === "*") {
    for (const [k, w] of [[e.a, e.b], [e.b, e.a]]) {
      const p = polarOf(w);
      if (p && literal(k) && isReal(value(k)) && value(k).re > 0) return { r: value(k).re * p.r, d: p.d };
    }
    return null;
  }
  if (e.op === "+" && e.a.t === "call" && e.a.fn === "cos") {
    const second = e.b.t === "bin" && e.b.op === "*" ? [e.b.a, e.b.b].find((x) => x.t === "call" && x.fn === "sin") : null;
    if (second && second.t === "call" && near(value(second.args[0]), value(e.a.args[0])) && near(value(e), polar(1, (value(e.a.args[0]).re * 180) / Math.PI))) return { r: 1, d: (value(e.a.args[0]).re * 180) / Math.PI };
  }
  return null;
}
const turn = (d: number) => { const t = ((d % 360) + 360) % 360; return zero(t - 360) || zero(t) ? 0 : t; };
const isNice = (d: number) => zero(d / 15 - Math.round(d / 15));

/** r and θ of a + bi, with the quadrant. */
export function toPolar(z: Complex, name: string, notes: Notes): { r: number; d: number } {
  if (isNone(z)) throw new NoWay("למספר 0 אין הצגה קוטבית");
  const size = abs(z);
  const d = arg(z);
  if (zero(z.im) || zero(z.re)) {
    notes.say(`$${name}$ נמצא על ציר, ולכן רואים מיד את הערך המוחלט ואת הזווית`, r`|${name}|=${W(size)},\qquad \theta=${degreesTex(d)}`);
  } else {
    const root = r`\sqrt{${W(z.re ** 2 + z.im ** 2)}}`;
    const v = eqReal(size);
    notes.say("הערך המוחלט", r`|${name}|=\sqrt{${sq(z.re)}+${sq(z.im)}}=${root}${v === `=${root}` ? "" : v}`);
    const sharp = (Math.atan(Math.abs(z.im / z.re)) * 180) / Math.PI;
    notes.say("הזווית לפי הטנגנס", r`\tan\theta=\frac{b}{a}=\frac{${W(z.im)}}{${W(z.re)}}${W(z.im / z.re) === r`\frac{${W(z.im)}}{${W(z.re)}}` ? "" : eqReal(z.im / z.re)}`);
    const quarter = z.re > 0 ? (z.im > 0 ? 1 : 4) : z.im > 0 ? 2 : 3;
    const s = degreesTex(sharp);
    notes.say(`המספר ברביע ה${["ראשון", "שני", "שלישי", "רביעי"][quarter - 1]}`, quarter === 1 ? r`\theta${eqDegrees(d)}` : r`\theta=${quarter === 2 ? r`180^{\circ}-${s}` : quarter === 3 ? r`180^{\circ}+${s}` : r`360^{\circ}-${s}`}${eqDegrees(d)}`);
  }
  notes.say("ההצגה הקוטבית", `${name}${eqCis(z)}`);
  return { r: size, d };
}
const back = (p: { r: number; d: number }) => polar(p.r, p.d);
/** r·cis θ = r(cos θ + i sin θ) = a + bi */
export function fromPolar(p: { r: number; d: number }, notes: Notes, why = "חוזרים להצגה אלגברית") {
  const z = back(p);
  notes.say(why, r`${cis(p.r, p.d)}=${zero(p.r - 1) ? r`\cos ${degreesTex(p.d)}+i\sin ${degreesTex(p.d)}` : r`${W(p.r)}\left(\cos ${degreesTex(p.d)}+i\sin ${degreesTex(p.d)}\right)`}${eq(z)}`);
}

export function product(a: Known, b: Known, notes: Notes): Known {
  if (a.polar && b.polar) {
    const p = { r: a.polar.r * b.polar.r, d: a.polar.d + b.polar.d };
    notes.say("כפל בהצגה קוטבית: כופלים את הערכים המוחלטים ומחברים את הזוויות", r`${cis(a.polar.r, a.polar.d)}\cdot ${cis(b.polar.r, b.polar.d)}=${zero(p.r - 1) ? "" : W(p.r)}\operatorname{cis}\left(${degreesTex(a.polar.d)}+${degreesTex(b.polar.d)}\right)=${cis(p.r, turn(p.d))}`);
    return { z: back(p), polar: { r: p.r, d: turn(p.d) } };
  }
  const [x, y] = [flat(a, notes), flat(b, notes)];
  const z = mul(x, y);
  if ((isReal(x) && isReal(y)) || isNone(z)) return { z };
  const terms = [[x.re, 0], [x.im, 1]].flatMap(([p, i]) => [[y.re, 0], [y.im, 1]].map(([q, j]) => [p * q, i + j] as const)).filter(([k]) => !zero(k));
  const open = joined(terms.map(([k, n]) => (n === 0 ? W(k) : n === 1 ? C(cx(0, k)) : `${zero(k - 1) ? "" : zero(k + 1) ? "-" : W(k)}i^2`)));
  const mixed = terms.some(([, n]) => n === 2);
  notes.say(mixed ? "פותחים סוגריים, ומשתמשים ב-$i^2=-1$" : "פותחים סוגריים", chain(r`${paren(x)}${isReal(y) || isReal(x) ? r`\cdot ` : ""}${paren(y)}`, open, C(z)));
  return { z };
}
const chain = (...parts: string[]) => parts.filter((p, i) => p !== parts[i - 1]).join("=");

export function quotient(a: Known, b: Known, notes: Notes): Known {
  if (isNone(b.z)) throw new NoWay("יש כאן חלוקה באפס");
  if (a.polar && b.polar) {
    const p = { r: a.polar.r / b.polar.r, d: a.polar.d - b.polar.d };
    notes.say("חילוק בהצגה קוטבית: מחלקים את הערכים המוחלטים ומחסרים את הזוויות", r`\frac{${cis(a.polar.r, a.polar.d)}}{${cis(b.polar.r, b.polar.d)}}=${zero(p.r - 1) ? "" : W(p.r)}\operatorname{cis}\left(${degreesTex(a.polar.d)}-${degreesTex(b.polar.d)}\right)=${cis(p.r, turn(p.d))}`);
    return { z: back(p), polar: { r: p.r, d: turn(p.d) } };
  }
  const [x, y] = [flat(a, notes), flat(b, notes)];
  const z = div(x, y);
  if (isReal(y)) {
    if (!isReal(x)) notes.say("מחלקים כל חלק בנפרד", chain(r`\frac{${C(x)}}{${C(y)}}`, C(z)));
    return { z };
  }
  // for a pure imaginary number i itself is enough
  const q = zero(y.re) ? cx(0, -1) : conj(y);
  const [top, bottom] = [mul(x, q), mul(y, q)];
  notes.say(zero(y.re) ? "כופלים את המונה ואת המכנה ב-$-i$, כדי שהמכנה יהיה ממשי" : "כופלים את המונה ואת המכנה בצמוד של המכנה", chain(r`\frac{${C(x)}}{${C(y)}}`, r`\frac{${near(x, cx(1)) ? C(q) : `${paren(x)}${paren(q)}`}}{${paren(y)}${paren(q)}}`, r`\frac{${C(top)}}{${C(bottom)}}`, C(z)));
  return { z };
}

export function raised(a: Known, n: number, notes: Notes, name: string): Known {
  const z = power(a.z, n);
  if (isReal(a.z) && !a.polar) return { z };
  // i¹⁷ = i
  if (near(a.z, cx(0, 1)) && n > 1) {
    const rest = n % 4;
    notes.say("חזקות של $i$ חוזרות על עצמן בכל 4", n < 4 ? `i^{${n}}=${C(z)}` : r`i^{${n}}=i^{4\cdot ${Math.floor(n / 4)}${rest ? `+${rest}` : ""}}${rest ? `=i^{${rest}}` : ""}=${C(z)}`);
    return { z };
  }
  if (n === 2 && !a.polar) {
    const { re, im } = a.z;
    if (zero(re)) notes.say("$i^2=-1$", chain(r`\left(${C(a.z)}\right)^2`, C(z)));
    else notes.say("ריבוע של סכום, ו-$i^2=-1$", chain(r`\left(${C(a.z)}\right)^2`, `${sq(re)}${2 * re * im < 0 ? "-" : "+"}${C(cx(0, Math.abs(2 * re * im)))}+${sqC(cx(0, im))}`, `${W(re * re)}${2 * re * im < 0 ? "-" : "+"}${C(cx(0, Math.abs(2 * re * im)))}-${W(im * im)}`, C(z)));
    return { z };
  }
  if (!a.polar && !isNice(arg(a.z)) && n > 1 && n <= 6) {
    // the angle isn't a known one, so multiplying keeps the numbers exact
    let out: Known = raised(a, 2, notes, name);
    if (n >= 4) out = raised(out, 2, notes, name);
    for (let k = n >= 4 ? 4 : 2; k < n; k += k === 4 && n === 6 ? 2 : 1) out = product(out, k === 4 && n === 6 ? { z: power(a.z, 2) } : { z: a.z }, notes);
    return out;
  }
  const p = a.polar ?? toPolar(a.z, name, notes);
  const big = p.d * n;
  const d = turn(big);
  notes.say("משפט דה-מואבר", r`${a.polar ? r`\left(${cis(p.r, p.d)}\right)` : a.z ? r`\left(${C(a.z)}\right)` : name}^{${n}}=${zero(p.r - 1) ? "" : r`${/^\d+$/.test(W(p.r)) ? W(p.r) : r`\left(${W(p.r)}\right)`}^{${n}}`}\operatorname{cis}\left(${n}\cdot ${degreesTex(p.d)}\right)=${cis(p.r ** n, big)}`);
  if (!zero(d - big)) notes.say("מורידים סיבובים שלמים של $360^{\\circ}$", `${cis(p.r ** n, big)}=${cis(p.r ** n, d)}`);
  return { z, polar: { r: p.r ** n, d } };
}

/** The algebraic form of a number that is known in polar form. */
export function flat(a: Known, notes: Notes): Complex {
  if (a.polar) fromPolar(a.polar, notes, "עוברים להצגה אלגברית");
  return a.z;
}

function work(e: Expr, notes: Notes): Known {
  if (literal(e)) return { z: value(e) };
  const p = polarOf(e);
  if (p) return { z: back(p), polar: p };
  if (e.t === "neg") { const a = work(e.a, notes); return { z: cx(-a.z.re + 0, -a.z.im + 0) }; }
  if (e.t === "bin") {
    if (e.op === "^") {
      const n = value(e.b);
      if (!isReal(n) || !Number.isInteger(n.re) || (Math.abs(n.re) > 200 && !unit(e.a))) throw new NoWay("אפשר להעלות כאן רק בחזקה שלמה");
      if (n.re === 0) return { z: cx(1) };
      const a = work(e.a, notes);
      if (n.re > 0) return n.re === 1 ? a : raised(a, n.re, notes, "z");
      const up = n.re === -1 ? a : raised(a, -n.re, notes, "z");
      notes.tell("חזקה שלילית היא ההופכי.");
      return quotient(up.polar ? { z: cx(1), polar: { r: 1, d: 0 } } : { z: cx(1) }, up, notes);
    }
    const [a, b] = [work(e.a, notes), work(e.b, notes)];
    if (e.op === "*") return product(a, b, notes);
    if (e.op === "/") return quotient(a, b, notes);
    const [x, y] = [flat(a, notes), flat(b, notes)];
    const z = e.op === "+" ? add(x, y) : add(x, cx(-y.re, -y.im));
    if (!isReal(x) || !isReal(y)) notes.say("מחברים חלק ממשי עם ממשי, ומדומה עם מדומה", chain(e.op === "+" ? joined([C(x), C(y)]) : `${C(x)}-${paren(y)}`, C(z)));
    return { z };
  }
  if (e.t === "call") {
    const a = work(e.args[0], notes);
    const z = value(e);
    if (e.fn === "conj") {
      notes.say("הצמוד: משנים את הסימן של החלק המדומה", r`\overline{${a.polar ? cis(a.polar.r, a.polar.d) : C(a.z)}}=${a.polar ? cis(a.polar.r, turn(-a.polar.d)) : C(z)}`);
      return a.polar ? { z, polar: { r: a.polar.r, d: turn(-a.polar.d) } } : { z };
    }
    if (e.fn === "abs") {
      const x = a.z;
      const root = r`\sqrt{${W(x.re ** 2 + x.im ** 2)}}`;
      notes.say("הערך המוחלט", a.polar ? r`\left|${cis(a.polar.r, a.polar.d)}\right|=${W(a.polar.r)}` : chain(r`\left|${C(x)}\right|`, r`\sqrt{${sq(x.re)}+${sq(x.im)}}`, root, W(abs(x))));
      return { z };
    }
    if (e.fn === "Re" || e.fn === "Im") {
      const x = flat(a, notes);
      notes.say(e.fn === "Re" ? "החלק הממשי" : "החלק המדומה (בלי $i$)", r`\operatorname{${e.fn}}\left(${C(x)}\right)=${C(z)}`);
      return { z };
    }
    if (e.fn === "sqrt" && isReal(a.z)) {
      notes.say("שורש של מספר שלילי", chain(r`\sqrt{${C(a.z)}}`, C(z)));
      return { z };
    }
    return { z };
  }
  return { z: value(e) };
}

/** The value of an expression, and then |z|, θ and the conjugate of the result. */
export function calculate(e: Expr): Answer {
  if (hasZ(e)) throw new NoWay("בחישוב אין נעלם. למשוואה עם z בוחרים \"משוואה\"");
  const notes = new Notes();
  const only = known(e);
  const shown = show(e);
  if (!only) notes.say("הביטוי", shown);
  const end = work(e, notes);
  const z = value(e);
  if (end.polar) fromPolar(end.polar, notes, only ? "מהצגה קוטבית לאלגברית" : "ההצגה האלגברית");
  if (!only) notes.tell(`**התוצאה:** $z${eq(z)}$.`);
  if (isNone(z)) return { question: `חשב: $${shown}$.`, steps: notes.steps, verified: near(end.z, z) };
  if (!end.polar) toPolar(z, "z", notes);
  if (!isReal(z)) notes.say("הצמוד", r`\overline{z}${eq(conj(z))}`);
  return {
    question: only ? `נתון המספר $z=${shown}$. מצא את ההצגה ה${end.polar ? "אלגברית" : "קוטבית"} ואת הצמוד שלו.` : `חשב את $z=${shown}$, ומצא את ההצגה הקוטבית שלו.`,
    steps: notes.steps,
    verified: near(end.z, z),
    drawing: buildGauss({ points: [{ label: "z", z }], vectors: true, conjugates: !isReal(z), polygon: false, circles: [] }),
  };
}
