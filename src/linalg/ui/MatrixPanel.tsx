import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { attempt, Choice, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { bestLine, determinantAnswers, determinantByExpansion, determinantByReduction, inverseSteps, productSteps, conditioned, type Step } from "../answers";
import { setting, zerosOf, type El } from "../cases";
import { type GridValue } from "../input";
import { beside, determinant, identity, matrixTex } from "../matrix";
import { gridsIn } from "../read";
import { filled, MatrixGrid, StepList, useCases, useGrid, useNumbers } from "./parts";

type Mode = "det" | "inverse" | "product";
const plain = (cells: string[][]): GridValue => ({ cells, bar: false });

export function MatrixPanel({ board, onClose, selected }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  // one matrix goes to the determinant and the inverse, two go to the product
  const [found] = useState(() => (selected ? gridsIn(selected).filter((g) => g.cells.length <= 5 && g.cells[0].length <= 5) : []));
  const square = found.length === 1 && found[0].cells.length === found[0].cells[0].length;
  const [keptMode, setMode] = useKept<Mode>("mat.mode", "det");
  const [override, setOverride] = useState<Mode | null>(found.length > 1 ? "product" : square && keptMode === "product" ? "det" : null);
  const mode = override ?? keptMode;
  const [A, setA] = useGrid("mat.square", plain([["2", "0", "1"], ["1", "3", "2"], ["1", "1", "2"]]), square ? plain(found[0].cells) : null);
  const [L, setL] = useGrid("mat.left", plain([["1", "2"], ["0", "1"], ["3", "-1"]]), found.length > 1 ? plain(found[0].cells) : null);
  const [R, setR] = useGrid("mat.right", plain([["1", "0", "2"], ["-1", "1", "1"]]), found.length > 1 ? plain(found[1].cells) : null);
  const [way, setWay] = useKept("mat.way", "line");
  const [line, setLine] = useState("best");

  const { value, error } = useMemo(() => attempt(() => {
    const grids = (mode === "product" ? [L, R] : [A]).map(filled);
    const s = setting(numbers, grids.flat(2));
    const [M, N] = grids.map((g) => g.map((r) => r.map(s.read) as El[]));
    return { s, M, N: N ?? null, cores: mode === "inverse" ? [beside(M, identity(s.F, M.length))] : mode === "det" ? [M] : [] };
  }), [mode, A, L, R, numbers]);
  const { current, chooser } = useCases(value && mode !== "product" ? value : null);

  const result = useMemo(() => {
    if (!value) return null;
    return attempt((): { given: string; steps: readonly Step[]; answers: Answer[] } => {
      if (value.N) return { given: `A = ${matrixTex(value.s.F, value.M)},\\quad B = ${matrixTex(value.s.F, value.N)}`, ...productSteps(value.s.F, value.M, value.N) };
      const c = current!;
      const M = value.M.map((r) => r.map(c.value));
      const given = `A = ${matrixTex(c.F, M)}`;
      if (mode === "inverse") return { given, ...inverseSteps(c.F, M) };
      const n = M.length;
      const best = bestLine(c.F, M);
      const [kind, index] = [line[0], Number(line.slice(1))];
      const chosen = line === "best" || index >= n ? best : { row: kind === "r", index };
      const steps = way === "line" ? determinantByExpansion(c.F, M, chosen) : determinantByReduction(c.F, M);
      const general = c.general && !!value.s.letter;
      return { given, steps, answers: determinantAnswers(c.F, M, general ? zerosOf(value.s, determinant(c.F, M)) : [], general) };
    });
  }, [value, current, mode, way, line]);
  const n = A.cells.length;
  return (
    <ToolPanel title="דטרמיננטה, הופכית וכפל" onClose={onClose}>
      <Choice<Mode> label="מה לחשב" value={mode} onChange={(m) => { setOverride(null); setMode(m); }} options={[["det", "דטרמיננטה"], ["inverse", "הופכית"], ["product", "כפל מטריצות"]]} />
      {numbersField}
      {mode === "product" ? (
        <>
          <MatrixGrid label="המטריצה A" value={L} onChange={setL} numbers={numbers} />
          <MatrixGrid label="המטריצה B" value={R} onChange={setR} numbers={numbers} />
        </>
      ) : (
        <MatrixGrid label="המטריצה A" value={A} onChange={setA} numbers={numbers} square />
      )}
      {mode === "det" && (
        <>
          <Choice label="הדרך" value={way} onChange={setWay} options={[["line", "פיתוח לפי שורה או עמודה"], ["rows", "דירוג"]]} />
          {way === "line" && n > 2 && (
            <Pick
              label="לפי"
              value={line}
              onChange={setLine}
              options={[["best", "השורה או העמודה עם הכי הרבה אפסים"], ...Array.from({ length: n }, (_, i) => [`r${i}`, `שורה ${i + 1}`] as const), ...Array.from({ length: n }, (_, i) => [`c${i}`, `עמודה ${i + 1}`] as const)]}
            />
          )}
        </>
      )}
      {(error ?? result?.error) && <Problem text={(error ?? result?.error)!} />}
      {chooser}
      {result?.value && (
        <>
          <button className="btn small self-start" onClick={() => board.equation(result.value.given, 24)}>הוסף את הנתונים ללוח</button>
          <StepList title="החישוב בצעדים" steps={result.value.steps} board={board} />
          <AnswerList title="תשובות" answers={current ? conditioned(result.value.answers, current) : result.value.answers} board={board} resetKey={result.value} />
        </>
      )}
    </ToolPanel>
  );
}
