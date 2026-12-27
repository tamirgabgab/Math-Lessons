import { readParts, rowAt, withoutColors, write, type Part, type Range, type Row } from "../math/parts";

/** What changed between two lines of a solution: the terms, the factors in them, and the relation signs. Pure, and only by what is written. */

export interface Changes { from: Range[]; to: Range[] }
interface Piece { from: number; to: number; key: string }

const solid = (p: Part) => p.kind !== "space";
const isArrow = (p: Part) => p.kind === "relation" && /arrow|implies|iff|therefore|because/i.test(p.pieces[0]);
const splits = (p: Part) => p.kind === "sign" && /^(?:[+\-−]|\\pm|\\mp)$/.test(p.pieces[0]);
/** 2·x and 2x, or two sizes of brackets, are the same. */
const keyOf = (parts: Row) => write(parts.filter(solid)).replace(/\\(?:left|right|big|Big|cdot|times)(?![a-zA-Z])|\\[,;:! ]|\s/g, "").replace(/\\[dt]frac/g, "\\frac").replace(/\{([a-zA-Z\d])\}/g, "$1");

/** What of two lists isn't in the other one. The order doesn't matter: 3 + x is x + 3. */
function leftOf(a: readonly Piece[], b: readonly Piece[]): [Piece[], Piece[]] {
  const rest = [...b];
  const only = a.filter((x) => {
    const i = rest.findIndex((y) => y.key === x.key);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
  return [only, rest];
}

/** The terms of a part of a row, each with the sign before it. */
function termsOf(row: Row, from: number, to: number): Piece[] {
  const out: Piece[] = [];
  let start = from;
  const close = (end: number) => {
    const own = row.slice(start, end).filter(solid);
    if (own.length) out.push({ from: start, to: end, key: splits(own[0]) ? keyOf(own) : `+${keyOf(own)}` });
    start = end;
  };
  // a sign after another sign, or after a dot, belongs to what follows it
  for (let i = from; i < to; i++) if (splits(row[i]) && row.slice(start, i).some((p) => solid(p) && p.kind !== "sign") && row.slice(start, i).filter(solid).at(-1)!.kind !== "sign") close(i);
  close(to);
  return out;
}

/** Parts one after the other are one mark. */
function marks(row: Row, path: number[], pieces: readonly Piece[]): Range[] {
  const out: Range[] = [];
  for (const { from, to } of pieces) {
    const last = out[out.length - 1];
    if (last && !row.slice(last.to, from).some(solid)) last.to = to;
    else out.push({ path, from, to });
  }
  return out;
}

class Compare {
  out: Changes = { from: [], to: [] };
  constructor(private a: Row, private b: Row) {}

  /** Two sides, or what is in two brackets. */
  terms(pathA: number[], a: Piece, pathB: number[], b: Piece): void {
    const [rowA, rowB] = [rowAt(this.a, pathA), rowAt(this.b, pathB)];
    const [onlyA, onlyB] = leftOf(termsOf(rowA, a.from, a.to), termsOf(rowB, b.from, b.to));
    if (onlyA.length === 1 && onlyB.length === 1 && this.factors(pathA, onlyA[0], pathB, onlyB[0])) return;
    this.mark(pathA, onlyA, pathB, onlyB);
  }

  /** Sides of the whole line. */
  sides(a: readonly Piece[], b: readonly Piece[]) {
    if (a.length !== 1 || b.length !== 1) this.mark([], a, [], b);
    else if (a[0].key !== b[0].key) this.terms([], a[0], [], b[0]);
  }

  /** The relation signs, one against one. */
  signs(a: readonly number[], b: readonly number[]) {
    a.forEach((at, k) => {
      if (b[k] === undefined || this.a[at].pieces[0] === this.b[b[k]].pieces[0]) return;
      this.out.from.push({ path: [], from: at, to: at + 1 });
      this.out.to.push({ path: [], from: b[k], to: b[k] + 1 });
    });
  }

  private mark(pathA: number[], a: readonly Piece[], pathB: number[], b: readonly Piece[]) {
    this.out.from.push(...marks(rowAt(this.a, pathA), pathA, a));
    this.out.to.push(...marks(rowAt(this.b, pathB), pathB, b));
  }

  /** Two terms that have something in common: only the factor that changed. false when they are simply different. */
  private factors(pathA: number[], a: Piece, pathB: number[], b: Piece): boolean {
    if (a.key[0] !== b.key[0]) return false;
    const each = (path: number[], { from, to }: Piece) => {
      const row = rowAt(path === pathA ? this.a : this.b, path);
      return row.slice(from, to).flatMap((p, i): Piece[] => (solid(p) && p.kind !== "sign" ? [{ from: from + i, to: from + i + 1, key: keyOf([p]) }] : []));
    };
    const [allA, allB] = [each(pathA, a), each(pathB, b)];
    const [onlyA, onlyB] = leftOf(allA, allB);
    if (onlyA.length === 1 && onlyB.length === 1 && this.inside(pathA, onlyA[0], pathB, onlyB[0])) return true;
    if (onlyA.length === allA.length) return false;
    this.mark(pathA, onlyA, pathB, onlyB);
    return true;
  }

  /** Two fractions, two powers or two brackets: what changed inside them. */
  private inside(pathA: number[], a: Piece, pathB: number[], b: Piece): boolean {
    const [p, q] = [rowAt(this.a, pathA)[a.from], rowAt(this.b, pathB)[b.from]];
    const shape = (x: Part) => x.pieces.map((s) => s.replace(/\\(?:left|right)|\s/g, "").replace(/\\[dt]frac/, "\\frac")).join("|");
    if (!p.kids.length || p.kind !== q.kind || p.kids.length !== q.kids.length || shape(p) !== shape(q)) return false;
    p.kids.forEach((kid, k) => this.terms([...pathA, a.from, k], { from: 0, to: kid.length, key: "" }, [...pathB, b.from, k], { from: 0, to: q.kids[k].length, key: "" }));
    return true;
  }
}

/** The parts of a line between its commas, each with its sides and the relation signs between them. An arrow at the start isn't a side. */
function statements(row: Row): { sides: Piece[]; rels: number[] }[] {
  const cuts = [-1, ...row.flatMap((p, i) => (p.kind === "comma" ? [i] : [])), row.length];
  return cuts.slice(1).map((end, k) => {
    let start = cuts[k] + 1;
    const first = row.findIndex((p, i) => i >= start && solid(p));
    if (first >= 0 && first < end && isArrow(row[first])) start = first + 1;
    const rels = row.flatMap((p, i) => (i >= start && i < end && p.kind === "relation" ? [i] : []));
    const at = [start - 1, ...rels, end];
    return { rels, sides: at.slice(1).map((to, i) => ({ from: at[i] + 1, to, key: keyOf(row.slice(at[i] + 1, to)) })) };
  });
}

/** The parts of each line that the other one doesn't have. Throws when a line can't be read. */
export function changesBetween(before: string, after: string): Changes {
  const [a, b] = [before, after].map((x) => readParts(withoutColors(x)));
  const work = new Compare(a, b);
  const [listA, listB] = [statements(a), statements(b)];
  const whole = ({ sides }: { sides: Piece[] }) => sides.filter((s) => s.key);
  for (let i = 0; i < Math.max(listA.length, listB.length); i++) {
    const [x, y] = [listA[i], listB[i]];
    if (!x) work.out.to.push(...marks(b, [], whole(y)));
    else if (!y) work.out.from.push(...marks(a, [], whole(x)));
    else if (!y.sides[0].key) {
      // a line that starts with = goes on from the end of the one above it
      work.sides(x.sides.slice(-1), y.sides.slice(-1));
      work.signs(x.rels.slice(-1), y.rels.slice(-1));
    } else if (x.sides[0].key && x.sides.length === y.sides.length) {
      x.sides.forEach((side, k) => work.sides([side], [y.sides[k]]));
      work.signs(x.rels, y.rels);
    } else work.sides(...leftOf(whole(x), whole(y)));
  }
  return work.out;
}
