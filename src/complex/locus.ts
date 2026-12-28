import { circleQuad, circleTex, curveOf, curveTex, distance, point as pointTex, quadOf, same, whole, general, X, Y, type Curve, type Pt } from "../analytic/curve";
import { drawFigure, type Figure } from "../analytic/figure";
import { locusDifference, locusSum, samples, shape } from "../analytic/tasks";
import { bin, evaluate, type Expr } from "../investigate/expr";
import { Notes, NoWay, tex } from "../steps/common";
import type { Answer } from "./calc";
import { real, realExpr, radd, rmul, split, type Real, type Split } from "./equation";
import { abs, add, C, conj, cx, div, hasZ, isNone, isReal, literal, minus, near, show, value, W, zero, type Complex } from "./number";

/** The numbers z that fulfil a condition: |z − 1| = 2, |z − i| = |z + 2|, Re(z²) = 4. */

const r = String.raw;
const short = (v: number) => (zero(v * 6 - Math.round(v * 6)) ? `=${W(v)}` : r`\approx ${Number(v.toFixed(3))}`);
const none: Real = new Map();
const constant = (p: Real) => (p.size === 0 ? 0 : p.size === 1 && p.has("0,0") ? p.get("0,0")! : null);
const line = (p: Real) => tex(realExpr(p));
const inBrackets = (s: string) => (/[+-]/.test(s.replace(/\{[^{}]*\}/g, "").slice(1)) || s.startsWith("-") ? r`\left(${s}\right)` : s);
const squared = (p: Real) => { const s = line(p); return `${/^(x|y|\d+)$/.test(s) ? s : r`\left(${s}\right)`}^{2}`; };
const sizeTex = (f: Split) => [f.re, f.im].filter((p) => p.size).map(squared).join("+");
const scaled = (p: Real, k: number) => real([...p].map(([key, v]) => [key, v * k]));

/** k·|f|, a sum of such terms and a rest that is a polynomial in x and y. */
interface Term { k: number; inside: Expr; f: Split }
function collect(e: Expr, sign: number, terms: Term[], rest: { p: Split }) {
  if (e.t === "neg") return collect(e.a, -sign, terms, rest);
  if (e.t === "bin" && (e.op === "+" || e.op === "-")) { collect(e.a, sign, terms, rest); collect(e.b, e.op === "+" ? sign : -sign, terms, rest); return; }
  const whole = split(e);
  if (whole) { rest.p = { re: radd(rest.p.re, whole.re, sign), im: radd(rest.p.im, whole.im, sign) }; return; }
  let k = sign;
  let inner: Expr = e;
  if (e.t === "bin" && (e.op === "*" || e.op === "/")) {
    const [c, other] = !hasZ(e.a) && e.op === "*" ? [e.a, e.b] : [e.b, e.a];
    if (!hasZ(c) && isReal(value(c))) { k *= e.op === "/" ? 1 / value(c).re : value(c).re; inner = other; }
  }
  if (inner.t === "call" && inner.fn === "abs") {
    const f = split(inner.args[0]);
    if (f) { terms.push({ k, inside: inner.args[0], f }); return; }
  }
  throw new NoWay("את התנאי הזה הכלי לא יודע לפתור. אפשר למשל |z-2|=3, |z-1|=|z+i|, או Re(z^2)=4");
}
/** f = c(z − a): the centre a and |c|. */
function centre(f: Split): { a: Complex; size: number } | null {
  const at = (x: number, y: number) => cx(evaluate(realExpr(f.re), { x, y }), evaluate(realExpr(f.im), { x, y }));
  const b = at(0, 0);
  const c = minus(at(1, 0), b);
  const up = minus(at(0, 1), b);
  if (isNone(c)) return null;
  // the conjugate of z − a has the same size
  const turned = near(up, cx(-c.im, c.re)) ? 1 : near(up, cx(c.im, -c.re)) ? -1 : 0;
  if (!turned) return null;
  const probe = at(1.3, -0.7);
  const wanted = add(b, cx(1.3 * c.re - 0.7 * up.re, 1.3 * c.im - 0.7 * up.im));
  if (!near(probe, wanted)) return null;
  const root = div(cx(-b.re, -b.im), c);
  return { a: turned === 1 ? root : conj(root), size: abs(c) };
}
const pt = (z: Complex): Pt => ({ x: z.re, y: z.im });
const plain = (z: Complex) => { const f = (v: number) => String(Number(v.toFixed(2))); return zero(z.im) ? f(z.re) : `${zero(z.re) ? "" : f(z.re)}${z.im < 0 ? "-" : zero(z.re) ? "" : "+"}${same(Math.abs(z.im), 1) ? "" : f(Math.abs(z.im))}i`; };

export function locus(L0: Expr, R0: Expr): Answer {
  if (!hasZ(L0) && !hasZ(R0)) throw new NoWay("אין בתנאי את הנעלם z");
  let [L, R] = [L0, R0];
  const given = `${show(L)}=${show(R)}`;
  const question = `מצא את המקום הגאומטרי של המספרים המרוכבים $z$ שמקיימים $${given}$.`;
  const notes = new Notes();
  notes.say("התנאי", given);
  const holds = (z: Complex) => { try { const [a, b] = [value(L0, z), value(R0, z)]; return abs(minus(a, b)) < 1e-6 * (1 + abs(a) + abs(b)); } catch { return false; } };
  const out: Pt[] = [];
  const finish = (c: Curve | null, points: Figure["points"], ok?: boolean): Answer => {
    const lost = out.filter((p) => c && c.kind !== "graph" && Math.abs(evaluateCurve(c, p)) < 1e-7);
    if (lost.length) notes.tell(`**חוץ מ**${lost.length > 1 ? "הנקודות" : "הנקודה"} ${lost.map((p) => `$${pointTex(p)}$`).join(", ")}, שבה המכנה מתאפס.`);
    if (c?.kind === "circle") {
      const m = cx(c.c.x, c.c.y);
      const d = abs(m);
      if (!zero(d)) notes.say("אם שואלים על $|z|$: הישר מהראשית דרך המרכז נותן את הקטן ואת הגדול ביותר", r`|z|_{\min}=\left|${W(d)}-${W(c.r)}\right|${short(Math.abs(d - c.r))},\qquad |z|_{\max}=${W(d)}+${W(c.r)}${short(d + c.r)}`);
    }
    const figure: Figure | null = c && { curves: [{ curve: c }], points: [...points, ...lost.map((p) => ({ p, name: "✕" }))] };
    return { question, steps: notes.steps, verified: ok ?? (c ? samples(c).every((p) => holds(cx(p.x, p.y))) : false), drawing: figure ? drawFigure(figure) : undefined, ...(c ? { curve: c } : {}) };
  };

  // |(z − 1)/(z + 1)| = 2
  const quotient = (e: Expr) => (e.t === "call" && e.args[0].t === "bin" && e.args[0].op === "/" && hasZ(e.args[0].b) ? e.args[0] : null);
  if (!hasZ(L)) [L, R] = [R, L];
  const q = quotient(L);
  if (q && !hasZ(R) && L.t === "call") {
    const [top, bottom] = [split(q.a), split(q.b)];
    const k = value(R).re;
    if (!top || !bottom || !isReal(value(R))) throw new NoWay("את התנאי הזה הכלי לא יודע לפתור");
    notes.say("תחום: המכנה שונה מאפס", r`${show(q.b)}\ne 0`);
    const zeroOf = centre(bottom);
    if (zeroOf) out.push(pt(zeroOf.a));
    if (L.fn === "abs") {
      const size = (e: Expr): Expr => ({ t: "call", fn: "abs", args: [e] });
      L = size(q.a);
      R = same(k, 1) ? size(q.b) : bin("*", R, size(q.b));
      notes.say("ערך מוחלט של מנה הוא מנה של הערכים המוחלטים", `${show(L)}=${show(R)}`);
    } else {
      notes.tell("מציבים $z=x+yi$, כאשר $x$ ו-$y$ ממשיים, וכופלים את המונה ואת המכנה בצמוד של המכנה.");
      const up: Split = { re: radd(rmul(top.re, bottom.re), rmul(top.im, bottom.im)), im: radd(rmul(top.im, bottom.re), rmul(top.re, bottom.im), -1) };
      const size = radd(rmul(bottom.re, bottom.re), rmul(bottom.im, bottom.im));
      const part = L.fn === "Re" ? up.re : up.im;
      notes.say("המכנה הוא עכשיו ממשי", r`\frac{${splitTex(top)}}{${splitTex(bottom)}}=\frac{${line(up.re)}+\left(${line(up.im)}\right)i}{${sizeTex(bottom)}}`);
      notes.say(L.fn === "Re" ? "לפי התנאי, החלק הממשי" : "לפי התנאי, החלק המדומה", zero(k) ? `${line(part)}=0` : `${line(part)}=${same(k, 1) ? line(size) : `${W(k)}${inBrackets(line(size))}`}`);
      return byEquation(radd(part, scaled(size, k), -1), notes, finish, holds);
    }
  }

  const terms: Term[] = [];
  const rest: { p: Split } = { p: { re: none, im: none } };
  // ||z − 3| − |z + 3|| = 4: the two branches
  const both = L.t === "call" && L.fn === "abs" && !hasZ(R) && !split(L.args[0]);
  if (both) {
    collect((L as Extract<Expr, { t: "call" }>).args[0], 1, terms, rest);
    if (terms.length !== 2 || terms[0].k * terms[1].k > 0 || constant(rest.p.re) !== 0 || rest.p.im.size) throw new NoWay("ערך מוחלט של ביטוי עם ערכים מוחלטים נפתר כאן רק כשבפנים יש הפרש של שני מרחקים");
    rest.p = { re: real([["0,0", -value(R).re]]), im: none };
  } else collect(bin("-", L, R), 1, terms, rest);
  if (terms.length === 0) {
    if (!literal(L) || !literal(R)) {
      notes.tell("מציבים $z=x+yi$, כאשר $x$ ו-$y$ ממשיים.");
      const parts = [L, R].map((e) => split(e)!);
      notes.say("הצבה", `${splitTex(parts[0])}=${splitTex(parts[1])}`);
    }
    const { re, im } = rest.p;
    if (re.size && im.size) {
      const ratio = proportional(re, im);
      if (ratio === null) throw new NoWay("כאן יש שתי משוואות, לחלק הממשי ולחלק המדומה, ולכן הפתרון הוא נקודות בודדות. בוחרים \"משוואה\"");
    }
    const p = re.size ? re : im;
    if (!re.size && im.size) notes.tell("החלקים הממשיים שווים תמיד, ולכן נשאר התנאי על החלק המדומה.");
    if (!p.size) { notes.tell("השוויון נכון תמיד, ולכן המקום הגאומטרי הוא **כל המישור**."); return finish(null, [], true); }
    return byEquation(p, notes, finish, holds);
  }
  if (rest.p.im.size) throw new NoWay("ערך מוחלט הוא ממשי, ובתנאי הזה יש גם חלק מדומה. בוחרים \"משוואה\"");
  const free = rest.p.re;
  if (terms.length === 1) {
    const [t] = terms;
    const c = centre(t.f);
    const n = constant(free);
    if (n !== null) {
      const right = -n / t.k;
      if (right < -1e-9) { notes.tell("ערך מוחלט לא יכול להיות שלילי, ולכן **אין מספרים כאלה**."); return finish(null, [], true); }
      if (!c) {
        notes.tell("מציבים $z=x+yi$, כאשר $x$ ו-$y$ ממשיים.");
        notes.say("מעלים בריבוע", `${sizeTex(t.f)}=${W(right * right)}`);
        return byEquation(radd(radd(rmul(t.f.re, t.f.re), rmul(t.f.im, t.f.im)), real([["0,0", right * right]]), -1), notes, finish, holds);
      }
      const radius = right / c.size;
      if (!same(c.size, 1) || !same(Math.abs(t.k), 1)) notes.say("מוציאים את המקדם מהערך המוחלט", r`${distanceTex(c.a)}=${W(radius)}`);
      if (zero(radius)) { notes.tell(`המרחק הוא 0, ולכן המקום הגאומטרי הוא **נקודה אחת**: $z=${C(c.a)}$.`); return finish(null, [], holds(c.a)); }
      notes.tell(`$${distanceTex(c.a)}$ הוא המרחק של $z$ ${isNone(c.a) ? "מהראשית" : `מהמספר $${C(c.a)}$`}. המרחק קבוע, ולכן זה מעגל.`);
      notes.say("אותו דבר עם $z=x+yi$", r`\left|${splitTex({ re: radd(real([["1,0", 1]]), real([["0,0", c.a.re]]), -1), im: radd(real([["0,1", 1]]), real([["0,0", c.a.im]]), -1) })}\right|=${W(radius)}\ \Rightarrow\ ${circleTex(pt(c.a), radius ** 2)}`);
      notes.tell(`**המקום הגאומטרי** הוא מעגל שמרכזו $${pointTex(pt(c.a))}$, כלומר $${C(c.a)}$, ורדיוסו $${W(radius)}$.`);
      return finish(curveOf(circleQuad(pt(c.a), radius ** 2)), [{ p: pt(c.a), name: plain(c.a) }]);
    }
    // |z − 2| = Re z + 2
    const side = scaled(free, -1 / t.k);
    notes.tell("מציבים $z=x+yi$, כאשר $x$ ו-$y$ ממשיים.");
    notes.say("הצבה", r`\sqrt{${sizeTex(t.f)}}=${line(side)}`);
    notes.say("אגף ימין חייב להיות אי-שלילי. מעלים בריבוע", r`${sizeTex(t.f)}=${squared(side)},\qquad ${line(side)}\ge 0`);
    const answer = byEquation(radd(radd(rmul(t.f.re, t.f.re), rmul(t.f.im, t.f.im)), rmul(side, side), -1), notes, finish, holds, c ? [{ p: pt(c.a), name: plain(c.a) }] : []);
    if (!answer.verified) throw new NoWay("אחרי ההעלאה בריבוע רק חלק מהקו מתאים לתנאי, והכלי לא יודע לכתוב את זה");
    return answer;
  }
  if (terms.length > 2) throw new NoWay("יש כאן יותר משני ערכים מוחלטים, והכלי לא יודע לפתור את זה");
  const [s, t] = terms;
  const [a, b] = [centre(s.f), centre(t.f)];
  if (!a || !b) throw new NoWay("בתוך הערכים המוחלטים צריך להיות ביטוי מהצורה z-a");
  const [k, l] = [s.k * a.size, t.k * b.size];
  const n = constant(free);
  const marks = [{ p: pt(a.a), name: plain(a.a) }, { p: pt(b.a), name: plain(b.a) }];
  if (near(a.a, b.a)) throw new NoWay("שני הערכים המוחלטים הם מרחק מאותה נקודה");
  if (n === null) throw new NoWay("את התנאי הזה הכלי לא יודע לפתור");
  if (k * l > 0) {
    if (!same(k, l)) throw new NoWay("כשמחברים מרחקים, המקדמים שלהם צריכים להיות שווים");
    const total = -n / k;
    notes.tell(`$${distanceTex(a.a)}$ ו-$${distanceTex(b.a)}$ הם המרחקים של $z$ מהנקודות $A${pointTex(pt(a.a))}$ ו-$B${pointTex(pt(b.a))}$.`);
    const [p, q] = [pt(a.a), pt(b.a)];
    if (same(distance(p, q), total)) {
      notes.tell("הסכום שווה בדיוק למרחק בין הנקודות, ולכן המקום הגאומטרי הוא **הקטע** שמחבר אותן.");
      return { question, steps: notes.steps, drawing: drawFigure({ curves: [], points: marks, segments: [{ a: p, b: q }] }), verified: [0, 0.3, 1].every((x) => holds(cx(p.x + (q.x - p.x) * x, p.y + (q.y - p.y) * x))) };
    }
    if (total < distance(p, q)) { notes.tell("סכום המרחקים לא יכול להיות קטן מהמרחק בין הנקודות, ולכן **אין מספרים כאלה**."); return finish(null, [], true); }
    const known = locusSum(p, q, total);
    // its first line names the point P(x, y), which is z here
    notes.steps.push(...known.steps.slice(1));
    return finish(known.figure.curves[0].curve, marks, known.verified && samples(known.figure.curves[0].curve).every((x) => holds(cx(x.x, x.y))));
  }
  if (!zero(n) || both) {
    if (!same(k, -l)) throw new NoWay("כשמחסרים מרחקים, המקדמים שלהם צריכים להיות שווים");
    const gap = -n / k;
    const [p, q] = [pt(a.a), pt(b.a)];
    const d = distance(p, q);
    notes.tell(`$${distanceTex(a.a)}$ ו-$${distanceTex(b.a)}$ הם המרחקים של $z$ מהנקודות $A${pointTex(p)}$ ו-$B${pointTex(q)}$.`);
    if (both && value(R).re < 0) { notes.tell("ערך מוחלט לא יכול להיות שלילי, ולכן **אין מספרים כאלה**."); return finish(null, [], true); }
    if (!zero(gap)) {
      if (Math.abs(gap) > d + 1e-9) { notes.tell("לפי אי-שוויון המשולש, הפרש המרחקים לא יכול להיות גדול מהמרחק בין הנקודות, ולכן **אין מספרים כאלה**."); return finish(null, [], true); }
      if (same(Math.abs(gap), d)) {
        // beyond the nearer point, away from the other one
        const ray = (near: Pt, far: Pt) => ({ from: near, to: { x: near.x + (near.x - far.x) * 0.7, y: near.y + (near.y - far.y) * 0.7 } });
        const rays = [...(gap > 0 || both ? [ray(q, p)] : []), ...(gap < 0 || both ? [ray(p, q)] : [])];
        notes.tell(`ההפרש שווה בדיוק למרחק בין הנקודות, ולכן המקום הגאומטרי הוא **${both ? "שתי קרניים" : "קרן"}** על הישר $AB$: ${both ? "כל הישר חוץ מפנים הקטע $AB$" : `מתחילה ב-$${gap > 0 ? "B" : "A"}$ ומתרחקת מ-$${gap > 0 ? "A" : "B"}$`}.`);
        return { question, steps: notes.steps, drawing: drawFigure({ curves: [], points: marks, segments: rays.map(({ from, to }) => ({ a: from, b: to })) }), verified: rays.every(({ from, to }) => [0, 1, 4].every((x) => holds(cx(from.x + (to.x - from.x) * x, from.y + (to.y - from.y) * x)))) };
      }
      const known = locusDifference(p, q, Math.abs(gap), both ? undefined : gap > 0 ? "B" : "A");
      notes.steps.push(...known.steps.slice(1));
      const { curve } = known.figure.curves[0];
      return finish(curve, marks, known.verified && samples(curve).every((x) => holds(cx(x.x, x.y))));
    }
  }
  const times = Math.abs(l / k);
  const equal = same(times, 1);
  const first = times < 1 ? [b, a] as const : [a, b] as const;
  const m = times < 1 ? 1 / times : times;
  if (equal) notes.tell(`$${distanceTex(a.a)}$ הוא המרחק של $z$ מ-$${C(a.a)}$, ו-$${distanceTex(b.a)}$ הוא המרחק שלו מ-$${C(b.a)}$. המרחקים שווים, ולכן זה האנך האמצעי לקטע שמחבר את שתי הנקודות.`);
  else notes.tell(`היחס בין המרחקים של $z$ מ-$${C(first[0].a)}$ ומ-$${C(first[1].a)}$ קבוע ושונה מ-1, ולכן זה מעגל (מעגל אפולוניוס).`);
  const [f, g] = first.map(({ a: z }): Split => ({ re: radd(real([["1,0", 1]]), real([["0,0", z.re]]), -1), im: radd(real([["0,1", 1]]), real([["0,0", z.im]]), -1) }));
  notes.say("מציבים $z=x+yi$ ומעלים בריבוע", r`${sizeTex(f)}=${equal ? sizeTex(g) : r`${W(m * m)}\left(${sizeTex(g)}\right)`}`);
  const size = (x: Split) => radd(rmul(x.re, x.re), rmul(x.im, x.im));
  return byEquation(radd(size(f), scaled(size(g), m * m), -1), notes, finish, holds, marks);
}
const evaluateCurve = (c: Exclude<Curve, { kind: "graph" }>, p: Pt) => c.q[0] * p.x ** 2 + c.q[1] * p.y ** 2 + c.q[2] * p.x + c.q[3] * p.y + c.q[4];
/** |z|, |z − 2 + i| */
function distanceTex(a: Complex): string {
  if (isNone(a)) return r`\left|z\right|`;
  const s = C(cx(-a.re, -a.im));
  return r`\left|z${s.startsWith("-") ? "" : "+"}${s}\right|`;
}
/** (x − 2) + (y + 1)i */
function splitTex(f: Split): string {
  const [a, b] = [line(f.re), line(f.im)];
  if (!f.im.size) return a;
  const im = b === "1" ? "i" : b === "-1" ? "-i" : `${inBrackets(b)}i`;
  return f.re.size ? `${a}${im.startsWith("-") ? "" : "+"}${im}` : im;
}
function proportional(a: Real, b: Real): number | null {
  if (a.size !== b.size) return null;
  const [key, v] = [...a][0];
  const k = (b.get(key) ?? 0) / v;
  return [...a].every(([i, x]) => same((b.get(i) ?? 0), k * x)) && !zero(k) ? k : null;
}

/** P(x, y) = 0 → which curve it is. */
function byEquation(p: Real, notes: Notes, finish: (c: Curve | null, points: Figure["points"], ok?: boolean) => Answer, holds: (z: Complex) => boolean, points: Figure["points"] = []): Answer {
  const n = constant(p);
  if (n !== null) {
    notes.tell(zero(n) ? "השוויון נכון תמיד, ולכן המקום הגאומטרי הוא **כל המישור**." : "קיבלנו שוויון שלא יכול להתקיים, ולכן **אין מספרים כאלה**.");
    return finish(null, [], zero(n) ? [cx(0.3, 1.1), cx(-2, 0.7)].every(holds) : true);
  }
  const e = realExpr(p);
  const q = quadOf(e);
  // xy = c
  const keys = [...p.keys()];
  if (!q && keys.every((k) => k === "1,1" || k === "0,0")) {
    const c = -(p.get("0,0") ?? 0) / p.get("1,1")!;
    if (zero(c)) { notes.say("מכפלה שווה לאפס", r`xy=0\ \Rightarrow\ x=0\ \lor\ y=0`); notes.tell("**המקום הגאומטרי** הוא שני הצירים."); return finish(null, [], holds(cx(0, 1.3)) && holds(cx(-0.8, 0))); }
    notes.say("מסדרים", `xy=${W(c)}`);
    notes.tell(`**המקום הגאומטרי** הוא היפרבולה: $y=\\frac{${W(c)}}{x}$.`);
    const curve: Curve = { kind: "graph", f: (x) => c / x };
    return finish(curve, [{ p: { x: Math.sqrt(Math.abs(c)), y: Math.sign(c) * Math.sqrt(Math.abs(c)) }, name: "" }, { p: { x: -Math.sqrt(Math.abs(c)), y: -Math.sign(c) * Math.sqrt(Math.abs(c)) }, name: "" }], [0.5, 1.2, -2].every((x) => holds(cx(x, c / x))));
  }
  if (!q) throw new NoWay(`קיבלנו את המשוואה ${plainOf(e)}, והיא לא קו שהכלי מכיר`);
  const [A, B, cX, D, E] = q;
  // x² = 4: two lines
  const single = zero(B) && zero(D) && !zero(A) ? ([X, A, cX] as const) : zero(A) && zero(cX) && !zero(B) ? ([Y, B, D] as const) : null;
  if (single) {
    const [v, a, b] = single;
    const disc = b * b - 4 * a * E;
    notes.say("מסדרים", general(whole(q)));
    if (disc < -1e-9) { notes.tell("למשוואה אין פתרון ממשי, ולכן **אין מספרים כאלה**."); return finish(null, [], true); }
    const roots = [...new Set([(-b - Math.sqrt(Math.max(0, disc))) / (2 * a), (-b + Math.sqrt(Math.max(0, disc))) / (2 * a)].map((x) => Number(x.toFixed(12))))].sort((x, y) => x - y);
    notes.tell(`**המקום הגאומטרי** הוא ${roots.length > 1 ? "שני ישרים מקבילים" : "ישר"}: ${roots.map((x) => `$${tex(v)}=${W(x)}$`).join(" ו-")}.`);
    const lines = roots.map((x): Curve => curveOf(v === X ? [0, 0, 1, 0, -x] : [0, 0, 0, 1, -x]));
    const answer = finish(lines[0], points, lines.every((c) => samples(c).every((s) => holds(cx(s.x, s.y)))));
    return { ...answer, drawing: drawFigure({ curves: lines.map((curve) => ({ curve })), points }) };
  }
  if (A * B < 0) {
    const [x0, y0] = [-cX / (2 * A), -D / (2 * B)];
    const right = A * x0 ** 2 + B * y0 ** 2 - E;
    notes.say("מסדרים", general(whole(q)));
    if (zero(right)) {
      const m = Math.sqrt(-A / B);
      const lines = [m, -m].map((k): Curve => curveOf([0, 0, k, -1, y0 - k * x0]));
      notes.tell(`הפרש של ריבועים ששווה לאפס מתפרק לשני גורמים, ולכן **המקום הגאומטרי** הוא שני ישרים: ${lines.map((c) => `$${curveTex(c)}$`).join(" ו-")}.`);
      return { ...finish(lines[0], points, lines.every((c) => samples(c).every((s) => holds(cx(s.x, s.y))))), drawing: drawFigure({ curves: lines.map((curve) => ({ curve })), points }) };
    }
    const curve = curveOf(q);
    notes.tell(`**המקום הגאומטרי** הוא היפרבולה: $${curveTex(curve)}$.`);
    return finish(curve, points);
  }
  return finish(shape(q, notes), points);
}
const plainOf = (e: Expr) => tex(e).replace(/[{}\\]/g, "").replace(/\s+/g, "");
