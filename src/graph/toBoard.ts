import { bin, evaluate, neg, num, parseExpr, substitute, toNotebook, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { put } from "../substitute/substitute";
import { listOf, type DesmosItem } from "./list";

/** What a graph shows, as equations for the board. Pure. */
export interface BoardRow {
  id: string;
  /** y=ax², as it's written in the graph. */
  letters: string;
  /** y=2x², with what the sliders have now. Only when there is a slider in it. */
  values?: string;
}

const r = String.raw;
/** Commands of our own readers, that Desmos writes by name. */
const NAMED = /\\operatorname\{(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|ln|log)\}/g;

/** Lists, tables of points, regressions and actions have no meaning outside Desmos. */
const FOREIGN = /\\sim|\\to(?![a-zA-Z])|\\left\[|\\operatorname\{(?!abs\}|sign\}|sgn\})|\\left\\\{[^{}]*\\right\\\}\s*\\left\(/;

/** The place of every match that isn't inside a group. */
function outside(s: string, at: RegExp): { i: number; v: string }[] {
  const out: { i: number; v: string }[] = [];
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const rest = s.slice(i);
    const m = depth === 0 ? at.exec(rest) : null;
    if (m) {
      out.push({ i, v: m[0] });
      i += m[0].length - 1;
      continue;
    }
    const word = /^\\(?:left|right)\s*(?:\\[{}|]|.)|^\\(?:[a-zA-Z]+|.)/.exec(rest)?.[0];
    if (word) {
      if (/^\\left(?!\s*\|)/.test(word)) depth++;
      else if (/^\\right(?!\s*\|)/.test(word)) depth--;
      i += word.length - 1;
    } else if ("({[".includes(s[i])) depth++;
    else if (")}]".includes(s[i])) depth--;
  }
  return out;
}
const cut = (s: string, at: RegExp) => {
  const found = outside(s, at);
  return { parts: [...found.map(({ i }, k) => s.slice(k ? found[k - 1].i + found[k - 1].v.length : 0, i)), s.slice(found.length ? found[found.length - 1].i + found[found.length - 1].v.length : 0)], signs: found.map((f) => f.v) };
};
const RELATION = /^(?:\\(?:le|ge|leq|geq|ne)(?![a-zA-Z])|[=<>])/;

// ---------- values in place of the letters ----------

const negative = (e: Expr): boolean => (e.t === "num" ? e.v < 0 : e.t === "neg" || (e.t === "bin" && (e.op === "*" || e.op === "/") && negative(e.a)));
const opposite = (e: Expr): Expr => (e.t === "num" ? num(-e.v) : e.t === "neg" ? e.a : e.t === "bin" ? bin(e.op, opposite(e.a), e.b) : neg(e));

/** 2·3 is 6, x+(−3) is x−3, and nothing else changes. */
function neat(e: Expr): Expr {
  if (e.t === "neg") {
    const a = neat(e.a);
    return negative(a) ? opposite(a) : neg(a);
  }
  if (e.t === "call") {
    const args = e.args.map(neat);
    const root = e.fn === "sqrt" && args[0].t === "num" ? Math.sqrt(args[0].v) : NaN;
    return Number.isInteger(root) ? num(root) : { ...e, args };
  }
  if (e.t !== "bin") return e;
  const [a, b] = [neat(e.a), neat(e.b)];
  if (a.t === "num" && b.t === "num") {
    const v = Number(evaluate(bin(e.op, a, b), {}).toPrecision(12));
    if (e.op !== "/" || Number.isInteger(v)) return Number.isFinite(v) ? num(v) : { ...e, a, b };
  }
  if ((e.op === "+" || e.op === "-") && negative(b)) return neat(bin(e.op === "+" ? "-" : "+", a, opposite(b)));
  if ((e.op === "*" || e.op === "/") && a.t === "num" && a.v < 0) return neg(bin(e.op, num(-a.v), b));
  return bin(e.op, a, b);
}

const GREEK: Record<string, string> = { "\\alpha": "α", "\\beta": "β", "\\gamma": "γ", "\\theta": "θ", "\\lambda": "λ", "\\mu": "μ", "\\omega": "ω", "\\phi": "φ" };
const toGreek = (latex: string) => Object.entries(GREEK).reduce((s, [name, letter]) => s.replaceAll(letter, `${name} `), latex);
const nameIn = (name: string) => name.replace(/^\\[a-zA-Z]+/, (m) => GREEK[m] ?? m);
const has = (latex: string, name: string) => (name.startsWith("\\") ? new RegExp(`${name.replace(/[\\{}]/g, "\\$&")}(?![a-zA-Z])`).test(latex) : latex.replace(/\\[a-zA-Z]+/g, " ").includes(name) && !(name.length === 1 && !new RegExp(`${name}(?!_)`).test(latex.replace(/\\[a-zA-Z]+/g, " "))));

const SPARE = ["\\sinh", "\\cosh", "\\tanh"];

function filled(side: string, sliders: readonly { name: string; value: number }[]): string {
  const used = sliders.filter((s) => has(side, s.name));
  if (!used.length) return side;
  try {
    // f(ax) isn't f times ax, so it's read as a function that our reader knows
    const names: string[] = [];
    const known = side.replace(/(\\[a-zA-Z]+)|([fgh]'*)(?=\\left\()/g, (all, command?: string, f?: string) => {
      if (command) return SPARE.includes(command) ? "\\?" : all;
      if (!names.includes(f!)) names.push(f!);
      return SPARE[names.indexOf(f!)] ?? "\\?";
    });
    const e = parseExpr(latexToGgb(known).ggb);
    const out = toNotebook(neat(used.reduce((x, s) => substitute(x, nameIn(s.name), num(s.value)), e)));
    return toGreek(names.reduce((s, f, i) => s.replace(new RegExp(`\\${SPARE[i]}(\\^\\{\\d+\\})?(?: (\\w+))?`, "g"), (_, power = "", bare?: string) => `${f}${power}${bare ? `(${bare})` : ""}`), out));
  } catch {
    return put(side, new Map(used.map((s) => [s.name, { tex: String(s.value), e: num(s.value) }])));
  }
}

// ---------- from the writing of Desmos ----------

/** (x) and not the tall parentheses, when there is nothing tall in them. */
const flat = (s: string) => s.replace(/\\left\(((?:[^\\(){}^]|\\(?:cdot|pi|alpha|beta|gamma|theta|lambda|mu|omega|phi)(?![a-z]))*)\\right\)/g, "($1)");
const whole = (s: string, write: (side: string) => string) => {
  const { parts, signs } = cut(s, RELATION);
  return parts.map((p, i) => `${i ? `${signs[i - 1]}${/[a-z]$/.test(signs[i - 1]) ? " " : ""}` : ""}${p.trim() && write(p.trim())}`).join("");
};

function written(latex: string, write: (side: string) => string): string {
  // {x<0: -x, x} is a function by cases, and {0<x<2} after a formula says where it's drawn
  const m = /^(.*?)((?:\\left\\\{(?:(?!\\left\\\{|\\right\\\}).)*\\right\\\}\s*)+)$/.exec(latex.trim());
  if (!m) return whole(latex, write);
  const groups = [...m[2].matchAll(/\\left\\\{(.*?)\\right\\\}/g)].map((g) => g[1]);
  const pieces = groups.length === 1 ? cut(groups[0], /^,/).parts.map((p) => cut(p, /^:/).parts) : [];
  if (pieces.some((p) => p.length === 2)) {
    const rows = pieces.map(([when, what]) => (what === undefined ? r`${write(when.trim())} & \text{אחרת}` : r`${write(what.trim())} & ${whole(when, write)}`));
    return r`${whole(m[1], write)}\begin{cases}${rows.join(r`\\ `)}\end{cases}`;
  }
  return r`${whole(m[1], write)},\quad ${groups.map((g) => whole(g, write)).join(r`,\ `)}`;
}

/** Functions, equations, inequalities and points of a graph, in its order. A letter that has a slider isn't a row. */
export function boardRows(items: readonly DesmosItem[]): BoardRow[] {
  const { rows, sliders } = listOf(items);
  const now = sliders.map((s) => ({ name: s.name, value: Number(s.value) })).filter((s) => Number.isFinite(s.value));
  return rows.flatMap(({ id, latex }): BoardRow[] => {
    if (FOREIGN.test(latex)) return [];
    const plain = latex.replace(NAMED, "\\$1").replace(/\\operatorname\{abs\}\\left\((.*?)\\right\)/g, r`\left|$1\right|`);
    const point = /^\s*\\left\((.*)\\right\)\s*$/.exec(plain);
    const label = point && /^[A-Z]\w?$/.test(items.find((e) => e.id === id)?.label ?? "") ? items.find((e) => e.id === id)!.label! : "";
    const write = (fill: (side: string) => string) => {
      const xy = point ? cut(point[1], /^,/).parts : [];
      return flat(xy.length === 2 ? `${label}\\left(${xy.map((p) => fill(p.trim())).join(", ")}\\right)` : written(plain, fill));
    };
    const letters = write((s) => s);
    const values = write((s) => filled(s, now));
    return [{ id, letters, ...(values === letters ? {} : { values }) }];
  });
}
