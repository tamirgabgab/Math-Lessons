import { pickExample, type Example } from "./examples";
import { niceStep } from "./plane";
import { circle, INK, line, ltr, poly, rect, text, type P } from "./svg";
import { binomial, random } from "./trials";
import type { Sim } from "./types";

/** The random walk on the whole numbers: many walks together, and where they are after n steps. */
type State = { p: number; n: number; paths: number; seed: number; t: number };

const MANY = 1000;
const LEFT = { x: 48, y: 40, w: 392, h: 300 };
const RIGHT = { x: 470, w: 150 };
const COLORS = [INK.blue, INK.green, INK.purple, INK.orange];
const EXAMPLES: Example<State>[] = [
  { title: "סימטרי", state: { p: 0.5 } },
  { title: "נוטה למעלה", state: { p: 0.6 } },
  { title: "נוטה למטה", state: { p: 0.35 } },
];
const number = (v: number) => ltr(String(Number(v.toFixed(2))).replace("-", "−"));
const steps = (s: State) => Math.min(200, Math.max(10, Math.round(s.n)));

let kept: { key: string; walks: Int16Array[] } | null = null;
export function walks(s: State): Int16Array[] {
  const n = steps(s);
  const key = [s.p, n, s.seed].join("|");
  if (kept?.key !== key) {
    const next = random(s.seed);
    kept = {
      key,
      walks: Array.from({ length: MANY }, () => {
        const w = new Int16Array(n + 1);
        for (let i = 1; i <= n; i++) w[i] = w[i - 1] + (next() < s.p ? 1 : -1);
        return w;
      }),
    };
  }
  return kept.walks;
}

export const walkSim: Sim<State> = {
  id: "walk",
  title: "הילוך מקרי",
  about: "הרבה הילוכים על השלמים שמתחילים ב-0. רואים את הסחיפה, את הפיזור שגדל כמו √n ואת ההתפלגות של המקום",
  play: "ההילוכים מתקדמים",
  initial: { p: 0.5, n: 60, paths: 12, seed: 1, t: 1 },
  draw(s, shown) {
    const [n, p] = [steps(s), s.p];
    const all = walks(s);
    const now = Math.round(n * s.t);
    const mean = (k: number) => k * (2 * p - 1);
    const sd = (k: number) => 2 * Math.sqrt(k * p * (1 - p));
    const top = Math.max(4, Math.min(n, mean(n) + 3.4 * sd(n)));
    const low = Math.min(-4, Math.max(-n, mean(n) - 3.4 * sd(n)));
    const X = (k: number) => LEFT.x + (LEFT.w * k) / n;
    const Y = (v: number) => LEFT.y + LEFT.h * (1 - (v - low) / (top - low));
    const every = niceStep(top - low, 7);
    const marks = Array.from({ length: 30 }, (_, i) => (Math.ceil(low / every) + i) * every).filter((v) => v <= top);
    const inside = (v: number) => Math.min(top, Math.max(low, v));
    const curve = (sign: number) => Array.from({ length: 61 }, (_, i): P => [X((n * i) / 60), Y(inside(mean((n * i) / 60) + sign * 2 * sd((n * i) / 60)))]);

    // where all the walks are now
    const counts = new Map<number, number>();
    for (const w of all) counts.set(w[now], (counts.get(w[now]) ?? 0) + 1);
    const law = binomial(now, p).map((q, up): [number, number] => [2 * up - now, q]);
    const most = Math.max(...[...counts.values()].map((c) => c / MANY), ...law.map(([, q]) => q));
    const W = (v: number) => (RIGHT.w * v) / most;
    const thick = Math.max(1, Math.min(16, ((2 * LEFT.h) / (top - low)) * 0.8));
    const back = all.filter((w) => { for (let i = 1; i <= now; i++) if (!w[i]) return true; return false; }).length / MANY;
    const seen = (v: number) => v >= low && v <= top;
    return {
      svg: [
        ...marks.flatMap((v) => [line([LEFT.x, Y(v)], [LEFT.x + LEFT.w, Y(v)], { color: v ? INK.grid : INK.soft, width: v ? 1 : 1.5 }), text(LEFT.x - 8, Y(v), ltr(String(v).replace("-", "−")), { size: 13, color: INK.soft, anchor: "end" })]),
        poly([...curve(1), ...curve(-1).reverse()], { color: "none", fill: INK.red, opacity: 0.08 }, true),
        ...all.slice(0, Math.round(s.paths)).map((w, i) => {
          const ps = Array.from({ length: now + 1 }, (_, k): P => [X(k), Y(inside(w[k]))]);
          return poly(ps, { color: COLORS[i % COLORS.length], width: 1.6 }) + circle(ps[now], 3.5, { color: COLORS[i % COLORS.length], fill: COLORS[i % COLORS.length], width: 1 });
        }),
        line([X(0), Y(0)], [X(n), Y(inside(mean(n)))], { color: INK.red, width: 2.5, dashed: true }),
        ...[...counts].filter(([v]) => seen(v)).map(([v, c]) => rect(RIGHT.x, Y(v) - thick / 2, W(c / MANY), thick, { color: INK.blue, fill: INK.blue, opacity: 0.35, width: 1 })),
        ...(now ? law.filter(([v, q]) => seen(v) && q > 1e-4).map(([v, q]) => circle([RIGHT.x + W(q), Y(v)], 2.6, { color: INK.red, fill: INK.red, width: 1 })) : []),
        line([RIGHT.x, LEFT.y], [RIGHT.x, LEFT.y + LEFT.h], { color: INK.soft }),
        text(LEFT.x + LEFT.w, LEFT.y + LEFT.h + 18, ltr(`n = ${now}`), { size: 15, bold: true, anchor: "end" }),
        text(LEFT.x, 18, "קו אדום: התוחלת. הרצועה: שתי סטיות תקן לכל צד", { size: 13, color: INK.red, anchor: "start" }),
        text(RIGHT.x + RIGHT.w, 18, `המקום של ${ltr(String(MANY))} הילוכים`, { size: 13, color: INK.blue, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "mean", label: "התוחלת של המקום", value: number(mean(now)) },
        { id: "sd", label: "סטיית התקן", value: number(sd(now)) },
        ...(shown("back") || now ? [{ id: "back", label: "כמה מההילוכים כבר חזרו ל-0", value: ltr(`${Math.round(100 * back)}%`) }] : []),
      ],
      hint: s.t < 1 ? undefined : p === 0.5 ? "בהילוך סימטרי כל ההילוכים חוזרים ל-0 בסוף, אבל לאט: מגדילים את n ורואים שהאחוז ממשיך לעלות" : "כשיש נטייה חלק מההילוכים לא חוזרים ל-0 לעולם",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["p"], "p שלי"),
    { kind: "slider", label: "p, ההסתברות לעלות", value: s.p, text: s.p.toFixed(2), min: 0.05, max: 0.95, step: 0.05, set: (p) => ({ ...s, p: Number(p.toFixed(2)) }) },
    { kind: "slider", label: "מספר הצעדים", value: steps(s), text: String(steps(s)), min: 10, max: 200, step: 10, set: (n) => ({ ...s, n }) },
    { kind: "slider", label: "כמה הילוכים מציירים", value: s.paths, text: String(s.paths), min: 1, max: 30, step: 1, set: (paths) => ({ ...s, paths }) },
    { kind: "button", label: "הילוכים חדשים", apply: () => ({ ...s, seed: s.seed + 1 }) },
  ],
  drag: (s) => s,
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => { const t = Math.min(1, s.t + dt / 7); return { state: { ...s, t }, done: t >= 1 }; },
};
