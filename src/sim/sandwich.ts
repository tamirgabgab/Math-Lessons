import { limitOf } from "../analysis/asymptotic";
import type { Limit } from "../analysis/points";
import { readTerm } from "../analysis/series";
import { need, nice } from "../draw/nice";
import { evaluate, toNotebook, type Expr } from "../investigate/expr";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, planeOf, plain, typed, type Box, type Fn, type Plane } from "./plane";
import { cached } from "./surfaces";
import { dot, formula, INK, line, ltr, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/**
 * The squeeze theorem: f between g and h. The box holds everything that f can be from here to the point (or to infinity),
 * so when both sides have the same limit it closes on it. `t` is the place of the edge as a part of the window.
 */
type State = { kind: string; low: string; mid: string; high: string; at: string; reach: number; zoom: number; t: number };

const BOX: Box = { x: 24, y: 62, w: 592, h: 298 };
const MOST = 2;
/** How many places of a sequence, and how much of the axis, at the beginning. */
const FIRST = 20;
const r = String.raw;
const EXAMPLES: Example<State>[] = [
  { title: "x²·sin(1/x) ב-0", state: { kind: "at", low: "-x^2", mid: r`x^2\sin\frac{1}{x}`, high: "x^2", at: "0", reach: 0.5, zoom: 0, t: 0.8 } },
  { title: "x·sin(1/x) ב-0", state: { kind: "at", low: r`-\left|x\right|`, mid: r`x\sin\frac{1}{x}`, high: r`\left|x\right|`, at: "0", reach: 0.5, zoom: 0, t: 0.8 } },
  { title: "sin x / x ב-0", state: { kind: "at", low: r`\cos x`, mid: r`\frac{\sin x}{x}`, high: "1", at: "0", reach: 1.5, zoom: 0, t: 0.8 } },
  { title: "sin x / x באינסוף", state: { kind: "inf", low: r`-\frac{1}{x}`, mid: r`\frac{\sin x}{x}`, high: r`\frac{1}{x}`, zoom: 0, t: 0.15 } },
  { title: "(2x + cos x)/x באינסוף", state: { kind: "inf", low: r`\frac{2x-1}{x}`, mid: r`\frac{2x+\cos x}{x}`, high: r`\frac{2x+1}{x}`, zoom: 0, t: 0.15 } },
  { title: "סדרה: sin n / n", state: { kind: "seq", low: r`-\frac{1}{n}`, mid: r`\frac{\sin n}{n}`, high: r`\frac{1}{n}`, zoom: 0, t: 0.15 } },
  { title: "סדרה: שורש n-י של 2ⁿ + 3ⁿ", state: { kind: "seq", low: "3", mid: r`\sqrt[n]{2^n+3^n}`, high: r`3\sqrt[n]{2}`, zoom: 0, t: 0.15 } },
  { title: "סדרה: n!/nⁿ", state: { kind: "seq", low: "0", mid: r`\frac{n!}{n^n}`, high: r`\frac{1}{n}`, zoom: 0, t: 0.15 } },
  { title: "sin(1/x) בין 1− ל-1", against: true, state: { kind: "at", low: "-1", mid: r`\sin\frac{1}{x}`, high: "1", at: "0", reach: 0.5, zoom: 0, t: 0.8 } },
  { title: "הצדדים לא נפגשים, ול-f יש גבול", against: true, state: { kind: "at", low: "x-1", mid: "x^2", high: r`1+\left|x\right|`, at: "0", reach: 1.5, zoom: 0, t: 0.8 } },
];

interface Side { f: Fn; tex: string; limit: Limit }
interface Known { low: Side; mid: Side; high: Side; a: number; v: string; /** −1 and 1, where the functions are defined. */ sides: number[]; /** The first distance (or place) where f isn't between them. Infinity: none was found. */ broken: { x: number; near: number } | null; result: string; /** The limit of one of the sides wasn't found. */ unknown: boolean; same: number | null }
const known = cached<Known>();
const finite = (l: Limit): l is number => typeof l === "number" && Number.isFinite(l);
const say = (l: Limit) => (l === null ? "לא הוכרע" : l === "none" ? "לא קיים" : l === Infinity ? "∞" : l === -Infinity ? "−∞" : exactly(l, 4));

const look = (s: State): Known => known([s.kind, s.low, s.mid, s.high, s.at, s.reach].join("|"), () => {
  const v = s.kind === "seq" ? "n" : "x";
  const at = s.kind === "at" ? need(s.at, "הנקודה a") : Infinity;
  const read = (raw: string): { e: Expr; f: Fn; v: string } => {
    if (s.kind !== "seq") { const c = compile(typed(raw)); return { e: c.expr, f: c.f, v: c.v }; }
    const e = readTerm(typed(raw));
    return { e, f: (n) => evaluate(e, { n }), v };
  };
  const all = [read(s.low), read(s.mid), read(s.high)];
  const one = s.kind !== "at";
  const sides = one ? [1] : [-1, 1].filter((d) => [1e-3, 0.013, 0.1].every((far) => all.every(({ f }) => Number.isFinite(f(at + d * far * s.reach)))));
  if (!sides.length) throw new Error("שלוש הפונקציות צריכות להיות מוגדרות ליד הנקודה, לפחות מצד אחד");
  const limit = ({ e, f, v: own }: (typeof all)[number]): Limit => {
    const found = sides.map((side): Limit => {
      const l = limitOf(e, own, { at, ...(one ? {} : { side: side as 1 | -1 }), whole: s.kind === "seq" });
      if (l !== null) return l;
      // what is settled in the numbers has that limit
      const ys = (s.kind === "seq" ? [1e6, 1e6 + 1, 1e6 + 2, 1e6 + 3, 3333335, 1e8 + 1, 1e8] : one ? [1e6, 1234567.8, 3.3e6 + 0.9, 7.7e7 + 0.4, 1e8] : [1e-6, 6.1e-7, 2.3e-7, 4.7e-8, 1e-8].map((far) => at + side * far)).map(f);
      return Math.max(...ys) - Math.min(...ys) < 1e-5 ? Number(ys[ys.length - 1].toFixed(5)) : null;
    });
    return found.every((l) => l === found[0] || (finite(l) && finite(found[0]) && Math.abs(l - found[0]) < 1e-9)) ? found[0] : found.includes(null) ? null : "none";
  };
  const [low, mid, high] = all.map((x): Side => ({ f: x.f, tex: toNotebook(x.e), limit: limit(x) }));
  // the places from the point outwards, or from far away back
  const places = s.kind === "seq" ? [...Array.from({ length: 2000 }, (_, i) => Math.round(1e6 * 0.9969 ** i)), ...Array.from({ length: 2000 }, (_, i) => 2000 - i)] : one ? Array.from({ length: 9000 }, (_, i) => 1e6 * 0.9985 ** i) : Array.from({ length: 3000 }, (_, i) => s.reach * 0.997 ** (2999 - i));
  let broken: Known["broken"] = null;
  /** In how many places it was surely between them before that. */
  let clear = 0;
  search: for (const far of places) for (const side of sides) {
    const x = one ? far : at + side * far;
    const [a, b, c] = [low.f(x), mid.f(x), high.f(x)];
    // what rounding can do: to 1 − cos x near 0, and to n − √(n² − 1) far away
    const eps = 1e-9 * (1 + Math.abs(a) + Math.abs(c)) + (one ? 1e-16 * x * x : 1e-15 / (far * far));
    // where one of them isn't defined, or is too big for a number, there is nothing to compare
    if (Number.isFinite(b) && (b < a - eps || b > c + eps)) { broken = { x, near: far }; break search; }
    if (b === a || b === c || (b > a + eps && b < c - eps)) clear++;
  }
  const same = finite(low.limit) && finite(high.limit) && Math.abs(low.limit - high.limit) < 1e-9 ? low.limit : null;
  // it is enough that f is between them near the point, or from some place on
  const held = !broken || clear > 100;
  const unknown = low.limit === null || high.limit === null;
  const result = !held ? "האי־שוויון לא נכון, ולכן המשפט לא חל" : same !== null ? `${ltr(exactly(same, 4))}, לפי המשפט` : unknown ? `לא הוכרע אם המשפט חל. הגבול באמצע: ${say(mid.limit)}` : finite(low.limit) && finite(high.limit) ? `המשפט לא עונה. הגבול באמצע: ${say(mid.limit)}` : `לשני הצדדים צריך להיות אותו גבול סופי. הגבול באמצע: ${say(mid.limit)}`;
  return { low, mid, high, a: at, v, sides, broken: broken && { ...broken, near: held ? broken.near : 0 }, result, unknown, same: held ? same : null };
});

/** What is seen: around the point, or from 0 on. */
const reachOf = (s: State) => (s.kind === "at" ? s.reach / 10 ** s.zoom : FIRST * 3 ** s.zoom);
/** The edge of the box: a distance from the point, or a place on the axis. */
const edgeOf = (s: State) => { const e = s.t * reachOf(s); return s.kind === "seq" ? Math.max(1, Math.round(e)) : e; };
const pictures = cached<{ p: Plane; svg: string }>();
/** The graphs, which stay while the edge moves. */
const graphs = (s: State) => pictures([s.kind, s.low, s.mid, s.high, s.at, s.reach, s.zoom].join("|"), () => {
  const k = look(s);
  const R = reachOf(s);
  const at = s.kind === "at";
  const [left, right] = at ? [k.a - 1.06 * R, k.a + 1.06 * R] : [-0.03 * R, 1.03 * R];
  // where f is far from its limit it isn't what the picture is about
  const spots = Array.from({ length: 160 }, (_, i) => (at ? k.a + (i % 2 ? 1 : -1) * R * (i + 1) / 160 : Math.max(1, (R * (i + 8)) / 168)));
  const ys = spots.flatMap((x) => [k.low.f(x), k.mid.f(x), k.high.f(x)]).filter(Number.isFinite);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  const pad = (hi - lo || 1) * 0.12;
  const p = planeOf(left, right, lo - pad, hi + pad, BOX);
  if (s.kind === "seq") {
    const size = s.zoom ? 2.2 : 4;
    const row = ({ f }: Side, color: string) => Array.from({ length: R }, (_, i) => i + 1).filter((n) => Number.isFinite(f(n))).map((n) => dot([p.X(n), p.Y(f(n))], color, size)).join("");
    return { p, svg: row(k.low, INK.red) + row(k.high, INK.blue) + row(k.mid, INK.line) };
  }
  const from = at ? left : Math.max(1e-3, left);
  const between = Array.from({ length: 241 }, (_, i) => from + ((right - from) * i) / 240).filter((x) => Number.isFinite(k.low.f(x)) && Number.isFinite(k.high.f(x)));
  const strip = poly([...between.map((x): P => [p.X(x), clamp(p.Y(k.low.f(x)))]), ...between.reverse().map((x): P => [p.X(x), clamp(p.Y(k.high.f(x)))])], { color: "none", fill: INK.soft, opacity: 0.12 }, true);
  return { p, svg: strip + curve(k.mid.f, p, INK.line, from) + curve(k.low.f, p, INK.red, from) + curve(k.high.f, p, INK.blue, from) };
});
const clamp = (y: number) => Math.min(2000, Math.max(-2000, y));

/** The least of g and the greatest of h from the edge to the point. */
export function boxOf(s: State): [number, number] {
  const { low, high, a, sides } = look(s);
  const e = edgeOf(s);
  const xs = s.kind === "at" ? sides.flatMap((d) => Array.from({ length: 200 }, (_, i) => a + d * e * (i ? 0.95 ** i : 1))) : s.kind === "seq" ? Array.from({ length: 400 }, (_, i) => Math.round(e + (i < 200 ? i : 200 * 1.05 ** (i - 200)))) : Array.from({ length: 1000 }, (_, i) => e + (i < 700 ? i * 0.05 : 35 * 1.03 ** (i - 700)));
  return [Math.min(...xs.map(low.f).filter(Number.isFinite)), Math.max(...xs.map(high.f).filter(Number.isFinite))];
}
const KINDS = [["at", "גבול בנקודה"], ["inf", "גבול באינסוף"], ["seq", "סדרה"]] as const;

export const sandwich: Sim<State> = {
  id: "sandwich",
  title: "משפט הסנדוויץ׳",
  about: "פונקציה או סדרה שכלואה בין שתיים אחרות. הקופסה מראה כמה מקום נשאר לה, ואיך היא נסגרת על הגבול כשהגבולות של הצדדים שווים",
  play: "מתקרב לנקודה או לאינסוף, ובכל פעם שמגיעים לקצה התמונה מתרחקת או מתקרבת",
  initial: EXAMPLES[0].state as State,
  draw(s) {
    const k = look(s);
    const { p, svg } = graphs(s);
    const at = s.kind === "at";
    const e = edgeOf(s);
    const [lo, hi] = boxOf(s);
    const [y1, y2] = [clamp(p.Y(hi)), clamp(p.Y(lo))];
    const ends = at ? [k.sides.includes(-1) ? k.a - e : k.a, k.sides.includes(1) ? k.a + e : k.a] : [e, p.right];
    const [x1, x2] = ends.map(p.X);
    const on = at ? k.a + (k.sides.includes(1) ? e : -e) : e;
    const value = k.mid.f(on);
    const colors = [INK.red, INK.line, INK.blue];
    const whole = [k.low.tex, k.mid.tex, k.high.tex].map((t, i) => `\\textcolor{${colors[i]}}{${t}}`).join("\\ \\le\\ ");
    const near = `${at ? `|x${k.a ? (k.a < 0 ? "+" : "−") + nice(Math.abs(k.a)).text : ""}| < ${plain(e, 6)}` : s.kind === "seq" ? `n ≥ ${e}` : `x > ${plain(e, 2)}`}`;
    const num = (y: number) => plain(y, Math.min(9, Math.max(3, 2 - Math.floor(Math.log10(hi - lo || 1)))));
    const partly = k.broken && k.broken.near;
    return {
      svg: [
        axes(p),
        clipped([
          svg,
          rect(x1, y1, x2 - x1, Math.max(2, y2 - y1), { color: INK.orange, width: 2.5, fill: INK.orange, opacity: 0.12 }),
          at ? line([p.X(k.a), BOX.y], [p.X(k.a), BOX.y + BOX.h], { color: INK.purple, width: 1.6, dashed: true }) : "",
          Number.isFinite(value) ? line([p.X(on), clamp(p.Y(k.low.f(on)))], [p.X(on), clamp(p.Y(k.high.f(on)))], { color: INK.orange, width: 2 }) + dot([p.X(on), clamp(p.Y(value))], INK.line) : "",
          k.broken && k.broken.x > p.left && k.broken.x < p.right ? dot([p.X(k.broken.x), clamp(p.Y(k.mid.f(k.broken.x)))], INK.red, 8) : "",
        ].join(""), BOX),
        formula(30, 8, whole, INK.line, 18),
        text(610, 48, `כש-${ltr(near)}, מה שבאמצע נמצא בין ${ltr(num(lo))} ל-${ltr(num(hi))}`, { size: 16, bold: true, color: INK.orange, anchor: "end" }),
      ].join(""),
      handles: [{ id: "e", label: at ? "המרחק מהנקודה" : "מאיפה מתחילים", x: p.X(on), y: Math.min(BOX.y + BOX.h, Math.max(BOX.y, p.Y(0))), color: INK.orange }],
      facts: [
        { id: "low", label: "הגבול של הצד התחתון", value: say(k.low.limit) },
        { id: "high", label: "הגבול של הצד העליון", value: say(k.high.limit) },
        { id: "result", label: "הגבול של מה שביניהם", value: k.result },
      ],
      ...(k.broken && !partly ? { note: `האי־שוויון לא נכון: ב-${ltr(`${k.v} = ${plain(k.broken.x, 4)}`)} מה שבאמצע לא נמצא בין השניים.` }
        : partly ? { hint: `האי־שוויון נכון רק ${at ? `כשהמרחק מהנקודה קטן מ-${ltr(plain(partly))}` : `אחרי ${ltr(`${k.v} = ${plain(partly, 2)}`)}`}, וזה מספיק: הגבול לא תלוי במה שקורה רחוק.` }
        : k.unknown ? { hint: `האתר לא מצא את הגבול של הצד ${k.low.limit === null ? "התחתון" : "העליון"}, ולכן לא ברור אם המשפט חל.` }
        : k.same === null ? { hint: "הקופסה לא נסגרת: לצדדים אין אותו גבול סופי, ולכן המשפט לא אומר מה הגבול." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["kind", "low", "mid", "high"], "שלי"),
    { kind: "choice", label: "מה בודקים", value: s.kind, options: KINDS, set: (kind) => (kind === s.kind ? s : ({ ...s, ...EXAMPLES[kind === "at" ? 0 : kind === "inf" ? 3 : 5].state, kind } as State)) },
    { kind: "text", label: "הצד התחתון", value: s.low, wide: true, set: (low) => ({ ...s, low }) },
    { kind: "text", label: "באמצע", value: s.mid, wide: true, set: (mid) => ({ ...s, mid }) },
    { kind: "text", label: "הצד העליון", value: s.high, wide: true, set: (high) => ({ ...s, high }) },
    ...(s.kind === "at" ? [{ kind: "text" as const, label: "הנקודה a", value: s.at, set: (at: string) => ({ ...s, at }) }, { kind: "slider" as const, label: "כמה רואים סביבה", value: s.reach, text: `±${s.reach}`, min: 0.5, max: 5, step: 0.5, set: (reach: number) => ({ ...s, reach }) }] : []),
    { kind: "tools", label: s.kind === "at" ? "כמה קרוב" : "כמה רחוק", value: String(s.zoom), options: s.kind === "at" ? [["0", "רגיל"], ["1", "קרוב פי 10"], ["2", "קרוב פי 100"]] : [["0", "רגיל"], ["1", "פי 3"], ["2", "פי 9"]], set: (zoom) => ({ ...s, zoom: Number(zoom) }) },
  ],
  drag(s, _, px) {
    const { p } = graphs(s);
    const x = p.toX(px);
    return { ...s, t: Math.min(0.97, Math.max(0.03, (s.kind === "at" ? Math.abs(x - look(s).a) : x) / reachOf(s))) };
  },
  start: (s) => (s.zoom === MOST && (s.kind === "at" ? s.t <= 0.05 : s.t >= 0.95) ? { ...s, zoom: 0, t: s.kind === "at" ? 0.9 : 0.05 } : s),
  step(s, dt) {
    const at = s.kind === "at";
    const t = at ? s.t * Math.exp(-0.6 * dt) : s.t + 0.2 * dt;
    if (at ? t > (s.zoom < MOST ? 0.1 : 0.05) : t < 0.95) return { state: { ...s, t }, done: false };
    return s.zoom < MOST ? { state: { ...s, zoom: s.zoom + 1, t: at ? 0.95 : 0.32 }, done: false } : { state: { ...s, t: at ? 0.05 : 0.95 }, done: true };
  },
};
