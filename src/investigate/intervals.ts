/** Points and intervals on the x axis, and how they are written. */

export interface Point {
  value: number;
  /** GeoGebra syntax, for sending back to the CAS. */
  ggb: string;
  latex: string;
  /** false: only a decimal approximation is known. */
  exact: boolean;
}

export interface Interval {
  lo: Point | null; // null = -infinity
  hi: Point | null; // null = +infinity
  loIn: boolean;
  hiIn: boolean;
}

export const loValue = (i: Interval) => i.lo?.value ?? -Infinity;
export const hiValue = (i: Interval) => i.hi?.value ?? Infinity;

/** A few points inside an interval, used to test signs. */
export function inside(lo: number, hi: number, n = 9): number[] {
  if (Number.isFinite(lo) && Number.isFinite(hi)) return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 1)) / (n + 1));
  const steps = Array.from({ length: n }, (_, i) => 0.05 * 2.2 ** i);
  if (Number.isFinite(lo)) return steps.map((s) => lo + s);
  if (Number.isFinite(hi)) return steps.map((s) => hi - s);
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 1.3);
}

export const samePoint = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(a));

/** "1 < x < 3", "x ≥ 2". An empty string means every x. */
export function intervalLatex(i: Interval, v: string): string {
  const lo = i.loIn ? "\\le" : "<";
  const hi = i.hiIn ? "\\le" : "<";
  if (i.lo && i.hi) return `${i.lo.latex} ${lo} ${v} ${hi} ${i.hi.latex}`;
  if (i.lo) return `${v} ${i.loIn ? "\\ge" : ">"} ${i.lo.latex}`;
  if (i.hi) return `${v} ${hi} ${i.hi.latex}`;
  return "";
}

export const math = (latex: string) => `$${latex}$`;

/** Several intervals as text with formulas: "$x < 1$ או $x > 3$". */
export function intervalsText(list: readonly Interval[], v: string): string {
  return list.map((i) => intervalLatex(i, v)).map((s) => (s ? math(s) : `כל ${math(v)}`)).join(" או ");
}

/** The domain: neighbouring intervals that only miss one point are written with "≠". */
export function domainText(list: readonly Interval[], v: string): string {
  if (!list.length) return "אין ערכים מתאימים";
  const groups: { span: Interval; holes: Point[] }[] = [];
  for (const i of list) {
    const last = groups[groups.length - 1];
    if (last?.span.hi && i.lo && last.span.hi.value === i.lo.value) {
      last.holes.push(i.lo);
      last.span = { ...last.span, hi: i.hi, hiIn: i.hiIn };
    } else groups.push({ span: { ...i }, holes: [] });
  }
  return groups
    .map(({ span, holes }) => {
      const range = intervalLatex(span, v);
      const parts = [range, ...holes.map((h) => `${v} \\ne ${h.latex}`)].filter(Boolean);
      return parts.length ? math(parts.join(",\\ ")) : `כל ${math(v)}`;
    })
    .join(" או ");
}
