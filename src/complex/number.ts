import { evaluate, parseExpr, type Expr } from "../investigate/expr";
import { nice } from "../draw/nice";
import { latexToGgb } from "../solve/latexToGgb";
import { Notes, NoWay } from "../steps/common";
import { written } from "../steps/radical";
import { W } from "../analytic/curve";

export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im });
export const zero = (v: number) => Math.abs(v) < 1e-10;
export const isReal = (z: Cx) => zero(z.im);
export const isNothing = (z: Cx) => zero(z.re) && zero(z.im);
export const add = (a: Cx, b: Cx, k = 1) => cx(a.re + k * b.re, a.im + k * b.im);
export const mul = (a: Cx, b: Cx) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const conj = (a: Cx) => cx(a.re, -a.im);
export const abs = (a: Cx) => Math.hypot(a.re, a.im);
export const over = (a: Cx, b: Cx) => { const d = b.re ** 2 + b.im ** 2; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
export const cis = (r: number, deg: number) => cx(r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180));
/** 0 ≤ θ < 360 */
export const angle = (z: Cx) => { const a = ((Math.atan2(z.im, z.re) * 180) / Math.PI + 360) % 360; return Math.abs(a - 360) < 1e-9 ? 0 : a; };
export const same = (a: Cx, b: Cx) => Math.hypot(a.re - b.re, a.im - b.im) < 1e-7 * (1 + abs(a) + abs(b));
export function pow(z: Cx, n: number): Cx {
  let out = cx(1);
  for (let i = 0; i < Math.abs(n); i++) out = mul(out, z);
  return n < 0 ? over(cx(1), out) : out;
}

// ---------- writing ----------

const isLongSum = (s: string) => /[+-]/.test(s.replace(/^-/, "").replace(/\{[^{}]*\}/g, ""));
/** 3-2i, i, (1+√2)i */
export function C(z: Cx): string {
  const [re, im] = [zero(z.re) ? 0 : z.re, zero(z.im) ? 0 : z.im];
  if (!im) return W(re);
  const w = W(Math.abs(im));
  const own = W(im);
  const size = isLongSum(own) ? `\\left(${own}\\right)` : w === "1" ? "" : w;
  const sign = !isLongSum(own) && im < 0 ? "-" : "";
  return re ? `${W(re)}${sign || "+"}${size}i` : `${sign}${size}i`;
}
/** Inside a product. */
export const P = (z: Cx) => { const s = C(z); return s.startsWith("-") || isLongSum(s) ? `\\left(${s}\\right)` : s; };
export const exact = (z: Cx) => [z.re, z.im].every((v) => zero(v) || written(v).exact);
export const eqC = (z: Cx) => `${exact(z) ? "=" : "\\approx "}${C(z)}`;
export const degreesExact = (a: number) => Math.abs(a * 8 - Math.round(a * 8)) < 1e-7;
export const D = (a: number) => (degreesExact(a) ? `${nice(Math.round(a * 8) / 8, 3).latex.includes("frac") ? Number(a.toFixed(3)) : nice(a).latex}^{\\circ}` : `${Number(a.toFixed(2))}^{\\circ}`);
export const polarTex = (r: number, deg: number) => `${Math.abs(r - 1) < 1e-12 ? "" : W(r)}\\operatorname{cis}\\left(${D(deg)}\\right)`;
export const eqD = (a: number) => (degreesExact(a) ? "=" : "\\approx ");

// ---------- reading ----------

/** The argument in braces or brackets that starts at i. */
function group(s: string, i: number): [string, number] | null {
  const pairs: Record<string, string> = { "{": "}", "(": ")" };
  const close = pairs[s[i]];
  if (!close) return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === s[i]) depth++;
    else if (s[j] === close && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}
/** \overline{…} becomes arctan(…), a function that has no other use with complex numbers, and cis θ is written with cos and sin. */
export function readComplex(latex: string): Expr {
  let s = latex.replace(/\\left(?=[({[])|\\right(?=[)}\]])/g, "").replace(/\\(?:mathrm|operatorname|text)\{(cis|Re|Im)\}/g, "\\$1 ").replace(/(?<!\\)\bcis\b/g, "\\cis ").replace(/\^\{?\s*\\circ\s*\}?|°/g, "");
  const replace = (name: RegExp, by: (inside: string) => string) => {
    for (let m = name.exec(s); m; m = name.exec(s)) {
      let i = m.index + m[0].length;
      while (s[i] === " ") i++;
      const g = group(s, i);
      const plain = /^-?[\d.]+|^\\?[a-z]/.exec(s.slice(i));
      const [inside, end] = g ?? (plain ? [plain[0], i + plain[0].length] : ["", i]);
      if (!inside) throw new NoWay("חסר ביטוי אחרי הסימן של הצמוד, של cis או של Re");
      s = s.slice(0, m.index) + by(inside) + s.slice(end);
    }
  };
  replace(/\\(?:overline|bar)(?![a-zA-Z])/, (x) => `\\arctan\\left(${x}\\right)`);
  replace(/\\cis(?![a-zA-Z])/, (x) => `\\left(\\cos\\left(${x}\\right)+i\\sin\\left(${x}\\right)\\right)`);
  replace(/\\Re(?![a-zA-Z])/, (x) => `\\frac{${x}+\\arctan\\left(${x}\\right)}{2}`);
  replace(/\\Im(?![a-zA-Z])/, (x) => `\\frac{${x}-\\arctan\\left(${x}\\right)}{2i}`);
  s = s.replace(/\\(?:vert|lvert|rvert|mid)\b/g, "|");
  try {
    return parseExpr(latexToGgb(s).ggb);
  } catch (e) {
    const text = (e as Error).message;
    throw new NoWay(/[א-ת]/.test(text) ? text : "לא הצלחתי לקרוא את הביטוי. כותבים למשל (1+i)^{8}, או \\frac{3+i}{1-2i}");
  }
}
export const lettersIn = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var" && e.name !== "i") out.add(e.name);
  else if (e.t === "neg") lettersIn(e.a, out);
  else if (e.t === "bin") { lettersIn(e.a, out); lettersIn(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => lettersIn(x, out));
  return out;
};

const hasPi = (e: Expr): boolean => (e.t === "const" ? e.name === "pi" : e.t === "neg" ? hasPi(e.a) : e.t === "bin" ? hasPi(e.a) || hasPi(e.b) : e.t === "call" && e.args.some(hasPi));

/** cos θ + i sin θ, in degrees. */
export function cisAngle(x: Expr): number | null {
  if (x.t !== "bin" || x.op !== "+" || x.a.t !== "call" || x.a.fn !== "cos" || x.b.t !== "bin" || x.b.op !== "*" || x.b.b.t !== "call" || x.b.b.fn !== "sin") return null;
  const [a, b] = [x.a.args[0], x.b.b.args[0]];
  if (lettersIn(a).size || lettersIn(b).size) return null;
  const v = evaluate(a, {});
  return v === evaluate(b, {}) ? (hasPi(a) ? (v * 180) / Math.PI : v) : null;
}
export interface Polar { r: number; deg: number; lengths: string; angles: string; parts: number; divides: boolean }
/** A product or a quotient of numbers that are all in the polar form. */
export function polarOf(e: Expr): Polar | null {
  const own = cisAngle(e);
  if (own !== null) return { r: 1, deg: own, lengths: "", angles: D(own), parts: 1, divides: false };
  if (e.t === "bin" && (e.op === "*" || e.op === "/")) {
    const [a, b] = [polarOf(e.a), polarOf(e.b)];
    if (!a || !b) return null;
    const by = e.op === "*";
    const second = b.angles.startsWith("-") || /[+-]/.test(b.angles) ? `\\left(${b.angles}\\right)` : b.angles;
    return {
      r: by ? a.r * b.r : a.r / b.r, deg: by ? a.deg + b.deg : a.deg - b.deg, parts: a.parts + b.parts, divides: !by || a.divides || b.divides,
      lengths: by ? [a.lengths, b.lengths].filter(Boolean).join("\\cdot ") : b.lengths ? `\\frac{${a.lengths || 1}}{${b.lengths}}` : a.lengths,
      angles: !b.angles ? a.angles : !a.angles ? (by ? b.angles : `-${second}`) : `${a.angles}${by ? "+" : "-"}${second}`,
    };
  }
  if (lettersIn(e).size) return null;
  try {
    const v = valueOf(e);
    return isReal(v) && v.re > 0 ? { r: v.re, deg: 0, lengths: N(v.re), angles: "", parts: 0, divides: false } : null;
  } catch {
    return null;
  }
}

/** The value of e when z is known. With `notes`, every step that is worth writing is written. */
export function valueOf(e: Expr, z: Cx | null = null, notes: Notes | null = null): Cx {
  const go = (x: Expr) => valueOf(x, z, notes);
  switch (e.t) {
    case "num": return cx(e.v);
    case "const": return cx(e.name === "pi" ? Math.PI : Math.E);
    case "var":
      if (e.name === "i") return cx(0, 1);
      if (z && e.name === "z") return z;
      throw new NoWay(`לא מכיר את ${e.name}. במצב הזה כותבים רק מספרים ו-i`);
    case "neg": { const a = go(e.a); return cx(-a.re, -a.im); }
    case "call": {
      if (e.fn === "sin" || e.fn === "cos") {
        const a = evaluate(e.args[0], {});
        const rad = hasPi(e.args[0]) ? a : (a * Math.PI) / 180;
        const v = Math[e.fn](rad);
        return cx(Math.abs(v) < 1e-15 ? 0 : v);
      }
      const a = go(e.args[0]);
      if (e.fn === "atan") {
        if (notes && !isReal(a)) notes.say("המספר הצמוד: משנים את הסימן של החלק המדומה", `\\overline{${C(a)}}=${C(conj(a))}`);
        return conj(a);
      }
      if (e.fn === "abs") {
        if (notes && !isReal(a)) notes.say("הערך המוחלט: המרחק מהראשית", `\\left|${C(a)}\\right|=\\sqrt{${base(a.re)}^{2}+${base(a.im)}^{2}}${eqC(cx(abs(a)))}`);
        return cx(abs(a));
      }
      if (e.fn === "sqrt" && isReal(a)) return a.re < 0 ? cx(0, Math.sqrt(-a.re)) : cx(Math.sqrt(a.re));
      throw new NoWay("אפשר להשתמש בארבע פעולות החשבון, בחזקה שלמה, בשורש של מספר ממשי, בערך מוחלט, בצמוד וב-cis");
    }
    case "bin": {
      const [a, b] = [go(e.a), go(e.b)];
      if (e.op === "+") return add(a, b);
      if (e.op === "-") return add(a, b, -1);
      if (e.op === "*") return product(a, b, notes);
      if (e.op === "/") return quotient(a, b, notes);
      if (!isReal(b) || Math.abs(b.re - Math.round(b.re)) > 1e-9) throw new NoWay("אפשר להעלות מספר מרוכב רק בחזקה שלמה");
      if (Math.abs(b.re) > 5000) throw new NoWay("החזקה גדולה מדי");
      return raised(a, Math.round(b.re), notes);
    }
  }
}
/** Whole numbers are written as they are, also the big ones. */
const N = (v: number) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : W(v));
const base = (v: number) => { const s = W(v); return s.startsWith("-") || s.length > 2 ? `\\left(${s}\\right)` : s; };
const terms = (parts: readonly Cx[]) => parts.filter((p) => !isNothing(p)).map(C).reduce((s, p) => (s ? (p.startsWith("-") ? s + p : `${s}+${p}`) : p), "");

export function product(a: Cx, b: Cx, notes: Notes | null): Cx {
  const out = mul(a, b);
  if (notes && !isReal(a) && !isReal(b)) {
    const [p, q] = [a, b].map((z) => [cx(z.re), cx(0, z.im)].filter((x) => !isNothing(x)));
    const all = p.flatMap((x) => q.map((y) => mul(x, y)));
    notes.say("פותחים סוגריים, ו-$i^2=-1$", `${P(a)}${P(b).startsWith("\\left") ? "" : "\\cdot "}${P(b)}=${all.length > 1 ? `${terms(all)}=` : ""}${C(out)}`);
  }
  return out;
}
export function quotient(a: Cx, b: Cx, notes: Notes | null): Cx {
  if (isNothing(b)) throw new NoWay("יש כאן חילוק באפס");
  const out = over(a, b);
  if (notes && !isReal(b)) {
    const c = conj(b);
    const top = mul(a, c);
    const under = b.re ** 2 + b.im ** 2;
    if (zero(b.re)) {
      const t = mul(a, cx(0, -1));
      notes.say("כופלים את המונה ואת המכנה ב-$-i$", `\\frac{${C(a)}}{${C(b)}}=\\frac{${P(a)}\\cdot\\left(-i\\right)}{${P(b)}\\cdot\\left(-i\\right)}=\\frac{${C(t)}}{${W(b.im)}}${eqC(out)}`);
    } else notes.say("כופלים את המונה ואת המכנה בצמוד של המכנה", `\\frac{${C(a)}}{${C(b)}}=\\frac{${P(a)}${P(c)}}{${P(b)}${P(c)}}=\\frac{${C(top)}}{${zero(b.re) ? "" : `${base(b.re)}^{2}+${base(b.im)}^{2}`}}=\\frac{${C(top)}}{${W(under)}}${eqC(out)}`);
  }
  return out;
}
function raised(a: Cx, n: number, notes: Notes | null): Cx {
  if (n === 0) return cx(1);
  if (n < 0) {
    const up = raised(a, -n, notes);
    return quotient(cx(1), up, notes);
  }
  if (!notes || isReal(a) || n === 1) return n > 60 ? cis(abs(a) ** n, angle(a) * n) : pow(a, n);
  if (zero(a.re)) {
    const k = n % 4;
    const unit = [cx(1), cx(0, 1), cx(-1), cx(0, -1)][k];
    const out = cx(unit.re * a.im ** n, unit.im * a.im ** n);
    const own = Math.abs(a.im - 1) < 1e-12;
    notes.say("החזקות של $i$ חוזרות על עצמן בכל 4: $i,\\ -1,\\ -i,\\ 1$", `${own ? "" : `\\left(${C(a)}\\right)^{${n}}=${base(a.im)}^{${n}}\\cdot `}i^{${n}}=${own ? "" : `${W(a.im ** n)}\\cdot `}i^{4\\cdot ${Math.floor(n / 4)}+${k}}${own ? "" : ""}=${own ? C(unit) : `${W(a.im ** n)}\\cdot ${P(unit)}=${C(out)}`}`.replace(/i\^\{4\\cdot 0\+(\d)\}=/, ""));
    return out;
  }
  if (n === 2) {
    const out = mul(a, a);
    notes.say("נוסחת הכפל המקוצר, ו-$i^2=-1$", `${P(a)}^{2}=${terms([cx(a.re ** 2), cx(0, 2 * a.re * a.im), cx(-(a.im ** 2))])}=${C(out)}`);
    return out;
  }
  if (degreesExact(angle(a)) || n > 6) {
    const p = toPolar(a, notes);
    return deMoivre(p.r, p.deg, n, notes, P(a));
  }
  // an angle without a tidy value: by squares
  let out = raised(a, 2, notes);
  for (let k = 2; k < n; ) {
    if (n % 4 === 0 && k === 2) { out = raised(out, 2, notes); k = 4; } else { out = product(out, a, notes); k++; }
  }
  return out;
}
/** (r cis θ)ⁿ = rⁿ cis nθ */
export function deMoivre(r: number, deg: number, n: number, notes: Notes, name?: string): Cx {
  const full = deg * n;
  const less = ((full % 360) + 360) % 360;
  notes.say("משפט דה־מואבר: $\\left(r\\operatorname{cis}\\theta\\right)^n=r^n\\operatorname{cis}\\left(n\\theta\\right)$", `${name ? `${name}^{${n}}=` : ""}${Math.abs(r - 1) < 1e-12 ? "" : `${base(r)}^{${n}}`}\\operatorname{cis}\\left(${n}\\cdot ${D(deg)}\\right)=${polarTex(r ** n, full)}`);
  const turns = Math.round((full - less) / 360);
  if (turns) notes.say(`מורידים ${turns === 1 ? "סיבוב שלם" : `${turns} סיבובים שלמים`}`, `${D(full)}-${turns}\\cdot 360^{\\circ}${eqD(less)}${D(less)}`);
  const out = cis(r ** n, less);
  const clean = cx(zero(out.re / r ** n) ? 0 : out.re, zero(out.im / r ** n) ? 0 : out.im);
  notes.say("חוזרים להצגה האלגברית", `${polarTex(r ** n, less)}${eqC(clean)}`);
  return clean;
}

/** r and θ, with the quadrant. */
export function toPolar(z: Cx, notes: Notes, name = ""): { r: number; deg: number } {
  const [r, deg] = [abs(z), angle(z)];
  const start = name ? `${name}=` : "";
  if (zero(z.im) || zero(z.re)) {
    const where = zero(z.im) ? (z.re > 0 ? "הציר הממשי החיובי" : "הציר הממשי השלילי") : z.im > 0 ? "הציר המדומה החיובי" : "הציר המדומה השלילי";
    notes.say(`המספר נמצא על ${where}, ולכן הזווית ידועה`, `${C(z)}=${polarTex(r, deg)}`);
    return { r, deg };
  }
  const under = N(z.re ** 2 + z.im ** 2);
  notes.say("המרחק מהראשית", `r=\\sqrt{${base(z.re)}^{2}+${base(z.im)}^{2}}=\\sqrt{${under}}${N(r) === `\\sqrt{${under}}` ? "" : `${written(r).exact || N(r) === String(Math.round(r)) ? "=" : "\\approx "}${N(r)}`}`);
  const quarter = z.re > 0 ? (z.im > 0 ? 1 : 4) : z.im > 0 ? 2 : 3;
  const acute = (Math.atan(Math.abs(z.im / z.re)) * 180) / Math.PI;
  notes.say("הזווית החדה עם הציר הממשי", `\\tan\\alpha=\\frac{\\left|b\\right|}{\\left|a\\right|}=\\frac{${W(Math.abs(z.im))}}{${W(Math.abs(z.re))}}\\ \\Rightarrow\\ \\alpha${eqD(acute)}${D(acute)}`);
  const by = ["", `\\theta=\\alpha${eqD(deg)}${D(deg)}`, `\\theta=180^{\\circ}-${D(acute)}${eqD(deg)}${D(deg)}`, `\\theta=180^{\\circ}+${D(acute)}${eqD(deg)}${D(deg)}`, `\\theta=360^{\\circ}-${D(acute)}${eqD(deg)}${D(deg)}`][quarter];
  notes.say(`$a${z.re > 0 ? ">" : "<"}0$ ו-$b${z.im > 0 ? ">" : "<"}0$, ולכן המספר ברביע ה${["", "ראשון", "שני", "שלישי", "רביעי"][quarter]}`, by);
  notes.say("ההצגה הקוטבית", `${start}${C(z)}${eqD(deg)}${polarTex(r, deg)}`);
  return { r, deg };
}
