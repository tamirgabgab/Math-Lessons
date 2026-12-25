import { fromPoly, toPoly } from "../analysis/poly";
import { bin, call, neg, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { isSum, NoWay, tex as write } from "../steps/common";
import { linear, minus, termsOf, valueAt, type Terms } from "./terms";
import { Q, type Rat } from "../linalg/field";

/** Reads the claim that is proved, with k in place of its letter. */
export type Relation = "=" | "<" | ">" | "\\le " | "\\ge ";

/** One side of the claim. */
export interface Side {
  /** The side as it's written for a value of n (k, k+1, a number or the letter n). */
  show: (n: Expr) => string;
  /** The exact value at n. null when it isn't defined. */
  value: (n: number) => Rat | null;
  /** Without a sum: the expression in k. */
  e?: Expr;
  /** With a sum: what k + 1 adds to it, and what it takes away. */
  sum?: { added: Expr[]; removed: Expr[]; items: (n: number) => Expr[] };
}
export interface Claim {
  letter: string;
  left: Side;
  rel: Relation;
  right: Side;
}

const k = variable("k");
/** k·k! and (k+1)·(k+1)!, with a dot: without it the ! seems to belong to the whole product. */
export const tex = (e: Expr) => write(e).replace(/ (?=(?:[a-z]|\\left\((?:(?!\\left).)*?\\right\))!)/g, (_, i: number, all: string) => (/[a-z0-9)]$/.test(all.slice(0, i)) ? " \\cdot " : " "));
export const lettersOf = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") lettersOf(e.a, out);
  else if (e.t === "bin") { lettersOf(e.a, out); lettersOf(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => lettersOf(x, out));
  return out;
};

/** (k+1)+1 → k+2, and 2(k+1)−1 → 2k+1. Products stay products. */
export function tidy(e: Expr): Expr {
  const simple = e.t === "bin" && (e.op === "+" || e.op === "-" || (e.op === "*" && (e.a.t === "num" || e.b.t === "num")));
  if (simple) {
    const p = toPoly(e, "k");
    if (p && p.length <= 2 && p.every(Number.isInteger)) return fromPoly(p, "k");
  }
  if (e.t === "neg") return neg(tidy(e.a));
  if (e.t === "bin") return bin(e.op, tidy(e.a), tidy(e.b));
  if (e.t === "call") return call(e.fn, ...e.args.map(tidy));
  return e;
}
/** The expression with k + by in place of k. */
export const shifted = (e: Expr, by: number): Expr => (by ? tidy(substitute(e, "k", by > 0 ? bin("+", k, num(by)) : bin("-", k, num(-by)))) : e);
export const NEXT = bin("+", k, num(1));
const placed = (e: Expr, n: Expr): Expr => (n.t === "var" ? substitute(e, "k", n) : n.t === "num" ? substitute(e, "k", n) : tidy(substitute(e, "k", n)));

const DOTS = /\\(?:dots[a-z]?|cdots|ldots)(?![a-zA-Z])|\.\.\.|…/;
export function parse(latex: string, what: string): Expr {
  const text = latex.trim();
  if (!text) throw new NoWay(`חסר ${what}`);
  if (/\\sum/.test(text)) throw new NoWay("סימן הסכום צריך לעמוד לבד באגף שלו");
  if (DOTS.test(text)) throw new NoWay("שלוש נקודות אפשר לכתוב רק בסכום, כמו 1+2+...+n");
  return parseExpr(latexToGgb(text).ggb);
}

/** Cuts at the relation that isn't inside brackets. */
export function relationOf(latex: string): { left: string; rel: Relation; right: string } | null {
  const RELATIONS: Record<string, Relation> = { "=": "=", "<": "<", ">": ">", "≤": "\\le ", "≥": "\\ge ", "\\le": "\\le ", "\\leq": "\\le ", "\\ge": "\\ge ", "\\geq": "\\ge ", "\\leqslant": "\\le ", "\\geqslant": "\\ge ", "\\lt": "<", "\\gt": ">" };
  let depth = 0;
  let found: { left: string; rel: Relation; right: string } | null = null;
  for (let i = 0; i < latex.length; i++) {
    const c = latex[i];
    if (c === "{" || c === "(") depth++;
    else if (c === "}" || c === ")") depth--;
    if (depth) continue;
    const token = c === "\\" ? (/^\\[a-zA-Z]+/.exec(latex.slice(i))?.[0] ?? c) : c;
    if (token in RELATIONS) {
      if (found) throw new NoWay("צריך להיות בטענה סימן אחד בלבד: = או אי־שוויון");
      found = { left: latex.slice(0, i), rel: RELATIONS[token], right: latex.slice(i + token.length) };
    }
    i += token.length - 1;
  }
  return found;
}

const SIGMA = /^\\sum(?:\\limits)?\s*_\s*\{\s*([a-zA-Z])\s*=\s*([^{}]+)\}\s*\^\s*(?:\{([^{}]+)\}|([a-zA-Z0-9]))\s*([\s\S]+)$/;
const SIGMA_UP = /^\\sum(?:\\limits)?\s*\^\s*(?:\{([^{}]+)\}|([a-zA-Z0-9]))\s*_\s*\{\s*([a-zA-Z])\s*=\s*([^{}]+)\}\s*([\s\S]+)$/;

/** What is written, before it is known which letter the claim is about. */
type Raw =
  | { t: "plain"; e: Expr }
  | { t: "sigma"; index: string; from: Expr; to: Expr; body: Expr }
  | { t: "dots"; head: string; first: Expr[]; last: Expr };

function readSide(latex: string, what: string): Raw {
  const text = latex.trim();
  const a = SIGMA.exec(text);
  const b = a ? null : SIGMA_UP.exec(text);
  if (a || b) {
    const [index, from, to, body] = a ? [a[1], a[2], a[3] ?? a[4], a[5]] : [b![3], b![4], b![1] ?? b![2], b![5]];
    const inside = parse(body, "האיבר הכללי");
    if (isSum(inside) && !/^\s*(\\left)?\(/.test(body)) throw new NoWay("כשהאיבר הכללי הוא סכום, צריך לכתוב אותו בסוגריים");
    return { t: "sigma", index, from: parse(from, "הגבול התחתון"), to: parse(to, "הגבול העליון"), body: inside };
  }
  if (/\\sum/.test(text)) throw new NoWay("לא הצלחתי לקרוא את הסכום. צריך גבול תחתון, גבול עליון ואיבר כללי, למשל \\sum_{i=1}^{n} i^2");
  const cut = DOTS.exec(text);
  if (!cut) return { t: "plain", e: parse(text, what) };
  const head = text.slice(0, cut.index).trim().replace(/\+$/, "").trim();
  const rest = text.slice(cut.index + cut[0].length).trim().replace(/^\+/, "").trim();
  if (!head || !rest) throw new NoWay("בסכום עם שלוש נקודות צריך איברים ראשונים ואיבר אחרון, למשל 1+2+3+...+n");
  const terms: Expr[] = [];
  const go = (e: Expr, sign: number) => {
    if (isSum(e) && e.t === "bin") { go(e.a, sign); go(e.b, e.op === "-" ? -sign : sign); } else if (e.t === "neg") go(e.a, -sign);
    else terms.push(sign < 0 ? neg(e) : e);
  };
  go(parse(head, "האיברים הראשונים"), 1);
  return { t: "dots", head, first: terms, last: parse(rest, "האיבר האחרון") };
}

const wrap = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e));
/** The terms of a sum, each with its sign. */
export const sumTex = (items: readonly Expr[]) => items.map((e, i) => (i === 0 ? tex(e) : e.t === "neg" ? tex(e) : `+${wrap(e)}`)).join("");

function sideOf(raw: Raw, letter: string): Side {
  const inK = (e: Expr) => substitute(e, letter, k);
  if (raw.t === "plain") {
    const e = inK(raw.e);
    let terms: Terms | null = null;
    return { e, show: (n) => tex(placed(e, n)), value: (n) => valueAt((terms ??= termsOf(e)), n) };
  }
  const whole = "הגבולות של הסכום צריכים להיות מהצורה an+b, עם מספרים שלמים";
  let body: Expr;
  let [low, high]: [number, number][] = [[0, 1], [1, 0]];
  let show: Side["show"];
  let term: (i: Expr) => Expr;
  if (raw.t === "sigma") {
    if (lettersOf(raw.body).has(letter)) throw new NoWay("האיבר הכללי צריך להיות תלוי רק באינדקס של הסכום");
    const [from, to] = [linear(termsOf(inK(raw.from))), linear(termsOf(inK(raw.to)))];
    if (!from || !to || to[0] < 1 || from[0] < 0) throw new NoWay(whole);
    [low, high] = [from, to];
    body = raw.body;
    // Σ over k would be confused with the k of the proof
    const index = raw.index === "k" ? (letter === "i" ? "j" : "i") : raw.index;
    const shown = substitute(body, raw.index, variable(index));
    show = (n) => `\\sum_{${index}=${tex(placed(inK(raw.from), n))}}^{${tex(placed(inK(raw.to), n))}} ${wrap(shown)}`;
    term = (i) => (i.t === "num" ? substitute(body, raw.index, i) : tidy(substitute(body, raw.index, i)));
    const terms = termsOf(substitute(body, raw.index, k));
    return finish((n) => valueAt(terms, n));
  }
  const last = inK(raw.last);
  if (raw.first.some((e) => lettersOf(e).size)) {
    // 1/(n+1) + 1/(n+2) + … + 1/(2n): the first term is a(n + c), and the last one a(pn + q)
    const firsts = raw.first.map(inK);
    const equal = (a: Expr, b: Expr) => !minus(termsOf(a), termsOf(b)).length;
    for (const c of [1, 0, 2]) {
      const general = shifted(firsts[0], -c);
      const inLine = (m: number, q: number) => tidy(substitute(general, "k", fromPoly([q, m], "k")));
      if (firsts.length < 2 || !firsts.every((e, j) => equal(e, inLine(1, c + j)))) continue;
      const end = [2, 3, 4].flatMap((m) => [0, 1, -1, 2].map((q): [number, number] => [m, q])).find(([m, q]) => equal(last, inLine(m, q)));
      if (!end) continue;
      [low, high] = [[1, c], end];
      term = (i) => (i.t === "num" ? substitute(general, "k", i) : tidy(substitute(general, "k", i)));
      show = (n) => `${firsts.map((e) => wrap(placed(e, n))).join("+")}+\\cdots+${wrap(placed(last, n))}`;
      const terms = termsOf(general);
      return finish((n) => valueAt(terms, n));
    }
    throw new NoWay("לא הצלחתי למצוא את החוקיות של הסכום. אפשר לכתוב אותו עם Σ, למשל \\sum_{i=n+1}^{2n} \\frac{1}{i}");
  }
  const first = raw.first.map((e) => valueAt(termsOf(e), 0));
  // the last term gives the general one: a(n), or a(i) with i = pn + q when there are more terms than n
  const all = termsOf(last);
  const matches = ([p, q, from]: readonly [number, number, number]) => first.every((v, j) => {
    const i = from + j - q;
    if (i % p) {
      const t = valueAt(termsOf(tidy(substitute(last, "k", num(i / p)))), 0);
      return t !== null && v !== null && Q.isZero(Q.add(t, Q.neg(v)));
    }
    const t = valueAt(all, i / p);
    return t !== null && v !== null && Q.isZero(Q.add(t, Q.neg(v)));
  });
  const options = [1, 2, 3].flatMap((p) => (p === 1 ? [0] : [0, -1, 1]).flatMap((q) => [1, 0, 2, 3, 4, 5].map((from) => [p, q, from] as const)));
  const found = options.find((o) => { try { return matches(o); } catch { return false; } });
  if (!found) throw new NoWay("האיבר האחרון לא מתאים לאיברים הראשונים. בודקים: כשמציבים בו 1, 2 ו-3 צריכים להתקבל האיברים הראשונים");
  const [p, q, from] = found;
  [low, high] = [[0, from], [p, q]];
  const place = (i: Expr) => tidy(substitute(last, "k", p === 1 && q === 0 ? i : bin("/", bin("-", i, num(q)), num(p))));
  term = (i) => {
    if (i.t === "num") return p === 1 ? substitute(last, "k", i) : place(i);
    // i = pk + c
    const c = linear(termsOf(i))!;
    return tidy(substitute(last, "k", bin("+", k, num((c[1] - q) / p))));
  };
  show = (n) => `${raw.head}+\\cdots+${wrap(placed(last, n))}`;
  return finish((i) => ((i - q) % p === 0 ? valueAt(all, (i - q) / p) : valueAt(termsOf(place(num(i))), 0)));

  function finish(value: (i: number) => Rat | null): Side {
    const index = ([m, c]: [number, number], j: number) => fromPoly([c + j, m], "k");
    const range = (n: number) => [low[0] * n + low[1], high[0] * n + high[1]] as const;
    return {
      show,
      value(n) {
        const [a, b] = range(n);
        let s = Q.zero;
        for (let i = a; i <= b; i++) {
          const v = value(i);
          if (!v) return null;
          s = Q.add(s, v);
        }
        return s;
      },
      sum: {
        added: Array.from({ length: high[0] }, (_, j) => term(index(high, j + 1))),
        removed: Array.from({ length: low[0] }, (_, j) => term(index(low, j))),
        items: (n) => { const [a, b] = range(n); return Array.from({ length: Math.max(0, b - a + 1) }, (_, j) => term(num(a + j))); },
      },
    };
  }
}

const lettersIn = (raw: Raw): string[] => {
  if (raw.t === "plain") return [...lettersOf(raw.e)];
  if (raw.t === "dots") return [...lettersOf(raw.last)];
  return [...new Set([raw.from, raw.to, raw.body].flatMap((e) => [...lettersOf(e)]))].filter((x) => x !== raw.index);
};

export function readClaim(latex: string): Claim {
  const text = latex.trim().replace(/[.,;]\s*$/, "");
  if (!text) throw new NoWay("מקלידים כאן את הטענה");
  const cut = relationOf(text);
  if (!cut) throw new NoWay("הטענה צריכה להיות שוויון או אי־שוויון");
  const [left, right] = [readSide(cut.left, "אגף שמאל"), readSide(cut.right, "אגף ימין")];
  const all = [...new Set([...lettersIn(left), ...lettersIn(right)])];
  if (all.length !== 1) throw new NoWay(all.length ? `יש בטענה כמה אותיות (${all.join(", ")}). צריכה להיות רק אחת, למשל n` : "אין בטענה אות, למשל n");
  return { letter: all[0], left: sideOf(left, all[0]), rel: cut.rel, right: sideOf(right, all[0]) };
}
