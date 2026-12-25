import { add, formatFraction, frac, mul, parseProb, type Fraction } from "../probability/fraction";

/** c + k·x, exactly. */
interface Linear {
  c: Fraction;
  k: Fraction;
}
const ZERO = frac(0);
const minus = (a: Linear, b: Linear): Linear => ({ c: add(a.c, mul(frac(-1), b.c)), k: add(a.k, mul(frac(-1), b.k)) });
const plus = (a: Linear, b: Linear): Linear => ({ c: add(a.c, b.c), k: add(a.k, b.k) });

/** "0.3", "1/4", "x", "2x", "0.5x", "0.6-x", "x+0.1" */
export function parseLinear(raw: string): Linear | null {
  const s = raw.replace(/\s|\*|·/g, "").replace(/−/g, "-");
  if (!s) return null;
  let out: Linear = { c: ZERO, k: ZERO };
  const parts = s.match(/[+-]?[^+-]+/g);
  if (!parts || parts.join("") !== s) throw new Error(`לא הצלחתי לקרוא את "${raw}"`);
  for (const part of parts) {
    const sign = part.startsWith("-") ? -1 : 1;
    const body = part.replace(/^[+-]/, "");
    const m = /^(.*?)([a-zA-Z])(\/\d+)?$/.exec(body);
    const value = parseProb(m ? `${m[1] || "1"}${m[3] ?? ""}` : body);
    if (value.kind !== "number") throw new Error(`לא הצלחתי לקרוא את "${raw}"`);
    const v = mul(frac(sign), value.value);
    out = m ? { ...out, k: add(out.k, v) } : { ...out, c: add(out.c, v) };
  }
  return out;
}

export interface CompletedTable {
  /** 3×3: two rows and two columns, then the totals. Empty string = can't be known. */
  cells: string[][];
  numbers: (number | null)[][];
  /** Value of the letter in the table, when the data determines it. */
  x: { name: string; value: string } | null;
  complete: boolean;
}

/** Fills a two-way probability table from the sums of its rows and columns. */
export function completeTable(input: string[][]): CompletedTable {
  const name = /[a-zA-Z]/.exec(input.flat().join(" "))?.[0] ?? "x";
  if (new Set(input.flat().join("").match(/[a-zA-Z]/g)).size > 1) throw new Error("אפשר להשתמש רק באות אחת לנעלם");
  const cells = input.map((row) => row.map(parseLinear));
  cells[2][2] ??= { c: frac(1), k: ZERO };
  const lines: [number, number][][] = [];
  for (let i = 0; i < 3; i++) {
    lines.push([0, 1, 2].map((j) => [i, j]));
    lines.push([0, 1, 2].map((j) => [j, i]));
  }
  let x: Fraction | null = null;
  const solveX = (zero: Linear) => {
    if (zero.k.n === 0) {
      if (Math.abs(zero.c.n / zero.c.d) > 1e-9) throw new Error("הנתונים סותרים: הסכומים בטבלה לא מסתדרים");
      return;
    }
    const value = mul(mul(frac(-1), zero.c), frac(zero.k.d, zero.k.n));
    if (x && Math.abs(x.n / x.d - value.n / value.d) > 1e-9) throw new Error("הנתונים סותרים: מתקבלים שני ערכים שונים לנעלם");
    x = value;
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const l of lines) {
      const missing = l.filter(([r, c]) => !cells[r][c]);
      if (missing.length !== 1) continue;
      const [p, q, t] = l.map(([r, c]) => cells[r][c]);
      const [r, c] = missing[0];
      cells[r][c] = !t ? plus(p!, q!) : !p ? minus(t, q!) : minus(t, p);
      changed = true;
    }
  }
  for (const l of lines) {
    const [p, q, t] = l.map(([r, c]) => cells[r][c]);
    if (p && q && t) solveX(minus(plus(p, q), t));
  }
  const decimal = !input.flat().some((s) => s.includes("/"));
  const show = (v: Fraction) => formatFraction(v, decimal ? "decimal" : "fraction");
  const X = x as Fraction | null;
  const value = (l: Linear | null) => (!l ? null : l.k.n === 0 ? l.c : X ? add(l.c, mul(l.k, X)) : null);
  const numbers = cells.map((row) => row.map((l) => { const v = value(l); return v ? v.n / v.d : null; }));
  if (numbers.flat().some((v) => v !== null && (v < -1e-9 || v > 1 + 1e-9))) throw new Error("הנתונים לא אפשריים: מתקבלת הסתברות מחוץ לתחום 0 עד 1");
  const symbolic = (l: Linear) => {
    const k = show(l.k);
    const term = k === "1" ? name : k === "-1" ? `-${name}` : k.includes("/") ? `(${k})${name}` : `${k}${name}`;
    return l.c.n === 0 ? term : `${show(l.c)}${l.k.n > 0 ? "+" : ""}${term}`;
  };
  return {
    cells: cells.map((row) => row.map((l) => { const v = value(l); return v ? show(v) : l ? symbolic(l) : ""; })),
    numbers,
    x: X && cells.flat().some((l) => l && l.k.n !== 0) ? { name, value: show(X) } : null,
    complete: numbers.flat().every((v) => v !== null),
  };
}
