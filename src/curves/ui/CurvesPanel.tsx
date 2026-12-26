import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { readPath } from "../../fields/common";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { area, cartesian, curvature, flat, length, PARAM_TASKS, readParam, tangent, type ParamTask } from "../parametric";
import { between, POLAR_TASKS, polarArea, polarCartesian, polarLength, polarTable, polarTangent, readPolar, type PolarTask } from "../polar";

const r = String.raw;
type Kind = "xy" | "polar";
/** The curve, its range, and the value of t in a question about one point. */
const CURVES: [string, string, string, string, string][] = [
  ["ציקלואידה", r`(t-\sin t,1-\cos t)`, "0", "2π", "π/2"],
  ["אסטרואידה", r`(\cos^3 t,\sin^3 t)`, "0", "2π", "π/4"],
  ["אליפסה", r`(3\cos t,2\sin t)`, "0", "2π", "π/3"],
  ["קרדיואידה", r`(2\cos t-\cos 2t,2\sin t-\sin 2t)`, "0", "2π", "π/2"],
  ["ספירלה מעריכית", r`(e^t\cos t,e^t\sin t)`, "0", "π", "0"],
  ["פולינומים", "(t^2,t^3-3t)", "0", "1", "1"],
  ["פרבולה", "(2t+1,t^2-1)", "1", "3", "2"],
];
const POLARS: [string, string, string, string, string][] = [
  ["קרדיואידה", r`r=1+\cos\theta`, "0", "2π", "π/3"],
  ["לימסון עם לולאה", r`r=1+2\cos\theta`, "0", "2π", "π/2"],
  ["ורד 3 עלים", r`r=2\sin 3\theta`, "0", "2π", "π/6"],
  ["עלה אחד", r`r=2\cos 2\theta`, "-π/4", "π/4", "π/6"],
  ["מעגל", r`r=4\sin\theta`, "0", "π", "π/4"],
  ["ספירלה", r`r=\theta`, "0", "2π", "π"],
  ["חתך חרוט", r`r=\frac{2}{1+\cos\theta}`, "-π/2", "π/2", "π/2"],
];
const PAIRS: [string, string, string][] = [
  ["מעגל וקרדיואידה", r`r=3\sin\theta`, r`r=1+\sin\theta`],
  ["קרדיואידה ומעגל", r`r=1+\cos\theta`, "r=1"],
  ["שני מעגלים", r`r=2\cos\theta`, r`r=2\sin\theta`],
];
const isPolar = (latex: string | undefined) => {
  if (!latex) return undefined;
  try { readPath(latex, 2); return "xy" as const; } catch { /* perhaps polar */ }
  try { readPolar(latex); return /\\theta|θ/.test(latex) ? ("polar" as const) : undefined; } catch { return undefined; }
};

export function CurvesPanel({ board, onClose, selected }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("curves.kind", "xy", isPolar(selected) ?? null);
  const [task, setTask] = useKept<ParamTask>("curves.task", "tangent");
  const [ask, setAsk] = useKept<PolarTask>("curves.ask", "area");
  const [latex, field, setLatex] = useFormula("curves.xy", r`(t-\sin t,1-\cos t)`, kind === "xy" ? selected : undefined, (l) => void readPath(l, 2));
  const [polar, polarField, setPolar] = useFormula("curves.r", r`r=1+\cos\theta`, kind === "polar" ? selected : undefined, (l) => void readPolar(l));
  const [second, secondField, setSecond] = useFormula("curves.r2", "r=1", undefined, () => {});
  const [both, setBoth] = useKept<"no" | "yes">("curves.both", "no");
  const [ends, setEnds] = useKept("curves.ends", { from: "0", to: "2π", t: "π/2" });
  const [turn, setTurn] = useKept("curves.turn", { from: "0", to: "2π", t: "π/3" });
  const { value, error } = useMemo(() => attempt(() => {
    const e = kind === "xy" ? ends : turn;
    const range = { from: need(e.from, "מ-"), to: need(e.to, "עד") };
    const at = () => need(e.t, kind === "xy" ? "t בנקודה" : "θ בנקודה");
    if (kind === "xy") {
      const p = readParam(latex, range);
      return task === "tangent" ? tangent(p, at()) : task === "flat" ? flat(p) : task === "length" ? length(p) : task === "area" ? area(p) : task === "cartesian" ? cartesian(p) : curvature(p, at());
    }
    const R = readPolar(polar);
    return ask === "area" ? polarArea(R, range) : ask === "between" ? between(R, readPolar(second), both === "yes") : ask === "length" ? polarLength(R, range) : ask === "tangent" ? polarTangent(R, at()) : ask === "table" ? polarTable(R) : polarCartesian(R);
  }), [kind, task, ask, latex, polar, second, both, ends, turn]);
  const [e, setE] = kind === "xy" ? [ends, setEnds] : [turn, setTurn];
  const name = kind === "xy" ? "t" : "θ";
  const text = (key: "from" | "to" | "t", label: string) => <Field key={key} label={label} value={e[key]} onChange={(v) => setE({ ...e, [key]: v })} width={90} />;
  const onePoint = kind === "xy" ? task === "tangent" || task === "curvature" : ask === "tangent";
  const needsRange = kind === "xy" || ask === "area" || ask === "length";
  return (
    <ToolPanel title="עקומות פרמטריות וקוטביות" onClose={onClose}>
      <Choice<Kind> label="העקומה" value={kind} onChange={setKind} options={[["xy", "פרמטרית: x(t), y(t)"], ["polar", "קוטבית: r(θ)"]]} />
      {kind === "xy"
        ? <Pick<ParamTask> label="השאלה" value={task} onChange={setTask} options={PARAM_TASKS} />
        : <Pick<PolarTask> label="השאלה" value={ask} onChange={setAsk} options={POLAR_TASKS} />}
      {kind === "xy" ? (
        <>
          <Examples list={CURVES} use={(f, from, to, t) => { setLatex(f); setEnds({ from, to, t }); }} />
          {field("העקומה (x(t), y(t))")}
        </>
      ) : ask === "between" ? (
        <>
          <Examples list={PAIRS} use={(f, g) => { setPolar(f); setSecond(g); }} />
          {polarField("העקומה הראשונה")}
          {secondField("העקומה השנייה")}
          <Choice label="איזה שטח" value={both} onChange={setBoth} options={[["no", "בתוך הראשונה ומחוץ לשנייה"], ["yes", "המשותף לשתיהן"]]} />
        </>
      ) : (
        <>
          <Examples list={POLARS} use={(f, from, to, t) => { setPolar(f); setTurn({ from, to, t }); }} />
          {polarField("העקומה r לפי θ")}
        </>
      )}
      {(needsRange || onePoint) && (
        <div className="tool-row">
          {needsRange && [text("from", `${name} מ-`), text("to", "עד")]}
          {onePoint && text("t", `${name} בנקודה`)}
        </div>
      )}
      {error && <Problem text={error} />}
      {value && (
        <Solution answer={value} board={board}>
          {value.picture && <Preview skeletons={value.picture} />}
          <div className="tool-row">
            {value.picture && <button className="btn small" onClick={() => board.diagram(value.picture!)}>הוסף את הציור</button>}
            <button className="btn small" onClick={() => board.simulation("tracer", { kind, latex: kind === "xy" ? latex : polar, from: e.from, to: e.to, t: Number(need(e.from, "מ-")) + (need(e.to, "עד") - need(e.from, "מ-")) / 3, wheel: "none", area: kind === "xy" ? task === "area" : ask === "area" })}>הוסף הדמיה של העקומה</button>
          </div>
        </Solution>
      )}
    </ToolPanel>
  );
}
