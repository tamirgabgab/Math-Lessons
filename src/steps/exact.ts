import { hasVariable, termsOf } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { bin, call, evaluate, neg, num, variable, type Expr } from "../investigate/expr";
import { Angles, type Unit } from "../trig/angles";
import { fraction, Notes, NoWay, parts, tex, type Solved } from "./common";
import { add, addValues, boxed, divide, invertValue, minus, mul, mulValues, plain, rational, rootOf, rootOfSum, scale, sizeOf, surdTex, valueTex, type Surd, type Value } from "./surdSum";

/** Exact values: sin 15°, tan(arcsin 3/5), arctan 2 + arctan 3. */
type Fn = "sin" | "cos" | "tan" | "cot";
type Arc = "asin" | "acos" | "atan";
type Call = Extract<Expr, { t: "call" }>;
const isTrig = (e: Expr): e is Call & { fn: Fn } => e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn);
const isArc = (e: Expr): e is Call & { fn: Arc } => e.t === "call" && /^a(sin|cos|tan)$/.test(e.fn);
const holdsPi = (e: Expr) => parts(e, (x) => x.t === "const" && x.name === "pi").length > 0;
const holdsArc = (e: Expr) => parts(e, isArc).length > 0;
const DEG = Math.PI / 180;
const FN: Record<Fn, string> = { sin: "\\sin", cos: "\\cos", tan: "\\tan", cot: "\\cot" };
export const ARC: Record<Arc, { name: string; of: Fn; range: [number, number]; open: boolean; word: string }> = {
  asin: { name: "\\arcsin", of: "sin", range: [-90, 90], open: false, word: "הסינוס" },
  acos: { name: "\\arccos", of: "cos", range: [0, 180], open: false, word: "הקוסינוס" },
  atan: { name: "\\arctan", of: "tan", range: [-90, 90], open: true, word: "הטנגנס" },
};
/** "between −π/2 and π/2" */
export const rangeTex = (fn: Arc, unit: Unit, name: string) => { const { range: [a, b], open } = ARC[fn]; const A = new Angles(unit); const s = open ? "<" : "\\le "; const t = (d: number) => A.tex(unit === "deg" ? d : d * DEG); return `${t(a)}${s}${name}${s}${t(b)}`; };

/** Is there something here that this file knows? Numbers inside sin…, or arcs. */
export function wantsExact(e: Expr): boolean {
  const waves = parts(e, isTrig) as Call[];
  const arcs = parts(e, isArc) as Call[];
  if (!hasVariable(e)) return waves.length + arcs.length > 0;
  return waves.some((w) => holdsArc(w.args[0])) && waves.every((w) => holdsArc(w.args[0]));
}

const TABLE: Record<Fn, Record<number, Surd | null>> = {
  sin: { 0: [], 30: rational(1, 2), 45: rootOf(1, 2), 60: scale(rootOf(3), 1, 2), 90: rational(1) },
  cos: { 0: rational(1), 30: scale(rootOf(3), 1, 2), 45: rootOf(1, 2), 60: rational(1, 2), 90: [] },
  tan: { 0: [], 30: rootOf(1, 3), 45: rational(1), 60: rootOf(3), 90: null },
  cot: { 0: null, 30: rootOf(3), 45: rational(1), 60: rootOf(1, 3), 90: [] },
};

export function exactSteps(e0: Expr, { degrees = false, half = false }: { degrees?: boolean; half?: boolean } = {}): Solved {
  if (hasVariable(e0)) return withLetters(e0);
  const notes = new Notes();
  const e = radians(e0);
  const value = evaluate(e, {});
  for (const a of parts(e, isArc) as (Call & { fn: Arc })[]) if (a.fn !== "atan" && Math.abs(evaluate(a.args[0], {})) > 1 + 1e-12) throw new NoWay(`${ARC[a.fn].word} של זווית הוא בין $-1$ ל-$1$, ולכן $${tex(a)}$ לא מוגדר`);
  if (!Number.isFinite(value)) throw new NoWay("הביטוי לא מוגדר");
  const unit: Unit = degrees || !holdsPi(e0) && (parts(e0, isTrig) as Call[]).some((w) => !holdsArc(w.args[0])) ? "deg" : "rad";
  const A = new Angles(unit);
  /** An angle in degrees, written in the unit of the exercise. */
  const T = (d: number) => A.tex(unit === "deg" ? d : d * DEG);
  const wave = (fn: Fn, d: number) => { const t = T(d); return `${FN[fn]} ${/^-/.test(t) ? `\\left(${t}\\right)` : t}`; };
  let halved = false;
  const done = new Map<string, Value>();

  // an angle at the end: arcsin(1/2), arctan 2 + arctan 3
  const angle = holdsArc(e) && !parts(e, isTrig).some((w) => holdsArc((w as Call).args[0])) ? angleOf(e) : null;
  if (angle && angle.arcs.length) return angleAnswer(angle);

  notes.aside("הביטוי", label(e));
  const v = valueOf(e);
  if (!v) throw new NoWay(`לביטוי הזה אין ערך מדויק פשוט. בקירוב: ${Number(value.toFixed(4))}`);
  const answer = valueTex(v);
  const lone = isTrig(e);
  if (!lone || !notes.steps[notes.steps.length - 1].latex?.endsWith(`=${answer}`)) notes.say(lone ? "התשובה" : "מציבים את הערכים ומחשבים", `${label(e)}=${answer}`);
  if (/sqrt/.test(answer)) notes.aside("בדיקה במחשבון", `${label(e)}\\approx ${Number(value.toFixed(4))}`);
  return { steps: notes.steps, answer, verified: Math.abs(sizeOf(v) - value) < 1e-9 * (1 + Math.abs(value)) && (!half || halved), note: !degrees && !holdsPi(e0) && parts(e0, isTrig).some((w) => !holdsArc((w as Call).args[0]) && evaluate((w as Call).args[0], {}) !== 0) ? "זווית בלי π נקראת כאן כזווית במעלות." : undefined };

  /** A plain number inside sin… is in degrees. */
  function radians(x: Expr): Expr {
    if (isTrig(x)) return call(x.fn, inside(x.args[0]));
    if (x.t === "neg") return { t: "neg", a: radians(x.a) };
    if (x.t === "bin") return { ...x, a: radians(x.a), b: radians(x.b) };
    return x.t === "call" ? { ...x, args: x.args.map(radians) } : x;
  }
  function inside(a: Expr): Expr {
    if (!holdsArc(a)) return holdsPi(a) || evaluate(a, {}) === 0 ? a : num(evaluate(a, {}) * DEG);
    if (a.t === "bin" && (a.op === "+" || a.op === "-")) return { ...a, a: inside(a.a), b: inside(a.b) };
    return a.t === "neg" ? { t: "neg", a: inside(a.a) } : a;
  }
  function label(x: Expr): string {
    const go = (y: Expr): Expr => {
      if (isTrig(y) && !holdsArc(y.args[0])) { const t = T(evaluate(y.args[0], {}) / DEG); return call(y.fn, variable(/^-/.test(t) ? `\\left(${t}\\right)` : t)); }
      if (isTrig(y)) return call(y.fn, y.args[0]);
      if (y.t === "neg") return { t: "neg", a: go(y.a) };
      if (y.t === "bin") return { ...y, a: go(y.a), b: go(y.b) };
      return y.t === "call" ? { ...y, args: y.args.map(go) } : y;
    };
    return tex(go(x)).replace(/\\left\(\\left\(([^()]*)\\right\)\\right\)/g, "\\left($1\\right)");
  }

  // ---------- the value of an expression ----------

  function valueOf(x: Expr): Value | null {
    if (x.t === "num") { const f = fraction(x.v, 5000); return f && plain(rational(f[0], f[1])); }
    if (x.t === "neg") { const a = valueOf(x.a); return a && { ...a, s: scale(a.s, -1) }; }
    if (x.t === "bin") {
      const a = valueOf(x.a);
      if (!a) return null;
      if (x.op === "^") {
        const k = fraction(evaluate(x.b, {}), 4);
        if (!k || Math.abs(k[0]) > 12) return null;
        let base: Value | null = a;
        if (k[1] === 2) base = a.root ? null : rootOfSum(a.s);
        else if (k[1] !== 1) return null;
        let out: Value | null = plain(rational(1));
        for (let i = 0; i < Math.abs(k[0]) && out && base; i++) out = mulValues(out, base);
        return base && out && (k[0] < 0 ? invertValue(out) : out);
      }
      const b = valueOf(x.b);
      if (!b) return null;
      if (x.op === "+") return addValues(a, b);
      if (x.op === "-") return addValues(a, { ...b, s: scale(b.s, -1) });
      return x.op === "*" ? mulValues(a, b) : mulValues(a, invertValue(b));
    }
    if (x.t !== "call") return null;
    if (x.fn === "sqrt") { const a = valueOf(x.args[0]); return a && !a.root ? rootOfSum(a.s) : null; }
    if (x.fn === "abs") { const a = valueOf(x.args[0]); return a && (sizeOf(a) < 0 ? { ...a, s: scale(a.s, -1) } : a); }
    if (!isTrig(x)) return null;
    const id = JSON.stringify(x);
    const known = done.get(id);
    if (known) return known;
    const g = angleOf(x.args[0]);
    if (!g) return null;
    const out = g.arcs.length ? ofArcs(x.fn as Fn, g, label(x)) : ofAngle(x.fn as Fn, g.at);
    if (out) done.set(id, out);
    return out;
  }

  // ---------- sin, cos, tan and cot of a known angle ----------

  /** The value of a table angle, or null. */
  function known(fn: Fn, d: number): Surd | null | undefined { return TABLE[fn][d]; }

  function ofAngle(fn: Fn, raw: number): Value | null {
    const f = fraction(raw, 24);
    if (!f) return null;
    const d0 = f[0] / f[1];
    const { d, sign } = reduce(fn, d0);
    const table = known(fn, d);
    if (table === null) throw new NoWay(`$${wave(fn, d0)}$ לא מוגדר`);
    if (table) {
      const v = plain(scale(table, sign));
      notes.say(d === d0 ? "ערך ידוע מהטבלה" : "הערך ידוע מהטבלה", `${wave(fn, d0)}=${sign < 0 ? "-" : ""}${d === d0 ? "" : `${wave(fn, d)}=`}${valueTex(v)}`);
      return v;
    }
    const v = acute(fn, d);
    if (!v) return null;
    const out = { ...v, s: scale(v.s, sign) };
    if (sign < 0 || d !== d0) notes.say("חוזרים לזווית המקורית", `${wave(fn, d0)}=${sign < 0 ? "-" : ""}${wave(fn, d)}=${valueTex(out)}`);
    return out;
  }

  /** The acute angle with the same value, up to a sign. */
  function reduce(fn: Fn, d0: number): { d: number; sign: number } {
    const turn = fn === "tan" || fn === "cot" ? 180 : 360;
    let d = ((d0 % turn) + turn) % turn;
    let sign = 1;
    if (Math.abs(d - d0) > 1e-9 && d0 < 0 && d0 > -180) {
      // sin(−x) = −sin x is what a student would write
      sign = fn === "cos" ? 1 : -1;
      d = -d0;
      notes.say(fn === "cos" ? "הקוסינוס הוא פונקציה זוגית" : `${fn === "sin" ? "הסינוס" : "הטנגנס"} הוא פונקציה אי־זוגית`, `${wave(fn, d0)}=${sign < 0 ? "-" : ""}${wave(fn, d)}`);
      if (d >= turn) d -= turn;
    } else if (Math.abs(d - d0) > 1e-9) notes.say(`מוסיפים או מורידים סיבובים שלמים (כפולות של $${T(turn)}$)`, `${wave(fn, d0)}=${wave(fn, d)}`);
    const from = d;
    if (d > 270) [d, sign] = [360 - d, fn === "cos" ? sign : -sign];
    else if (d > 180) [d, sign] = [d - 180, -sign];
    else if (d > 90) [d, sign] = [180 - d, fn === "sin" ? sign : -sign];
    if (from !== d) {
      const s0 = Math.sign(Math.sin(1)) * (fn === "cos" ? (from > 270 ? 1 : -1) : fn === "sin" ? (from > 180 ? -1 : 1) : -1);
      notes.say(from > 270 ? `זווית ברביע הרביעי: $${T(from)}=${T(360)}-${T(d)}$` : from > 180 ? `זווית ברביע השלישי: $${T(from)}=${T(180)}+${T(d)}$` : `זווית ברביע השני: $${T(from)}=${T(180)}-${T(d)}$`, `${wave(fn, from)}=${s0 < 0 ? "-" : ""}${wave(fn, d)}`);
    }
    return { d, sign };
  }

  function acute(fn: Fn, d: number): Value | null {
    if (fn === "cot") {
      const t = acute("tan", d);
      if (!t) return null;
      const v = invertValue(t);
      notes.say("קוטנגנס הוא ההופכי של הטנגנס", `${wave("cot", d)}=\\frac{1}{${wave("tan", d)}}=${valueTex(v)}`);
      return v;
    }
    if (!half && (d === 15 || d === 75)) return sumOf(fn, d);
    if ((half && (d === 15 || d === 75)) || (d * 2) % 15 === 0) return halfOf(fn, d);
    return d % 18 === 0 ? pentagon(fn, d) : null;
  }

  /** 75 = 45 + 30, 15 = 45 − 30 */
  function sumOf(fn: Fn, d: number): Value {
    const plus = d === 75;
    const [a, b] = [45, 30];
    const s = plus ? "+" : "-";
    const other = plus ? "-" : "+";
    const [ab, k] = [`${T(a)}${s}${T(b)}`, plus ? 1 : -1];
    const at = (f: Fn, x: number) => TABLE[f][x]!;
    const W = (f: Fn, x: number) => surdTex(at(f, x));
    notes.say(`כותבים את הזווית כ${plus ? "סכום" : "הפרש"} של זוויות מהטבלה`, `${wave(fn, d)}=${FN[fn]}\\left(${ab}\\right)`);
    if (fn === "tan") {
      notes.say(`$\\tan\\left(\\alpha${s}\\beta\\right)=\\frac{\\tan\\alpha${s}\\tan\\beta}{1${other}\\tan\\alpha\\tan\\beta}$`, `${wave(fn, d)}=\\frac{${wave(fn, a)}${s}${wave(fn, b)}}{1${other}${wave(fn, a)}\\cdot ${wave(fn, b)}}=\\frac{1${s}${W(fn, b)}}{1${other}${W(fn, b)}}`);
      const [up, low] = [scale(add(at("tan", a), scale(at("tan", b), k)), 3), scale(minus(rational(1), scale(mul(at("tan", a), at("tan", b)), k)), 3)];
      const v = divide(up, low);
      notes.say("כופלים את המונה ואת המכנה ב-3, ואחר כך בצמוד של המכנה", `=\\frac{${surdTex(up)}}{${surdTex(low)}}=\\frac{\\left(3${s}\\sqrt{3}\\right)^2}{\\left(3${other}\\sqrt{3}\\right)\\left(3${s}\\sqrt{3}\\right)}=\\frac{${surdTex(mul(up, up))}}{6}=${surdTex(v)}`);
      return plain(v);
    }
    const [f1, f2, f3, f4]: Fn[] = fn === "sin" ? ["sin", "cos", "cos", "sin"] : ["cos", "cos", "sin", "sin"];
    const mid = fn === "sin" ? s : other;
    notes.say(fn === "sin" ? `$\\sin\\left(\\alpha${s}\\beta\\right)=\\sin\\alpha\\cos\\beta${s}\\cos\\alpha\\sin\\beta$` : `$\\cos\\left(\\alpha${s}\\beta\\right)=\\cos\\alpha\\cos\\beta${other}\\sin\\alpha\\sin\\beta$`, `${wave(fn, d)}=${wave(f1, a)}\\cdot ${wave(f2, b)}${mid}${wave(f3, a)}\\cdot ${wave(f4, b)}`);
    const [p, q] = [mul(at(f1, a), at(f2, b)), mul(at(f3, a), at(f4, b))];
    const v = add(p, scale(q, mid === "+" ? 1 : -1));
    notes.say("מציבים את הערכים מהטבלה", `=${W(f1, a)}\\cdot ${W(f2, b)}${mid}${W(f3, a)}\\cdot ${W(f4, b)}=${surdTex(p)}${mid}${surdTex(q)}=${surdTex(v)}`);
    return plain(v);
  }

  function halfOf(fn: Fn, d: number): Value | null {
    halved = true;
    const twice = d * 2;
    const r = twice % 30 === 0 || twice % 45 === 0 ? quiet(twice) : null;
    const c = r ?? (() => { const v = ofAngle("cos", twice); return v && !v.root ? v.s : null; })();
    if (!c) return null;
    notes.say("הזווית היא חצי מזווית ידועה", `${T(d)}=\\frac{${T(twice)}}{2},\\qquad ${wave("cos", twice)}=${surdTex(c)}`);
    if (fn === "tan") {
      const s = rootOfSum(minus(rational(1), mul(c, c)));
      if (!s) return null;
      const v = mulValues(plain(minus(rational(1), c)), invertValue(s));
      if (!v) return null;
      notes.say("$\\tan\\frac{\\alpha}{2}=\\frac{1-\\cos\\alpha}{\\sin\\alpha}$", `${wave(fn, d)}=\\frac{1-${boxed(surdTex(c))}}{${valueTex(s)}}=${valueTex(v)}`);
      return v;
    }
    const sign = fn === "sin" ? "-" : "+";
    const in2 = scale(add(rational(1), scale(c, fn === "sin" ? -1 : 1)), 1, 2);
    const v = rootOfSum(in2)!;
    notes.say(`$\\${fn}^2\\frac{\\alpha}{2}=\\frac{1${sign}\\cos\\alpha}{2}$`, `\\${fn}^2 ${T(d)}=\\frac{1${sign}${boxed(surdTex(c))}}{2}=${surdTex(in2)}`);
    notes.say(`הזווית חדה, ולכן ${fn === "sin" ? "הסינוס" : "הקוסינוס"} חיובי, ומוציאים שורש`, `${wave(fn, d)}=\\sqrt{${surdTex(in2)}}=${valueTex(v)}`);
    if (!v.root && v.s.length > 1) notes.aside("בדיקה: מעלים את התוצאה בריבוע", `\\left(${surdTex(v.s)}\\right)^2=${surdTex(mul(v.s, v.s))}`);
    return v;
  }
  function quiet(d: number): Surd | null {
    const m = d > 90 ? 180 - d : d;
    const t = TABLE.cos[m];
    return t ? scale(t, d > 90 ? -1 : 1) : null;
  }

  /** 18°, 36°, 54° and 72°: sin 18° comes from 2·18 + 3·18 = 90. */
  function pentagon(fn: Fn, d: number): Value | null {
    const s18: Surd = scale(add(rootOf(5), rational(-1)), 1, 4);
    const c36: Surd = scale(add(rootOf(5), rational(1)), 1, 4);
    if (!done.has("18")) {
      notes.aside(`מתחילים מ-$x=${T(18)}$: $2x+3x=${T(90)}$, ולכן`, `\\sin 2x=\\cos 3x\\ \\Rightarrow\\ 2\\sin x\\cos x=4\\cos^3 x-3\\cos x`);
      notes.aside("מחלקים ב-$\\cos x\\ne 0$, ומציבים $\\cos^2x=1-\\sin^2x$", `4\\sin^2x+2\\sin x-1=0`);
      notes.aside(`$\\sin ${T(18)}$ חיובי, ולכן מתאים רק הפתרון החיובי`, `\\sin ${T(18)}=${surdTex(s18)}`);
      done.set("18", plain(s18));
    }
    const viaSin = (x: Surd, name: string, out: Fn) => {
      const v = rootOfSum(minus(rational(1), mul(x, x)))!;
      notes.say("$\\sin^2\\alpha+\\cos^2\\alpha=1$, והזווית חדה", `${wave(out, d)}=\\sqrt{1-${name}^2}=${valueTex(v)}`);
      return v;
    };
    const base = d === 18 || d === 72;
    if (!base) notes.say("$\\cos 2\\alpha=1-2\\sin^2\\alpha$", `${wave("cos", 36)}=1-2\\sin^2 ${T(18)}=${surdTex(c36)}`);
    const direct: Fn = d === 18 || d === 54 ? "sin" : "cos";
    const x = base ? s18 : c36;
    if (d === 72 || d === 54) notes.say("$\\sin\\left(90^{\\circ}-\\alpha\\right)=\\cos\\alpha$, וגם להפך", `${wave(direct, d)}=${wave(direct === "sin" ? "cos" : "sin", 90 - d)}=${surdTex(x)}`);
    if (fn === direct) return plain(x);
    const other = viaSin(x, `\\left(${surdTex(x)}\\right)`, direct === "sin" ? "cos" : "sin");
    if (fn !== "tan") return other;
    const [s, c] = direct === "sin" ? [plain(x), other] : [other, plain(x)];
    const q = mulValues(s, invertValue(c));
    const v = q?.root && rootOfSum(mul(mul(q.s, q.s), q.root)) || q;
    if (v) notes.say("$\\tan\\alpha=\\frac{\\sin\\alpha}{\\cos\\alpha}$", `${wave("tan", d)}=${valueTex(v)}`);
    return v;
  }

  // ---------- arcs ----------

  interface Combination { /** degrees */ at: number; arcs: { k: number; arc: Call }[] }
  function angleOf(x: Expr): Combination | null {
    const out: Combination = { at: 0, arcs: [] };
    for (const t of termsOf(x)) {
      if (!holdsArc(t)) { out.at += evaluate(t, {}) / DEG; continue; }
      let [k, y] = [1, t];
      while (!isArc(y)) {
        if (y.t === "neg") [k, y] = [-k, y.a];
        else if (y.t === "bin" && y.op === "*" && !holdsArc(y.a)) [k, y] = [k * evaluate(y.a, {}), y.b];
        else if (y.t === "bin" && y.op === "*" && !holdsArc(y.b)) [k, y] = [k * evaluate(y.b, {}), y.a];
        else if (y.t === "bin" && y.op === "/" && !holdsArc(y.b)) [k, y] = [k / evaluate(y.b, {}), y.a];
        else return null;
      }
      const same = out.arcs.find((a) => JSON.stringify(a.arc) === JSON.stringify(y));
      if (same) same.k += k;
      else out.arcs.push({ k, arc: y });
    }
    return Math.abs(out.at) < 1e-9 ? { ...out, at: 0 } : out;
  }

  /** sin and cos of one arc */
  function pair(arc: Call, name: string): { s: Value; c: Value } | null {
    const u = valueOf(arc.args[0]);
    if (!u) return null;
    const fn = arc.fn as Arc;
    const x = sizeOf(u);
    if (fn !== "atan" && Math.abs(x) > 1 + 1e-12) throw new NoWay(`$${tex(arc)}$ לא מוגדר: ${ARC[fn].word} של זווית הוא בין $-1$ ל-$1$`);
    const id = `arc${JSON.stringify(arc)}`;
    const u2 = mulValues(u, u)!;
    if (u2.root) return null;
    const written = `${name}=${tex(arc)}\\ \\Rightarrow\\ ${FN[ARC[fn].of]}${name.length > 1 ? " " : ""}${name}=${valueTex(u)},\\qquad ${rangeTex(fn, unit, name)}`;
    if (!done.has(id)) notes.aside("מסמנים את הזווית", written);
    done.set(id, u);
    if (fn === "atan") {
      const h = rootOfSum(add(rational(1), u2.s));
      if (!h) return null;
      const c = invertValue(h);
      const s = mulValues(u, c);
      if (!s) return null;
      notes.say("$1+\\tan^2\\alpha=\\frac{1}{\\cos^2\\alpha}$, ובתחום הזה הקוסינוס חיובי", `\\cos ${name}=\\frac{1}{\\sqrt{1+${powered(valueTex(u))}}}=${valueTex(c)},\\qquad \\sin ${name}=\\tan ${name}\\cdot\\cos ${name}=${valueTex(s)}`);
      return { s, c };
    }
    const w = rootOfSum(minus(rational(1), u2.s));
    if (!w) return null;
    const other = fn === "asin" ? "\\cos" : "\\sin";
    notes.say(`$\\sin^2\\alpha+\\cos^2\\alpha=1$, ובתחום הזה ${fn === "asin" ? "הקוסינוס" : "הסינוס"} לא שלילי`, `${other} ${name}=\\sqrt{1-${powered(valueTex(u))}}=${valueTex(w)}`);
    return fn === "asin" ? { s: u, c: w } : { s: w, c: u };
  }

  function ofArcs(fn: Fn, g: Combination, name: string): Value | null {
    // sin(arcsin x) = x
    if (g.arcs.length === 1 && g.arcs[0].k === 1 && !g.at && ARC[g.arcs[0].arc.fn as Arc].of === fn) {
      const u = valueOf(g.arcs[0].arc.args[0]);
      if (!u || (fn !== "tan" && Math.abs(sizeOf(u)) > 1 + 1e-12)) throw new NoWay(`$${tex(g.arcs[0].arc)}$ לא מוגדר`);
      notes.say("הפונקציה ההפוכה מבטלת את הפונקציה", `${name}=${valueTex(u)}`);
      return u;
    }
    const short = fn === "tan" ? tangents(g) : null;
    if (short) { notes.say("ולכן", `${name}=${valueTex(short)}`); return short; }
    const total = together(g);
    if (!total) return null;
    const { s, c, label: at, simple } = total;
    const v = fn === "sin" ? s : fn === "cos" ? c : fn === "tan" ? (c.s.length ? mulValues(s, invertValue(c)) : null) : s.s.length ? mulValues(c, invertValue(s)) : null;
    if (!v) { if (!c.s.length || !s.s.length) throw new NoWay(`$${name}$ לא מוגדר`); return null; }
    if (fn === "tan" || fn === "cot") notes.say(fn === "tan" ? "טנגנס הוא סינוס חלקי קוסינוס" : "קוטנגנס הוא קוסינוס חלקי סינוס", `${name}=\\frac{${fn === "tan" ? "\\sin" : "\\cos"} ${at}}{${fn === "tan" ? "\\cos" : "\\sin"} ${at}}=${valueTex(v)}`);
    else notes.say(simple ? "ולכן" : "התשובה", `${name}=${valueTex(v)}`);
    return v;
  }

  /** tan(α ± β) when both are arctangents: shorter than with sines. */
  function tangents(g: Combination): Value | null {
    if (g.arcs.length !== 2 || g.at || g.arcs[0].k !== 1 || Math.abs(g.arcs[1].k) !== 1 || g.arcs.some((a) => a.arc.fn !== "atan")) return null;
    const [u, w] = g.arcs.map((a) => valueOf(a.arc.args[0]));
    if (!u || !w || u.root || w.root) return null;
    const k = g.arcs[1].k;
    const [up, low] = [add(u.s, scale(w.s, k)), minus(rational(1), scale(mul(u.s, w.s), k))];
    if (!low.length) return null;
    const v = plain(divide(up, low));
    const [s, o] = k > 0 ? ["+", "-"] : ["-", "+"];
    notes.aside("מסמנים את הזוויות", `\\alpha=${tex(g.arcs[0].arc)},\\ \\beta=${tex(g.arcs[1].arc)}\\ \\Rightarrow\\ \\tan\\alpha=${valueTex(u)},\\ \\tan\\beta=${valueTex(w)}`);
    notes.say(`$\\tan\\left(\\alpha${s}\\beta\\right)=\\frac{\\tan\\alpha${s}\\tan\\beta}{1${o}\\tan\\alpha\\tan\\beta}$`, `\\tan\\left(\\alpha${s}\\beta\\right)=\\frac{${valueTex(u)}${s}${boxed(valueTex(w))}}{1${o}${boxed(valueTex(u))}\\cdot ${boxed(valueTex(w))}}=${valueTex(v)}`);
    return v;
  }

  type Pair = { s: Value; c: Value };
  /** sin and cos of the whole combination, by the formulas of a double angle and of a sum. */
  function together(g: Combination): { s: Value; c: Value; label: string; simple: boolean } | null {
    if (g.arcs.some((a) => !fraction(a.k, 2) || Math.abs(a.k) > 4)) return null;
    let all: { s: Value; c: Value; label: string } | null = null;
    const names = ["\\alpha", "\\beta", "\\gamma"];
    if (g.arcs.length > 3) return null;
    const two = (x: string) => (x.length > 7 ? `\\left(${x}\\right)` : x);
    for (const [i, { k, arc }] of g.arcs.entries()) {
      const p = pair(arc, names[i]);
      if (!p) return null;
      const m = Math.abs(k);
      let cur = { ...p, label: names[i] };
      if (m === 0.5 || m === 1.5) {
        if (cur.c.root) return null;
        const [s2, c2] = [-1, 1].map((q) => rootOfSum(scale(add(rational(1), scale(cur.c.s, q)), 1, 2)));
        if (!s2 || !c2) return null;
        const minusSin = sizeOf(cur.s) < -1e-12;
        cur = { s: minusSin ? { ...s2, s: scale(s2.s, -1) } : s2, c: c2, label: `\\frac{${names[i]}}{2}` };
        notes.say(`$\\sin^2\\frac{\\alpha}{2}=\\frac{1-\\cos\\alpha}{2}$, $\\cos^2\\frac{\\alpha}{2}=\\frac{1+\\cos\\alpha}{2}$`, `\\sin\\frac{${names[i]}}{2}=${valueTex(cur.s)},\\qquad \\cos\\frac{${names[i]}}{2}=${valueTex(cur.c)}`);
        if (m === 1.5) return null;
      } else for (let n = 2; n <= m; n++) {
        const next = sum(cur, p);
        if (!next) return null;
        cur = { ...next, label: `${n}${names[i]}` };
        notes.say(n === 2 ? "$\\sin 2\\alpha=2\\sin\\alpha\\cos\\alpha$, $\\cos 2\\alpha=\\cos^2\\alpha-\\sin^2\\alpha$" : "הנוסחאות לסכום זוויות", `\\sin ${cur.label}=${valueTex(cur.s)},\\qquad \\cos ${cur.label}=${valueTex(cur.c)}`);
      }
      if (k < 0) cur = { s: { ...cur.s, s: scale(cur.s.s, -1) }, c: cur.c, label: cur.label };
      if (!all) { all = k < 0 ? { ...cur, label: `-${cur.label}` } : cur; continue; }
      const label: string = `${all.label}${k < 0 ? "-" : "+"}${cur.label}`;
      const next: Pair | null = sum(all, cur);
      if (!next) return null;
      const sg = k < 0 ? "-" : "+";
      const shown = k < 0 ? { ...cur.s, s: scale(cur.s.s, -1) } : cur.s;
      const V = (v: Value) => boxed(valueTex(v));
      notes.say("הנוסחאות לסינוס ולקוסינוס של סכום", `\\begin{aligned} \\sin\\left(${label}\\right)&=${V(all.s)}\\cdot ${V(cur.c)}${sg}${V(all.c)}\\cdot ${V(shown)}=${valueTex(next.s)} \\\\ \\cos\\left(${label}\\right)&=${V(all.c)}\\cdot ${V(cur.c)}${k < 0 ? "+" : "-"}${V(all.s)}\\cdot ${V(shown)}=${valueTex(next.c)} \\end{aligned}`);
      all = { ...next, label };
    }
    if (!all) return null;
    if (g.at) {
      const [s, c] = (["sin", "cos"] as const).map((f) => quietly(f, g.at));
      if (!s || !c) return null;
      const next: Pair | null = sum(all, { s, c });
      if (!next) return null;
      const label: string = `${all.label}${g.at < 0 ? "-" : "+"}${T(Math.abs(g.at))}`;
      notes.say("הנוסחאות לסכום, עם הערכים מהטבלה", `\\sin\\left(${label}\\right)=${valueTex(next.s)},\\qquad \\cos\\left(${label}\\right)=${valueTex(next.c)}`);
      all = { ...next, label };
    }
    return { ...all, label: two(all.label), simple: g.arcs.length === 1 && g.arcs[0].k === 1 && !g.at };
  }
  function sum(a: Pair, b: Pair): Pair | null {
    const [p, q, r, t] = [mulValues(a.s, b.c), mulValues(a.c, b.s), mulValues(a.c, b.c), mulValues(a.s, b.s)];
    if (!p || !q || !r || !t) return null;
    const [s, c] = [addValues(p, q), addValues(r, { ...t, s: scale(t.s, -1) })];
    return s && c && { s, c };
  }
  function quietly(fn: Fn, d: number): Value | null {
    const n = notes.steps.length;
    const v = ofAngle(fn, d);
    notes.steps.length = n;
    return v;
  }

  // ---------- an angle as the answer ----------

  function angleAnswer(g: Combination): Solved {
    const deg = value / DEG;
    const nice = fraction(deg, 24);
    notes.aside("הביטוי", label(e));
    const lone = g.arcs.length === 1 && g.arcs[0].k === 1 && !g.at;
    if (lone) {
      const { arc } = g.arcs[0];
      const fn = arc.fn as Arc;
      const of = ARC[fn].of;
      const inner = arc.args[0];
      if (isTrig(inner) && !holdsArc(inner.args[0])) {
        const d0 = evaluate(inner.args[0], {}) / DEG;
        if (!nice) throw new NoWay(`לביטוי הזה אין ערך מדויק פשוט. בקירוב: ${Number(value.toFixed(4))}`);
        const inRange = Math.abs(d0 - deg) < 1e-9;
        notes.aside(`הערך של $${ARC[fn].name}$ הוא תמיד זווית בתחום`, rangeTex(fn, unit, "\\alpha"));
        if (inRange) notes.tell(`$${T(d0)}$ בתחום הזה, ולכן הפונקציות מבטלות זו את זו.`);
        else notes.say(`$${T(d0)}$ לא בתחום. מחפשים זווית בתחום ${inner.fn === of ? "עם אותו ערך" : `ש${ARC[fn].word} שלה הוא אותו מספר`}`, `${wave(inner.fn as Fn, d0)}=${wave(of, deg)}`);
      } else {
        const u = valueOf(inner);
        if (u && fn !== "atan" && Math.abs(sizeOf(u)) > 1 + 1e-12) throw new NoWay(`${ARC[fn].word} של זווית הוא בין $-1$ ל-$1$, ולכן הביטוי לא מוגדר`);
        if (!nice) throw new NoWay(`אין זווית מדויקת מהטבלה ש${ARC[fn].word} שלה הוא $${tex(inner)}$. בקירוב: ${T(Number(deg.toFixed(2)))}`.replace(/\^\{\\circ\}/, "°"));
        notes.aside(`מחפשים זווית ש${ARC[fn].word} שלה הוא $${tex(inner)}$, בתחום`, rangeTex(fn, unit, "\\alpha"));
        notes.say("הזווית המתאימה מהטבלה", `${wave(of, deg)}=${u ? valueTex(u) : tex(inner)}`);
      }
    } else {
      if (!nice) throw new NoWay(`לביטוי הזה אין ערך מדויק פשוט. בקירוב: ${Number(value.toFixed(4))} רדיאנים`);
      if (g.arcs.every((a) => { const d = evaluate(a.arc, {}) / DEG; return !!fraction(d, 24); })) {
        for (const { arc } of g.arcs) { const d = evaluate(arc, {}) / DEG; notes.aside(`הזווית מהטבלה, בתחום של $${ARC[arc.fn as Arc].name}$`, `${label(arc)}=${T(d)}`); }
      } else if (tangents(g)) {
        const lo = 180 * Math.floor((deg + 90) / 180 + 1e-9) - 90;
        notes.aside("הסכום קרוב ל", `${label(e)}\\approx ${unit === "deg" ? `${Number(deg.toFixed(1))}^{\\circ}` : Number(value.toFixed(2))}`);
        notes.say(`בין $${T(lo)}$ ל-$${T(lo + 180)}$ יש רק זווית אחת עם הטנגנס הזה`, `${g.arcs[1].k < 0 ? "\\alpha-\\beta" : "\\alpha+\\beta"}=${T(deg)}`);
      } else {
        const t = together(g);
        if (!t) throw new NoWay(`לא מצאתי דרך קצרה. בקירוב: ${Number(value.toFixed(4))} רדיאנים`);
        const lo = 180 * Math.floor(deg / 180 + 1e-9);
        notes.aside("הסכום קרוב ל", `${label(e)}\\approx ${unit === "deg" ? `${Number(deg.toFixed(1))}^{\\circ}` : Number(value.toFixed(2))}`);
        notes.say(`בין $${T(lo)}$ ל-$${T(lo + 180)}$ יש רק זווית אחת עם הקוסינוס הזה`, `\\cos ${t.label}=${valueTex(t.c)}\\ \\Rightarrow\\ ${t.label.replace(/^\\left\(|\\right\)$/g, "")}=${T(deg)}`);
      }
    }
    const answer = T(deg);
    notes.say("התשובה", `${label(e)}=${answer}${unit === "rad" && deg && nice[1] <= 2 ? `\\ \\left(${new Angles("deg").tex(deg)}\\right)` : ""}`);
    return { steps: notes.steps, answer, verified: true };
  }
}
const powered = (t: string) => (/^\d+$|^\\sqrt\{\d+\}$/.test(t) ? `${/sqrt/.test(t) ? `\\left(${t}\\right)` : t}^2` : `\\left(${t}\\right)^2`);

// ---------- with a letter inside the arc ----------

/** cos(arcsin x) = √(1 − x²) */
function withLetters(e: Expr): Solved {
  const notes = new Notes();
  notes.aside("הביטוי", tex(e));
  const names = ["\\alpha", "\\beta", "\\gamma"];
  const waves = parts(e, isTrig) as Call[];
  const arcs = [...new Map(waves.flatMap((w) => parts(w.args[0], isArc)).map((a) => [JSON.stringify(a), a as Call])).values()];
  if (arcs.length > 3) throw new NoWay("יש כאן יותר מדי פונקציות הפוכות");
  const sq = (x: Expr) => simplify(bin("^", x, num(2)), {});
  const root = (x: Expr) => call("sqrt", simplify(x, {}));
  const known = new Map<string, { s: Expr; c: Expr; name: string }>();
  arcs.forEach((a, i) => {
    const u = a.args[0];
    const fn = a.fn as Arc;
    const name = names[i];
    notes.aside("מסמנים את הזווית", `${name}=${tex(a)}\\ \\Rightarrow\\ ${FN[ARC[fn].of]}${name}=${tex(u)},\\qquad ${rangeTex(fn, "rad", name)}`);
    if (fn === "atan") {
      const h = root(bin("+", num(1), sq(u)));
      const c = bin("/", num(1), h);
      const s = bin("/", u, h);
      notes.say("$1+\\tan^2\\alpha=\\frac{1}{\\cos^2\\alpha}$, ובתחום הזה הקוסינוס חיובי", `\\cos ${name}=${tex(c)},\\qquad \\sin ${name}=\\tan ${name}\\cos ${name}=${tex(s)}`);
      known.set(JSON.stringify(a), { s, c, name });
    } else {
      const w = root(bin("-", num(1), sq(u)));
      notes.say(`$\\sin^2\\alpha+\\cos^2\\alpha=1$, ובתחום הזה ${fn === "asin" ? "הקוסינוס" : "הסינוס"} לא שלילי`, `${fn === "asin" ? "\\cos" : "\\sin"} ${name}=${tex(w)}`);
      known.set(JSON.stringify(a), fn === "asin" ? { s: u, c: w, name } : { s: w, c: u, name });
    }
  });
  type P = { s: Expr; c: Expr };
  const plus = (a: P, b: P): P => ({ s: bin("+", bin("*", a.s, b.c), bin("*", a.c, b.s)), c: bin("-", bin("*", a.c, b.c), bin("*", a.s, b.s)) });
  const doubled = (a: P): P => ({ s: bin("*", num(2), bin("*", a.s, a.c)), c: bin("-", num(1), bin("*", num(2), sq(a.s))) });
  let several = false;
  const pairOf = (x: Expr): P => {
    const own = known.get(JSON.stringify(x));
    if (own) return own;
    if (x.t === "neg") { const p = pairOf(x.a); return { s: neg(p.s), c: p.c }; }
    if (x.t === "bin" && x.op === "*" && !hasVariable(x.a) && evaluate(x.a, {}) === 2) { several = true; return doubled(pairOf(x.b)); }
    if (x.t === "bin" && (x.op === "+" || x.op === "-")) { several = true; const [a, b] = [pairOf(x.a), pairOf(x.b)]; return plus(a, x.op === "-" ? { s: neg(b.s), c: b.c } : b); }
    if (!hasVariable(x) && !holdsArc(x)) return { s: call("sin", x), c: call("cos", x) };
    throw new NoWay("הזווית בתוך הפונקציה מורכבת מדי. הכלי מכיר arcsin, arccos ו-arctan, סכום שלהם וזווית כפולה");
  };
  const go = (x: Expr): Expr => {
    if (isTrig(x)) {
      const arc = x.args[0];
      if (isArc(arc) && ARC[arc.fn as Arc].of === x.fn) return arc.args[0];
      const { s, c } = pairOf(arc);
      const out = x.fn === "sin" ? s : x.fn === "cos" ? c : x.fn === "tan" ? bin("/", s, c) : bin("/", c, s);
      return out;
    }
    if (x.t === "neg") return { t: "neg", a: go(x.a) };
    if (x.t === "bin") return { ...x, a: go(x.a), b: go(x.b) };
    return x.t === "call" ? { ...x, args: x.args.map(go) } : x;
  };
  const raw = go(e);
  const out = tidyRoots(raw);
  if (several) notes.say("הנוסחאות לסכום זוויות ולזווית כפולה", `${tex(e)}=${tex(raw)}`);
  notes.say(several ? "מפשטים" : "מציבים", `${tex(e)}=${tex(out)}`);
  const letters = [...new Set((parts(e, (x) => x.t === "var") as Extract<Expr, { t: "var" }>[]).map((x) => x.name))];
  let [good, bad] = [0, 0];
  for (const x of [0.13, 0.41, -0.37, 0.72, -0.88, 1.7]) {
    const env = Object.fromEntries(letters.map((l, i) => [l, x * (1 - 0.17 * i)]));
    const [a, b] = [evaluate(e, env), evaluate(out, env)];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(a - b) < 1e-9 * (1 + Math.abs(a))) good++; else bad++;
  }
  return { steps: notes.steps, answer: tex(out), verified: good > 2 && !bad };
}
function tidyRoots(e: Expr): Expr {
  const samples = [0.13, 0.41, -0.37, 0.72, 1.7].map((x) => (y: Expr) => evaluate(y, new Proxy({}, { get: () => x, has: () => true }) as Record<string, number>));
  try {
    const s = simplify(e, {});
    const same = samples.every((f) => { const [a, b] = [f(e), f(s)]; return !Number.isFinite(a) || Math.abs(a - b) < 1e-9 * (1 + Math.abs(a)); });
    return same && tex(s).length <= tex(e).length ? s : e;
  } catch { return e; }
}
