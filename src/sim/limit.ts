import { bestOf, gapOf, levelOf, type Best } from "../epsilon/measure";
import { decide, letterOf, letterTex, type Outcome } from "../epsilon/prove";
import { askedTex, isFar, readClaim, realLimit, sidesOf, type Question } from "../epsilon/question";
import { evaluate } from "../investigate/expr";
import { digits } from "../values/limitTable";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, niceStep, plane, planeOf, rounded, snap, toY, type Box, type Fn, type Plane } from "./plane";
import { circle, dot, formula, INK, line, poly, rect, text, type P } from "./svg";
import type { Handle, Sim } from "./types";

/**
 * The definition of the limit, for all four kinds. On the left the function with the strip of ε and the strip of δ (or from N on),
 * and on the right how the second one depends on the first. The same point is in both.
 */
type State = {
  latex: string; a: number; eps: number; delta: number; auto: boolean; left: number; right: number;
  /** A whole claim, \lim_{x\to2}x^2=4. Empty: the function in `latex`, near `a`, with its real limit. */
  claim: string;
  /** Instead of ε, when the limit is infinite. */
  K: number;
  zoom: boolean;
};
const r = String.raw;
const SMALLEST = 0.02;
const LARGEST = 200;
const LEFT: Box = { x: 24, y: 14, w: 348, h: 340 };
const RIGHT: Box = { x: 424, y: 44, w: 196, h: 290 };

const claimed = (claim: string, eps: number, more: Partial<State> = {}): Partial<State> => ({ claim, eps, auto: true, zoom: false, delta: 0.5, ...more });
const EXAMPLES: Example<State>[] = [
  { title: "נקודה: x² ב-2", state: claimed(r`\lim_{x\to 2}x^2=4`, 1) },
  { title: "נקודה: שורש, רק מימין", state: claimed(r`\lim_{x\to 0^{+}}\sqrt{x}=0`, 0.6) },
  { title: "סדרה: ε ו-N", state: claimed(r`\lim_{n\to\infty}\frac{2n+1}{n+3}=2`, 0.4) },
  { title: "סדרה מתחלפת", state: claimed(r`\lim_{n\to\infty}\frac{(-1)^n}{n}=0`, 0.2) },
  { title: "פונקציה באינסוף", state: claimed(r`\lim_{x\to\infty}\frac{3x-1}{x+2}=3`, 0.5) },
  { title: "גבול אינסופי בנקודה", state: claimed(r`\lim_{x\to 0}\frac{1}{x^2}=\infty`, 0.8, { K: 6 }) },
  { title: "סדרה ששואפת לאינסוף", state: claimed(r`\lim_{n\to\infty}(n^2-3n)=\infty`, 0.8, { K: 40 }) },
  { title: "גבול לא נכון", state: claimed(r`\lim_{x\to 2}x^2=5`, 0.5), against: true },
  { title: "קפיצה", state: claimed(r`\lim_{x\to 0}\frac{|x|}{x}=1`, 1), against: true },
  { title: "תנודות", state: claimed(r`\lim_{x\to 0}\sin\frac{1}{x}=0`, 0.5), against: true },
];

interface Known { q: Question | null; best: Best; outcome: Outcome | null; f: Fn; tex: string; left: number; right: number }
const known = new Map<string, Known>();
function know(s: State): Known {
  const key = s.claim || [s.latex, s.a, s.left, s.right].join("|");
  const old = known.get(key);
  if (old) return old;
  let q: Question | null;
  let tex: string;
  if (s.claim) {
    q = readClaim(s.claim);
    // what wasn't typed isn't given away
    tex = askedTex(q);
  } else {
    const c = compile(s.latex);
    const at = { f: c.expr, v: c.v, a: s.a, side: null, whole: false };
    const L = realLimit(at);
    q = typeof L === "number" ? { ...at, L } : null;
    tex = c.latex;
  }
  const [left, right] = !s.claim ? [s.left, s.right] : q && !isFar(q) ? [q.a - 2, q.a + 2] : [0, 0];
  let outcome: Outcome | null = null;
  try { outcome = q && decide(q); } catch { /* the drawing doesn't need the proof */ }
  const seen = q && bestOf(q, Math.max(s.a - s.left, s.right - s.a, s.claim ? 2 : 0));
  // ln x is so slow that its δ is past what is measured, and then it's the one of the proof
  const proved = (t: number) => { const d = outcome?.rule?.at(t); return d && Number.isFinite(d) ? d : null; };
  const made: Known = { q, tex, left, right, outcome, best: { at: (t) => seen?.at(t) ?? proved(t) }, f: q ? (x) => fOf(q!, x) : compile(s.latex).f };
  if (known.size > 20) known.clear();
  known.set(key, made);
  return made;
}
/** A δ or an N that is too small or too large for three digits after the point. */
const sized = (v: number) => (v > 0 && (v < 5e-4 || v >= 1e7) ? `≈ ${digits(v)}` : rounded(v));
const fOf = (q: Question, x: number) => evaluate(q.f, { [q.v]: x });

/** ε, or K. */
const valueOf = (q: Question, s: State) => (Number.isFinite(q.L) ? s.eps : s.K);
const withValue = (q: Question, s: State, t: number): State =>
  Number.isFinite(q.L) ? { ...s, eps: Math.max(SMALLEST, Number(t.toPrecision(3))) } : { ...s, K: Math.min(LARGEST, Math.max(1, Number(t.toPrecision(3)))) };

interface Views { p: Plane; g: Plane; d: number; best: number | null }
/** Both graphs, and δ or N as it is now. */
function views(s: State, k: Known): Views {
  const q = k.q!;
  const [t, finite, far] = [valueOf(q, s), Number.isFinite(q.L), isFar(q)];
  const best = k.best.at(t);
  const d = s.auto && best !== null ? best : far && s.auto ? Math.max(s.delta, 10) : s.delta;
  const sign = Math.sign(q.a);
  const end = Math.max(q.whole ? 12 : 8, d * 1.7);
  const [left, right] = far ? (sign > 0 ? [0, end] : [-end, 0]) : s.zoom ? [q.a - 2.5 * d, q.a + 2.5 * d] : [k.left, k.right];
  let p: Plane;
  if (!finite) {
    const [low, high] = [-0.3 * t, 1.9 * t];
    p = q.L > 0 ? planeOf(left, right, low, high, LEFT) : planeOf(left, right, -high, -low, LEFT);
  } else if (s.zoom) p = planeOf(left, right, q.L - 2.5 * t, q.L + 2.5 * t, LEFT);
  else {
    const seen = plane(q.whole ? (x) => k.f(Math.max(1, Math.round(x))) : k.f, left, right, LEFT);
    p = planeOf(left, right, Math.min(seen.bottom, q.L - 1.3 * t), Math.max(seen.top, q.L + 1.3 * t), LEFT);
  }
  p = { ...p, step: niceStep(right - left, 6) };
  const wide = finite ? Math.max(1.6, t * 1.3, (k.outcome?.against ?? 0) * 1.8) : 2 * t;
  // δ grows with ε and shrinks with K, and N the other way
  const high = far === finite ? 2.2 * d : 1.15 * Math.max(d, k.best.at(wide) ?? d);
  const g = planeOf(0, wide, 0, high > 0 ? high : 1, RIGHT);
  return { p, g: { ...g, step: niceStep(wide, 4) }, d, best };
}

export const limitSim: Sim<State> = {
  id: "limit",
  title: "גבול: אפסילון ודלתא",
  about: "רצועה של ε סביב הגבול, ה-δ או ה-N שמתאימים לה, וגרף שמראה איך הם תלויים זה בזה",
  play: "מקטין את ε (או מגדיל את K), ו-δ או N מתאימים את עצמם",
  initial: { latex: "f(x)=x^2", a: 1, eps: 0.8, delta: 0.5, auto: true, left: -1, right: 2.5, claim: "", K: 6, zoom: false },
  draw(s, shown) {
    const k = know(s);
    const { q } = k;
    const name = formula(34, 20, k.tex, INK.line, 18);
    if (!q) {
      const p = plane(k.f, s.left, s.right);
      return {
        svg: [axes(p), clipped(curve(k.f, p, INK.line)), text(p.X(s.a), p.Y(0) + 22, "a", { size: 19, bold: true, color: INK.orange }), name].join(""),
        handles: [{ id: "a", label: "הנקודה a", x: p.X(s.a), y: p.Y(0), color: INK.orange }], facts: [],
        note: "אין לפונקציה גבול בנקודה הזאת, או שהוא לא הוכרע. לכן אין δ שמתאים לכל ε.",
      };
    }
    const { p, g, d, best } = views(s, k);
    const [t, finite, far] = [valueOf(q, s), Number.isFinite(q.L), isFar(q)];
    const [T, D] = [finite ? "ε" : "K", letterOf(q)];
    const works = best !== null && (far ? d >= best - 1e-9 * (1 + best) : d <= best * (1 + 1e-9));
    const good = works ? INK.green : INK.red;
    const [gap, level] = [gapOf(q), levelOf(q, t)];
    const fits = (x: number) => !(gap(x) >= level);
    const sides = sidesOf(q);

    // the strip of ε, or what is above K
    const wall = Math.sign(q.L) * t;
    const [y1, y2] = finite ? [p.Y(q.L + t), p.Y(q.L - t)] : q.L > 0 ? [p.box.y, p.Y(wall)] : [p.Y(wall), p.box.y + p.box.h];
    const across = (y: number) => line([p.X(p.left), y], [p.X(p.right), y], { color: INK.blue, dashed: true });
    // the strip of δ, or what comes after N
    const from = far ? (q.a > 0 ? d : p.left) : sides.includes(-1) ? q.a - d : q.a;
    const to = far ? (q.a > 0 ? p.right : -d) : sides.includes(1) ? q.a + d : q.a;
    const upright = (x: number) => line([p.X(x), p.box.y], [p.X(x), p.box.y + p.box.h], { color: good, dashed: true });
    const inside = (x: number) => x > from && x < to && x !== q.a;
    const color = (x: number) => (!inside(x) ? INK.line : fits(x) ? INK.green : INK.red);
    const only = (test: (x: number) => boolean): Fn => (x) => (test(x) ? k.f(x) : NaN);
    // an odd step, so that a sequence that alternates still does
    const jump = Math.ceil(p.right / 150) | 1;
    const graph = q.whole
      ? Array.from({ length: Math.floor(p.right / jump) }, (_, i) => (i + 1) * jump).filter((n) => Number.isFinite(k.f(n))).map((n) => dot([p.X(n), Math.min(2000, Math.max(-2000, p.Y(k.f(n))))], color(n), p.right > 60 ? 2.5 : 4)).join("")
      : curve(k.f, p, INK.line) + (d > 0 ? curve(only((x) => inside(x) && fits(x)), p, INK.green, Math.max(p.left, from), Math.min(p.right, to)) + curve(only((x) => inside(x) && !fits(x)), p, INK.red, Math.max(p.left, from), Math.min(p.right, to)) : "");
    const hole = !far && finite && !(Math.abs(k.f(q.a) - q.L) < 1e-9);
    const low = (x: number) => [x, Math.min(p.box.y + p.box.h - 12, Math.max(p.box.y + 12, p.Y(0) + (p.Y(0) > p.box.y + p.box.h - 34 ? -14 : 24)))] as const;

    // the second graph: which δ or N fits each ε
    const N = 90;
    const found = Array.from({ length: N + 1 }, (_, i) => (g.right * i) / N).map((x): P | null => { const y = x > 0 ? k.best.at(x) : null; return y === null ? null : [x, y]; });
    const border = found.filter((x): x is P => x !== null);
    const clip = (y: number) => Math.min(g.box.y + g.box.h, Math.max(-500, g.Y(y)));
    const edge = far ? g.box.y : g.box.y + g.box.h;
    const outline = border.map(([x, y]): P => [g.X(x), clip(y)]);
    const none = found.findIndex((x, i) => i > 0 && x !== null);
    const refuted = k.outcome?.holds === false;
    const { rule } = k.outcome ?? {};
    const ruled = rule && shown("rule");
    const way = ruled ? Array.from({ length: N }, (_, i): P => { const x = (g.right * (i + 1)) / N; return [g.X(x), clip(rule.at(x))]; }) : [];
    const now: P = [g.X(t), Math.min(g.box.y + g.box.h, Math.max(g.box.y, g.Y(d)))];
    const mine = rule?.at(t);

    const handles: Handle[] = [
      ...(s.claim ? [] : [{ id: "a", label: "הנקודה a", x: p.X(q.a), y: Math.min(p.box.y + p.box.h, Math.max(p.box.y, p.Y(0))), color: INK.orange }]),
      { id: "eps", label: finite ? "גבול הרצועה ε" : "הגובה K", x: p.box.x + p.box.w - 62, y: Math.min(p.box.y + p.box.h, Math.max(p.box.y, finite || q.L < 0 ? y1 : y2)), color: INK.blue },
      { id: "delta", label: far ? `המקום ${D}` : "המרחק δ", x: Math.min(p.box.x + p.box.w, Math.max(p.box.x, p.X(far ? Math.sign(q.a) * d : sides[0] * d + q.a))), y: Math.min(p.box.y + p.box.h - 10, Math.max(p.box.y + 10, finite ? p.Y(q.L) : p.Y(wall / 2))), color: good },
      { id: "pair", label: `הנקודה (${T}, ${D})`, x: now[0], y: now[1], color: good },
    ];
    return {
      svg: [
        axes(p),
        clipped([
          rect(p.box.x, y1, p.box.w, y2 - y1, { color: "none", fill: INK.blue, opacity: 0.12 }),
          rect(p.X(from), p.box.y, p.X(to) - p.X(from), p.box.h, { color: "none", fill: good, opacity: 0.14 }),
          ...(finite ? [across(y1), across(y2)] : [across(p.Y(wall))]),
          ...(far ? [upright(Math.sign(q.a) * d)] : sides.map((x) => upright(q.a + x * d))),
          !far && finite ? line([p.X(q.a), p.Y(0)], [p.X(q.a), p.Y(q.L)], { color: INK.orange, dashed: true, width: 1.5 }) : "",
          graph,
        ].join(""), p.box),
        far || !finite ? "" : hole ? circle([p.X(q.a), p.Y(q.L)], 5, { color: INK.line, fill: "#ffffff", width: 2.5 }) : dot([p.X(q.a), p.Y(q.L)], INK.line),
        far ? text(...low(p.X(Math.sign(q.a) * d)), q.a > 0 ? D : `−${D}`, { size: 17, bold: true, color: good }) : s.claim ? "" : text(...low(p.X(q.a)), "a", { size: 19, bold: true, color: INK.orange }),
        ...(finite
          ? [text(p.box.x + p.box.w - 6, Math.max(26, y1 - 11), "L+ε", { size: 15, color: INK.blue, anchor: "end" }), text(p.box.x + p.box.w - 6, Math.min(p.box.y + p.box.h - 8, y2 + 11), "L−ε", { size: 15, color: INK.blue, anchor: "end" })]
          : [text(p.box.x + p.box.w - 6, p.Y(wall) + (q.L > 0 ? 12 : -12), q.L > 0 ? "K" : "−K", { size: 15, color: INK.blue, anchor: "end" })]),
        name,
        line([398, 14], [398, 366], { color: INK.grid, width: 2 }),
        axes(g, 5),
        clipped([
          outline.length > 1 ? poly([[outline[0][0], edge], ...outline, [outline[outline.length - 1][0], edge]], { color: "none", fill: INK.green, opacity: 0.16 }, true) + poly(outline, { color: INK.green, width: 2.5 }) : "",
          none > 1 || none < 0 ? rect(g.box.x, g.box.y, none < 0 ? g.box.w : g.X(found[none]![0]) - g.box.x, g.box.h, { color: "none", fill: INK.red, opacity: refuted ? 0.14 : 0 }) : "",
          way.length ? poly(way, { color: INK.purple, width: 2.5, dashed: true }) : "",
          line([now[0], g.box.y + g.box.h], now, { color: good, dashed: true, width: 1.5 }), line([g.box.x, now[1]], now, { color: good, dashed: true, width: 1.5 }),
        ].join(""), g.box),
        text(g.box.x + g.box.w / 2, 22, `${D} לפי ${T}`, { size: 16, bold: true }),
        text(g.box.x + g.box.w + 8, g.box.y + g.box.h - 2, T, { size: 17, bold: true, color: INK.blue }),
        text(g.box.x - 2, g.box.y - 12, D, { size: 17, bold: true, color: good }),
        refuted && (none > 12 || none < 0) ? text((g.box.x + (none < 0 ? g.box.x + g.box.w : g.X(found[none]![0]))) / 2, g.box.y + g.box.h - 24, `אין ${D}`, { size: 15, color: INK.red }) : "",
        ruled ? formula(g.box.x + (far === finite ? 74 : 8), g.box.y + 6, `${letterTex(q)}=${rule.tex}`, INK.purple, 13) : "",
      ].join(""),
      handles,
      facts: [
        ...(refuted && s.claim ? [] : [{ id: "L", label: "הגבול L", value: finite ? exactly(q.L) : q.L > 0 ? "∞" : "−∞" }]),
        { id: "eps", label: T, value: rounded(t) },
        ...(s.auto && best !== null
          ? [{ id: "delta", label: far ? `ה-${D} הקטן ביותר` : "ה-δ הגדול ביותר", value: sized(d) }]
          : [{ id: "delta", label: D, value: sized(d) }, { id: "works", label: `האם ${D} מתאים?`, value: works ? "כן, הגרף נשאר ברצועה" : best === null && refuted ? `לא, ואין ${D} שמתאים ל-${T} הזה` : "לא, הגרף יוצא מהרצועה" }]),
        ...(rule && mine !== undefined ? [{ id: "rule", label: `${D} לפי ההוכחה`, value: sized(mine) }] : []),
      ],
      note: k.outcome?.holds && !k.outcome.verified ? "הבדיקה המספרית לא אישרה את ההוכחה. לא אומת, בדוק ידנית." : undefined,
    };
  },
  controls: (s) => {
    const { q } = know(s);
    if (!q) return [pickExample(s, EXAMPLES, ["claim"])];
    const finite = Number.isFinite(q.L);
    return [
      pickExample(s, EXAMPLES, ["claim"]),
      { kind: "check", label: `התאם את ${letterOf(q)} לבד`, value: s.auto, set: (auto) => { const { d } = views(s, know(s)); return { ...s, auto, delta: Number(d.toPrecision(3)) }; } },
      { kind: "check", label: "התקרב לרצועה", value: s.zoom, set: (zoom) => ({ ...s, zoom }) },
      { kind: "button", label: finite ? "ε חצי" : "K כפול", apply: () => withValue(q, s, finite ? s.eps / 2 : s.K * 2) },
    ];
  },
  drag(s, handle, px, py) {
    const k = know(s);
    if (!k.q) return { ...s, a: Math.min(s.right, Math.max(s.left, snap(plane(k.f, s.left, s.right).toX(px), plane(k.f, s.left, s.right)))) };
    const { q } = k;
    const { p, g } = views(s, k);
    const second = (d: number): State => ({ ...s, auto: false, delta: isFar(q) ? Math.max(1, q.whole ? Math.round(d) : Number(d.toPrecision(3))) : Math.max(0.01, Number(d.toFixed(2))) });
    if (handle === "a") return { ...s, a: Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))) };
    if (handle === "eps") return withValue(q, s, Number.isFinite(q.L) ? toY(p, py) - q.L : Math.sign(q.L) * toY(p, py));
    if (handle === "pair") return withValue(q, s.auto ? s : second(toY(g, py)), g.toX(px));
    return second(Math.abs(p.toX(px) - (isFar(q) ? 0 : q.a)));
  },
  start: (s) => { const { q } = know(s); return { ...s, auto: true, eps: s.eps <= SMALLEST * 1.5 ? 0.8 : s.eps, K: s.K >= LARGEST * 0.9 ? 6 : s.K, delta: q && isFar(q) ? 10 : 0.5 }; },
  step(s, dt) {
    const k = know(s);
    if (!k.q) return { state: s, done: true };
    // when nothing fits, δ gets smaller (or N greater) and there are still points outside
    if (k.best.at(valueOf(k.q, s)) === null) {
      const far = isFar(k.q);
      const delta = s.delta * Math.exp((far ? 0.5 : -0.5) * dt);
      return { state: { ...s, delta }, done: far ? delta > 200 : delta < 0.05 };
    }
    if (!Number.isFinite(k.q.L)) { const K = Math.min(LARGEST, s.K * Math.exp(0.5 * dt)); return { state: { ...s, K }, done: K >= LARGEST }; }
    const eps = Math.max(SMALLEST, s.eps * Math.exp(-0.5 * dt));
    return { state: { ...s, eps }, done: eps <= SMALLEST };
  },
};
