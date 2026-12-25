import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { MathView } from "../../math/MathView";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { caseAnswers, conditioned, type Step } from "../answers";
import { setting, type El } from "../cases";
import { caseLine, diagonalize, generalValues, powers, recurrence, recurrenceTex, shifted } from "../eigen";
import { sub } from "../field";
import { components, type GridValue } from "../input";
import { jordan } from "../jordan";
import { matrixTex } from "../matrix";
import { orthogonalDiagonalization } from "../orthogonal";
import { gridsIn } from "../read";
import { filled, MatrixGrid, StepList, useCases, useGrid, useNumbers } from "./parts";

type Mode = "diagonal" | "powers" | "recurrence" | "orthogonal" | "jordan";
const EXAMPLES: Record<Exclude<Mode, "recurrence">, string[][]> = {
  diagonal: [["2", "0", "0"], ["1", "2", "-1"], ["1", "0", "1"]],
  powers: [["4", "1"], ["2", "3"]],
  orthogonal: [["2", "1", "1"], ["1", "2", "1"], ["1", "1", "2"]],
  jordan: [["3", "1", "0"], ["-1", "1", "0"], ["1", "1", "2"]],
};
const plain = (cells: string[][]): GridValue => ({ cells, bar: false });

export function EigenPanel({ board, onClose, selected }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  const [found] = useState(() => (selected ? gridsIn(selected).find((g) => g.cells.length === g.cells[0].length && g.cells.length <= 5) : undefined));
  const [keptMode, setMode] = useKept<Mode>("eigen.mode", "diagonal");
  // a matrix from the board isn't a recurrence
  const [override, setOverride] = useState<Mode | null>(found && keptMode === "recurrence" ? "diagonal" : null);
  const mode = override ?? keptMode;
  // each question has its own matrix, until one comes from the board
  const [own, setOwn] = useKept("eigen.examples", EXAMPLES);
  const [grid, setGrid] = useGrid("eigen.grid", plain([["1"]]), found ? plain(found.cells) : null);
  const shared = !!found;
  const A = mode === "recurrence" ? null : shared ? grid : plain(own[mode]);
  const change = (v: GridValue) => (shared ? setGrid(v) : mode !== "recurrence" && setOwn({ ...own, [mode]: v.cells }));
  const [exponent, setExponent] = useKept("eigen.exponent", "10");
  const [rule, setRule] = useKept("eigen.rule", "1, 1");
  const [start, setStart] = useKept("eigen.start", "0, 1");
  const real = mode === "orthogonal" || mode === "recurrence";
  const field = real ? "R" : numbers;

  const { value, error } = useMemo(() => attempt(() => {
    const texts = A ? filled(A) : [components(rule), components(start)];
    const s = setting(field, texts.flat());
    if (s.letter && mode !== "diagonal") throw new Error("כאן אפשר להכניס רק מספרים. פרמטר אפשרי בלכסון");
    const M = texts.map((r) => r.map(s.read) as El[]);
    const known = mode === "diagonal" ? generalValues(s, M) : undefined;
    // what changes the answer: the rank of A − λI, and two eigenvalues that become the same
    const cores = known ? [...known.map((x) => shifted(s.F, M, x)), ...known.flatMap((x, i) => known.slice(0, i).map((y) => [[sub(s.F, x, y)]]))] : [];
    return { s, M, known, cores, mode };
  }), [mode, A?.cells, rule, start, field]);
  const { cases, current, chooser } = useCases(value);

  const result = useMemo(() => {
    if (!value || !current || value.mode !== mode) return null;
    return attempt((): { given: string; steps: readonly Step[]; answers: Answer[] } => {
      const { F } = current;
      if (mode === "recurrence") {
        const [p, a] = value.M;
        const { steps, answers } = recurrence(p, a);
        return { given: `${recurrenceTex(F, p)},\\quad ${a.map((x, i) => `a_{${i}} = ${F.tex(x)}`).join(",\\ ")}`, steps, answers };
      }
      const M = value.M.map((r) => r.map(current.value));
      const given = `A = ${matrixTex(F, M)}`;
      if (mode === "powers") {
        const text = exponent.trim();
        const n = text ? Number(text) : null;
        if (n !== null && (!Number.isInteger(n) || n < 0 || n > 200)) throw new Error("החזקה היא מספר שלם מ-0 עד 200. אפשר גם להשאיר ריק ולקבל רק נוסחה");
        return { given, ...powers(F, M, n) };
      }
      if (mode === "jordan") return { given, ...jordan(F, M) };
      if (mode === "orthogonal") return { given, ...orthogonalDiagonalization(M) };
      const { steps, answers } = diagonalize(F, M, value.known?.map(current.value));
      return { given, steps, answers: [...caseAnswers(cases, (c) => caseLine(c, value.M, value.known), "לאילו ערכים A לכסינה?"), ...answers] };
    });
  }, [value, current, cases, mode, exponent]);
  const preview = mode === "recurrence" && result?.value ? result.value.given : null;
  return (
    <ToolPanel title="לכסון וז׳ורדן" onClose={onClose}>
      <Choice<Mode> label="מה לחשב" value={mode} onChange={(m) => { setOverride(null); setMode(m); }} options={[["diagonal", "לכסון"], ["powers", "חזקות Aⁿ"], ["recurrence", "נוסחת נסיגה"], ["orthogonal", "לכסון אורתוגונלי"], ["jordan", "צורת ז׳ורדן"]]} />
      {!real && numbersField}
      {A ? (
        <MatrixGrid label="המטריצה A" value={A} onChange={change} numbers={field} square />
      ) : (
        <>
          <Field label="המקדמים בכלל הנסיגה" value={rule} onChange={setRule} hint="1, 1" />
          <Field label="האיברים הראשונים, מ-a₀" value={start} onChange={setStart} hint="0, 1" />
          <p className="tool-hint">המקדמים 1, 1 הם סדרת פיבונאצ'י. אפשר 2 או 3 מקדמים.</p>
          {preview && <MathView latex={preview} fontSize={16} />}
        </>
      )}
      {mode === "powers" && <Field label="החזקה n (אפשר להשאיר ריק)" value={exponent} onChange={setExponent} width={150} />}
      {mode === "orthogonal" && <p className="tool-hint">למטריצה סימטרית עם מספרים ממשיים.</p>}
      {(error ?? result?.error) && <Problem text={(error ?? result?.error)!} />}
      {chooser}
      {result?.value && (
        <>
          <button className="btn small self-start" onClick={() => board.equation(result.value.given, 24)}>הוסף את הנתונים ללוח</button>
          <StepList title="הפתרון בצעדים" steps={result.value.steps} board={board} />
          <AnswerList title="תשובות" answers={current ? conditioned(result.value.answers, current) : result.value.answers} board={board} resetKey={result.value} />
        </>
      )}
    </ToolPanel>
  );
}
