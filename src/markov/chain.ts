import { Q, rat, toNumber, type Field, type Rat } from "../linalg/field";
import { multiply, type Matrix } from "../linalg/matrix";
import { readValue } from "../linalg/read";
import { gcd, NoWay } from "../steps/common";

/** A finite Markov chain with exact probabilities. The rows of P add up to 1. */
export interface Chain {
  P: Rat[][];
  names: string[];
  /** Q, but written the way the numbers were typed: 0.35 and not 7/20 when they came as decimals. */
  F: Field<Rat>;
}

const terminates = (d: bigint) => { while (d % 2n === 0n) d /= 2n; while (d % 5n === 0n) d /= 5n; return d === 1n; };
/** Decimals stay decimals, and a fraction that is too long is rounded. */
export function writing(decimals: boolean): Field<Rat> {
  return {
    ...Q,
    tex(a) {
      const v = toNumber(a);
      if (decimals && terminates(a.d) && a.d <= 10n ** 6n) return String(Number(v.toPrecision(12)));
      return a.d > 99999n ? String(Number(v.toPrecision(4))) : Q.tex(a);
    },
  };
}
/** Is the number shown rounded? */
export const isRounded = (a: Rat, decimals = false) => a.d > 99999n && !(decimals && terminates(a.d) && a.d <= 10n ** 6n);
/** "=" or "≈" before numbers. */
export const sign = (c: Chain, list: readonly Rat[]) => (list.some((x) => isRounded(x, inDecimals(c))) ? "\\approx" : "=");

export const sum = (list: readonly Rat[]) => list.reduce(Q.add, Q.zero);
const read = (s: string) => readValue(Q, s);
const decimal = (texts: readonly string[]) => texts.some((t) => t.includes(".")) && !texts.some((t) => /[/]|frac/.test(t));

/** Numbers that are probabilities and add up to 1. `what`: how to call them in a message. */
export function distribution(texts: readonly string[], what: string): Rat[] {
  const list = texts.map(read);
  if (list.some((x) => x.n < 0n)) throw new NoWay(`${what}: הסתברות לא יכולה להיות שלילית`);
  const all = sum(list);
  if (!Q.isZero(Q.add(all, rat(-1n)))) throw new NoWay(`${what}: הסכום הוא ${plain(all, decimal(texts))} ולא 1`);
  return list;
}

/** A probability as ordinary text, for a drawing. */
export function plain(x: Rat, decimals: boolean): string {
  if (x.d === 1n) return String(x.n);
  return decimals || x.d > 999n ? String(Number(toNumber(x).toPrecision(3))) : `${x.n}/${x.d}`;
}
export const inDecimals = (c: Chain) => c.F.tex(rat(1n, 2n)) === "0.5";

export const splitNames = (text: string) => text.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
export function readChain(cells: readonly (readonly string[])[], names = ""): Chain {
  const n = cells.length;
  if (cells.some((r) => r.length !== n)) throw new NoWay("מטריצת מעברים היא ריבועית: שורה ועמודה לכל מצב");
  const P = cells.map((r, i) => distribution(r, `שורה ${i + 1}`));
  const list = splitNames(names);
  if (list.length && list.length !== n) throw new NoWay(`יש ${n} מצבים ו-${list.length} שמות`);
  if (new Set(list).size !== list.length) throw new NoWay("יש שני מצבים עם אותו שם");
  return { P, names: list.length ? list : P.map((_, i) => String(i + 1)), F: writing(decimal(cells.flat())) };
}

/** The name of a state in a formula. */
export const nameTex = (name: string) => (/^[\w+-]$|^\d+$/.test(name) ? name : `\\text{${name.replace(/[\\{}$]/g, "")}}`);
export const setTex = (c: Chain, states: readonly number[]) => `\\{${states.map((i) => nameTex(c.names[i])).join(",")}\\}`;
/** The state that was typed: its name, or its number. */
export function stateOf(c: Pick<Chain, "names">, text: string): number {
  const t = text.trim();
  const i = c.names.indexOf(t);
  if (i >= 0) return i;
  throw new NoWay(`אין מצב בשם "${t}". המצבים הם ${c.names.join(", ")}`);
}

const reach = (P: Matrix<Rat>): boolean[][] => {
  const n = P.length;
  const R = P.map((r, i) => r.map((x, j) => i === j || x.n > 0n));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) R[i][j] ||= R[i][k] && R[k][j];
  return R;
};

export interface Class {
  states: number[];
  /** A step that leaves the class. null: the class is closed. */
  exit: [number, number] | null;
  period: number;
  /** Lengths of ways from the first state back to it. */
  returns: number[];
}
/** The communicating classes, in the order of their first state. In a finite chain a closed class is recurrent. */
export function classesOf(P: Matrix<Rat>): Class[] {
  const n = P.length;
  const R = reach(P);
  const seen = new Set<number>();
  return P.flatMap((_, i): Class[] => {
    if (seen.has(i)) return [];
    const states = P.map((_, j) => j).filter((j) => R[i][j] && R[j][i]);
    states.forEach((j) => seen.add(j));
    const exits = states.flatMap((a) => P.map((_, b) => b).filter((b) => P[a][b].n > 0n && !states.includes(b)).map((b): [number, number] => [a, b]));
    // the lengths of the ways back, by steps between the states of the class
    let here = new Set([i]);
    const returns: number[] = [];
    for (let k = 1; k <= 3 * n; k++) {
      here = new Set([...here].flatMap((a) => states.filter((b) => P[a][b].n > 0n)));
      if (here.has(i)) returns.push(k);
    }
    // the exact period: gcd of level(a) + 1 − level(b) over the steps of the class
    const level = new Map([[i, 0]]);
    const queue = [i];
    for (const a of queue) for (const b of states) if (P[a][b].n > 0n && !level.has(b)) { level.set(b, level.get(a)! + 1); queue.push(b); }
    let period = 0;
    for (const a of states) for (const b of states) if (P[a][b].n > 0n) period = gcd(period, level.get(a)! + 1 - level.get(b)!);
    return [{ states, exit: exits[0] ?? null, period, returns }];
  });
}

export const step = (v: readonly Rat[], P: Matrix<Rat>): Rat[] => multiply(Q, [v], P)[0];
export function powerOf(P: Matrix<Rat>, n: number): Rat[][] {
  let out: Rat[][] = P.map((_, i) => P.map((_, j) => (i === j ? Q.one : Q.zero)));
  let base = P.map((r) => [...r]);
  for (; n; n >>= 1) {
    if (n & 1) out = multiply(Q, out, base);
    if (n > 1) base = multiply(Q, base, base);
  }
  return out;
}
/** The stationary distribution of a closed class, zero outside it. */
export function stationaryOf(P: Matrix<Rat>, states: readonly number[]): Rat[] {
  // elimination of the states one by one (Grassmann, Taksar and Heyman), exact here
  const A = states.map((i) => states.map((j) => P[i][j]));
  const n = A.length;
  for (let k = n - 1; k > 0; k--) {
    const s = Q.inv(sum(A[k].slice(0, k)));
    for (let i = 0; i < k; i++) A[i][k] = Q.mul(A[i][k], s);
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) A[i][j] = Q.add(A[i][j], Q.mul(A[i][k], A[k][j]));
  }
  const v = [Q.one];
  for (let k = 1; k < n; k++) v.push(sum(v.map((x, i) => Q.mul(x, A[i][k]))));
  const all = Q.inv(sum(v));
  return P.map((_, i) => { const k = states.indexOf(i); return k < 0 ? Q.zero : Q.mul(v[k], all); });
}
export const isStationary = (P: Matrix<Rat>, v: readonly Rat[]) => step(v, P).every((x, i) => x.n === v[i].n && x.d === v[i].d) && toNumber(sum(v)) === 1;
/** Only steps between neighbours: 1–2, 2–3, … */
export const isLine = (P: Matrix<Rat>) => P.every((r, i) => r.every((x, j) => Math.abs(i - j) <= 1 || x.n === 0n));

/** Can this equation be a matrix of a chain? At least one entry isn't whole, so that an identity matrix isn't taken for one. */
export function looksLikeChain(cells: readonly (readonly string[])[]): boolean {
  try {
    if (cells.length < 2) return false;
    return readChain(cells).P.flat().some((x) => x.d > 1n);
  } catch {
    return false;
  }
}
