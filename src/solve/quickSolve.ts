import {
  byLikelyUnknown,
  definitionParts,
  denominators,
  findVariables,
  integralParts,
  latexToGgb,
  LatexConvertError,
} from "./latexToGgb";
import { ggbToLatex } from "./ggbToLatex";

export type SolveOp =
  | "solve"
  | "derivative"
  | "integral"
  | "limit"
  | "simplify"
  | "factor"
  | "expand"
  | "det"
  | "inverse"
  | "rank"
  | "rref"
  | "eigenvalues"
  | "eigenvectors"
  | "transpose"
  | "series"
  | "taylor";

export const SOLVE_OPS: { op: SolveOp; label: string; title: string }[] = [
  { op: "solve", label: "פתור", title: "פתרון משוואה, אי-שוויון או מערכת משוואות" },
  { op: "derivative", label: "גזור", title: "נגזרת" },
  { op: "integral", label: "∫ אינטגרל", title: "אינטגרל לא מסוים, או מסוים אם ממלאים גבולות" },
  { op: "limit", label: "lim גבול", title: "גבול כשהמשתנה שואף לערך" },
  { op: "simplify", label: "פשט", title: "פישוט ביטוי" },
  { op: "factor", label: "פרק לגורמים", title: "פירוק לגורמים" },
  { op: "expand", label: "פתח סוגריים", title: "פתיחת סוגריים" },
  { op: "det", label: "דטרמיננטה", title: "דטרמיננטה של המטריצה" },
  { op: "inverse", label: "הופכית", title: "המטריצה ההופכית" },
  { op: "rank", label: "דרגה", title: "דרגת המטריצה" },
  { op: "rref", label: "דירוג", title: "צורה מדורגת קנונית" },
  { op: "eigenvalues", label: "ערכים עצמיים", title: "ערכים עצמיים" },
  { op: "eigenvectors", label: "וקטורים עצמיים", title: "וקטורים עצמיים, כעמודות של מטריצה" },
  { op: "transpose", label: "שחלוף", title: "המטריצה המשוחלפת" },
  { op: "series", label: "∑ סכום טור", title: "סכום סופי או אינסופי" },
  { op: "taylor", label: "פולינום טיילור", title: "פולינום טיילור סביב נקודה" },
];

/** Buttons by subject. The general row is always shown; the others when the editor's content matches, or on request. */
export const SOLVE_GROUPS: { id: string; title: string; ops: SolveOp[]; when: (latex: string) => boolean }[] = [
  { id: "general", title: "פתרון מהיר", ops: ["solve", "derivative", "integral", "limit", "simplify", "factor", "expand"], when: () => true },
  {
    id: "linear",
    title: "מטריצות",
    ops: ["det", "inverse", "rank", "rref", "eigenvalues", "eigenvectors", "transpose"],
    when: (latex) => /\\begin\{([pbvBV]?matrix|array)\}|\\det/.test(latex),
  },
  { id: "series", title: "טורים וטיילור", ops: ["series", "taylor"], when: (latex) => /\\(sum|prod)/.test(latex) },
];

export interface SolveOptions {
  /** Limit point, e.g. "0", "\infty", "-\infty". */
  limitTo?: string;
  /** One-sided limit. */
  side?: "+" | "-";
  /** Definite integral bounds (both or neither); also the bounds of a series. */
  from?: string;
  to?: string;
  /** Taylor polynomial: expansion point (default 0) and degree (default 3). */
  point?: string;
  degree?: string;
  /** Summation variable of a series (default: n, k… when the expression has one). */
  sumVar?: string;
  /** Solve for / differentiate by this variable; every other letter is a parameter. */
  variable?: string;
  /** Solve over the complex numbers ("i" is the imaginary unit). Defaults to true when the unknown is z. */
  complex?: boolean;
}

export interface SolvePlan {
  /** GeoGebra CAS commands to try in order (the next one is used when the previous gives no answer). */
  commands: string[];
  /** Builds the LaTeX line shown/inserted for a result. */
  present: (resultLatex: string) => string;
  variable: string;
  /** All letters in the input, likely unknowns first — the user can pick another one. */
  variables: string[];
  complex?: boolean;
  /** GeoGebra expressions that must not be 0 (denominators that a simplification may cancel). */
  nonZero?: string[];
  /** The integrand, for an indefinite integral. */
  integrand?: string;
  note?: string;
  /** Shown instead of the general message when the CAS has no answer. */
  failure?: string;
}

const RELATION = /(<=|>=|!=|=|<|>)/;

/** True when the expression is a sum/difference at its top level, e.g. "x^2-4" (not "\frac{1}{x-1}"). */
function isSum(latex: string): boolean {
  let depth = 0;
  for (let i = 0; i < latex.length; i++) {
    const c = latex[i];
    if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") depth--;
    else if ((c === "+" || c === "-") && depth === 0 && i > 0) return true;
  }
  return false;
}

/** Wraps an integrand in parentheses only when needed: ∫(x²-4)dx but ∫\frac{1}{x}dx. */
const integrand = (latex: string) => (isSum(latex) ? `\\left(${latex}\\right)` : latex);

/** Value typed in a small input (limit point / bounds) → GeoGebra syntax. */
function boundToGgb(raw: string): string {
  const v = raw.trim().replace(/∞/g, "\\infty").replace(/^\+/, "");
  if (!v) throw new LatexConvertError("חסר ערך");
  if (/^-?\s*(\\infty|inf|infinity)$/i.test(v)) return v.startsWith("-") ? "-infinity" : "infinity";
  return latexToGgb(v.replace(/^pi$/, "\\pi")).ggb;
}

const boundToLatex = (raw: string) =>
  raw.trim().replace(/∞|(?<!\\)(infinity|inf)\b/gi, "\\infty").replace(/(?<![\\a-z])pi\b/g, "\\pi").replace(/^\+/, "");

/** The operand of \det, a power…: a letter or a matrix stays bare, anything else is wrapped. */
const matrixOperand = (latex: string) =>
  /^[a-zA-Z]$/.test(latex) || /^\\begin\{[^}]*matrix\}((?!\\begin)[\s\S])*\\end\{[^}]*\}$/.test(latex) ? latex : `\\left(${latex}\\right)`;

/** Letters that usually count the terms of a series, not a value. */
const sumVariable = (variables: string[]) => ["n", "k", "i", "j", "m"].find((x) => variables.includes(x));

const imaginary = (ggb: string) => ggb.replace(/(?<![a-zA-Z_{])i(?![a-zA-Z])/g, "ί");

/** Decides which CAS command(s) to run for a button press, and how to show the answer. */
export function planSolve(op: SolveOp, latex: string, opts: SolveOptions = {}): SolvePlan {
  let input = latex.trim();
  if (!input) throw new LatexConvertError("המשוואה ריקה");
  let options = opts;

  if (op === "integral") {
    const whole = integralParts(input);
    if (whole) {
      input = whole.body;
      options = { ...opts, variable: whole.variable, from: whole.from ?? opts.from, to: whole.to ?? opts.to };
    }
  }

  // f(x) = …  → work on the right-hand side (for "solve": the zeros of f). "y = …" stays an equation.
  const anyDef = definitionParts(input);
  const def = op === "solve" && anyDef?.lhs === "y" ? null : anyDef;
  const exprLatex = def ? def.rhs : input;
  const parsed = latexToGgb(exprLatex);
  const argument = def ? /\(\s*([a-zA-Z])/.exec(def.lhs)?.[1] : undefined;
  const wantsComplex = options.complex ?? (parsed.variables.includes("z") && !parsed.variables.includes("x"));
  const variables = byLikelyUnknown(parsed.variables.filter((x) => !(wantsComplex && x === "i")));
  const v = (options.variable && variables.includes(options.variable) ? options.variable : undefined) ?? argument ?? variables[0] ?? "x";
  const e = wantsComplex ? imaginary(parsed.ggb) : parsed.ggb;
  const base = { variable: v, variables, complex: wantsComplex };
  // GeoGebra divides by expressions like a-1 without saying so
  const generic = variables.length ? "נכון לערך כללי של הפרמטר. ערכים מיוחדים צריך לבדוק בנפרד" : undefined;

  switch (op) {
    case "solve": {
      if (parsed.rows) {
        // as many unknowns as equations; the remaining letters are parameters
        const preferred = options.variable ? [options.variable, ...variables.filter((x) => x !== options.variable)] : variables;
        const unknowns = (preferred.length ? preferred : ["x", "y"]).slice(0, Math.max(2, parsed.rows.length)).sort();
        const list = unknowns.join(", ");
        return { ...base, commands: [`Solve(${e}, {${list}})`, `NSolve(${e}, {${list}})`], present: (r) => r };
      }
      const eq = RELATION.test(e) ? e : `${e} = 0`;
      const inequality = /<|>/.test(eq);
      const commands = wantsComplex && !inequality ? [`CSolve(${eq}, ${v})`] : [`Solve(${eq}, ${v})`, `NSolve(${eq}, ${v})`];
      return { ...base, commands, present: (r) => r, note: def ? `פתרון של ${def.lhs.replace(/\\left|\\right/g, "")} = 0` : undefined };
    }
    case "derivative": {
      const lhs = def && def.lhs !== "y" ? def.lhs.replace(/^([a-zA-Z]'*)/, "$1'") : null;
      const raw = `Derivative(${e}, ${v})`;
      return {
        ...base,
        // a quotient is easier to investigate as one factored fraction
        commands: e.includes("/") ? [`Factor(${raw})`, raw] : [raw],
        present: (r) => (lhs ? `${lhs} = ${r}` : def ? `y' = ${r}` : `\\left(${exprLatex}\\right)' = ${r}`),
      };
    }
    case "integral": {
      const definite = Boolean(options.from?.trim() || options.to?.trim());
      if (definite) {
        const a = boundToGgb(options.from ?? "");
        const b = boundToGgb(options.to ?? "");
        return {
          ...base,
          commands: [`Integral(${e}, ${v}, ${a}, ${b})`, `NIntegral(${e}, ${v}, ${a}, ${b})`],
          present: (r) =>
            `\\int_{${boundToLatex(options.from!)}}^{${boundToLatex(options.to!)}} ${integrand(exprLatex)}\\,d${v} = ${r}`,
        };
      }
      return {
        ...base,
        commands: [`Integral(${e}, ${v})`],
        integrand: e,
        present: (r) => `\\int ${integrand(exprLatex)}\\,d${v} = ${r}`,
      };
    }
    case "limit": {
      // the editor already holds "\lim_{x \to a} …": evaluate it as is
      if (/^Limit(Above|Below)?\(/.test(e)) return { ...base, commands: [e], present: (r) => `${exprLatex} = ${r}` };
      const to = boundToGgb(options.limitTo ?? "");
      const fn = options.side === "+" ? "LimitAbove" : options.side === "-" ? "LimitBelow" : "Limit";
      const side = options.side ? `^{${options.side}}` : "";
      return {
        ...base,
        commands: [`${fn}(${e}, ${v}, ${to})`],
        present: (r) => `\\lim_{${v} \\to ${boundToLatex(options.limitTo!)}${side}} ${integrand(exprLatex)} = ${r}`,
      };
    }
    case "simplify":
      return {
        ...base,
        commands: [`Simplify(${e})`],
        nonZero: denominators(exprLatex).map((d) => latexToGgb(d).ggb).filter((d) => findVariables(d).includes(v)),
        present: (r) => `${exprLatex} = ${r}`,
      };
    case "factor":
      return { ...base, commands: [`Factor(${e})`], present: (r) => `${exprLatex} = ${r}` };
    case "expand":
      return { ...base, commands: [`Expand(${e})`], present: (r) => `${exprLatex} = ${r}` };
    case "det": {
      const whole = e.startsWith("Determinant("); // \det M or a matrix between bars
      return {
        ...base,
        commands: [whole ? e : `Determinant(${e})`],
        present: (r) => (whole ? `${exprLatex} = ${r}` : `\\det ${matrixOperand(exprLatex)} = ${r}`),
      };
    }
    case "inverse":
      return { ...base, commands: [`Invert(${e})`], present: (r) => `${matrixOperand(exprLatex)}^{-1} = ${r}`, note: generic, failure: "למטריצה הזאת אין הופכית: היא לא ריבועית, או שהדטרמיננטה שלה היא 0" };
    case "rank":
      return { ...base, commands: [`MatrixRank(${e})`], present: (r) => `\\operatorname{rank} ${matrixOperand(exprLatex)} = ${r}`, note: generic };
    case "rref":
      return { ...base, commands: [`ReducedRowEchelonForm(${e})`], present: (r) => `${exprLatex} \\sim ${r}`, note: generic };
    case "eigenvalues":
      return { ...base, commands: [`Eigenvalues(${e})`], present: (r) => `\\lambda = ${r}` };
    case "eigenvectors":
      return {
        ...base,
        commands: [`Eigenvectors(${e})`],
        present: (r) => `v = ${r}`,
        note: ["כל עמודה היא וקטור עצמי", generic].filter(Boolean).join(" · "),
        failure: "המנוע לא החזיר וקטורים עצמיים. זה קורה למשל כשהמטריצה לא לכסינה, וכדאי לבדוק את הריבוי הגאומטרי ידנית",
      };
    case "transpose":
      return { ...base, commands: [`Transpose(${e})`], present: (r) => `${matrixOperand(exprLatex)}^{T} = ${r}` };
    case "taylor": {
      const degree = options.degree?.trim() || "3";
      if (!/^[0-9]+$/.test(degree)) throw new LatexConvertError("הדרגה צריכה להיות מספר שלם");
      return {
        ...base,
        commands: [`TaylorPolynomial(${e}, ${v}, ${boundToGgb(options.point?.trim() || "0")}, ${degree})`],
        present: (r) => `T_{${degree}}(${v}) = ${r}`,
      };
    }
    case "series": {
      // the editor already holds "\sum_{k=a}^{b} …": sum it, then approximate if there is no exact answer
      if (/^(Sum|Product)\(/.test(e)) return { ...base, commands: [e, `Numeric(${e})`], present: (r) => `${exprLatex} = ${r}` };
      const k = options.sumVar?.trim() || sumVariable(variables) || v;
      const sum = `Sum(${e}, ${k}, ${boundToGgb(options.from ?? "")}, ${boundToGgb(options.to ?? "")})`;
      return {
        ...base,
        variable: k,
        commands: [sum, `Numeric(${sum})`],
        present: (r) => `\\sum_{${k}=${boundToLatex(options.from!)}}^{${boundToLatex(options.to!)}} ${integrand(exprLatex)} = ${r}`,
      };
    }
  }
}

export interface SolveOutcome {
  /** LaTeX of the full line, e.g. "\int (x^2)\,dx = \frac{x^{3}}{3} + C". */
  line: string;
  /** LaTeX of the answer alone. */
  answer: string;
  /** Hebrew note, e.g. "אין פתרון ממשי" or "פתרון מקורב". */
  note?: string;
  /** There is no real solution, but the equation can be solved over ℂ. */
  tryComplex?: boolean;
}

const compact = (s: string) => s.replace(/\s+/g, "");

/**
 * GeoGebra sometimes gives ln(u) where ln|u| is meant (∫ 1/(x(3-ln x)) dx). Adds the absolute
 * value to logarithms the integration created, unless their argument is always positive.
 */
export function absoluteLogs(raw: string, integrandGgb: string, evaluate: (cmd: string) => string, variable: string): string {
  let out = "";
  let i = 0;
  while (i < raw.length) {
    const isLog = raw.startsWith("ln(", i) && !/[a-zA-Z]/.test(raw[i - 1] ?? "");
    if (!isLog) {
      out += raw[i++];
      continue;
    }
    let depth = 0;
    let j = i + 2;
    for (; j < raw.length; j++) {
      if (raw[j] === "(") depth++;
      else if (raw[j] === ")" && --depth === 0) break;
    }
    const arg = raw.slice(i + 3, j);
    const known =
      compact(integrandGgb).includes(compact(`ln(${arg})`)) || // was there before integrating
      arg.startsWith("abs(") ||
      !findVariables(arg).includes(variable) ||
      evaluate(`Solve(${arg} <= 0, ${variable})`) === "{}";
    out += known ? raw.slice(i, j + 1) : `ln(abs(${arg}))`;
    i = j + 1;
  }
  return out;
}

/** "x \ne -2" conditions from denominators that a simplification may have cancelled. */
function conditions(plan: SolvePlan, evaluate: (cmd: string) => string): string {
  const values = new Set<string>();
  for (const d of plan.nonZero ?? []) {
    const raw = evaluate(`Solve(${d} = 0, ${plan.variable})`);
    if (!/^\{.+\}$/.test(raw) || /k_/.test(raw)) continue;
    for (const part of ggbToLatex(raw).latex.split(",\\quad ")) {
      const m = /^\S+ = ([\s\S]+)$/.exec(part);
      if (m) values.add(m[1]);
    }
  }
  return [...values].map((x) => `,\\quad ${plan.variable} \\ne ${x}`).join("");
}

/** Runs a plan with a CAS evaluator (GeoGebra's evalCommandCAS). */
export function runPlan(plan: SolvePlan, evaluate: (cmd: string) => string, op: SolveOp): SolveOutcome {
  let lastEmpty = false;
  for (const cmd of plan.commands) {
    let raw = evaluate(cmd);
    if (!raw || raw === "?" || /undefined/i.test(raw)) continue;
    if (plan.integrand) raw = absoluteLogs(raw, plan.integrand, evaluate, plan.variable);
    // GeoGebra names the integer of a general solution k_1; don't mix it up with a parameter k
    const periodic = /k_\{?\d+\}?/.test(raw);
    const integer = plan.variables.includes("k") ? "n" : "k";
    if (periodic) raw = raw.replace(/k_\{?\d+\}?/g, integer);
    const res = ggbToLatex(raw);
    if (res.empty) {
      lastEmpty = true;
      continue;
    }
    // dividing by a parameter is only allowed when it isn't 0
    const parameters =
      op === "solve"
        ? [...new Set(denominators(res.latex))].filter((d) => /[a-zA-Z]/.test(d) && /^[a-zA-Z0-9_{}^+\- ]+$/.test(d))
        : [];
    const allowed = parameters.map((d) => `\\quad (${d} \\ne 0)`).join("");
    const suffix = allowed + (periodic ? `\\quad (${integer}\\in\\mathbb{Z})` : conditions(plan, evaluate));
    const notes = [cmd.startsWith("N") ? "פתרון מקורב (מספרי)" : "", plan.note ?? ""].filter(Boolean);
    return {
      line: plan.present(res.latex) + suffix,
      answer: res.latex,
      note: notes.length ? notes.join(" · ") : undefined,
    };
  }
  if (lastEmpty && op === "solve") {
    return {
      line: "\\emptyset",
      answer: "\\emptyset",
      note: plan.complex ? "אין פתרון" : "אין פתרון ממשי",
      tryComplex: !plan.complex && !/<|>/.test(plan.commands[0]) && !plan.commands[0].startsWith("Solve({"),
    };
  }
  throw new Error(plan.failure ?? "לא נמצאה תשובה. אפשר לנסות לנסח את הביטוי אחרת");
}
