import { useEffect, useMemo, useRef, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { MathView } from "../../math/MathView";
import { ParaView } from "../../para/ParaView";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { caseAnswers, conditioned, reductionSteps, systemAnswers, systemCase } from "../answers";
import { setting, type El } from "../cases";
import { gridFrom, LIMIT, systemGrid, systemTex, type GridValue } from "../input";
import { applyOp, matrixTex, nextStep, readOp, VARIABLES, type Goal, type Reduction } from "../matrix";
import { gridsIn, readValue } from "../read";
import { addSteps, filled, MatrixGrid, useCases, useGrid, useNumbers } from "./parts";

const EXAMPLES: [string, GridValue][] = [
  ["פתרון יחיד", { cells: [["1", "2", "1", "4"], ["2", "5", "4", "11"], ["1", "1", "0", "2"]], bar: true }],
  ["אינסוף פתרונות", { cells: [["1", "2", "-1", "3"], ["2", "4", "1", "9"], ["3", "6", "0", "12"]], bar: true }],
  ["אין פתרון", { cells: [["1", "1", "1", "2"], ["1", "2", "3", "5"], ["2", "3", "4", "8"]], bar: true }],
  ["עם פרמטר a", { cells: [["a", "1", "1", "1"], ["1", "a", "1", "1"], ["1", "1", "a", "1"]], bar: true }],
];

export function RowReducePanel({ board, onClose, selected }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  const fromBoard = useRef<GridValue | null | undefined>(undefined);
  if (fromBoard.current === undefined) fromBoard.current = selected ? attempt(() => gridFrom(numbers, selected)).value : null;
  const [grid, setGrid] = useGrid("lin.row", EXAMPLES[0][1], fromBoard.current);
  const [goal, setGoal] = useKept<Goal>("lin.goal", "canonical");
  const [equations, setEquations] = useState("");
  const [equationsError, setEquationsError] = useState<string | null>(null);

  const { value, error } = useMemo(() => attempt(() => {
    const cells = filled(grid);
    const s = setting(numbers, cells.flat());
    const M: El[][] = cells.map((r) => r.map(s.read));
    const bar = grid.bar && cells[0].length > 1;
    const n = cells[0].length - (bar ? 1 : 0);
    // a parameter can't have the name of an unknown
    const names = grid.names ?? (s.letter && VARIABLES(n).includes(s.letter) ? VARIABLES(5).concat("x_{6}", "x_{7}").slice(0, n) : VARIABLES(n));
    return { s, M, bar, n, names, cores: bar ? [M, M.map((r) => r.slice(0, n))] : [M] };
  }), [grid, numbers]);
  const { cases, current, chooser } = useCases(value);
  const start = useMemo(() => (value && current ? attempt(() => value.M.map((r) => r.map(current.value))).value : null), [value, current]);

  const [history, setHistory] = useState<Reduction<El>[]>([]);
  const [text, setText] = useState("");
  const [opError, setOpError] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Is the matrix that we start from already on the board? */
  const written = useRef(!!selected && gridsIn(selected).length > 0);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) written.current = false;
    first.current = false;
    setHistory([]);
    setHint(false);
    setOpError(null);
  }, [start]);

  const F = current?.F;
  const now = history[history.length - 1]?.matrix ?? start;
  const bars = value?.bar ? [value.n] : [];
  const next = useMemo(() => (F && now && value ? attempt(() => nextStep(F, now, goal, value.n)) : null), [F, now, goal, value]);
  const over = next?.error === null && next.value === null;
  // the last operation is allowed to finish even if the matrix has the form that was asked for
  const startStep = () => (written.current || !F || !start ? [] : [{ latex: `${matrixTex(F, start, bars, "()", true)}` }]);

  const run = async (steps: Reduction<El>[]) => {
    if (!F || !steps.length) return;
    const lines = [...startStep(), ...reductionSteps(F, steps, bars)];
    written.current = true;
    setHistory([...history, ...steps]);
    setHint(false);
    setOpError(null);
    setText("");
    setBusy(true);
    await addSteps(board, lines);
    setBusy(false);
  };
  const doOp = () => {
    if (!F || !now || !value || !current) return;
    const { value: op, error: problem } = attempt(() => readOp(F, text, now.length, (t) => current.value(readValue(value.s.F, t, value.s.letters))));
    if (!op) return setOpError(problem);
    void run([{ ops: [op], matrix: applyOp(F, now, op), why: "" }]);
  };
  const finish = () => {
    if (!F || !now || !value) return;
    const steps: Reduction<El>[] = [];
    for (let M = now; steps.length < 60; ) {
      const s = nextStep(F, M, goal, value.n);
      if (!s) break;
      steps.push(s);
      M = s.matrix;
    }
    void run(steps);
  };
  const convert = () => {
    const { value: g, error: problem } = attempt(() => systemGrid(numbers, equations));
    setEquationsError(problem);
    if (g) setGrid(g);
  };
  const answers = useMemo(() => {
    if (!value || !current || !start) return null;
    return attempt(() => [
      ...caseAnswers(cases, (c) => systemCase(c, value.M, value.bar, value.names), value.bar ? "כמה פתרונות יש לכל ערך" : "הדרגה לכל ערך"),
      ...conditioned(systemAnswers(current.F, start, value.bar, value.names, value.s.letter), current),
    ]);
  }, [value, current, start, cases]);

  return (
    <ToolPanel title="דירוג מטריצות ומערכות" onClose={onClose}>
      {numbersField}
      <MatrixGrid label="המטריצה" value={grid} onChange={setGrid} numbers={numbers} withBar />
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {EXAMPLES.map(([name, g]) => <button key={name} type="button" className="chip-btn" onClick={() => setGrid(g)}>{name}</button>)}
      </div>
      <details className="tool-details">
        <summary>להתחיל ממשוואות</summary>
        <div className="tool-form">
          <label className="tool-field">
            <span>משוואה בכל שורה</span>
            <textarea className="lin-text" dir="ltr" rows={3} value={equations} placeholder={"x + 2y - z = 3\n2x + ay = 1"} spellCheck={false} onChange={(e) => setEquations(e.target.value)} />
          </label>
          {equationsError && <Problem text={equationsError} />}
          <button className="btn small" onClick={convert}>העבר למטריצה</button>
        </div>
      </details>
      <p className="tool-hint">אפשר להכניס מספרים, שברים כמו <bdi dir="ltr">3/4</bdi> ופרמטר אחד כמו <bdi dir="ltr">a+1</bdi>. אפשר גם להדביק מטריצה, עד {LIMIT.rows}×{LIMIT.columns}.</p>
      {error && <Problem text={error} />}
      {value && F && start && now && (
        <>
          <div className="tool-row">
            <button className="btn small" onClick={() => { board.equation(matrixTex(F, start, bars, "()", true), 24); written.current = true; }}>הוסף את המטריצה</button>
            {value.n <= 7 && <button className="btn small" onClick={() => board.equation(systemTex(F, value.bar ? start : start.map((r) => [...r]), value.names), 24)}>הוסף כמערכת משוואות</button>}
          </div>
          {chooser}
          <Choice label="עד איזו צורה מדרגים" value={goal} onChange={setGoal} options={[["echelon", "מדורגת"], ["canonical", "קנונית"]]} />
          <section className="tool-section">
            <header className="tool-section-head">
              <h3>הדירוג</h3>
              <span className="muted small">{history.length ? (history.length === 1 ? "צעד אחד" : `${history.length} צעדים`) : "עוד לא התחיל"}</span>
            </header>
            <div className="lin-formula" dir="ltr"><MathView latex={matrixTex(F, now, bars, "()", true)} fontSize={18} /></div>
            <form className="tool-row" onSubmit={(e) => { e.preventDefault(); doOp(); }}>
              <Field label="הפעולה הבאה" value={text} onChange={(t) => { setText(t); setOpError(null); }} hint="R2-3R1" width={190} />
              <button className="btn small primary lin-do" disabled={busy || !text.trim()}>בצע והוסף ללוח</button>
            </form>
            <p className="tool-hint">אפשר גם <bdi dir="ltr">{"R1<->R3"}</bdi>, <bdi dir="ltr">R2/5</bdi> או <bdi dir="ltr">2R3-R1</bdi>.</p>
            {opError && <Problem text={opError} />}
            {next?.error && <Problem text={next.error} />}
            <div className="tool-row">
              <button className="btn small" disabled={over || !next?.value} onClick={() => setHint(!hint)}>רמז</button>
              <button className="btn small" disabled={busy || !next?.value} onClick={() => next?.value && void run([next.value])}>הוסף את הצעד הבא</button>
              <button className="btn small" disabled={busy || !next?.value} onClick={finish}>הוסף הכול</button>
              <button className="btn small" disabled={busy || !history.length} onClick={() => setHistory(history.slice(0, -1))} title="מחזיר את הכלי צעד אחורה. מה שכבר בלוח נשאר">צעד אחורה</button>
            </div>
            {hint && next?.value && <p className="tool-hint"><ParaView source={next.value.why} fontSize={13} /></p>}
            {over && <p className="tool-hint">{goal === "canonical" ? "המטריצה בצורה קנונית." : "המטריצה בצורה מדורגת."}</p>}
          </section>
          {answers?.error && <Problem text={answers.error} />}
          {answers?.value && <AnswerList title="תשובות" answers={answers.value} board={board} resetKey={start} />}
        </>
      )}
    </ToolPanel>
  );
}
