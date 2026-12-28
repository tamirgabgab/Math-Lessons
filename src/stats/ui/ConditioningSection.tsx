import { useMemo } from "react";
import type { BoardActions } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Q } from "../../linalg/field";
import { readValue } from "../../linalg/read";
import { StepList } from "../../linalg/ui/parts";
import { AnswerList } from "../../ui/AnswerList";
import { randomSum, SECOND, twoStages, untilOut, untilPattern, writer, type Second, type Writer } from "../conditioning";
import { FAMILIES, FAMILY_IDS, type Distribution, type FamilyId } from "../distributions";

export type ConditioningMode = "sum" | "stages" | "first";

interface LawText<T extends string> { id: T; params: Partial<Record<string, string[]>> }
const TYPED = [{ id: "mean", label: "התוחלת", initial: "50" }, { id: "variance", label: "השונות", initial: "100" }];
const paramsOf = (id: FamilyId | "typed") => (id === "typed" ? TYPED : FAMILIES[id].params);
const valuesOf = ({ id, params }: LawText<FamilyId | "typed">) => params[id] ?? paramsOf(id).map((x) => x.initial);
const numbersOf = (law: LawText<FamilyId | "typed">) => valuesOf(law).map((x, i) => need(x, paramsOf(law.id)[i].label));
const familyOf = (law: LawText<FamilyId>, w: Writer): Distribution => FAMILIES[law.id].make(numbersOf(law), w.show);
const partOf = (law: LawText<FamilyId | "typed">, w: Writer) => {
  if (law.id !== "typed") return familyOf(law as LawText<FamilyId>, w);
  const [mean, variance] = numbersOf(law);
  return { mean, variance };
};
const writerOf = (...texts: string[]) => writer(!texts.some((t) => t.includes(".")));

function LawFields<T extends FamilyId | "typed">({ label, law, onChange, ids }: { label: string; law: LawText<T>; onChange: (law: LawText<T>) => void; ids: readonly T[] }) {
  const values = valuesOf(law);
  return (
    <>
      <Pick label={label} value={law.id} onChange={(id) => onChange({ ...law, id })} options={ids.map((id) => [id, id === "typed" ? "לפי תוחלת ושונות" : FAMILIES[id as FamilyId].title] as const)} />
      <div className="tool-row">
        {paramsOf(law.id).map((x, i) => <Field key={law.id + x.id} label={x.label} value={values[i]} onChange={(v) => onChange({ ...law, params: { ...law.params, [law.id]: values.map((y, j) => (j === i ? v : y)) } })} width={values.length > 2 ? 106 : 170} />)}
      </div>
    </>
  );
}

const ANY = ["typed", ...FAMILY_IDS] as const;
const COUNTS = ANY.filter((id) => id === "typed" || FAMILIES[id].kind === "discrete");
const PATTERNS = ["1", "11", "10", "101", "111"];
const DOORS = [{ p: "1/3", time: "2", back: false }, { p: "1/3", time: "3", back: true }, { p: "1/3", time: "5", back: true }];

/** The part of the two-variable laboratory that is solved by conditioning. */
export function ConditioningSection({ mode, board }: { mode: ConditioningMode; board: BoardActions }) {
  const [N, setN] = useKept<LawText<FamilyId | "typed">>("cond.n", { id: "poisson", params: { poisson: ["20"] } });
  const [X, setX] = useKept<LawText<FamilyId | "typed">>("cond.x", { id: "typed", params: {} });
  const [stage, setStage] = useKept<LawText<FamilyId>>("cond.stage", { id: "discrete-uniform", params: {} });
  const [second, setSecond] = useKept<Second>("cond.second", "binomial");
  const [ks, setKs] = useKept<Partial<Record<Second, string>>>("cond.k", {});
  const [first, setFirst] = useKept<"pattern" | "doors">("cond.first", "pattern");
  const [pattern, setPattern] = useKept("cond.pattern", "11");
  const [p, setP] = useKept("cond.p", "1/2");
  const [doors, setDoors] = useKept("cond.doors", DOORS);
  const param = SECOND[second].param;
  const k = ks[second] ?? param?.initial ?? "0";

  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "sum") {
      const w = writerOf(...valuesOf(N), ...valuesOf(X));
      return randomSum(partOf(N, w), partOf(X, w), w);
    }
    if (mode === "stages") {
      const w = writerOf(...valuesOf(stage), k);
      return twoStages(familyOf(stage, w), second, param ? need(k, param.label) : 0, w);
    }
    if (first === "pattern") return untilPattern(pattern.replace(/\s/g, ""), readValue(Q, p));
    return untilOut(doors.map((d) => ({ p: readValue(Q, d.p), time: readValue(Q, d.time), back: d.back })));
  }), [mode, N, X, stage, second, k, first, pattern, p, doors]);

  const setDoor = (i: number, change: Partial<(typeof DOORS)[number]>) => setDoors(doors.map((d, j) => (j === i ? { ...d, ...change } : d)));
  return (
    <>
      {mode === "sum" && (
        <>
          <p className="tool-hint">S = X₁ + … + X_N, למשל סך הקניות ביום שבו מספר הלקוחות מקרי.</p>
          <LawFields label="מספר המחוברים N" law={N} onChange={setN} ids={COUNTS} />
          <LawFields label="כל מחובר X" law={X} onChange={setX} ids={ANY} />
        </>
      )}
      {mode === "stages" && (
        <>
          <LawFields label="השלב הראשון, X" law={stage} onChange={setStage} ids={FAMILY_IDS} />
          <Pick label="השלב השני, Y כשידוע X" value={second} onChange={setSecond} options={(Object.keys(SECOND) as Second[]).map((id) => [id, SECOND[id].title] as const)} />
          {param && <Field label={param.label} value={k} onChange={(v) => setKs({ ...ks, [second]: v })} width={200} />}
        </>
      )}
      {mode === "first" && (
        <>
          <Choice label="התהליך" value={first} onChange={setFirst} options={[["pattern", "ניסיונות עד רצף"], ["doors", "אפשרויות שמחזירות להתחלה"]]} />
          {first === "pattern" ? (
            <>
              <div className="tool-row">
                <Field label="הרצף (1 הצלחה, 0 כישלון)" value={pattern} onChange={setPattern} width={190} />
                <Field label="ההסתברות להצלחה p" value={p} onChange={setP} width={160} />
              </div>
              <div className="tool-row">
                <span className="muted small">דוגמאות:</span>
                {PATTERNS.map((x) => <button key={x} type="button" className="chip-btn" onClick={() => setPattern(x)}>{x}</button>)}
              </div>
            </>
          ) : (
            <>
              {doors.map((d, i) => (
                <div className="tool-row" key={i}>
                  <Field label={`הסתברות ${i + 1}`} value={d.p} onChange={(v) => setDoor(i, { p: v })} width={90} />
                  <Field label={`זמן ${i + 1}`} value={d.time} onChange={(v) => setDoor(i, { time: v })} width={80} />
                  <label className="check-label"><input type="checkbox" checked={d.back} onChange={(e) => setDoor(i, { back: e.target.checked })} /> חוזרים להתחלה</label>
                </div>
              ))}
              <div className="tool-row">
                <button type="button" className="btn small" disabled={doors.length >= 6} onClick={() => setDoors([...doors, { p: "0", time: "1", back: true }])}>הוסף אפשרות</button>
                <button type="button" className="btn small" disabled={doors.length <= 1} onClick={() => setDoors(doors.slice(0, -1))}>הסר אפשרות</button>
              </div>
            </>
          )}
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(value.told)}>הוסף את הנתונים ללוח</button>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </>
  );
}
