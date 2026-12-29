import { useMemo } from "react";
import type { BoardActions } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Examples } from "../../steps/ui/Solution";
import { AnswerList } from "../../ui/AnswerList";
import { caseAnswers, conditioned } from "../answers";
import { conditionsCase, mapByConditions, mapByKernel } from "../byConditions";
import { identity, transpose, beside } from "../matrix";
import type { El, Numbers } from "../cases";
import { readSides, type Space } from "../input";
import { StepList, useCases } from "./parts";
import { Lines } from "./SpacePanel";

const SPACES = [["tuple", "ℝⁿ"], ["poly", "פולינומים"], ["matrix", "מטריצות"]] as const;
const HINT: Record<Space, string> = { tuple: "1, 0, 2", poly: "1+x^2", matrix: "1 0; 0 1" };
/** The name, the two spaces, and what is written for each of them. */
type Example = [string, Space, Space, string, string];
const CONDITIONS: Example[] = [
  ["יחידה", "tuple", "tuple", "1, 1, 0\n0, 1, 1\n1, 0, 1", "1, 2\n0, 1\n3, 1"],
  ["לא קיימת", "tuple", "tuple", "1, 1, 0\n0, 1, 1\n1, 2, 1", "1, 2\n0, 1\n3, 1"],
  ["עם פרמטר", "tuple", "tuple", "1, 1, 0\n0, 1, 1\n1, 2, k", "1, 2\n0, 1\n1, k+2"],
  ["פולינומים", "poly", "tuple", "1+x\nx^2-1", "1, 0\n2, 3"],
  ["מטריצות", "matrix", "poly", "1 0; 0 0\n1 1; 0 0\n0 0; 1 0\n0 0; 0 1", "x\n1+x\n0\nx^2"],
];
const KERNELS: Example[] = [
  ["ℝ³", "tuple", "tuple", "1, 1, 1", "1, 0, 1\n0, 1, 1"],
  ["לא אפשרי", "tuple", "tuple", "1, 1, 1", "1, 0, 1"],
  ["פולינומים", "poly", "poly", "1-x", "1\nx+x^2"],
  ["מטריצות", "poly", "matrix", "x^2", "1 0; 0 1\n0 1; 0 0"],
];

/** A linear map from conditions: the images of some vectors, or its kernel and its image. */
export function ConditionsSection({ board, numbers, kernel }: { board: BoardActions; numbers: Numbers; kernel: boolean }) {
  const key = kernel ? "map.ker" : "map.con";
  const examples = kernel ? KERNELS : CONDITIONS;
  const [from, setFrom] = useKept<Space>(`${key}.from`, "tuple");
  const [to, setTo] = useKept<Space>(`${key}.to`, "tuple");
  const [v, setV] = useKept(`${key}.v`, examples[0][3]);
  const [w, setW] = useKept(`${key}.w`, examples[0][4]);
  const [degrees, setDegrees] = useKept(`${key}.degrees`, ["2", "2"]);
  const { value, error } = useMemo(() => attempt(() => {
    const [a, b] = degrees.map((d, i) => { const n = Number(d); if ([from, to][i] === "poly" && (!Number.isInteger(n) || n < 0 || n > 5)) throw new Error("המעלה של הפולינומים היא מספר שלם בין 0 ל-5"); return n; });
    const names = kernel ? ["הגרעין", "התמונה"] : ["הווקטורים", "התמונות שלהם"];
    const read = readSides(numbers, [{ space: from, text: v, name: names[0], degree: a }, { space: to, text: w, name: names[1], degree: b }]);
    const [vs, ws] = read.sets;
    if (!kernel && vs.length !== ws.length) throw new Error(`יש ${vs.length} וקטורים ו-${ws.length} תמונות. כותבים תמונה לכל וקטור, באותו סדר`);
    const cores = kernel ? [beside(transpose(vs), identity(read.s.F, vs[0].length)), transpose(ws)] : [vs, beside(vs, ws)];
    return { ...read, vs, ws, cores };
  }), [numbers, kernel, from, to, v, w, degrees]);
  const { cases, current, chooser } = useCases(value);
  const result = useMemo(() => value && current && attempt(() => {
    const at = (M: readonly (readonly El[])[], c = current) => M.map((r) => r.map(c.value) as El[]);
    const [A, B] = value.sides(current.F);
    const worked = (kernel ? mapByKernel : mapByConditions)(current.F, at(value.vs), at(value.ws), A, B, value.s.letter);
    return kernel ? worked : { ...worked, answers: [...caseAnswers(cases, (c) => conditionsCase(c.F, at(value.vs, c), at(value.ws, c))), ...worked.answers] };
  }), [value, current, cases, kernel]);
  const degree = (i: number) => <Field label="המעלה עד" value={degrees[i]} width={50} onChange={(d) => setDegrees(degrees.map((x, j) => (i === j ? d : x)))} />;
  return (
    <>
      <div className="tool-row">
        <Pick label="מהמרחב" value={from} onChange={setFrom} options={SPACES} />
        {from === "poly" && degree(0)}
        <Pick label="למרחב" value={to} onChange={setTo} options={SPACES} />
        {to === "poly" && degree(1)}
      </div>
      <Lines label={kernel ? "וקטורים שפורשים את הגרעין, אחד בכל שורה" : "הווקטורים, אחד בכל שורה"} value={v} onChange={setV} hint={HINT[from]} />
      <Lines label={kernel ? "וקטורים שפורשים את התמונה, אחד בכל שורה" : "התמונות שלהם, באותו סדר"} value={w} onChange={setW} hint={HINT[to]} />
      <Examples list={examples} use={(...x) => { setFrom(x[0]); setTo(x[1]); setV(x[2]); setW(x[3]); setDegrees(["2", "2"]); }} />
      {kernel && <p className="tool-hint">גרעין או תמונה שיש בהם רק אפס: כותבים את וקטור האפס.</p>}
      {(error ?? result?.error) && <Problem text={(error ?? result?.error)!} />}
      {chooser}
      {result?.value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(result.value.answers.find((a) => a.question && a.id !== "cases")!.question!)}>הוסף את השאלה ללוח</button>
          <StepList title="הפתרון בצעדים" steps={result.value.steps} board={board} />
          <AnswerList title="תשובות" answers={current ? conditioned(result.value.answers, current) : result.value.answers} board={board} resetKey={result.value} />
        </>
      )}
    </>
  );
}
