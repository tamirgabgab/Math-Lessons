import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { writer, type Told } from "../../stats/conditioning";
import { Examples } from "../../steps/ui/Solution";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { count, counting, duration, given, merging, rate, splitting, twoSegments, waiting, type How } from "../process";

type Kind = "count" | "wait" | "two" | "split" | "merge" | "given";
const START = { l: "3", l2: "2", t: "2", k: "4", n: "3", passed: "1", from1: "0", to1: "2", k1: "3", from2: "1", to2: "4", k2: "5", p: "1/3", total: "6", s: "1" };
type Key = keyof typeof START;
const LABEL: Record<Key, string> = {
  l: "הקצב λ", l2: "הקצב השני λ₂", t: "הזמן t", k: "כמה הגעות", n: "ההגעה ה-n", passed: "כמה כבר חיכינו (רשות)",
  from1: "קטע 1: מ-", to1: "עד", k1: "כמה בקטע 1", from2: "קטע 2: מ-", to2: "עד", k2: "כמה בקטע 2",
  p: "ההסתברות לסוג א", total: "כמה הגעות עד t", s: "עד זמן s",
};
const FIELDS: Record<Kind, Key[][]> = {
  count: [["l", "t"], ["k"]],
  wait: [["l", "n", "t"], ["passed"]],
  two: [["l"], ["from1", "to1", "k1"], ["from2", "to2", "k2"]],
  split: [["l", "p", "t"], ["k1", "k2"]],
  merge: [["l", "l2", "t"], ["k"]],
  given: [["l", "t", "total"], ["s", "k"]],
};
/** Ready stories, with the numbers of each. */
const EXAMPLES: Record<Kind, readonly (readonly [string, How, Partial<typeof START>])[]> = {
  count: [["לקוחות בתור", "ge", { l: "3", t: "2", k: "4" }], ["תקלות בחודש", "eq", { l: "0.5", t: "4", k: "0" }]],
  wait: [["האוטובוס הבא", "eq", { l: "4", n: "1", t: "1/2", passed: "1/4" }], ["השיחה השלישית", "eq", { l: "2", n: "3", t: "1", passed: "" }]],
  two: [["קטעים זרים", "eq", { l: "2", from1: "0", to1: "1", k1: "1", from2: "1", to2: "3", k2: "2" }], ["עם חלק משותף", "eq", { l: "1", from1: "0", to1: "2", k1: "1", from2: "1", to2: "4", k2: "2" }]],
  split: [["לקוחות שקונים", "eq", { l: "6", p: "1/3", t: "1", k1: "2", k2: "3" }]],
  merge: [["שתי כניסות", "ge", { l: "2", l2: "3", t: "1", k: "4" }]],
  given: [["מתי הגיעו", "eq", { l: "3", t: "10", total: "5", s: "4", k: "2" }]],
};

export function PoissonPanel({ board, onClose }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("pp.kind", "count");
  const [how, setHow] = useKept<How>("pp.how", "ge");
  const [kept, setValues] = useKept<typeof START>("pp.values", START);
  const v = { ...START, ...kept };
  const label = (key: Key) => (kind === "split" && key === "k1" ? "כמה מסוג א" : kind === "split" && key === "k2" ? "כמה מסוג ב" : kind === "merge" && key === "l" ? "הקצב הראשון λ₁" : LABEL[key]);
  const { value, error } = useMemo(() => attempt((): Told => {
    const used = FIELDS[kind].flat();
    const w = writer(!used.some((k) => v[k].includes(".")));
    const num = (k: Key) => need(v[k], label(k));
    const whole = (k: Key, least = 0) => count(num(k), label(k), least);
    const l = rate(num("l"));
    if (kind === "two") return twoSegments(l, { from: num("from1"), to: num("to1"), k: whole("k1") }, { from: num("from2"), to: num("to2"), k: whole("k2") }, w);
    const t = duration(num("t"), label("t"));
    if (kind === "count") return counting(l, t, how, whole("k"), w);
    if (kind === "wait") return waiting(l, whole("n", 1), t, v.passed.trim() ? num("passed") : 0, w);
    if (kind === "split") return splitting(l, num("p"), t, whole("k1"), whole("k2"), w);
    if (kind === "merge") return merging(l, rate(num("l2"), "λ₂"), t, how, whole("k"), w);
    return given(l, t, whole("total", 1), duration(num("s"), label("s")), how, whole("k"), w);
  }), [kind, how, kept]);
  return (
    <ToolPanel title="תהליך פואסון" onClose={onClose} footer={<button className="btn" onClick={() => board.simulation("arrivals", { mode: kind === "split" || kind === "merge" ? "split" : kind === "given" ? "given" : "window" })}>הוסף הדמיה</button>}>
      <Pick<Kind> label="השאלה" value={kind} onChange={setKind} options={[["count", "ספירה: כמה הגעות בקטע זמן"], ["wait", "זמן המתנה עד ההגעה ה-n"], ["two", "שני קטעי זמן"], ["split", "פיצול: כל הגעה מסוג א או ב"], ["merge", "מיזוג: שני תהליכים יחד"], ["given", "ידוע כמה הגיעו"]]} />
      <Examples list={EXAMPLES[kind]} use={(h, values) => { setHow(h); setValues({ ...v, ...values }); }} />
      {FIELDS[kind].map((row) => (
        <div className="tool-row" key={row.join()}>
          {row.includes("k") && <Pick<How> label="השאלה על המספר" value={how} onChange={setHow} options={[["eq", "בדיוק"], ["ge", "לפחות"], ["le", "לכל היותר"]]} />}
          {row.map((key) => <Field key={key} label={label(key)} value={v[key]} onChange={(x) => setValues({ ...v, [key]: x })} width={row.length > 2 ? 104 : 150} />)}
        </div>
      ))}
      <p className="tool-hint">הקצב הוא מספר ההגעות הממוצע ליחידת זמן, והזמן באותה יחידה: 6 בשעה במשך 20 דקות זה λ=6 ו-t=1/3.</p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(value.told)}>הוסף את הנתונים ללוח</button>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
