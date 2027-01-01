import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import type { GraphSeed } from "../../graph/seed";
import { GraphButton } from "../../graph/GraphButton";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import type { Worked } from "../answers";
import { Q, toNumber, type Rat } from "../field";
import { components, type GridValue } from "../input";
import { gridsIn, readValue } from "../read";
import { fit, leastSquares, lowRank, MODELS, pseudoInverse, svd, type Model } from "../svd";
import { filled, MatrixGrid, StepList, useGrid } from "./parts";

type Mode = "fit" | "least" | "svd" | "low" | "pseudo";
const MATRICES: Record<Exclude<Mode, "fit">, string[][]> = {
  least: [["1", "0"], ["1", "1"], ["1", "2"]],
  svd: [["3", "0"], ["4", "5"]],
  low: [["3", "0"], ["4", "5"]],
  pseudo: [["1", "2"], ["2", "4"]],
};
/** Always the same one: with a new one in every drawing the solution would be a new one too, and close. */
const NONE = [["1"]];
const plain = (cells: string[][]): GridValue => ({ cells, bar: false });
const real = (text: string) => readValue(Q, text) as Rat;
const POINTS: Record<Model, string> = { line: "0, 6\n1, 0\n2, 0", through: "1, 1\n2, 3\n3, 4", parabola: "0, 1\n1, 2\n2, 2\n3, 5", plane: "0, 0, 1\n1, 0, 2\n0, 1, 3\n1, 1, 5" };

export function SvdPanel({ board, onClose, selected }: ToolProps) {
  const [found] = useState(() => (selected ? gridsIn(selected)[0] : undefined));
  const [kept, setKept] = useKept<Mode>("svd.mode", "svd");
  const [override, setOverride] = useState<Mode | null>(found && kept === "fit" ? "svd" : null);
  const mode = override ?? kept;
  const [own, setOwn] = useKept("svd.matrices", MATRICES);
  const [grid, setGrid] = useGrid("svd.grid", plain([["1"]]), found ? plain(found.cells) : null);
  const [b, setB] = useKept("svd.b", "6, 0, 0");
  const [other, setOther] = useKept("svd.other", "");
  const [rank, setRank] = useKept("svd.rank", "1");
  const [model, setModel] = useKept<Model>("svd.model", "line");
  const [points, setPoints] = useKept("svd.points", POINTS);
  const A = found ? grid : plain(mode === "fit" ? NONE : own[mode]);
  const change = (v: GridValue) => (found ? setGrid(v) : mode !== "fit" && setOwn({ ...own, [mode]: v.cells }));
  const text = points[model];
  const { value, error } = useMemo(() => attempt((): Worked & { seed?: GraphSeed; circle?: Record<string, number> } => {
    if (mode === "fit") {
      const list = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => components(l).map(real));
      if (list.length > 10) throw new Error("אפשר להכניס עד 10 נקודות");
      const w = fit(model, list);
      const seed: GraphSeed | undefined = model === "plane" ? undefined : { expressions: [{ latex: w.curve, color: "#1971c2" }, ...list.map(([x, y]) => ({ latex: `\\left(${Q.tex(x)}, ${Q.tex(y)}\\right)`, color: "#e03131" }))] };
      return { ...w, seed };
    }
    const M = filled(A).map((r) => r.map(real));
    if (M.length > 5 || M[0].length > 5) throw new Error("הכלי מתאים למטריצות עד 5×5");
    if (mode === "least") return leastSquares(M, components(b).map(real));
    if (mode === "low") return lowRank(M, Number(rank));
    if (mode === "pseudo") return pseudoInverse(M, other.trim() ? components(other).map(real) : null);
    return { ...svd(M), circle: M.length === 2 && M[0].length === 2 ? Object.fromEntries(M.flat().map((x, i) => ["abcd"[i], toNumber(x)])) : undefined };
  }), [mode, A.cells, b, other, rank, model, text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ToolPanel title="ריבועים פחותים ו-SVD" onClose={onClose}>
      <Pick<Mode> label="השאלה" value={mode} onChange={(m) => { setOverride(null); setKept(m); }} options={[["svd", "פירוק SVD"], ["low", "קירוב מדרגה נמוכה"], ["pseudo", "פסאודו-הופכית"], ["least", "ריבועים פחותים: Ax ≈ b"], ["fit", "התאמת ישר, פרבולה או מישור לנקודות"]]} />
      {mode === "fit" ? (
        <>
          <Pick<Model> label="המודל" value={model} onChange={setModel} options={(Object.keys(MODELS) as Model[]).map((m) => [m, MODELS[m].title] as [Model, string])} />
          <label className="tool-field"><span>הנקודות, אחת בכל שורה</span><textarea dir="ltr" rows={5} value={text} onChange={(e) => setPoints({ ...points, [model]: e.target.value })} spellCheck={false} /></label>
        </>
      ) : <MatrixGrid label="המטריצה A" value={A} onChange={change} numbers="R" />}
      {mode === "least" && <Field label="הווקטור b" value={b} onChange={setB} hint="6, 0, 0" width={200} />}
      {mode === "low" && <Field label="הדרגה של הקירוב" value={rank} onChange={setRank} width={150} />}
      {mode === "pseudo" && <Field label="וקטור b (אפשר להשאיר ריק)" value={other} onChange={setOther} width={220} />}
      {error && <Problem text={error} />}
      {value && (
        <>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
          {value.seed && <GraphButton board={board} seed={value.seed} slot="fit">הוסף גרף עם הנקודות</GraphButton>}
          {value.circle && <button className="btn small self-start" onClick={() => board.simulation("ellipse", { ...value.circle, t: 0 })}>הוסף הדמיה: מעיגול לאליפסה</button>}
        </>
      )}
    </ToolPanel>
  );
}
