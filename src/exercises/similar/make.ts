/** Another exercise like one of the bank: the same question with other numbers, and its solution calculated again. */
export interface Made {
  question: string;
  solution: string[];
  /** What the pieces of the solution should be worth, calculated in another way. Only the tests call it. */
  check: () => Record<string, number | boolean | ((x: number) => number)>;
}

/** Null: these numbers don't give a tidy exercise, and others are taken. */
export type Maker = (d: Dice) => Made | null;
export type Makers = Record<string, Maker>;

export interface Dice {
  int: (from: number, to: number) => number;
  /** A whole number up to `n` in size, never zero. */
  signed: (n: number, from?: number) => number;
  pick: <T>(list: readonly T[]) => T;
}

export function dice(random: () => number): Dice {
  const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
  return { int, signed: (n, from = 1) => (random() < 0.5 ? -1 : 1) * int(from, n), pick: (list) => list[int(0, list.length - 1)] };
}

export const r = String.raw;

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** A fraction in lowest terms, as it is written: 3, \frac{3}{4}, -\frac{1}{2}. */
export function frac(n: number, d = 1): string {
  const g = gcd(n, d) || 1;
  const [a, b] = [Math.abs(n) / g, Math.abs(d) / g];
  const minus = n && n < 0 !== d < 0 ? "-" : "";
  return b === 1 ? `${minus}${a}` : `${minus}\\frac{${a}}{${b}}`;
}

type Q = number | readonly [number, number];
/** A sum of terms, without zeros and without a coefficient of 1: [[2,"x^2"],[-1,"x"],[[1,2],""]] is 2x^2-x+\frac{1}{2}. */
export function terms(list: readonly (readonly [Q, string])[]): string {
  let out = "";
  for (const [q, letter] of list) {
    const [n, d] = typeof q === "number" ? [q, 1] : q;
    if (!n) continue;
    let c = frac(n, d);
    if (letter && /^-?1$/.test(c)) c = c.slice(0, -1);
    out += (out && !c.startsWith("-") ? "+" : "") + c + letter;
  }
  return out || "0";
}
/** A polynomial by its coefficients, from the highest power. */
export const poly = (c: readonly Q[], x = "x") => terms(c.map((q, i) => { const p = c.length - 1 - i; return [q, p ? (p > 1 ? `${x}^${p}` : x) : ""] as const; }));
/** (x-3) for the root 3, and x for the root 0. */
export const minus = (root: number, x = "x") => (root ? `(${poly([1, -root], x)})` : x);
/** +3, -3. */
export const plus = (n: number) => (n < 0 ? `${n}` : `+${n}`);
/** A number after an operation sign: (-3), 3. */
export const wrap = (n: number) => (n < 0 ? `(${n})` : `${n}`);
/** A square root, simplified: 5, 2\sqrt{3}. */
export function sqrt(n: number): string {
  let [k, m] = [1, n];
  for (let p = 2; p * p <= m; p++) while (m % (p * p) === 0) { m /= p * p; k *= p; }
  return m === 1 ? `${k}` : `${k === 1 ? "" : k}\\sqrt{${m}}`;
}
/** A decimal without the noise of the computer and without zeros at the end. */
export const dec = (x: number, digits = 6) => `${+x.toFixed(digits)}`;
/** 120{,}000 */
export const big = (n: number) => `${n}`.replace(/\B(?=(\d{3})+$)/g, "{,}");
export const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** Right triangles with whole sides: two legs and the hypotenuse. */
export const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [12, 16, 20], [10, 24, 26], [20, 21, 29], [15, 20, 25]] as const;
/** A triangle of the list, with the legs in either order. */
export function triple(d: Dice, most = 30): [number, number, number] {
  const [a, b, c] = d.pick(TRIPLES.filter((t) => t[2] <= most));
  return d.int(0, 1) ? [a, b, c] : [b, a, c];
}
