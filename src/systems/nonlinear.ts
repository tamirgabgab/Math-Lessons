import { bin, derive, evaluate, num, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { isNothing, partial, tex, tidy } from "../multi/common";
import { pointTex, solvePoints, type Point } from "../multi/pair";
import { anti, split } from "../ode/first";
import { Notes, NoWay } from "../steps/common";
import { charTex, eigenOf, eigenTex, kindOf, kindText, matrixTex, type Kind, type Matrix2 } from "./classify";
import type { System } from "./read";

/** x' = f(x, y), y' = g(x, y): the equilibria, the Jacobian at each, and what the linear part says. */
export interface Equilibrium extends Point { A: Matrix2; kind: Kind }
export interface Answer { question: string; steps: Step[]; verified: boolean; note?: string; points: Equilibrium[] }

/** A function that is constant along the solutions, when there is an easy one. */
function firstIntegral(f: Expr, g: Expr): { E: Expr; how: string } | null {
  try {
    if (isNothing(tidy(bin("+", derive(f, "x"), derive(g, "y"))))) {
      // f = E_y and g = −E_x
      const F = anti(f, "y");
      if (!F) return null;
      const rest = tidy(bin("-", { t: "neg", a: g }, derive(F.F, "x")));
      const G = isNothing(rest) ? { F: num(0) } : anti(rest, "x");
      return G && { E: tidy(bin("+", F.F, G.F)), how: "מחפשים $E$ שמקיימת $E_y=x'$ ו-$E_x=-y'$. היא קבועה לאורך כל מסילה, כי $f_x+g_y=0$" };
    }
    const parts = split(tidy(bin("/", g, f)));
    if (!parts) return null;
    const [X, Y] = [anti(parts.g, "x"), anti(tidy(bin("/", num(1), parts.h)), "y")];
    return X && Y ? { E: tidy(bin("-", Y.F, X.F)), how: "המשוואה $\\frac{dy}{dx}=\\frac{y'}{x'}$ ניתנת להפרדת משתנים. הפתרון שלה הוא $E(x,y)=C$, כלומר $E$ קבועה לאורך כל מסילה" } : null;
  } catch {
    return null;
  }
}
/** Is the point a strict minimum or maximum of E? Then the curves around it are closed. */
function strict(E: Expr, x: number, y: number): boolean {
  const [ex, ey] = [derive(E, "x"), derive(E, "y")];
  const at = (e: Expr) => evaluate(e, { x, y });
  const [a, b, c] = [at(derive(ex, "x")), at(derive(ex, "y")), at(derive(ey, "y"))];
  return Math.abs(at(ex)) < 1e-7 && Math.abs(at(ey)) < 1e-7 && a * c - b * b > 1e-8;
}

export const nonlinearTex = ({ f, g }: Pick<System, "f" | "g">) => `\\begin{cases}x'=${tex(f)}\\\\y'=${tex(g)}\\end{cases}`;

export function equilibria({ f, g }: System): Answer {
  if ([f, g].some((e) => JSON.stringify(e).includes('"name":"t"'))) throw new NoWay("המערכת תלויה ב-t במפורש, ולכן אין לה נקודות שיווי משקל קבועות. במערכת לא לינארית הכלי מטפל רק כשאין t באגף ימין");
  const notes = new Notes();
  notes.say("נקודת שיווי משקל היא נקודה שבה שתי הנגזרות מתאפסות", `\\begin{cases}${tex(f)}=0\\\\${tex(g)}=0\\end{cases}`);
  const mark = notes.steps.length;
  const found = solvePoints(f, g, notes);
  const exact = found.points.every((p) => [f, g].every((e) => Math.abs(evaluate(e, { x: p.x.value, y: p.y.value })) < 1e-9) && !p.x.approx && !p.y.approx);
  // such as sin x = 0: the points are exact, and only the range is limited
  const ranged = !found.verified && exact && found.points.length > 0;
  if (ranged) {
    notes.steps.length = mark;
    notes.tell("רושמים את הפתרונות בתחום $|x|,|y|\\le 6$. מחוץ לתחום יכולים להיות עוד.");
  }
  if (found.curves.length) throw new NoWay("יש כאן עקומה שלמה של נקודות שיווי משקל, והלינאריזציה לא מתאימה לזה");
  const question = `מצאו את נקודות שיווי המשקל של $${nonlinearTex({ f, g })}$ וסווגו אותן.`;
  if (!found.points.length) {
    notes.tell("**אין נקודות שיווי משקל.**");
    return { question, steps: notes.steps, verified: found.verified, points: [] };
  }
  notes.aside(found.points.length === 1 ? "נקודת שיווי המשקל" : "נקודות שיווי המשקל", found.points.map(pointTex).join(",\\ "));
  const J = [[partial(f, "x"), partial(f, "y")], [partial(g, "x"), partial(g, "y")]];
  notes.aside("מטריצת יעקובי, הנגזרות החלקיות של שני אגפי ימין", `J(x,y)=\\begin{pmatrix}f_x&f_y\\\\g_x&g_y\\end{pmatrix}=\\begin{pmatrix}${J.map((r) => r.map(tex).join("&")).join("\\\\")}\\end{pmatrix}`);
  const open: Equilibrium[] = [];
  const points = found.points.map((p): Equilibrium => {
    const at = { x: p.x.value, y: p.y.value };
    const A = J.map((r) => r.map((e) => evaluate(e, at))) as unknown as Matrix2;
    if (!A.flat().every(Number.isFinite)) throw new NoWay(`הנגזרות לא מוגדרות בנקודה (${at.x}, ${at.y})`);
    const E = eigenOf(A);
    const diagonal = Math.abs(A[0][1]) < 1e-12 || Math.abs(A[1][0]) < 1e-12;
    const k = kindOf(A);
    notes.aside(`הלינאריזציה ב-$${pointTex(p)}$${diagonal ? ". המטריצה משולשית, ולכן הערכים העצמיים על האלכסון" : ""}`, `J${pointTex(p)}=${matrixTex(A)}${diagonal ? "" : `,\\quad ${charTex(E)}=0`}\\ \\Rightarrow\\ ${eigenTex(E)}`);
    if (k.sure) notes.tell(`$${pointTex(p)}$: **${kindText(k)}**.`);
    const out: Equilibrium = { ...p, A, kind: k.sure ? k : { ...k, stability: "open" } };
    if (!k.sure) open.push(out);
    return out;
  });
  if (open.length) {
    const E = open.some((p) => p.kind.name === "מרכז") ? firstIntegral(f, g) : null;
    const closed = E ? open.filter((p) => p.kind.name === "מרכז" && strict(E.E, p.x.value, p.y.value)) : [];
    if (E && closed.length) {
      notes.tell(`ב-$${closed.map(pointTex).join(",\\ ")}$ הערכים העצמיים מדומים, והלינאריזציה לבדה לא מכריעה. מחפשים גודל שנשמר.`);
      notes.aside(E.how, `E(x,y)=${tex(E.E)}`);
      for (const p of closed) {
        p.kind = { name: "מרכז", stability: "neutral", sure: true };
        notes.tell(`ל-$E$ יש קיצון ממש ב-$${pointTex(p)}$, ולכן המסילות סביבה סגורות: **${kindText(p.kind)}**.`);
      }
    }
    for (const p of open.filter((x) => !closed.includes(x))) {
      p.kind = { name: "לא הוכרע", stability: "open", sure: false };
      notes.tell(`$${pointTex(p)}$: **לא הוכרע.** יש ערך עצמי שהחלק הממשי שלו הוא $0$, ואז הלינאריזציה לא קובעת את סוג הנקודה.`);
    }
  }
  return { question, steps: notes.steps, verified: found.verified || found.approx || exact, points, ...(ranged ? { note: "אלה הנקודות שבהן x ו-y בין 6- ל-6." } : found.approx ? { note: "הנקודות נמצאו מספרית, בתחום שבו x ו-y בין 6- ל-6." } : {}) };
}
