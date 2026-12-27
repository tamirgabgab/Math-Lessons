import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import type { BoardActions } from "../../board/boardActions";
import { draggable } from "../../board/drag";
import { attempt, Check, Choice, Pick, useKept } from "../../draw/ui";
import { MathView } from "../../math/MathView";
import { ParaView } from "../../para/ParaView";
import { answersHidden } from "../../settings";
import { toast } from "../../ui/dialogs";
import type { Step } from "../answers";
import { casesOf, type Case, type Cases, type El, type Numbers, type Setting } from "../cases";
import { PRIMES } from "../field";
import { gridFrom, LIMIT, type GridValue } from "../input";
import type { Matrix } from "../matrix";

export function useNumbers(): [Numbers, ReactNode] {
  const [numbers, setNumbers] = useKept<Numbers>("lin.numbers", "R");
  const kind = numbers[0] as "R" | "C" | "Z";
  return [
    numbers,
    <div className="tool-row" key="numbers">
      <Pick label="מחשבים ב-" value={kind} onChange={(k) => setNumbers(k === "Z" ? "Z5" : k)} options={[["R", "ממשיים (שברים מדויקים)"], ["C", "מרוכבים"], ["Z", "שדה סופי ℤp"]]} />
      {kind === "Z" && <Pick label="p" value={numbers.slice(1)} onChange={(p) => setNumbers(`Z${Number(p)}`)} options={PRIMES.map((p) => [String(p), String(p)] as const)} />}
    </div>,
  ];
}

const clean = (cells: string[][]) => cells.map((r) => r.map((c) => c.trim() || "0"));
export const filled = (v: GridValue): string[][] => clean(v.cells);

/** A matrix to type in. Arrows and Enter move between the cells, and a table can be pasted into it. */
export function MatrixGrid({ label, value, onChange, numbers, square = false, withBar = false }: { label: string; value: GridValue; onChange: (v: GridValue) => void; numbers: Numbers; square?: boolean; withBar?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [rows, columns] = [value.cells.length, value.cells[0].length];
  const resize = (r: number, c: number) => onChange({ ...value, names: c === columns ? value.names : undefined, cells: Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => value.cells[i]?.[j] ?? "0")) });
  const go = (i: number, j: number) => {
    const next = ref.current?.querySelector<HTMLInputElement>(`[data-cell="${i},${j}"]`);
    next?.focus();
    next?.select();
    return !!next;
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>, i: number, j: number) => {
    const { selectionStart: a, selectionEnd: b, value: text } = e.currentTarget;
    const whole = a === 0 && b === text.length;
    const moved =
      e.key === "ArrowUp" ? go(i - 1, j)
      : e.key === "ArrowDown" ? go(i + 1, j)
      : e.key === "Enter" ? go(i, j + 1) || go(i + 1, 0)
      : e.key === "ArrowLeft" && (whole || b === 0) ? go(i, j - 1)
      : e.key === "ArrowRight" && (whole || a === text.length) ? go(i, j + 1)
      : false;
    if (moved || e.key === "Enter") e.preventDefault();
  };
  const onPaste = (e: ClipboardEvent) => {
    const { value: grid, error } = attempt(() => gridFrom(numbers, e.clipboardData.getData("text")));
    if (!grid && !error) return;
    e.preventDefault();
    if (error) return toast(error, "error");
    if (square && grid!.cells.length !== grid!.cells[0].length) return toast("כאן צריך מטריצה ריבועית", "error");
    onChange(grid!);
  };
  const size = (name: string, n: number, max: number, set: (n: number) => void) => (
    <span className="mini-field">
      {name}
      <button type="button" className="icon-btn" disabled={n <= 1} onClick={() => set(n - 1)} aria-label={`${label}: פחות ${name}`}>−</button>
      <bdi>{n}</bdi>
      <button type="button" className="icon-btn" disabled={n >= max} onClick={() => set(n + 1)} aria-label={`${label}: עוד ${name}`}>+</button>
    </span>
  );
  return (
    <div className="tool-section" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="tool-row">
        {square ? size("גודל", rows, 5, (n) => resize(n, n)) : <>{size("שורות", rows, LIMIT.rows, (n) => resize(n, columns))}{size("עמודות", columns, LIMIT.columns, (n) => resize(rows, n))}</>}
      </div>
      <div className="lin-grid" dir="ltr" ref={ref} onPaste={onPaste} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxWidth: columns * 74 }}>
        {value.cells.map((row, i) => row.map((cell, j) => (
          <input
            key={`${i},${j}`}
            data-cell={`${i},${j}`}
            className={withBar && value.bar && j === columns - 1 && j > 0 ? "bar" : undefined}
            aria-label={`${label}, שורה ${i + 1} עמודה ${j + 1}`}
            value={cell}
            spellCheck={false}
            autoComplete="off"
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => onKey(e, i, j)}
            onChange={(e) => onChange({ ...value, cells: value.cells.map((r, a) => (a === i ? r.map((c, b) => (b === j ? e.target.value : c)) : r)) })}
          />
        )))}
      </div>
      {withBar && columns > 1 && <Check label="העמודה האחרונה היא אגף ימין (מערכת משוואות)" value={value.bar} onChange={(bar) => onChange({ ...value, bar, names: undefined })} />}
    </div>
  );
}

/** The grid starts from the equation that was selected when the tool was opened. */
export function useGrid(key: string, example: GridValue, selected?: GridValue | null): [GridValue, (v: GridValue) => void] {
  const [kept, setKept] = useKept(key, example);
  const [value, setValue] = useState(selected ?? kept);
  return [value, (v) => { setValue(v); setKept(v); }];
}

const NO_CASES: Cases = { list: [], outside: [] };
/** The cases of the parameter, and a choice of the one to go on with. The special values are an answer, so they are covered too. */
export function useCases(data: { s: Setting; cores: Matrix<El>[] } | null): { cases: Cases; current: Case | null; chooser: ReactNode } {
  const cases = useMemo(() => (data ? casesOf(data.s, data.cores) : NO_CASES), [data]);
  const [id, setId] = useState("general");
  const [open, setOpen] = useState(!answersHidden());
  const current = cases.list.find((c) => c.id === id) ?? cases.list[0] ?? null;
  const letter = data?.s.letter;
  const chooser = !letter ? null : !open ? (
    <button type="button" className="answer-hidden" onClick={() => setOpen(true)}>הצג את הערכים המיוחדים של <bdi dir="ltr">{letter}</bdi></button>
  ) : cases.list.length > 1 ? (
    <Choice label="עם איזה מקרה ממשיכים" value={current!.id} onChange={setId} options={cases.list.map((c) => [c.id, c.general ? "המקרה הכללי" : <MathView key={c.id} latex={c.label} fontSize={14} />])} />
  ) : (
    <p className="tool-hint">אין ערך מיוחד: כל הערכים של <bdi dir="ltr">{letter}</bdi> מתנהגים אותו דבר.</p>
  );
  return { cases, current, chooser };
}

export const addStep = (board: BoardActions, step: Step) => (step.latex ? board.equation(step.latex, 24) : step.text && board.paragraph(step.text));
const frame = () => new Promise((done) => setTimeout(done, 60));
/** One after the other, so that each finds its place under the previous one. */
export async function addSteps(board: BoardActions, steps: readonly Step[], why = false) {
  for (const s of steps) {
    if (why && s.why) board.paragraph(`${s.why}: ${s.latex ? `$\\displaystyle ${s.latex}$` : (s.text ?? "")}`);
    else addStep(board, s);
    await frame();
  }
}

/** A solution that is added to the board a step at a time. The steps to come are covered. */
export function StepList({ title, steps, board, explained = false }: { title: string; steps: readonly Step[]; board: BoardActions; explained?: boolean }) {
  const [done, setDone] = useState(0);
  const [seen, setSeen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useKept("steps.why", explained);
  useEffect(() => {
    setDone(0);
    setSeen(answersHidden() ? 0 : steps.length);
  }, [steps]);
  const add = async (to: number) => {
    setBusy(true);
    await addSteps(board, steps.slice(done, to), why);
    setBusy(false);
    setDone(to);
    setSeen(Math.max(seen, to));
  };
  /** A step that was dragged to the board. When it was the next one, the button goes on after it. */
  const drop = (i: number) => {
    void addSteps(board, [steps[i]], why);
    if (i === done) setDone(i + 1);
  };
  const left = steps.length - done;
  return (
    <section className="tool-section" aria-label={title}>
      <header className="tool-section-head">
        <h3>{title}</h3>
        <span className="muted small">{done ? `נוספו ${done} מתוך ${steps.length}` : steps.length === 1 ? "צעד אחד" : `${steps.length} צעדים`}</span>
      </header>
      <div className="tool-row">
        <button className="btn small primary" disabled={!left || busy} onClick={() => void add(done + 1)}>הוסף את הצעד הבא</button>
        <button className="btn small" disabled={!left || busy} onClick={() => void add(steps.length)}>הוסף הכול</button>
        {done > 0 && <button className="btn small" disabled={busy} onClick={() => setDone(0)}>התחל מחדש</button>}
        {left > 0 && <button className="btn small" onClick={() => setSeen(seen >= steps.length ? done : steps.length)}>{seen >= steps.length && seen > done ? "הסתר" : "הצג כאן"}</button>}
      </div>
      {steps.some((s) => s.why) && <Check label="להוסיף ללוח גם את ההסבר של כל צעד" value={why} onChange={setWhy} />}
      {seen > 0 && (
        <ol className="lin-steps">
          {steps.slice(0, seen).map((s, i) => (
            <li key={i} className={i < done ? "done" : undefined} {...draggable(() => drop(i))}>
              {s.why && <p className="tool-hint"><ParaView source={s.why} fontSize={13} /></p>}
              {s.latex ? <div className="lin-formula" dir="ltr"><MathView latex={s.latex} fontSize={15} /></div> : <ParaView source={s.text ?? ""} fontSize={14} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
