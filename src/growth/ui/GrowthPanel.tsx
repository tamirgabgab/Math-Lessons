import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { OneGrowth } from "../../draw/CalcPanels";
import { UNITS, type UnitId } from "../../draw/growth";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { changedRate, measured, twoQuantities, type Form, type Measured, type Rate, type Stages, type Two } from "../combined";

type Topic = "one" | "two" | "change" | "measure";
const FORMS: [Form, string][] = [["up", "גדילה באחוזים"], ["down", "ירידה באחוזים"], ["q", "מקדם q"], ["half", "זמן מחצית חיים"], ["double", "זמן הכפלה"]];
const R = (form: Form, value: string): Rate => ({ form, value });
const TWO: [string, Two, UnitId][] = [
  ["משתוות", { a: "2000", rateA: R("up", "8"), b: "5000", rateB: R("up", "2"), delay: "", times: "" }, "year"],
  ["התחילה מאוחר", { a: "100", rateA: R("half", "8"), b: "40", rateB: R("half", "20"), delay: "3", times: "" }, "day"],
  ["פי 3", { a: "2000", rateA: R("up", "8"), b: "5000", rateB: R("down", "3"), delay: "", times: "3" }, "year"],
];
const STAGES: [string, Stages, UnitId][] = [
  ["הכמות בסוף", { m0: "1000", first: R("up", "5"), t1: "6", second: R("down", "2"), t2: "4", end: "", total: "" }, "year"],
  ["הקצב השני", { m0: "1000", first: R("up", "5"), t1: "6", second: R("up", ""), t2: "4", end: "1500", total: "" }, "year"],
  ["כמה זמן", { m0: "80", first: R("down", "10"), t1: "3", second: R("down", "4"), t2: "", end: "40", total: "" }, "hour"],
  ["מתי השתנה", { m0: "1000", first: R("up", "5"), t1: "", second: R("down", "2"), t2: "", end: "1300", total: "10" }, "year"],
];
const MEASURED: [string, Measured, UnitId][] = [
  ["דעיכה", { t1: "2", m1: "800", t2: "5", m2: "500", target: "100" }, "hour"],
  ["גדילה", { t1: "0", m1: "3", t2: "4", m2: "48", target: "1000" }, "hour"],
];

export function GrowthPanel({ board, onClose }: ToolProps) {
  const [topic, setTopic] = useKept<Topic>("growth.topic", "one");
  const [unit, setUnit] = useKept<UnitId>("growth.unit", "year");
  const [two, setTwo] = useKept<Two>("growth.two", TWO[0][1]);
  const [stages, setStages] = useKept<Stages>("growth.stages", STAGES[0][1]);
  const [m, setM] = useKept<Measured>("growth.measured", MEASURED[0][1]);
  const { value, error } = useMemo(() => attempt(() => (topic === "two" ? twoQuantities(two, unit) : topic === "change" ? changedRate(stages, unit) : topic === "measure" ? measured(m, unit) : null)), [topic, two, stages, m, unit]);
  const rate = (label: string, r: Rate, set: (r: Rate) => void) => (
    <>
      <Pick label={label} value={r.form} onChange={(form) => set({ ...r, form })} options={FORMS} />
      <Field label={r.form === "q" ? "המקדם" : r.form === "half" || r.form === "double" ? UNITS[unit].many : "אחוז"} value={r.value} onChange={(value) => set({ ...r, value })} width={80} />
    </>
  );
  const units = <Pick label="יחידת זמן" value={unit} onChange={setUnit} options={(Object.keys(UNITS) as UnitId[]).map((u) => [u, UNITS[u].many] as const)} />;
  return (
    <ToolPanel
      title="גדילה ודעיכה"
      onClose={onClose}
      footer={value && (
        <>
          <button className="btn primary" onClick={() => board.diagram(value.sketch)}>הוסף את הסקיצה</button>
          <GraphButton board={board} seed={value.seed} slot="growth">הוסף גרף</GraphButton>
        </>
      )}
    >
      <Pick label="השאלה" value={topic} onChange={setTopic} options={[["one", "כמות אחת"], ["two", "שתי כמויות: מתי הן שוות"], ["change", "הקצב השתנה באמצע"], ["measure", "הקצב לפי שתי מדידות"]]} />
      {topic === "one" && <OneGrowth board={board} />}
      {topic === "two" && (
        <>
          <Examples list={TWO} use={(values, u) => { setTwo(values); setUnit(u); }} />
          <div className="tool-row"><Field label="כמות ראשונה בהתחלה" value={two.a} onChange={(a) => setTwo({ ...two, a })} width={130} />{rate("הקצב שלה", two.rateA, (rateA) => setTwo({ ...two, rateA }))}</div>
          <div className="tool-row"><Field label="כמות שנייה בהתחלה" value={two.b} onChange={(b) => setTwo({ ...two, b })} width={130} />{rate("הקצב שלה", two.rateB, (rateB) => setTwo({ ...two, rateB }))}</div>
          <div className="tool-row">
            {units}
            <Field label="השנייה התחילה אחרי" value={two.delay} onChange={(delay) => setTwo({ ...two, delay })} width={120} hint="0" />
            <Field label="הראשונה גדולה פי" value={two.times} onChange={(times) => setTwo({ ...two, times })} width={110} hint="1" />
          </div>
        </>
      )}
      {topic === "change" && (
        <>
          <Examples list={STAGES} use={(values, u) => { setStages(values); setUnit(u); }} />
          <p className="tool-hint">משאירים ריק רק את מה שמחפשים. כדי למצוא מתי הקצב השתנה ממלאים את הזמן הכולל, ומשאירים את שני הזמנים ריקים.</p>
          <div className="tool-row">
            <Field label="הכמות בהתחלה" value={stages.m0} onChange={(m0) => setStages({ ...stages, m0 })} width={110} />
            <Field label="הכמות בסוף" value={stages.end} onChange={(end) => setStages({ ...stages, end })} width={110} />
            {units}
          </div>
          <div className="tool-row">{rate("הקצב הראשון", stages.first, (first) => setStages({ ...stages, first }))}<Field label="במשך" value={stages.t1} onChange={(t1) => setStages({ ...stages, t1 })} width={70} /></div>
          <div className="tool-row">{rate("הקצב השני", stages.second, (second) => setStages({ ...stages, second }))}<Field label="במשך" value={stages.t2} onChange={(t2) => setStages({ ...stages, t2 })} width={70} /></div>
          <Field label="הזמן הכולל (לא חובה)" value={stages.total} onChange={(total) => setStages({ ...stages, total })} width={150} />
        </>
      )}
      {topic === "measure" && (
        <>
          <Examples list={MEASURED} use={(values, u) => { setM(values); setUnit(u); }} />
          <div className="tool-row"><Field label="מדידה ראשונה: זמן" value={m.t1} onChange={(t1) => setM({ ...m, t1 })} width={130} /><Field label="הכמות" value={m.m1} onChange={(m1) => setM({ ...m, m1 })} width={100} /></div>
          <div className="tool-row"><Field label="מדידה שנייה: זמן" value={m.t2} onChange={(t2) => setM({ ...m, t2 })} width={130} /><Field label="הכמות" value={m.m2} onChange={(m2) => setM({ ...m, m2 })} width={100} /></div>
          <div className="tool-row">{units}<Field label="מתי הכמות תהיה (לא חובה)" value={m.target} onChange={(target) => setM({ ...m, target })} width={170} /></div>
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board} />
          <Covered title="הסקיצה" skeletons={value.sketch} />
        </>
      )}
    </ToolPanel>
  );
}
