import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Check, Field, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { count, showCount, type CountMode } from "../counting";

const MODES = [["choose", "בחירה של k מתוך n"], ["arrange", "סידור של n שונים בשורה"], ["identical", "סידור עם איברים זהים"], ["circle", "סידור במעגל"], ["boxes", "כדורים זהים בתאים"]] as const;

export function CountingPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<CountMode>("count.mode", "choose");
  const [n, setN] = useKept("count.n", "8");
  const [k, setK] = useKept("count.k", "3");
  const [order, setOrder] = useKept("count.order", false);
  const [repeats, setRepeats] = useKept("count.repeats", false);
  const [filled, setFilled] = useKept("count.filled", false);
  const [groups, setGroups] = useKept("count.groups", "3, 2, 1");
  const uses = { n: mode !== "identical", k: mode === "choose" || mode === "boxes" };
  const { value, error } = useMemo(() => attempt(() => count({
    mode, order, repeats, filled,
    n: uses.n ? need(n, "n") : 0,
    k: uses.k ? need(k, "k") : 0,
    groups: mode === "identical" ? groups.split(/[\s,]+/).filter(Boolean).map((g) => need(g, "הקבוצות")) : [],
  })), [mode, n, k, order, repeats, filled, groups]);
  const answers = useMemo(() => {
    if (!value) return [];
    const exact = value.value.toString().length <= 24;
    return [
      { id: "n", title: "מספר האפשרויות", answer: value.formula === value.value.toString() ? `$${value.formula}$` : `$${value.formula}${exact ? "=" : "\\approx"}${showCount(value.value)}$` },
      { id: "why", title: "למה הנוסחה הזאת", answer: value.why },
    ];
  }, [value]);
  return (
    <ToolPanel title="מחשבון ספירה" onClose={onClose}>
      <Pick label="מה סופרים" value={mode} onChange={setMode} options={MODES} />
      <div className="tool-row">
        {uses.n && <Field label={mode === "boxes" ? "מספר התאים n" : "מספר האיברים n"} value={n} onChange={setN} width={150} />}
        {uses.k && <Field label={mode === "boxes" ? "מספר הכדורים k" : "כמה בוחרים k"} value={k} onChange={setK} width={150} />}
        {mode === "identical" && <Field label="גודל כל קבוצה של איברים זהים" value={groups} onChange={setGroups} hint="3, 2, 1" width={260} />}
      </div>
      {mode === "choose" && (
        <div className="tool-row">
          <Check label="הסדר חשוב" value={order} onChange={setOrder} />
          <Check label="מותר לבחור שוב את אותו איבר" value={repeats} onChange={setRepeats} />
        </div>
      )}
      {mode === "boxes" && <Check label="בכל תא לפחות כדור אחד" value={filled} onChange={setFilled} />}
      {mode === "choose" && <p className="tool-hint">כדי לבדוק אם הסדר חשוב: מחליפים בין שני איברים שנבחרו. אם זו תוצאה אחרת, הסדר חשוב.</p>}
      {mode === "identical" && <p className="tool-hint">איבר שמופיע פעם אחת הוא קבוצה בגודל 1. למשל במילה "בננה": 2, 1, 1.</p>}
      {error && <Problem text={error} />}
      {value && <AnswerList title="תשובות" answers={answers} board={board} resetKey={value} />}
    </ToolPanel>
  );
}
