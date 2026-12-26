import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { SimState } from "../../sim/types";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import type { Worked } from "../answers";
import { setting, type El } from "../cases";
import { build, cayley, fromTrace, minimal, onVector, powerMethod, related, similar, valueWithParameter, vectorQuestion } from "../eigenQuestions";
import { Q, toNumber, type Rat } from "../field";
import { components, readVectors, type GridValue } from "../input";
import { gridsIn, readValue } from "../read";
import { filled, MatrixGrid, StepList, useGrid, useNumbers } from "./parts";

type Mode = "related" | "vector" | "value" | "onvector" | "cayley" | "minimal" | "similar" | "build" | "trace" | "power";
const MODES: [Mode, string][] = [
  ["related", "הערכים העצמיים של A², A⁻¹, A+3I"],
  ["vector", "האם v וקטור עצמי? (גם עם פרמטר)"],
  ["value", "לאיזה פרמטר λ הוא ערך עצמי?"],
  ["onvector", "חישוב Aⁿv בלי לחשב את Aⁿ"],
  ["cayley", "קיילי-המילטון: A⁻¹ ו-Aⁿ"],
  ["minimal", "הפולינום המינימלי"],
  ["similar", "האם A ו-B דומות?"],
  ["build", "לבנות מטריצה מהערכים והווקטורים העצמיים"],
  ["trace", "ערכים עצמיים מהעקבה והדטרמיננטה"],
  ["power", "שיטת החזקות: ערך עצמי בקירוב"],
];
const MATRICES: Partial<Record<Mode, string[][]>> = {
  related: [["4", "1"], ["2", "3"]],
  vector: [["2", "k"], ["1", "3"]],
  value: [["1", "2"], ["k", "3"]],
  onvector: [["4", "1"], ["2", "3"]],
  cayley: [["2", "1", "0"], ["0", "2", "0"], ["1", "0", "3"]],
  minimal: [["2", "0", "0"], ["0", "2", "0"], ["0", "0", "3"]],
  similar: [["2", "1"], ["0", "2"]],
  power: [["2", "1"], ["1", "3"]],
};
const plain = (cells: string[][]): GridValue => ({ cells, bar: false });
const power = (text: string, most: number): number | null => {
  const t = text.trim();
  const n = t ? Number(t) : null;
  if (n !== null && (!Number.isInteger(n) || n < 0 || n > most)) throw new Error(`החזקה היא מספר שלם מ-0 עד ${most}. אפשר גם להשאיר ריק`);
  return n;
};
const real = (text: string) => readValue(Q, text) as Rat;

export function EigenQuestionsPanel({ board, onClose, selected }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  const [found] = useState(() => (selected ? gridsIn(selected).find((g) => g.cells.length === g.cells[0].length && g.cells.length <= 4) : undefined));
  const [mode, setMode] = useKept<Mode>("eigenq.mode", "related");
  const [own, setOwn] = useKept("eigenq.matrices", MATRICES);
  const [grid, setGrid] = useGrid("eigenq.grid", plain([["1"]]), found ? plain(found.cells) : null);
  const [B, setB] = useGrid("eigenq.b", plain([["2", "0"], ["0", "2"]]));
  const [list, setList] = useKept("eigenq.list", "A^2, A^{-1}, A+3I");
  const [target, setTarget] = useKept("eigenq.target", "5");
  const [vector, setVector] = useKept("eigenq.vector", "1, 1");
  const [start, setStart] = useKept("eigenq.start", "1, 0");
  const [exponent, setExponent] = useKept("eigenq.exponent", "5");
  const [values, setValues] = useKept("eigenq.values", "2, 5");
  const [vectors, setVectors] = useKept("eigenq.vectors", "1, 1\n1, 2");
  const [known, setKnown] = useKept("eigenq.known", "");
  const [trace, setTrace] = useKept("eigenq.trace", "7");
  const [det, setDet] = useKept("eigenq.det", "10");
  const [count, setCount] = useKept("eigenq.count", "6");
  const withA = mode !== "build" && mode !== "trace";
  const field = mode === "power" || mode === "trace" ? "R" : numbers;
  const A = found ? grid : plain(own[mode] ?? [["1", "0"], ["0", "1"]]);
  const change = (v: GridValue) => (found ? setGrid(v) : setOwn({ ...own, [mode]: v.cells }));

  const { value, error } = useMemo(() => attempt((): Worked & { sim?: { id: "eigen" | "power-steps"; state: SimState } } => {
    if (mode === "trace") return fromTrace(known.trim() ? real(known) : null, real(trace), real(det));
    if (mode === "build") {
      const s = setting(field, [values]);
      if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים");
      const set = readVectors(field, "tuple", [vectors], ["הווקטורים העצמיים"]);
      return build(s.F, components(values).map(s.read), set.sets[0], set.write);
    }
    const texts = filled(A);
    const extra = mode === "vector" || mode === "onvector" ? components(vector) : mode === "value" ? [target] : mode === "power" ? components(start) : mode === "similar" ? filled(B).flat() : [];
    const s = setting(field, [...texts.flat(), ...extra]);
    const M = texts.map((r) => r.map(s.read) as El[]);
    const more = extra.map(s.read);
    if (s.letter && mode !== "vector" && mode !== "value") throw new Error("כאן אפשר להכניס רק מספרים. פרמטר אפשרי בשתי השאלות שמוזכר בהן פרמטר");
    const at = (id: "eigen" | "power-steps", state: SimState) => (field === "R" && !s.letter && M.length === 2 ? { id, state: { ...Object.fromEntries(M.flat().map((x, i) => ["abcd"[i], toNumber(x as Rat)])), ...state } } : undefined);
    if (mode === "value") return valueWithParameter(s, M, more[0]);
    if (mode === "vector") return { ...vectorQuestion(s, M, more), sim: at("eigen", {}) };
    if (mode === "related") return related(field, M, list);
    if (mode === "cayley") return cayley(s.F, M, power(exponent, 60));
    if (mode === "minimal") return minimal(s.F, M);
    if (mode === "similar") return similar(s.F, M, filled(B).map((r) => r.map(s.read) as El[]));
    const ready = (v: readonly El[]): SimState => (v.length === 2 && field === "R" ? { x: toNumber(v[0] as Rat), y: toNumber(v[1] as Rat) } : {});
    if (mode === "onvector") return { ...onVector(s.F, M, more, power(exponent, 60)), sim: at("power-steps", ready(more)) };
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 12) throw new Error("מספר הצעדים הוא מספר שלם מ-1 עד 12");
    return { ...powerMethod(M as Rat[][], more as Rat[], n), sim: at("power-steps", { ...ready(more), n: Math.min(10, n) }) };
  }), [mode, field, A.cells, B.cells, list, target, vector, start, exponent, values, vectors, known, trace, det, count]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ToolPanel title="שאלות על ערכים עצמיים" onClose={onClose}>
      <Pick<Mode> label="השאלה" value={mode} onChange={setMode} options={MODES} />
      {mode !== "power" && mode !== "trace" && numbersField}
      {withA && <MatrixGrid label="המטריצה A" value={A} onChange={change} numbers={field} square />}
      {mode === "similar" && <MatrixGrid label="המטריצה B" value={B} onChange={setB} numbers={field} square />}
      {mode === "related" && <Field label="הביטויים, עם פסיק ביניהם" value={list} onChange={setList} hint="A^2, A^{-1}, A+3I" />}
      {mode === "value" && <Field label="הערך העצמי λ" value={target} onChange={setTarget} width={150} />}
      {(mode === "vector" || mode === "onvector") && <Field label="הווקטור v" value={vector} onChange={setVector} hint="1, 1" width={200} />}
      {(mode === "onvector" || mode === "cayley") && <Field label="החזקה n (אפשר להשאיר ריק)" value={exponent} onChange={setExponent} width={200} />}
      {mode === "build" && (
        <>
          <Field label="הערכים העצמיים, לפי סדר הווקטורים" value={values} onChange={setValues} hint="2, 5" />
          <label className="tool-field"><span>הווקטורים העצמיים, אחד בכל שורה</span><textarea dir="ltr" rows={3} value={vectors} onChange={(e) => setVectors(e.target.value)} spellCheck={false} /></label>
        </>
      )}
      {mode === "trace" && (
        <>
          <div className="tool-row">
            <Field label="העקבה" value={trace} onChange={setTrace} width={100} />
            <Field label="הדטרמיננטה" value={det} onChange={setDet} width={100} />
            <Field label="ערך עצמי ידוע" value={known} onChange={setKnown} width={120} />
          </div>
          <p className="tool-hint">בלי ערך ידוע המטריצה היא 2×2. עם ערך ידוע היא 3×3.</p>
        </>
      )}
      {mode === "power" && (
        <div className="tool-row">
          <Field label="וקטור ההתחלה" value={start} onChange={setStart} hint="1, 0" width={150} />
          <Field label="כמה צעדים" value={count} onChange={setCount} width={100} />
        </div>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
          {value.sim && <button className="btn small self-start" onClick={() => board.simulation(value.sim!.id, value.sim!.state)}>{value.sim.id === "eigen" ? "הוסף הדמיה: מסובבים את x" : "הוסף הדמיה: כפל חוזר ב-A"}</button>}
        </>
      )}
    </ToolPanel>
  );
}
