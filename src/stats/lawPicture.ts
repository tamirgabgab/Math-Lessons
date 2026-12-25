import { COLORS, line, text, type Skeleton } from "../probability/shapes";
import { path } from "./chart";
import type { Law } from "./laws";

const [W, H] = [560, 210];
const short = (v: number) => String(Number(v.toFixed(3)));

/** The density with the given parts of the axis filled, and marks under it. */
export function lawPicture(law: Law, areas: [number, number][], marks: { at: number; label?: string; color?: string; tall?: boolean }[], fill = "#ffc9c9"): Skeleton[] {
  const far = marks.map((m) => m.at).filter(Number.isFinite);
  // a very far statistic is put at the edge, or the curve would become a needle
  const limit = law.symmetric ? 7 : law.quantile(0.999) * 2;
  const right = law.symmetric ? Math.min(limit, Math.max(3.8, ...far.map((x) => Math.abs(x) * 1.12))) : Math.min(limit, Math.max(law.quantile(0.995), ...far.map((x) => x * 1.12)));
  const left = law.symmetric ? -right : 0;
  const start = law.symmetric ? left : right / 400;
  const xs = Array.from({ length: 161 }, (_, i) => start + ((right - start) * i) / 160);
  const max = Math.max(...xs.map(law.pdf).filter((y) => y < 4 * law.pdf(law.quantile(0.5))));
  const X = (x: number) => ((Math.min(right, Math.max(left, x)) - left) / (right - left)) * W;
  const Y = (x: number) => H - (Math.min(law.pdf(Math.max(x, start)), max) / max) * (H - 16);
  const out: Skeleton[] = [];
  for (const [from, to] of areas) {
    const [a, b] = [Math.max(from, start), Math.min(to, right)];
    if (b <= a) continue;
    const inner = [a, ...xs.filter((x) => x > a && x < b), b];
    out.push(path([[X(a), H], ...inner.map((x): [number, number] => [X(x), Y(x)]), [X(b), H], [X(a), H]], { color: "transparent", fill, width: 1 }));
  }
  out.push(line(-10, H, W + 10, H, { width: 1 }), path(xs.map((x): [number, number] => [X(x), Y(x)]), { color: COLORS.ink }));
  const row = { low: [] as number[], high: [] as number[] };
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    const x = X(m.at);
    const color = m.color ?? COLORS.sets[1];
    out.push(line(x, H + 5, x, m.tall ? 20 : Math.min(Y(m.at), H - 14), { width: 2, color, dashed: !!m.tall }));
    const label = m.label ?? short(m.at);
    // a label that would cover its neighbour goes one line lower
    const at = row.low.some((o) => Math.abs(o - x) < 62) ? row.high : row.low;
    at.push(x);
    out.push(text(x, H + (at === row.low ? 20 : 42), label, { size: 16, color }));
  }
  return out;
}
