import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need, readNumber } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { simPicture } from "../../sim";
import { ratesState } from "../../sim/rates";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { derivative, flatPoints, logarithmic, readImplicit, second, spotOn, tangentLine } from "../implicit";
import { situation, SITUATIONS, solveRates, START_CURVE, type RateId } from "../rates";

const r = String.raw;
type Side = "implicit" | "rates";
type Task = "derivative" | "tangent" | "second" | "flat" | "log";
const TASKS: [Task, string][] = [
  ["derivative", "מציאת y'"], ["tangent", "משיק ונורמל בנקודה"], ["second", "הנגזרת השנייה y''"], ["flat", "איפה המשיק אופקי או אנכי"], ["log", "גזירה לוגריתמית, למשל x^x"],
];
/** The equation and a point on it. */
const CURVES: [string, string, string, string][] = [
  ["מעגל", "x^2+y^2=25", "3", "4"],
  ["אליפסה מסובבת", "x^2+xy+y^2=7", "1", "2"],
  ["העלה של דקארט", "x^3+y^3=6xy", "3", "3"],
  ["עם מעריכית", "e^{xy}=x+y", "0", "1"],
  ["עם שורשים", r`\sqrt{x}+\sqrt{y}=3`, "4", "1"],
  ["עם לוגריתם", r`x\ln y+y=1`, "0", "1"],
  ["עם סינוס", r`\sin(x+y)=y^2\cos x`, "0", "0"],
];
const POWERS: [string, string][] = [
  ["x בחזקת x", "y=x^x"],
  ["חזקה עם סינוס", r`y=x^{\sin x}`],
  ["מכפלה ארוכה", r`y=\frac{(x+1)^2\sqrt{x}}{(x^2+1)^3}`],
  ["לוגריתם בחזקה", r`y=(\ln x)^x`],
];
/** An equation in x and y that isn't already solved for y. */
const fits = (l: string | undefined): Side | null => {
  if (!l || !/=/.test(l) || !/x/.test(l) || !/y/.test(l) || /^\s*y\s*=/.test(l)) return null;
  try { readImplicit(l); return "implicit"; } catch { return null; }
};

export function ImplicitPanel({ board, onClose, selected }: ToolProps) {
  const [side, setSide] = useKept<Side>("implicit.side", "implicit", fits(selected));
  const [task, setTask] = useKept<Task>("implicit.task", "derivative");
  const [latex, field, setLatex] = useFormula("implicit.curve", "x^2+y^2=25", side === "implicit" ? selected : undefined, (l) => void readImplicit(l));
  const [power, powerField, setPower] = useFormula("implicit.power", "y=x^x", undefined, () => {});
  const [at, setAt] = useKept("implicit.at", { x: "3", y: "4" });
  const [kind, setKind] = useKept<RateId>("implicit.rate", "ladder");
  const [given, setGiven] = useKept<Record<string, string[]>>("implicit.given", {});
  const [path, pathField] = useFormula("implicit.path", START_CURVE, undefined, (l) => void readImplicit(l));
  const own = situation(kind);
  const values = own.fields.map((f, i) => given[kind]?.[i] ?? String(f.initial));
  const answer = useMemo(() => attempt(() => {
    if (side === "rates") return null;
    if (task === "log") return logarithmic(power);
    const E = readImplicit(latex);
    if (task === "flat") return flatPoints(E);
    const empty = !at.x.trim() && !at.y.trim();
    if (empty && task === "tangent") throw new Error("למשיק צריך נקודה על העקומה");
    const p = empty ? null : spotOn(E, need(at.x, "x"), at.y.trim() ? need(at.y, "y") : null);
    return task === "derivative" ? derivative(E, p) : task === "second" ? second(E, p) : tangentLine(E, p!);
  }), [side, task, latex, power, at]);
  const rate = useMemo(() => attempt(() => {
    if (side !== "rates") return null;
    const numbers = values.map((v) => readNumber(v) ?? NaN);
    const solved = solveRates(kind, numbers, path);
    const state = ratesState(kind, numbers, path);
    const picture = simPicture("rates", state, ["*"]);
    return { solved, state, picture, url: svgToDataURL(picture.svg) };
    // the values are compared by what is written in them
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [side, kind, path, values.join("|")]);
  return (
    <ToolPanel title="גזירה סתומה וקצבים קשורים" onClose={onClose}>
      <Choice<Side> label="הנושא" value={side} onChange={setSide} options={[["implicit", "גזירה סתומה"], ["rates", "קצבים קשורים"]]} />
      {side === "implicit" ? (
        <>
          <Pick<Task> label="השאלה" value={task} onChange={setTask} options={TASKS} />
          {task === "log" ? (
            <>
              <Examples list={POWERS} use={setPower} />
              {powerField("הפונקציה")}
            </>
          ) : (
            <>
              <Examples list={CURVES} use={(l, x, y) => { setLatex(l); setAt({ x, y }); }} />
              {field("המשוואה עם x ו-y")}
              {task !== "flat" && (
                <div className="tool-row">
                  <Field label="x בנקודה" value={at.x} onChange={(x) => setAt({ ...at, x })} width={90} />
                  <Field label="y בנקודה" value={at.y} onChange={(y) => setAt({ ...at, y })} width={90} />
                </div>
              )}
              {task !== "flat" && <p className="tool-hint">{task === "tangent" ? "אפשר להשאיר את y ריק: הוא נמצא מהמשוואה אם יש רק נקודה אחת כזאת." : "בלי נקודה (שני השדות ריקים) התשובה היא ביטוי עם x ו-y."}</p>}
            </>
          )}
          {answer.error && <Problem text={answer.error} />}
          {answer.value && (
            <Solution answer={answer.value} board={board}>
              {answer.value.picture && <Preview skeletons={answer.value.picture} />}
              {answer.value.picture && <button className="btn small" onClick={() => board.diagram(answer.value!.picture!)}>הוסף את הציור</button>}
            </Solution>
          )}
        </>
      ) : (
        <>
          <Pick<RateId> label="הבעיה" value={kind} onChange={setKind} options={SITUATIONS.map((s) => [s.id, s.title] as [RateId, string])} />
          {own.examples.length > 1 && <Examples list={own.examples.map((e, i) => [`דוגמה ${i + 1}`, ...e.map(String)] as [string, ...string[]])} use={(...e) => setGiven({ ...given, [kind]: e })} />}
          {kind === "curve" && pathField("העקומה")}
          <div className="tool-row">
            {own.fields.map((f, i) => <Field key={f.label} label={f.label} value={values[i]} onChange={(v) => setGiven({ ...given, [kind]: values.map((o, j) => (j === i ? v : o)) })} width={130} />)}
          </div>
          {rate.error && <Problem text={rate.error} />}
          {rate.value && (
            <Solution answer={rate.value.solved} board={board}>
              <SimPreview src={rate.value.url} alt={`ציור: ${own.title}`} add={() => board.picture(rate.value!.picture)} />
              <div className="tool-row">
                <button className="btn small" onClick={() => board.picture(rate.value!.picture)}>הוסף את הציור</button>
                <button className="btn small" onClick={() => board.simulation("rates", rate.value!.state)}>הוסף הדמיה</button>
              </div>
            </Solution>
          )}
        </>
      )}
    </ToolPanel>
  );
}
