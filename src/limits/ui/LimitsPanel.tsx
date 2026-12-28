import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Preview, PreviewDrag, Problem, useKept } from "../../draw/ui";
import { dice } from "../../exercises/similar/make";
import { answersHidden } from "../../settings";
import { ToolPanel } from "../../ui/ToolPanel";
import { drawGraph, limitFigure } from "../figure";
import { FEATURES, randomGraph, type Feature, type LimitGraph } from "../graph";

const all = Object.keys(FEATURES) as Feature[];
const make = (wanted: readonly Feature[], count: string) => randomGraph(dice(Math.random), wanted, Number(count));

export function LimitsPanel({ board, onClose, editing }: ToolProps) {
  const [wanted, setWanted] = useKept<Feature[]>("limits.wanted", all.filter((f) => f !== "smooth"));
  const [count, setCount] = useKept("limits.count", "3");
  const first = useMemo(() => make(wanted, count), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [graph, setGraph] = useKept<LimitGraph>("limits.graph", first);
  const graphOnly = useMemo(() => drawGraph(graph), [graph]);
  const add = () => board.diagram(limitFigure(graph, answersHidden()));
  const change = (next: Feature[], n = count) => {
    setWanted(next);
    setCount(n);
    const made = attempt(() => make(next, n)).value;
    if (made) setGraph(made);
  };
  return (
    <ToolPanel title="קריאת גבולות מגרף" onClose={onClose} footer={<><button className="btn primary" onClick={add}>{editing ? "עדכן בלוח" : "הוסף ללוח"}</button><button className="btn" disabled={!wanted.length} onClick={() => change(wanted)}>גרף חדש</button></>}>
      <PreviewDrag.Provider value={editing ? null : add}><Preview skeletons={graphOnly} /></PreviewDrag.Provider>
      <div className="tool-section" role="group" aria-label="מה יהיה בגרף">
        <h3>מה יהיה בגרף</h3>
        {all.map((f) => <Check key={f} label={FEATURES[f]} value={wanted.includes(f)} onChange={(on) => change(all.filter((k) => (k === f ? on : wanted.includes(k))))} />)}
      </div>
      {!wanted.length && <Problem text="צריך לבחור לפחות סוג אחד של נקודה" />}
      <Choice label="כמה נקודות" value={count} onChange={(n) => change(wanted, n)} options={["1", "2", "3", "4"].map((n) => [n, n] as const)} />
      {wanted.length > Number(count) && <p className="tool-hint">בגרף יש {wanted.length} נקודות, אחת מכל סוג שנבחר.</p>}
      <p className="tool-hint">בלוח נוספת ליד הגרף טבלה: גבול משמאל ומימין, ערך הפונקציה, הגבול, רציפות וסוג האי־רציפות, וגם הגבולות באינסוף. כל תא נחשף בלחיצה.</p>
    </ToolPanel>
  );
}
