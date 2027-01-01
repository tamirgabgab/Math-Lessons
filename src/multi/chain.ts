import { build, factorsOf } from "../analysis/factors";
import { total } from "../analysis/poly";
import { expand, simplify } from "../analysis/simplify";
import { bin, num, substitute, type Expr } from "../investigate/expr";
import { shortest } from "../ode/forms";
import { readIn } from "../stats/read";
import { Notes } from "../steps/common";
import { chainTex, derivativeName, type ChainBranch } from "./chainTree";
import { isNothing, partial, tex, tidy } from "./common";
import { checks, type Solution } from "./surface";

/** The chain rule for z = f(x, y) or f(x, y, w), when each of them depends on t, or on u and v. An empty formula is a general function. */

export interface ChainAsk {
  f: string;
  /** One formula for each variable of f. */
  inner: readonly string[];
  /** They depend on u and v, and not on t. */
  two: boolean;
}
export const VARS = ["x", "y", "w"] as const;

/** "x = cos t", or only "cos t". null when it's empty. */
export function readChain(latex: string, vars: readonly string[]): Expr | null {
  const sides = latex.split("=");
  if (sides.length > 2) throw new Error("בכל שדה כותבים נוסחה אחת, עם סימן שוויון אחד לכל היותר");
  const body = sides[sides.length - 1];
  return body.trim() ? readIn(body, vars, "none").e : null;
}

/** sin t·cos t and cos t·sin t come from different paths, and are the same term. */
function joined(terms: readonly Expr[]): Expr {
  const all = new Map<string, ReturnType<typeof factorsOf>>();
  for (const t of terms) {
    const f = factorsOf(t);
    const key = f.items.map((i) => `${tex(i.base)}^${i.power}`).sort().join("·");
    all.set(key, { c: (all.get(key)?.c ?? 0) + f.c, items: f.items });
  }
  return total([...all.values()].filter((f) => Math.abs(f.c) > 1e-10).map((f) => build(f.c, f.items)));
}
/** With more terms than this only the quick form is tried, and with more than MOST they aren't joined either: (x+y)⁶ would freeze the page. */
const [MANY, MOST] = [150, 3000];
function answer(e: Expr): Expr {
  if (isNothing(e)) return num(0);
  const terms = expand(e);
  const plain = terms.length > MANY ? simplify(e, {}) : tidy(e);
  return terms.length > MOST ? plain : shortest(plain, tidy(joined(terms)));
}

export function chainRule({ f, inner, two }: ChainAsk): Solution & { branches: ChainBranch[] } {
  const vars = VARS.slice(0, inner.length);
  const by = two ? ["u", "v"] : ["t"];
  const F = readChain(f, vars);
  const X = inner.map((latex) => readChain(latex, by));
  const outer = vars.map((v) => F && partial(F, v));
  const ways = X.map((e) => by.map((p) => e && partial(e, p)));
  const top = vars.map((v, i): ChainBranch => ({ path: String(i), to: v, name: derivativeName("z", v, false), value: outer[i] ? tex(outer[i]!) : `f_{${v}}` }));
  const low = vars.map((v, i) => by.map((p, j): ChainBranch => ({ path: `${i}.${j}`, to: p, name: derivativeName(v, p, !two), value: ways[i][j] ? tex(ways[i][j]!) : two ? `${v}_{${p}}` : `${v}'(${p})` })));
  const branches = top.flatMap((b, i) => [b, ...low[i]]);

  const notes = new Notes();
  const list = (items: readonly string[]) => items.join(",\\quad ");
  const equal = (b: ChainBranch) => `${b.name}=${b.value}`;
  notes.say("הפונקציה, והמשתנים שבתוכה", list([`z=f(${vars.join(",")})${F ? `=${tex(F)}` : ""}`, ...vars.map((v, i) => `${v}=${X[i] ? tex(X[i]!) : `${v}(${by.join(",")})`}`)]));
  if (F) notes.say("הנגזרות של $z$: הענפים העליונים בעץ", list(top.map(equal)));
  const known = low.filter((_, i) => X[i]).flat();
  if (known.length) notes.say("הנגזרות של המשתנים הפנימיים: הענפים התחתונים", list(known.map(equal)));
  const put = (e: Expr) => vars.reduce((now, v, i) => substitute(now, v, X[i]!), e);
  let verified = true;
  by.forEach((p, j) => {
    notes.say(`כל המסלולים מ-$z$ אל $${p}$: כופלים לאורך כל מסלול ומחברים`, chainTex(branches, vars.map((_, i) => `${i}.${j}`)));
    if (!F || X.includes(null)) return;
    const result = answer(total(vars.map((_, i) => bin("*", put(outer[i]!), ways[i][j]!))));
    notes.say(`מציבים את ${vars.map((v) => `$${v}$`).join(", ")} ומפשטים`, `${derivativeName("z", p, !two)}=${tex(result)}`);
    // the same as putting everything into f first
    verified &&= checks(put(F), p, result);
  });
  return { steps: notes.steps, verified, branches };
}
