import type { Answer } from "../draw/answers";
import { COLORS, line, rect, text, type Skeleton } from "../probability/shapes";
import { eq, num, par } from "./write";

/** What the formulas of inference need from a sample. */
export interface Sample {
  n: number;
  mean: number;
  /** The sample standard deviation S, with n − 1. */
  sd: number;
}

export const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
export const max = (xs: readonly number[]) => xs.reduce((a, b) => Math.max(a, b), -Infinity);
export const mean = (xs: readonly number[]) => sum(xs) / xs.length;
/** Σ(x − x̄)² */
export function squares(xs: readonly number[]): number {
  const m = mean(xs);
  return sum(xs.map((x) => (x - m) ** 2));
}
export function summary(xs: readonly number[]): Sample {
  if (xs.length < 2) throw new Error("צריך לפחות שתי תצפיות");
  return { n: xs.length, mean: mean(xs), sd: Math.sqrt(squares(xs) / (xs.length - 1)) };
}

export function median(sorted: readonly number[]): number {
  const k = sorted.length >> 1;
  return sorted.length % 2 ? sorted[k] : (sorted[k - 1] + sorted[k]) / 2;
}
/** Quartiles as medians of the two halves; the middle value of an odd sample is in neither. */
export function quartiles(sorted: readonly number[]): [number, number] {
  const k = sorted.length >> 1;
  return [median(sorted.slice(0, k)), median(sorted.slice(sorted.length - k))];
}
export function modes(xs: readonly number[]): number[] {
  const counts = new Map<number, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const most = Math.max(...counts.values());
  return most === 1 ? [] : [...counts].filter(([, c]) => c === most).map(([x]) => x).sort((a, b) => a - b);
}

/** "2+3+5", and only the ends of a long sample. */
const written = (items: string[], join: string) => (items.length <= 8 ? items.join(join) : `${items.slice(0, 3).join(join)}${join}\\dots${join}${items[items.length - 1]}`);

export function descriptiveAnswers(xs: readonly number[]): Answer[] {
  const { n, mean: m, sd } = summary(xs);
  if (n < 4) throw new Error("צריך לפחות ארבע תצפיות");
  const sorted = [...xs].sort((a, b) => a - b);
  const [q1, q3] = quartiles(sorted);
  const S = squares(xs);
  const mode = modes(xs);
  const data = `נתון המדגם $${written(xs.map(num), ",\\ ")}$.`;
  const middle = n % 2 ? `במקום ה-$${(n + 1) / 2}$` : `ממוצע הערכים במקומות $${n / 2}$ ו-$${n / 2 + 1}$`;
  return [
    { id: "mean", title: "ממוצע", question: `${data} חשב את הממוצע.`, answer: `$$\\overline x=\\frac{1}{n}\\sum x_i=\\frac{${written(xs.map((x, i) => (i ? par(x) : num(x))), "+")}}{${n}}${eq(m)}$$` },
    { id: "variance", title: "שונות וסטיית תקן מדגמית", question: `${data} חשב את השונות המדגמית $S^2$.`, answer: `$$\\sum(x_i-\\overline x)^2${eq(S)}$$\n$$S^2=\\frac{1}{n-1}\\sum(x_i-\\overline x)^2=\\frac{${num(S)}}{${n - 1}}${eq(sd * sd)}$$\n$$S=\\sqrt{S^2}${eq(sd)}$$` },
    { id: "population", title: "אם הנתונים הם כל האוכלוסייה", answer: `מחלקים ב-$n$ ולא ב-$n-1$:\n$$\\sigma^2=\\frac{${num(S)}}{${n}}${eq(S / n)}\\qquad\\sigma${eq(Math.sqrt(S / n))}$$` },
    { id: "median", title: "חציון", question: `${data} מצא את החציון.`, answer: `מסדרים מהקטן לגדול: $${written(sorted.map(num), ",\\ ")}$\nיש $n=${n}$ תצפיות, ולכן החציון הוא ${n % 2 ? `הערך ${middle}` : middle}: $${num(median(sorted))}$` },
    { id: "mode", title: "שכיח", answer: mode.length ? `הערך שמופיע הכי הרבה פעמים: $${mode.map(num).join(",\\ ")}$` : "כל ערך מופיע פעם אחת, ולכן אין שכיח." },
    { id: "quartiles", title: "רבעונים וטווח", answer: `$Q_1${eq(q1)}$ ו-$Q_3${eq(q3)}$: החציונים של המחצית התחתונה ושל העליונה.\nטווח בין-רבעוני: $Q_3-Q_1${eq(q3 - q1)}$\nטווח: $${num(sorted[n - 1])}-${par(sorted[0])}${eq(sorted[n - 1] - sorted[0])}$\nיש ספרים שמחשבים רבעונים קצת אחרת.` },
  ];
}

/** A round class width, so that about `wanted` classes cover the data. */
export function classes(xs: readonly number[], wanted: number): { from: number; width: number; counts: number[] } {
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const rough = (hi - lo || 1) / wanted;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const width = [1, 2, 2.5, 5, 10].map((k) => k * ten).find((w) => w >= rough - 1e-12)!;
  const from = Math.floor(lo / width + 1e-9) * width;
  const counts: number[] = [];
  for (const x of xs) {
    // a class holds its left end: [a, b)
    const k = Math.floor((x - from) / width + 1e-9);
    while (counts.length <= k) counts.push(0);
    counts[k]++;
  }
  return { from, width, counts };
}

export function histogram(xs: readonly number[], wanted: number): Skeleton[] {
  const { from, width, counts } = classes(xs, wanted);
  const [W, H] = [Math.max(360, counts.length * 56), 220];
  const w = W / counts.length;
  const most = Math.max(...counts);
  const out: Skeleton[] = [];
  counts.forEach((c, i) => {
    const h = (c / most) * (H - 20);
    if (c) out.push(rect(i * w, H - h, w, h, { stroke: COLORS.sets[0], fill: "#a5d8ff" }), text(i * w + w / 2, H - h - 12, String(c), { size: 16 }));
  });
  out.push(line(-10, H, W + 10, H, { width: 1 }));
  for (let i = 0; i <= counts.length; i++) out.push(text(i * w, H + 18, String(Number((from + i * width).toPrecision(6))), { size: 15 }));
  return out;
}
