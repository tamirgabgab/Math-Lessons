import { parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";

/** Reads a formula in the given variables. Other letters are parameters, when they are allowed. */
export function readIn(latex: string, vars: readonly string[], letters: "parameters" | "none"): { e: Expr; parameters: string[] } {
  if (!latex.trim()) throw new Error("חסרה נוסחה");
  const { ggb, variables } = latexToGgb(latex);
  let e = parseExpr(ggb);
  const parameters: string[] = [];
  for (const name of variables) {
    const small = name.toLowerCase();
    if (vars.includes(name)) continue;
    // g(X) is written with a capital letter in class
    if (vars.includes(small)) e = substitute(e, name, variable(small));
    else if (letters === "none") throw new Error(`מותר להשתמש רק ב-${vars.join(" וב-")}. האות ${name} לא מוכרת`);
    else parameters.push(name);
  }
  return { e, parameters };
}
