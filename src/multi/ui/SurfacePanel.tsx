import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Check, Choice, Field, Problem, useKept } from "../../draw/ui";
import { desmosNumber, type GraphSeed } from "../../graph/seed";
import { GraphButton } from "../../graph/GraphButton";
import { bin, evaluate, isConstant, toLatex, type Expr } from "../../investigate/expr";
import { StepList } from "../../linalg/ui/parts";
import { INK } from "../../sim/svg";
import { ToolPanel } from "../../ui/ToolPanel";
import { constant, scaled, total } from "../../analysis/poly";
import { partial, readConstraint, readSurface } from "../common";
import { approximate } from "../taylor";
import { criticalPoints, KIND, lagrange, partialSteps, pointSteps, type Solution } from "../surface";

const r = String.raw;
type Task = "partials" | "point" | "critical" | "lagrange" | "taylor";
const EXAMPLES: Record<Task, [string, string][]> = {
  partials: [["פולינום", "x^3y^2-4xy+y"], ["מכפלה", r`x^2\sin(xy)`], ["מנה", r`\frac{x}{x^2+y^2}`], ["שלושה משתנים", "xy^2z^3+e^{xz}"]],
  point: [["פולינום", "x^2+3xy-y^2"], ["לוגריתם", r`\ln(x^2+y^2)`], ["ספרה", "x^2+y^2+z^2"]],
  critical: [["קלאסי", "x^3+y^3-3xy"], ["ארבע נקודות", "x^3+3xy^2-15x-12y"], ["מכפלה", "xy(3-x-y)"], ["מעריכית", r`(x^2+y^2)e^{-x}`], ["D=0", "y^2-3x^2y+2x^4"]],
  lagrange: [],
  taylor: [],
};
/** Name, f, the point that is easy to calculate at, the target. */
const TAYLOR: [string, string, string[], string[], "1" | "2"][] = [
  ["שורש בלי מחשבון", r`\sqrt{x^2+y^2}`, ["3", "4"], ["3.02", "3.99"], "1"],
  ["חזקה", "x^y", ["1", "2"], ["1.04", "2.02"], "1"],
  ["סדר 2 בראשית", r`e^x\cos y`, ["0", "0"], ["0.1", "0.2"], "2"],
  ["לוגריתם", r`\ln(1+x+2y)`, ["0", "0"], ["", ""], "2"],
  ["סדר 2 בנקודה", r`\frac{x}{y}`, ["2", "1"], ["2.1", "0.9"], "2"],
];
const LAGRANGE: [string, string, string, boolean][] = [
  ["ישר על מעגל", "x+2y", "x^2+y^2=5", false],
  ["מכפלה על אליפסה", "xy", r`\frac{x^2}{8}+\frac{y^2}{2}=1`, false],
  ["מרחק מהיפרבולה", "x^2+y^2", "xy=1", false],
  ["עיגול מלא", "x^2+2y^2-x", "x^2+y^2=1", true],
];
const read = (latex: string) => readSurface(latex, ["x", "y", "z"]);
/** Half of the axis that shows all the points. */
const reachOf = (points: number[][]) => Math.max(3, Math.ceil(Math.max(0, ...points.map(([x, y]) => Math.max(Math.abs(x), 1.6 * Math.abs(y)))) * 1.3));
const point = (x: number, y: number, z?: number) => `\\left(${[x, y, ...(z === undefined ? [] : [z])].map((v) => desmosNumber(v, 8)).join(",")}\\right)`;

export function SurfacePanel({ board, onClose, selected }: ToolProps) {
  const [task, setTask] = useKept<Task>("surface.task", "critical");
  const [plain, plainField] = useFormula("surface.f", "x^3+y^3-3xy", selected, read);
  const [near, nearField, setNear] = useFormula("surface.near", r`\sqrt{x^2+y^2}`, selected, read);
  // a function that suits a constraint is seldom the one whose critical points were asked for
  const [tied, tiedField, setF] = useFormula("surface.tied", "x+2y", selected, read);
  const [latex, field] = task === "lagrange" ? [tied, tiedField] : task === "taylor" ? [near, nearField] : [plain, plainField];
  const [g, constraint, setG] = useFormula("surface.g", "x^2+y^2=5", undefined, readConstraint);
  const [whole, setWhole] = useKept("surface.whole", false);
  const [second, setSecond] = useKept("surface.second", true);
  const [at, setAt] = useKept("surface.at", ["1", "2", "0"]);
  const [directed, setDirected] = useKept("surface.directed", true);
  const [way, setWay] = useKept("surface.way", ["3", "4", "0"]);

  const [base, setBase] = useKept("surface.base", ["3", "4", "0"]);
  const [target, setTarget] = useKept("surface.target", ["3.02", "3.99", "0"]);
  const [order, setOrder] = useKept<"1" | "2">("surface.taylorOrder", "1");

  const three = useMemo(() => {
    try {
      return !isConstant(read(latex), "z");
    } catch {
      return false;
    }
  }, [latex]);
  const vars = three ? ["x", "y", "z"] : ["x", "y"];

  const { value, error } = useMemo(() => attempt((): { solution: Solution; graph: GraphSeed | null; flat?: boolean; reach: number; start: [number, number] } => {
    const [reach, start] = [4, [1, 1] as [number, number]];
    const f = read(latex);
    if (three && (task === "critical" || task === "lagrange")) throw new Error("כאן אפשר רק שני משתנים, x ו-y");
    const surface = (color: string = INK.blue) => ({ latex: `z=${toLatex(f)}`, color });
    if (task === "partials") return { reach, start, solution: partialSteps(f, vars, second), graph: three ? null : { expressions: [surface()] } };
    if (task === "point") {
      const P = vars.map((v, i) => need(at[i] ?? "", `הנקודה, ${v}`));
      const u = directed ? vars.map((v, i) => need(way[i] ?? "", `הכיוון, ${v}`)) : null;
      const solution = pointSteps(f, vars, P, u);
      if (three) return { solution, graph: null, reach, start };
      const env = { x: P[0], y: P[1] };
      const z = evaluate(f, env);
      const plane: Expr = total([constant(z), ...(["x", "y"] as const).map((v, i) => scaled(evaluate(partial(f, v), env), bin("-", { t: "var", name: v }, constant(P[i]))))]);
      return { solution, reach: reachOf([P]), start: [P[0], P[1]], graph: { expressions: [surface(), { latex: `z=${toLatex(plane)}`, color: INK.orange }, { latex: point(P[0], P[1], z), color: INK.red }] } };
    }
    if (task === "taylor") {
      const P = vars.map((v, i) => need(base[i] ?? "", `הנקודה הנוחה, ${v}`));
      const some = vars.some((_, i) => (target[i] ?? "").trim());
      const T = some ? vars.map((v, i) => need(target[i] ?? "", `איפה מחשבים, ${v}`)) : null;
      const solution = approximate(f, vars, P, T, order === "2" ? 2 : 1);
      if (three) return { solution, graph: null, reach, start };
      return { solution, reach: reachOf([P]), start: [P[0], P[1]], graph: { expressions: [surface(), { latex: `z=${toLatex(solution.polynomial)}`, color: INK.orange }, { latex: point(P[0], P[1], evaluate(f, { x: P[0], y: P[1] })), color: INK.red }] } };
    }
    if (task === "critical") {
      const solution = criticalPoints(f);
      const color = { min: INK.green, max: INK.red, saddle: INK.orange, open: INK.soft };
      const first = solution.points[0];
      return { solution, reach: reachOf(solution.points.map((p) => [p.x.value, p.y.value])), start: first ? [first.x.value, first.y.value] : start, graph: { expressions: [surface(), ...solution.points.map((p) => ({ latex: point(p.x.value, p.y.value, p.value), color: color[p.kind], label: KIND[p.kind] }))] } };
    }
    const G = readConstraint(g);
    const solution = lagrange(f, G.g, G.c, whole);
    const levels = [...new Set(solution.points.map((p) => Number(p.value.toFixed(8))))];
    return {
      solution,
      flat: true,
      reach: reachOf(solution.points.map((p) => [p.x.value, p.y.value])),
      start,
      graph: { expressions: [
        { latex: `${toLatex(G.g)}${whole ? "\\le " : "="}${desmosNumber(G.c, 10)}`, color: INK.blue },
        ...levels.slice(0, 6).map((v) => ({ latex: `${toLatex(f)}=${desmosNumber(v, 10)}`, color: v === solution.max ? INK.red : v === solution.min ? INK.green : INK.soft, dashed: true })),
        ...solution.points.map((p) => ({ latex: point(p.x.value, p.y.value), color: INK.line })),
      ] },
    };
  }), [task, latex, g, whole, second, at, directed, way, three, base, target, order]);

  const numbers = (list: string[], set: (v: string[]) => void, name: string) => (
    <div className="tool-row">
      {vars.map((v, i) => <Field key={v} label={`${name} ${v}`} value={list[i] ?? ""} onChange={(x) => set(vars.map((_, j) => (j === i ? x : list[j] ?? "")))} width={80} />)}
    </div>
  );
  return (
    <ToolPanel title="קיצון ולגרנז'" onClose={onClose}>
      <Choice<Task> label="מה מחשבים" value={task} onChange={setTask} options={[["partials", "נגזרות חלקיות"], ["point", "מישור משיק וכיוון"], ["critical", "נקודות קיצון"], ["lagrange", "כופלי לגרנז'"], ["taylor", "קירוב וטיילור"]]} />
      {field("הפונקציה f(x, y)", EXAMPLES[task])}
      {task === "lagrange" && (
        <>
          {constraint("האילוץ g(x, y) = c")}
          <div className="tool-row">
            <span className="muted small">דוגמאות:</span>
            {LAGRANGE.map(([name, f, c, all]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(f); setG(c); setWhole(all); }}>{name}</button>)}
          </div>
          <Check label="על כל התחום g ≤ c, כולל הפנים" value={whole} onChange={setWhole} />
        </>
      )}
      {task === "taylor" && (
        <>
          <div className="tool-row">
            <span className="muted small">דוגמאות:</span>
            {TAYLOR.map(([name, f, p, t, k]) => <button key={name} type="button" className="chip-btn" onClick={() => { setNear(f); setBase(p); setTarget(t); setOrder(k); }}>{name}</button>)}
          </div>
          <Choice label="הסדר" value={order} onChange={setOrder} options={[["1", "קירוב לינארי"], ["2", "טיילור מסדר 2"]]} />
          {numbers(base, setBase, "הנקודה הנוחה")}
          {numbers(target, setTarget, "איפה מחשבים")}
          <p className="tool-hint">אם משאירים את "איפה מחשבים" ריק, מקבלים רק את הפולינום.</p>
        </>
      )}
      {task === "partials" && <Check label="גם נגזרות שניות" value={second} onChange={setSecond} />}
      {task === "point" && (
        <>
          {numbers(at, setAt, "הנקודה")}
          <Check label="גם נגזרת כיוונית" value={directed} onChange={setDirected} />
          {directed && numbers(way, setWay, "הכיוון")}
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          {!value.solution.verified && <Problem text="חלק מהתוצאה לא הוכח. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.solution.steps} board={board} explained />
          {value.solution.note && <p className="tool-hint">{value.solution.note}</p>}
          <div className="tool-row">
          {task === "lagrange" && <button className="btn small" onClick={() => board.simulation("lagrange", { f: latex, g, size: value.reach, t: 0.02 })}>הדמיה: הליכה על האילוץ</button>}
          {task !== "lagrange" && !three && <button className="btn small" onClick={() => board.simulation("level", { f: latex, size: value.reach, x: value.start[0], y: value.start[1] })}>הדמיה: קווי גובה וגרדיאנט</button>}
          {value.graph && <GraphButton board={board} seed={value.graph} slot={value.flat ? "flat" : "surface"} app={value.flat ? "graphing" : "3d"}>{value.flat ? "גרף: האילוץ וקווי הגובה" : "גרף תלת-ממדי"}</GraphButton>}
          </div>
        </>
      )}
    </ToolPanel>
  );
}
