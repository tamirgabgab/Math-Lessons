import { readParts, write, type Part, type Row } from "../math/parts";

/**
 * A formula as sums, products and powers of letters, read from its LaTeX. A letter keeps its index and may be anything:
 * v_0, \mu_k, E_k. Pure. The unit check and the tests of the derivations work on it.
 */
export type Node =
  | { t: "num"; v: number }
  | { t: "letter"; name: string }
  /** \mathrm{m/s}: a unit that is written in the formula. */
  | { t: "unit"; text: string }
  | { t: "sum"; terms: { sign: string; node: Node; latex: string }[] }
  | { t: "mul"; factors: Node[] }
  | { t: "div"; a: Node; b: Node }
  | { t: "pow"; base: Node; exp: Node }
  | { t: "call"; fn: string; args: Node[]; latex: string }
  /** dx, Δx: the same kind of thing as x. */
  | { t: "small"; a: Node }
  /** ∫, Σ, lim: of the same kind as what is under them. */
  | { t: "over"; sign: string; body: Node };
/** a = b = c, each side with its LaTeX. */
export interface Chain { sides: { node: Node; latex: string }[]; signs: string[] }

export class Unreadable extends Error {}
const no = (what: string): never => { throw new Unreadable(what); };

const text = (p: Part) => (p.kids.length ? "" : p.pieces[0]);
const isSpace = (p: Part) => p.kind === "space";
const TIMES = new Set(["\\cdot", "\\times", "·", "*", "\\ast", "\\wedge"]);
const GAPS = new Set(["\\quad", "\\qquad"]);
const ARROWS = new Set(["\\Rightarrow", "\\Longrightarrow", "\\implies", "\\iff", "\\Leftrightarrow", "\\Longleftrightarrow", "\\therefore", "\\leftrightarrow"]);
const DOTS = new Set(["\\dots", "\\cdots", "\\ldots", "…"]);
const RELATIONS = new Set(["=", "<", ">", "\\le", "\\leq", "\\ge", "\\geq", "\\approx", "\\ne", "\\neq", "\\ll", "\\gg", "\\simeq", "\\equiv", "\\lt", "\\gt", "\\propto"]);

// ---------- names of letters ----------

const bare = (s: string) => s.replace(/\\(?:vec|overrightarrow|underline|underbar|mathbf|mathcal|boldsymbol)\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|(\\?[a-zA-Z]+))/g, "$1$2").replace(/\\(?:mathrm|text|operatorname)\s*\{([^}]*)\}/g, "$1").replace(/\\[,;:!]/g, "").replace(/[{}\s]/g, "");
/** Is it a base with an index, a power or both? */
export const scriptOf = (p: Part): { base: Row; index?: Row; power?: Row; primed: boolean } | null =>
  p.kind !== "script" ? null : { base: p.kids[0], primed: !!p.pieces[1]?.startsWith("'"), index: p.pieces[1]?.startsWith("_") ? p.kids[1] : undefined, power: p.pieces[1]?.startsWith("_") ? p.kids[2] : p.pieces[1]?.startsWith("^") ? p.kids[1] : undefined };

/** The name of a letter, the same for v_0, v_{0} and \vec v_0. A power isn't a part of it. Null for anything that isn't a letter. */
export function letterName(p: Part): string | null {
  const s = scriptOf(p);
  if (s) {
    if (s.base.length !== 1) return null;
    const base = letterName(s.base[0]);
    if (base !== null && s.primed) return `${base}'`;
    if (base === null || base.includes("_")) return base;
    return s.index ? `${base}_${bare(write(s.index))}` : base;
  }
  if (p.kind === "bracket" || (p.kids.length && !/^\\(?:overline|bar|vec|overrightarrow|underline|dot|ddot|hat|widehat)/.test(p.pieces[0]))) return null;
  if (p.kind !== "letter" && !p.kids.length) return null;
  const whole = write([p]);
  if (/^\\(?:text|mathrm)\{/.test(whole) || TIMES.has(whole) || DOTS.has(whole)) return null;
  const over = /^\\(overline|bar|hat|widehat)\{(.*)\}$/.exec(whole);
  return over ? `\\${over[1].includes("hat") ? "hat" : "overline"}{${bare(over[2])}}` : bare(whole) || null;
}

// ---------- reading ----------

/** Everything that can be read in the LaTeX: rows, and what stands after a comma or an arrow, each on its own. */
export function readFormula(latex: string): Chain[] {
  const out: Chain[] = [];
  for (const row of pieces(readParts(latex))) {
    const signs: string[] = [];
    const sides: Row[] = [[]];
    for (const p of row) {
      if (RELATIONS.has(text(p))) { signs.push(text(p)); sides.push([]); } else sides[sides.length - 1].push(p);
    }
    out.push({ signs, sides: sides.map((s) => ({ node: sum(s), latex: write(s).trim() })) });
  }
  return out;
}

/** Splits at commas, wide spaces and arrows, and goes into the rows of an aligned block. */
export function pieces(row: Row): Row[] {
  const parts = row.filter((p) => !(isSpace(p) && !GAPS.has(text(p))));
  if (parts.length === 1 && /^\\begin\{(aligned|align|gathered|split|cases)\*?\}/.test(parts[0].pieces[0])) {
    const { kids, pieces: marks } = parts[0];
    const rows: Row[] = [[]];
    const pairs = !parts[0].pieces[0].includes("cases");
    let cell = 0;
    kids.forEach((kid, i) => {
      const down = i > 0 && marks[i].trimStart().startsWith("\\\\");
      cell = down ? 0 : i ? cell + 1 : 0;
      // the cells stand in pairs, one for each side: a &= b & c &= d
      if (down || (pairs && cell && cell % 2 === 0)) rows.push([]);
      rows[rows.length - 1].push(...kid);
    });
    return rows.flatMap(pieces);
  }
  const out: Row[] = [[]];
  for (const p of parts) {
    if (p.kind === "comma" || GAPS.has(text(p)) || ARROWS.has(text(p))) out.push([]);
    else out[out.length - 1].push(p);
  }
  return out.filter((r) => r.length);
}

const isSign = (p: Part) => p.kind === "sign" || text(p) === "−";

function sum(row: Row): Node {
  const terms: { sign: string; node: Node; latex: string }[] = [];
  let [sign, now]: [string, Row] = ["+", []];
  const flush = (end = false) => {
    const latex = write(now).trim();
    if (now.length && !(now.length === 1 && DOTS.has(text(now[0])))) terms.push({ sign, node: product(now), latex });
    else if (!now.length && !end && terms.length) no("two signs");
  };
  let bars = false;
  for (const p of row) {
    if (isSpace(p)) continue;
    if (isBar(p)) bars = !bars;
    // a sign between | and | belongs to what is inside them
    if (!bars && isSign(p) && !(now.length && TIMES.has(text(now[now.length - 1])))) { flush(); sign = text(p); now = []; } else now.push(p);
  }
  flush(true);
  if (!terms.length) no("empty");
  return terms.length === 1 && terms[0].sign === "+" ? terms[0].node : { t: "sum", terms };
}

const FUNCTIONS = new Set("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh ln log lg exp".split(" ").map((x) => `\\${x}`));
/** A name such as \sin, maybe with a power or a base: \sin^2, \log_a. */
function called(p: Part): { fn: string; power?: Row; base?: Row } | null {
  if (FUNCTIONS.has(text(p))) return { fn: text(p).slice(1) };
  const s = scriptOf(p);
  return s && s.base.length === 1 && FUNCTIONS.has(text(s.base[0])) ? { fn: text(s.base[0]).slice(1), power: s.power, base: s.index } : null;
}
const bigOf = (p: Part): string | null => {
  const base = scriptOf(p)?.base[0] ?? p;
  return base.kind === "big" || /^\\lim/.test(text(base)) ? text(base) : null;
};
const isBar = (p?: Part) => !!p && (text(p) === "|" || text(p) === "\\vert");
/** d or Δ before a letter. A lone d is a distance. */
const smallMark = (p: Part): "d" | "delta" | null => {
  const t = text(scriptOf(p)?.base[0] ?? p);
  return t === "d" || t === "\\partial" ? "d" : t === "\\Delta" ? "delta" : null;
};

/** One letter in the brackets, or the jω of a transfer function. */
const isVariable = (row: Row) => {
  const inside = row.filter((x) => !isSpace(x));
  return (inside.length === 1 && letterName(inside[0]) !== null) || inside.map((x) => write([x])).join("") === "j\\omega";
};

function product(row: Row, inIntegral = false): Node {
  const parts = row.filter((p) => !isSpace(p));
  const top: Node[] = [];
  let i = 0;
  const rest = () => { const out = parts.slice(i); i = parts.length; return out; };
  while (i < parts.length) {
    const p = parts[i++];
    if (TIMES.has(text(p))) continue;
    if (text(p) === "/" || text(p) === ":") {
      // t/RC: everything up to the next sign of multiplication is below
      const from = i;
      while (i < parts.length && !TIMES.has(text(parts[i])) && text(parts[i]) !== "/") i++;
      const below = product(parts.slice(from, i));
      const above = top.splice(0);
      top.push({ t: "div", a: above.length === 1 ? above[0] : { t: "mul", factors: above.length ? above : no("nothing above") }, b: below });
      continue;
    }
    const big = bigOf(p);
    if (big) {
      top.push({ t: "over", sign: big, body: product(rest(), big.includes("int")) });
      continue;
    }
    const f = called(p);
    if (f) {
      const from = i;
      if (parts[i]?.kind === "bracket") i++;
      else while (i < parts.length && !TIMES.has(text(parts[i])) && !called(parts[i]) && !isBar(parts[i]) && text(parts[i]) !== "/" && !(i > from && parts[i].kind === "bracket")) i++;
      if (i === from && isBar(parts[i])) { do i++; while (i < parts.length && !isBar(parts[i])); i++; }
      const arg = parts.slice(from, i);
      if (!arg.length) no("a function of nothing");
      const node: Node = { t: "call", fn: f.fn, args: [sum(arg), ...(f.base ? [sum(f.base)] : [])], latex: write([p, ...arg]) };
      top.push(f.power ? { t: "pow", base: node, exp: sum(f.power) } : node);
      continue;
    }
    if (isBar(p)) {
      const from = i;
      while (i < parts.length && !isBar(parts[i])) i++;
      if (i >= parts.length) no("one bar");
      top.push({ t: "call", fn: "abs", args: [sum(parts.slice(from, i))], latex: "" });
      i++;
      continue;
    }
    if (text(p) === "!") {
      top.push({ t: "call", fn: "factorial", args: [top.pop() ?? no("!")], latex: "" });
      continue;
    }
    const mark = smallMark(p);
    const next = parts[i];
    if (mark && next && (mark === "delta" || ((inIntegral || i === 1 || /^\\(?:vec|dot)/.test(write([next]))) && letterName(next) !== null))) {
      i++;
      const s = scriptOf(next);
      const power = s?.power;
      const thing = power ? factor({ ...next, kids: next.kids.slice(0, -1), pieces: s!.index ? ["", "_{", "}"] : ["", ""], kind: s!.index ? "script" : "other" }) : factor(next);
      top.push(power ? { t: "pow", base: { t: "small", a: thing }, exp: sum(power) } : { t: "small", a: thing });
      continue;
    }
    // v(t): a value of the function, and not a product
    const name = letterName(p);
    if (name && next?.kind === "bracket" && next.kids.length === 1 && !scriptOf(p)?.power && isVariable(next.kids[0]) && /[(]/.test(next.pieces[0])) {
      i++;
      top.push({ t: "letter", name });
      continue;
    }
    top.push(factor(p));
  }
  if (!top.length) return no("empty");
  return top.length === 1 ? top[0] : { t: "mul", factors: top };
}

function factor(p: Part): Node {
  const s = scriptOf(p);
  if (s) {
    if (s.power && /^\\circ$/.test(bare(write(s.power)))) return { t: "mul", factors: [sum(s.base), { t: "num", v: Math.PI / 180 }] };
    const name = letterName(p);
    if (s.primed && !name) no("a derivative");
    const base: Node = name === "e" && s.power && !s.index ? { t: "num", v: Math.E } : name ? named(name) : s.index ? no("an index of something") : sum(s.base);
    // a conjugate measures the same thing
    if (!s.power || bare(write(s.power)) === "*") return base;
    if (/^\(|^\*|^'|^[+-]$/.test(bare(write(s.power)))) return no("a mark above");
    return { t: "pow", base, exp: sum(s.power) };
  }
  if (p.kind === "number") return { t: "num", v: Number(p.pieces[0]) };
  if (p.kind === "bracket") {
    if (p.kids.length !== 1) return no("a block");
    const abs = /\\left\s*\|/.test(p.pieces[0]);
    const inside = p.kids[0];
    if (pieces(inside).length !== 1 || inside.some((x) => RELATIONS.has(text(x)))) return no("a list");
    return abs ? { t: "call", fn: "abs", args: [sum(inside)], latex: "" } : sum(inside);
  }
  if (/^\\[dt]?c?frac/.test(p.pieces[0])) return { t: "div", a: sum(p.kids[0]), b: sum(p.kids[1]) };
  if (/^\\[dt]?binom/.test(p.pieces[0])) return { t: "call", fn: "binom", args: p.kids.map(sum), latex: "" };
  if (/^\\sqrt/.test(p.pieces[0])) {
    const inside = p.kids[p.kids.length - 1];
    return { t: "pow", base: sum(inside), exp: { t: "div", a: { t: "num", v: 1 }, b: p.kids.length === 2 ? sum(p.kids[0]) : { t: "num", v: 2 } } };
  }
  const whole = write([p]);
  const unit = /^\\(?:mathrm|text)\{(.*)\}$/.exec(whole);
  if (unit) return { t: "unit", text: unit[1] };
  const dot = /^\\(d?)dot\{(.*)\}$/.exec(whole);
  if (dot) return { t: "div", a: named(bare(dot[2])), b: { t: "pow", base: { t: "unit", text: "s" }, exp: { t: "num", v: dot[1] ? 2 : 1 } } };
  if (p.pieces[0] === "{" || p.pieces[0] === "") return sum(p.kids[0] ?? []);
  const name = letterName(p);
  return name ? named(name) : no(whole);
}

const named = (name: string): Node => (name === "\\pi" ? { t: "num", v: Math.PI } : name === "\\infty" ? no("infinity") : { t: "letter", name });

/** The letters of the formula, in the order they are written. */
export function lettersOf(chains: readonly Chain[]): string[] {
  const out = new Set<string>();
  const go = (n: Node): void => {
    if (n.t === "letter") out.add(n.name);
    else if (n.t === "sum") n.terms.forEach((x) => go(x.node));
    else if (n.t === "mul") n.factors.forEach(go);
    else if (n.t === "div") { go(n.a); go(n.b); }
    else if (n.t === "pow") { go(n.base); go(n.exp); }
    else if (n.t === "call") n.args.forEach(go);
    else if (n.t === "small") go(n.a);
    else if (n.t === "over") go(n.body);
  };
  for (const c of chains) for (const s of c.sides) go(s.node);
  return [...out];
}

/** The value of a formula, with numbers for its letters. */
export function valueOf(n: Node, at: Record<string, number>): number {
  const v = (x: Node) => valueOf(x, at);
  switch (n.t) {
    case "num": return n.v;
    case "letter": return at[n.name] ?? no(`no value for ${n.name}`);
    // ± is the upper sign
    case "sum": return n.terms.reduce((s, x) => s + (/^(-|−|\\mp)$/.test(x.sign) ? -1 : 1) * v(x.node), 0);
    case "mul": return n.factors.reduce((s, x) => s * v(x), 1);
    case "div": return v(n.a) / v(n.b);
    case "pow": return v(n.base) ** v(n.exp);
    case "call": {
      const [a, b] = n.args.map(v);
      const fact = (k: number): number => (k > 1 ? k * fact(k - 1) : 1);
      if (n.fn === "abs") return Math.abs(a);
      if (n.fn === "ln") return Math.log(a);
      if (n.fn === "log") return b === undefined ? Math.log10(a) : Math.log(a) / Math.log(b);
      if (n.fn === "cot") return 1 / Math.tan(a);
      if (n.fn === "factorial") return fact(a);
      if (n.fn === "binom") return fact(a) / fact(b) / fact(a - b);
      const f = (Math as unknown as Record<string, (x: number) => number>)[n.fn.replace(/^arc/, "a")];
      return f ? f(a) : no(n.fn);
    }
    default: return no("not a number");
  }
}
