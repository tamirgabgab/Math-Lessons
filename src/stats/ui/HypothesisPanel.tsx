import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { Area, attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { fitTest, independenceTest, meanTest, proportionsTest, proportionTest, type Side } from "../hypothesis";
import { readList, readTable } from "../write";
import { PictureSection } from "./PictureSection";
import { useMeans } from "./samples";

type Test = "one" | "two" | "paired" | "share" | "shares" | "fit" | "independence";
const SYMBOL: Record<Test, string> = { one: "μ", two: "μ₁−μ₂", paired: "μd", share: "p", shares: "p₁−p₂", fit: "", independence: "" };

export function HypothesisPanel({ board, onClose }: ToolProps) {
  const [test, setTest] = useKept<Test>("test.kind", "one");
  const [side, setSide] = useKept<Side>("test.side", "two");
  const [alpha, setAlpha] = useKept("test.alpha", "0.05");
  const [values, setValues] = useKept<Record<"one" | "two" | "paired" | "share", string>>("test.values", { one: "50", two: "0", paired: "0", share: "0.5" });
  const [truth, setTruth] = useKept("test.truth", "");
  const [k, setK] = useKept("share.k", "60");
  const [n, setN] = useKept("share.n", "100");
  const [both, setBoth] = useKept("shares.both", ["45", "100", "30", "90"]);
  const [observed, setObserved] = useKept("fit.observed", "22 17 20 26 22 13");
  const [ratios, setRatios] = useKept("fit.ratios", "1 1 1 1 1 1");
  const [estimated, setEstimated] = useKept("fit.estimated", "0");
  const [table, setTable] = useKept("independence.table", "20 30 10\n30 20 40");
  const means = useMeans(test === "two" || test === "paired" ? test : "one");
  const symbol = SYMBOL[test];
  const { value, error } = useMemo(() => attempt(() => {
    const a = need(alpha, "α");
    if (test === "fit") return fitTest(readList(observed, "השכיחויות שנצפו"), readList(ratios, "ההסתברויות"), need(estimated, "הפרמטרים שנאמדו"), a);
    if (test === "independence") return independenceTest(readTable(table, "rows").groups, a);
    if (test === "shares") {
      const [k1, n1, k2, n2] = both.map((x, i) => need(x, ["ההצלחות במדגם 1", "n₁", "ההצלחות במדגם 2", "n₂"][i]));
      return proportionsTest([k1, n1], [k2, n2], side, a);
    }
    const value = need(values[test], `הערך ב-H₀`);
    if (test === "share") return proportionTest(need(k, "ההצלחות"), need(n, "n"), value, side, a);
    return meanTest(means.read(), value, side, a, means.known && truth.trim() ? need(truth, "התוחלת האמיתית") : null);
  }), [test, side, alpha, values, truth, k, n, both, observed, ratios, estimated, table, means.key]);

  return (
    <ToolPanel title="בדיקת השערות" onClose={onClose}>
      <Pick label="המבחן" value={test} onChange={setTest} options={[["one", "תוחלת אחת"], ["two", "שתי תוחלות, מדגמים בלתי תלויים"], ["paired", "שתי תוחלות, מדגם מזווג"], ["share", "פרופורציה אחת"], ["shares", "שתי פרופורציות"], ["fit", "חי-בריבוע: טיב התאמה"], ["independence", "חי-בריבוע: אי-תלות"]]} />
      {(test === "one" || test === "two" || test === "paired") && means.fields}
      {test === "share" && <div className="tool-row"><Field label="מספר ההצלחות" value={k} onChange={setK} width={130} /><Field label="n" value={n} onChange={setN} width={92} /></div>}
      {test === "shares" && [0, 2].map((i) => (
        <div key={i} className="tool-row">
          {[0, 1].map((j) => <Field key={j} label={j ? `n${i ? "₂" : "₁"}` : `הצלחות במדגם ${i ? 2 : 1}`} value={both[i + j]} onChange={(v) => setBoth(both.map((x, q) => (q === i + j ? v : x)))} width={j ? 92 : 140} />)}
        </div>
      ))}
      {test === "fit" && (
        <>
          <Field label="השכיחויות שנצפו" value={observed} onChange={setObserved} width="100%" />
          <Field label="ההסתברויות תחת H₀, או היחס ביניהן" value={ratios} onChange={setRatios} width="100%" />
          <Field label="כמה פרמטרים נאמדו מהנתונים" value={estimated} onChange={setEstimated} width={210} />
        </>
      )}
      {test === "independence" && <Area label="טבלת השכיחויות, בלי סכומים. כל שורה בשורה" value={table} onChange={setTable} rows={3} />}
      {symbol && (
        <>
          <Choice label="ההשערה האלטרנטיבית" value={side} onChange={setSide} options={([["two", "≠"], ["right", ">"], ["left", "<"]] as const).map(([s, sign]) => [s, <bdi key={s} dir="ltr">{test === "shares" ? `p₁ ${sign} p₂` : `${symbol} ${sign} ${values[test as "one"] || "?"}`}</bdi>] as const)} />
          {test !== "shares" && <Field label={<>הערך ב-H₀ <bdi dir="ltr">({symbol})</bdi></>} value={values[test as "one"]} onChange={(v) => setValues({ ...values, [test]: v })} width={130} />}
        </>
      )}
      <div className="tool-row">
        <Field label="רמת מובהקות α" value={alpha} onChange={setAlpha} width={130} />
        {["0.1", "0.05", "0.01"].map((v) => <button key={v} type="button" className={`chip-btn ${v === alpha ? "on" : ""}`} onClick={() => setAlpha(v)}>{v}</button>)}
      </div>
      {test === "one" && (means.known
        ? <Field label="לעוצמה: התוחלת האמיתית (לא חובה)" value={truth} onChange={setTruth} width={250} />
        : <p className="tool-hint">כדי לחשב עוצמה ו-β צריך σ ידועה.</p>)}
      {error && <Problem text={error} />}
      {value && (
        <>
          <AnswerList title="המבחן בצעדים" answers={value.answers} board={board} resetKey={value} />
          <PictureSection title="אזור הדחייה והסטטיסטי" hint="באדום אזור הדחייה והערך הקריטי, בכחול הסטטיסטי." resetKey={value} skeletons={value.picture} add={() => board.diagram(value.picture)} />
        </>
      )}
    </ToolPanel>
  );
}
