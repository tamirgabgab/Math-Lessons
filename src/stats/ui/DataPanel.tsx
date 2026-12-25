import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { need } from "../../draw/nice";
import { Area, attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import type { Skeleton } from "../../probability/shapes";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { anovaAnswers } from "../anova";
import { descriptiveAnswers, histogram } from "../descriptive";
import { regressionAnswers, scatter } from "../regression";
import { readList, readTable } from "../write";
import { PictureSection } from "./PictureSection";

type Mode = "measures" | "regression" | "anova";
const START: Record<Mode, string> = {
  measures: "4 7 5 8 6 6 9 3 12 7",
  regression: "1 2\n2 3\n3 5\n4 6",
  anova: "6 8 13\n8 12 9\n4 9 11\n5 11 8\n3 6 7",
};

export function DataPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<Mode>("data.mode", "measures");
  const [raw, setRaw] = useKept("data.raw", START);
  const [bins, setBins] = useKept("data.bins", "5");
  const [swap, setSwap] = useKept("data.swap", false);
  const [at, setAt] = useKept("data.at", "");
  const [rows, setRows] = useKept("data.rows", false);
  const [alpha, setAlpha] = useKept("data.alpha", "0.05");
  const text = raw[mode];
  const { value, error } = useMemo(() => attempt((): { answers: Answer[]; picture: Skeleton[]; count: string } => {
    if (mode === "measures") {
      const xs = readList(text);
      return { answers: descriptiveAnswers(xs), picture: histogram(xs, Math.min(20, Math.max(2, Math.round(need(bins, "מספר המחלקות"))))), count: `נקראו ${xs.length} תצפיות` };
    }
    const { groups } = readTable(text, mode === "anova" && rows ? "rows" : "columns");
    if (mode === "anova") return { ...anovaAnswers(groups, need(alpha, "α")), count: `נקראו ${groups.length} קבוצות: ${groups.map((g) => g.length).join(", ")} תצפיות` };
    if (groups.length !== 2) throw new Error(`נקראו ${groups.length} עמודות. לרגרסיה צריך שתיים: x ו-y`);
    const [xs, ys] = swap ? [groups[1], groups[0]] : groups;
    return { answers: regressionAnswers(xs, ys, need(alpha, "α"), at.trim() ? need(at, "x לניבוי") : null), picture: scatter(xs, ys), count: `נקראו ${xs.length} נקודות` };
  }), [mode, text, bins, swap, at, rows, alpha]);
  return (
    <ToolPanel title="ניתוח נתונים" onClose={onClose}>
      <Choice label="מה עושים" value={mode} onChange={setMode} options={[["measures", "מדדים והיסטוגרמה"], ["regression", "רגרסיה"], ["anova", "ניתוח שונות"]]} />
      <Area label={mode === "measures" ? "התצפיות. אפשר להדביק מאקסל" : mode === "regression" ? "שתי עמודות: x ואז y. אפשר להדביק מאקסל" : rows ? "כל קבוצה בשורה" : "כל קבוצה בעמודה. אפשר להדביק מאקסל"} value={text} onChange={(v) => setRaw({ ...raw, [mode]: v })} rows={mode === "measures" ? 3 : 6} />
      {mode === "measures" && <Field label="מספר המחלקות בהיסטוגרמה, בערך" value={bins} onChange={setBins} width={210} />}
      {mode === "regression" && <Check label="העמודה הראשונה היא y" value={swap} onChange={setSwap} />}
      {mode === "anova" && <Check label="כל שורה היא קבוצה" value={rows} onChange={setRows} />}
      {mode !== "measures" && (
        <div className="tool-row">
          <Pick label="רמת מובהקות α" value={alpha} onChange={setAlpha} options={["0.1", "0.05", "0.01"].map((a) => [a, a] as const)} />
          {mode === "regression" && <Field label="ניבוי עבור x (לא חובה)" value={at} onChange={setAt} width={160} />}
        </div>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <p className="tool-hint">{value.count}.</p>
          {mode !== "anova" && (
            <section className="tool-section">
              <h3>{mode === "measures" ? "היסטוגרמה" : "הנקודות והישר"}</h3>
              <Preview skeletons={value.picture} />
              <div className="tool-row"><button className="btn small" onClick={() => board.diagram(value.picture)}>הוסף ציור</button></div>
            </section>
          )}
          <AnswerList title="הפתרון" answers={value.answers} board={board} resetKey={value} />
          {mode === "anova" && <PictureSection title="אזור הדחייה והסטטיסטי" hint="באדום אזור הדחייה והערך הקריטי, בכחול הסטטיסטי." resetKey={value} skeletons={value.picture} add={() => board.diagram(value.picture)} />}
        </>
      )}
    </ToolPanel>
  );
}
