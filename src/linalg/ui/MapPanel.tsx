import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { stateOf, typedMatrix } from "../../sim/space/fourSim";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { caseAnswers, inBases, mapAnswers, conditioned, type Step } from "../answers";
import { setting, type Case, type El } from "../cases";
import { components, mapMatrix, readMap, readVectors, type GridValue } from "../input";
import { combination } from "../field";
import { beside, identity, matrixTex, multiply, rankOf, transpose, vectorTex } from "../matrix";
import { ConditionsSection } from "./ConditionsSection";
import { filled, MatrixGrid, StepList, useCases, useGrid, useNumbers } from "./parts";
import { Lines } from "./SpacePanel";

type Mode = "kernel" | "bases" | "change" | "conditions" | "build";
const lines = (t: string) => t.split("\n").filter((l) => l.trim());

export function MapPanel({ board, onClose, selected }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  const [mode, setMode] = useKept<Mode>("map.mode", "kernel");
  const [by, setBy] = useKept<"formula" | "matrix">("map.by", "formula");
  const [kept, setFormula] = useKept("map.formula", "T(x,y,z) = (x+y, 2z)");
  const [grid, setGrid] = useGrid("map.grid", { cells: [["1", "1", "0"], ["0", "0", "2"]], bar: false } satisfies GridValue);
  const [B, setB] = useKept("map.B", "1, 1, 0\n0, 1, 1\n0, 0, 1");
  const [C, setC] = useKept("map.C", "1, 1\n1, -1");
  const [B2, setB2] = useKept("map.B2", "1, 1\n1, -1");
  const [C2, setC2] = useKept("map.C2", "1, 0\n1, 1");
  const typed = useMemo(() => (selected && attempt(() => readMap(selected)).value ? selected : null), [selected]);
  const [fromBoard, setFromBoard] = useKept<string | null>("map.seen", null);
  const formula = typed && fromBoard !== typed ? `T(${readMap(typed).names.join(",").replace(/_/g, "")}) = (${readMap(typed).parts.join(", ")})` : kept;

  // these two are a section of their own
  const own = mode === "conditions" || mode === "build";
  const { value, error } = useMemo(() => attempt(() => {
    if (own) return null;
    const [b, c] = mode === "change" ? [B2, C2] : [B, C];
    const bases = mode === "kernel" ? [] : [b, c];
    const texts = bases.flatMap((t) => lines(t).flatMap(components));
    const n = mode === "change" ? components(lines(b)[0] ?? "").length : 0;
    const read = mode === "change" ? { s: setting(numbers, texts), A: null }
      : by === "formula" ? mapMatrix(numbers, formula, texts)
      : (() => { const cells = filled(grid); const s = setting(numbers, [...cells.flat(), ...texts]); return { s, A: cells.map((r) => r.map(s.read) as El[]) }; })();
    const { s } = read;
    const A = read.A ?? identity(s.F, n);
    // each basis is read alone, because T can go between spaces of different sizes
    const [vb, vc] = bases.map((t, i) => readVectors(numbers, "tuple", [t], [`הבסיס ${"BC"[i]}`], s).sets[0]);
    if (vb) inBases(s.F, A, vb, vc);
    return { s, A, vb, vc, cores: vb ? [transpose(vb), beside(transpose(vc), multiply(s.F, A, transpose(vb)))] : [A] };
  }), [own, mode, by, formula, grid, B, C, B2, C2, numbers]);
  const { cases, current, chooser } = useCases(value);
  const result = useMemo(() => {
    if (!value || !current) return null;
    return attempt((): { given: string; steps: readonly Step[]; answers: Answer[] } => {
      const { F } = current;
      const at = (M: readonly (readonly El[])[], c: Case = current) => M.map((r) => r.map(c.value) as El[]);
      const A = at(value.A);
      const set = (vs: readonly El[][]) => `\\left(${vs.map((v) => vectorTex(F, v)).join(",\\ ")}\\right)`;
      const map = by === "formula" ? (() => { const { names, parts } = readMap(formula); return `T(${names.join(", ")}) = \\left(${parts.map((_, i) => combination(F, A[i], names)).join(",\\ ")}\\right)`; })() : `[T] = ${matrixTex(F, A)}`;
      if (!value.vb) {
        const w = mapAnswers(F, A);
        const line = (c: Case) => { const rank = rankOf(c.F, at(value.A, c)); return `ממד הגרעין ${A[0].length - rank}, ממד התמונה ${rank}`; };
        return { given: `נתונה ההעתקה $${map}$.`, steps: w.steps, answers: [...caseAnswers(cases, line), ...w.answers] };
      }
      const [b, c] = [at(value.vb), at(value.vc)];
      const bases = `$B = ${set(b)}$ ו-$C = ${set(c)}$`;
      return { given: mode === "change" ? `נתונים הבסיסים ${bases}.` : `נתונה ההעתקה $${map}$, והבסיסים ${bases}.`, ...inBases(F, A, b, c) };
    });
  }, [value, current, cases, mode, by, formula]);
  // the simulation has room only for numbers, and for a matrix up to 3×3
  const drawn = useMemo(() => (numbers === "R" && mode === "kernel" && value && !value.s.letter ? attempt(() => stateOf(typedMatrix(value.A))).value : null), [numbers, mode, value]);
  return (
    <ToolPanel title="העתקות לינאריות" onClose={onClose}>
      <Pick<Mode> label="מה למצוא" value={mode} onChange={setMode} options={[["kernel", "גרעין ותמונה"], ["bases", "מטריצה לפי בסיסים"], ["change", "מטריצת מעבר"], ["conditions", "העתקה לפי תנאים"], ["build", "העתקה לפי גרעין ותמונה"]]} />
      {numbersField}
      {own && <ConditionsSection key={mode} board={board} numbers={numbers} kernel={mode === "build"} />}
      {!own && mode !== "change" && (
        <>
          <Choice label="ההעתקה נתונה לפי" value={by} onChange={setBy} options={[["formula", "נוסחה"], ["matrix", "מטריצה"]]} />
          {by === "formula"
            ? <Field label="ההעתקה" value={formula} onChange={(t) => { setFromBoard(typed); setFormula(t); }} hint="T(x,y,z) = (x+y, 2z)" width="100%" />
            : <MatrixGrid label="המטריצה המייצגת לפי הבסיס הסטנדרטי" value={grid} onChange={setGrid} numbers={numbers} />}
        </>
      )}
      {mode === "bases" && <><Lines label="הבסיס B של התחום, וקטור בכל שורה" value={B} onChange={setB} /><Lines label="הבסיס C של הטווח, וקטור בכל שורה" value={C} onChange={setC} /></>}
      {mode === "change" && <><Lines label="הבסיס B, וקטור בכל שורה" value={B2} onChange={setB2} /><Lines label="הבסיס C, וקטור בכל שורה" value={C2} onChange={setC2} /></>}
      {(error ?? result?.error) && <Problem text={(error ?? result?.error)!} />}
      {chooser}
      {result?.value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(result.value.given)}>הוסף את הנתונים ללוח</button>
          {drawn && <button className="btn small self-start" onClick={() => board.simulation("four-spaces", drawn)}>הוסף הדמיה של ארבעת המרחבים</button>}
          <StepList title="הפתרון בצעדים" steps={result.value.steps} board={board} />
          <AnswerList title="תשובות" answers={current ? conditioned(result.value.answers, current) : result.value.answers} board={board} resetKey={result.value} />
        </>
      )}
    </ToolPanel>
  );
}
