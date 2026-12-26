import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { readList } from "../../stats/write";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { measures, normal, regression, testMean, type NormalAsk, type Tail } from "../solve";

type Mode = "measures" | "normal" | "line" | "test";
const MODES: [Mode, string][] = [["measures", "ממוצע וסטיית תקן"], ["normal", "התפלגות נורמלית"], ["line", "מתאם ורגרסיה"], ["test", "בדיקת השערות"]];
const ASKS: [NormalAsk, string][] = [["below", "כמה מתחת לערך"], ["above", "כמה מעל ערך"], ["between", "כמה בין שני ערכים"], ["value", "הערך, לפי האחוז שמתחתיו"], ["valueAbove", "הערך, לפי האחוז שמעליו"], ["mean", "מציאת הממוצע"], ["sd", "מציאת סטיית התקן"]];
const TAILS: [Tail, string][] = [["more", "גדול"], ["less", "קטן"], ["other", "שונה (דו־צדדי)"]];

const START = {
  xs: "70 80 80 90 100", counts: "", a: "1", b: "0",
  mean: "170", sd: "8", x: "180", x2: "186", p: "10", total: "",
  lx: "1 2 3 4 5", ly: "2 4 5 4 6", at: "6",
  xm: "10", ym: "50", sx: "2", sy: "8", r: "0.75",
  mu: "500", sigma: "20", n: "25", seen: "510", alpha: "0.05",
};
type Data = typeof START;

/** A share is typed in percents, the way the exercises give it. */
const share = (raw: string) => need(raw.replace("%", ""), "האחוז") / 100;
const maybe = (raw: string, name: string) => (raw.trim() ? need(raw, name) : undefined);

export function FourPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<Mode>("s4.mode", "measures");
  const [kept, setData] = useKept<Partial<Data>>("s4.data", {});
  const data = useMemo<Data>(() => ({ ...START, ...kept }), [kept]);
  const [table, setTable] = useKept("s4.table", false);
  const [change, setChange] = useKept("s4.change", false);
  const [ask, setAsk] = useKept<NormalAsk>("s4.ask", "above");
  const [given, setGiven] = useKept<"points" | "summary">("s4.given", "points");
  const [tail, setTail] = useKept<Tail>("s4.tail", "more");
  const put = (next: Partial<Data>) => setData({ ...kept, ...next });
  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "measures") return measures({ xs: readList(data.xs), counts: table ? readList(data.counts, "השכיחויות") : undefined, change: change ? { a: need(data.a, "הכופל"), b: need(data.b, "המספר שמוסיפים") } : undefined });
    if (mode === "normal") return normal({ ask, mean: ask === "mean" ? undefined : need(data.mean, "הממוצע"), sd: ask === "sd" ? undefined : need(data.sd, "סטיית התקן"), x: /value/.test(ask) ? undefined : need(data.x, "הערך x"), x2: ask === "between" ? need(data.x2, "הערך השני") : undefined, p: /value|mean|sd/.test(ask) ? share(data.p) : undefined, total: /value|mean|sd/.test(ask) ? undefined : maybe(data.total, "גודל הקבוצה") });
    if (mode === "line") {
      const at = maybe(data.at, "הערך לניבוי");
      return given === "points" ? regression({ xs: readList(data.lx, "x"), ys: readList(data.ly, "y"), at }) : regression({ summary: { xMean: need(data.xm, "ממוצע x"), yMean: need(data.ym, "ממוצע y"), sx: need(data.sx, "Sx"), sy: need(data.sy, "Sy"), r: need(data.r, "r") }, at });
    }
    return testMean({ mu: need(data.mu, "μ"), sigma: need(data.sigma, "σ"), n: need(data.n, "גודל המדגם"), mean: need(data.seen, "ממוצע המדגם"), alpha: need(data.alpha, "רמת המובהקות"), tail });
  }), [mode, data, table, change, ask, given, tail]);
  const field = (id: keyof Data, label: string, width: number | string = 90) => <Field label={label} value={data[id]} onChange={(v) => put({ [id]: v })} width={width} />;
  const drawing = { measures: "התרשים", normal: "הפעמון", line: "הנקודות והקו", test: "אזור הדחייה" }[mode];
  return (
    <ToolPanel
      title="סטטיסטיקה לבגרות"
      onClose={onClose}
      footer={<button className="btn primary" disabled={!value?.sketch.length} onClick={() => value && board.diagram(value.sketch)}>{`הוסף את ${drawing}`}</button>}
    >
      <Choice label="הנושא" value={mode} onChange={setMode} options={MODES} />
      {mode === "measures" && (
        <>
          <Choice label="הנתונים" value={table ? "table" : "list"} onChange={(v) => { setTable(v === "table"); if (v === "table" && !data.counts.trim()) put({ xs: "6 7 8 9 10", counts: "3 5 7 4 1" }); }} options={[["list", "רשימה"], ["table", "טבלת שכיחויות"]]} />
          {field("xs", table ? "הערכים x" : "הערכים, עם רווח ביניהם", "100%")}
          {table && field("counts", "השכיחויות f, לפי הסדר", "100%")}
          <Check label="מה קורה כשכופלים או מוסיפים מספר לכל ערך" value={change} onChange={setChange} />
          {change && <div className="tool-row">{field("a", "כופלים ב-")}{field("b", "ומוסיפים")}</div>}
        </>
      )}
      {mode === "normal" && (
        <>
          <Pick label="מה מחפשים" value={ask} onChange={setAsk} options={ASKS} />
          <div className="tool-row">
            {ask !== "mean" && field("mean", "הממוצע")}
            {ask !== "sd" && field("sd", "סטיית התקן")}
            {!/value/.test(ask) && field("x", ask === "between" ? "מ-" : "הערך x")}
            {ask === "between" && field("x2", "עד")}
            {/value|mean|sd/.test(ask) && field("p", ask === "valueAbove" ? "האחוז שמעליו" : "האחוז שמתחתיו")}
            {!/value|mean|sd/.test(ask) && field("total", "מתוך כמה (לא חובה)", 140)}
          </div>
          <Examples<readonly [NormalAsk, Partial<Data>]> list={[["גובה", "above", { mean: "170", sd: "8", x: "180", total: "" }], ["ציונים", "between", { mean: "72", sd: "10", x: "60", x2: "85", total: "200" }], ["העשירון העליון", "valueAbove", { mean: "72", sd: "10", p: "10" }], ["לפי אחוז", "sd", { mean: "500", x: "520", p: "84.1" }]]} use={(a, d) => { setAsk(a); put(d); }} />
        </>
      )}
      {mode === "line" && (
        <>
          <Choice label="הנתונים" value={given} onChange={setGiven} options={[["points", "תצפיות"], ["summary", "ממוצעים, סטיות תקן ו-r"]]} />
          {given === "points" ? <>{field("lx", "ערכי x", "100%")}{field("ly", "ערכי y, לפי הסדר", "100%")}</> : (
            <div className="tool-row">{field("xm", "ממוצע x")}{field("ym", "ממוצע y")}{field("sx", "Sx")}{field("sy", "Sy")}{field("r", "r")}</div>
          )}
          {field("at", "ניבוי כאשר x = (לא חובה)", 170)}
        </>
      )}
      {mode === "test" && (
        <>
          <div className="tool-row">
            {field("mu", "הממוצע הידוע μ")}
            {field("sigma", "סטיית התקן σ")}
            {field("n", "גודל המדגם n")}
            {field("seen", "ממוצע המדגם")}
            {field("alpha", "רמת מובהקות")}
          </div>
          <Choice label="לפי ההשערה החלופית הממוצע" value={tail} onChange={setTail} options={TAILS} />
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board} />
          {value.sketch.length > 0 && <Covered title={drawing} skeletons={value.sketch} />}
        </>
      )}
    </ToolPanel>
  );
}
