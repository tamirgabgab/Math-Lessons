import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { bound, need } from "../../draw/nice";
import { attempt, Choice, Field, Preview, Problem, useKept } from "../../draw/ui";
import { toNotebook } from "../../investigate/expr";
import { constant } from "../../analysis/poly";
import { StepList } from "../../linalg/ui/parts";
import { readSide, swap, type Region, type Side } from "../../stats/region";
import { regionPicture } from "../../stats/joint";
import { ToolPanel } from "../../ui/ToolPanel";
import { readSurface } from "../common";
import { ChangeView } from "./ChangeView";
import { asPolar, doubleIntegral, polarIntegral, polarPicture, swapSteps } from "../double";

const r = String.raw;
type Order = "auto" | "given" | "other";
/** name, f, the variable with numbers as bounds, its bounds, the bounds of the other one */
const FLAT: [string, string, "x" | "y", string, string, string, string][] = [
  ["בין פרבולה לישר", "x^2+y^2", "x", "0", "1", "x^2", "x"],
  ["משולש", "x+2y", "x", "0", "2", "0", "2-x"],
  ["חייבים להחליף סדר", "e^{y^2}", "x", "0", "1", "x", "1"],
  ["סדר עם שני אזורים", "y", "y", "0", "1", "y^2", "2-y"],
  ["עיגול", "x^2+y^2", "x", "-2", "2", "-√(4-x^2)", "√(4-x^2)"],
];
const POLAR: [string, string, string, string, string, string][] = [
  ["עיגול", "e^{-x^2-y^2}", "0", "2π", "0", "2"],
  ["טבעת", r`\ln(x^2+y^2)`, "0", "2π", "1", "2"],
  ["רבע עיגול", "xy", "0", "π/2", "0", "1"],
  ["עיגול שעובר בראשית", "1", "-π/2", "π/2", "0", "2cosθ"],
  ["כל המישור", "e^{-x^2-y^2}", "0", "2π", "0", "∞"],
];
/** What a field shows for a bound that was found by us. */
const shown = (s: Side) => (typeof s === "number" ? "∞" : toNotebook(s)
  .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)").replace(/\\pi/g, "π").replace(/\\(left|right)/g, "").replace(/\\(cos|sin)/g, "$1").replace(/[{}\s]/g, ""));

export function DoublePanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"flat" | "polar" | "uv">("double.mode", "flat");
  const [f, field, setF] = useFormula("double.f", "x^2+y^2", selected, readSurface);
  const [outer, setOuter] = useKept<"x" | "y">("double.outer", "x");
  const [a, setA] = useKept("double.a", "0");
  const [b, setB] = useKept("double.b", "1");
  const [low, setLow] = useKept("double.low", "x^2");
  const [high, setHigh] = useKept("double.high", "x");
  const [order, setOrder] = useKept<Order>("double.order", "auto");
  const [from, setFrom] = useKept("double.from", "0");
  const [to, setTo] = useKept("double.to", "2π");
  const [r0, setR0] = useKept("double.r0", "0");
  const [r1, setR1] = useKept("double.r1", "2");
  const inner = outer === "x" ? "y" : "x";

  const { value, error } = useMemo(() => attempt(() => {
    // that way has a view and a calculation of its own
    if (mode === "uv") return null;
    const e = readSurface(f);
    if (mode === "polar") {
      const P = { a: need(from, "הזווית מ-"), b: need(to, "הזווית עד"), low: readSide(r0, "הגבול התחתון של r", "θ"), high: readSide(r1, "הגבול העליון של r", "θ") };
      return { result: polarIntegral(e, P), picture: polarPicture(P), other: null, polar: null };
    }
    const R: Region = { outer, a: bound(a, `תחילת הטווח של ${outer}`), b: bound(b, `סוף הטווח של ${outer}`), low: readSide(low, "הגבול התחתון", outer), high: readSide(high, "הגבול העליון", outer) };
    const result = doubleIntegral(e, R, order);
    const zones = swap(R);
    return { result, picture: regionPicture(R, zones), other: zones && swapSteps(R), polar: asPolar(R) };
  }), [mode, f, outer, a, b, low, high, order, from, to, r0, r1]);

  return (
    <ToolPanel title="אינטגרל כפול" onClose={onClose}>
      <Choice label="הקואורדינטות" value={mode} onChange={setMode} options={[["flat", "קרטזיות (x, y)"], ["polar", "קוטביות (r, θ)"], ["uv", "החלפה כללית (u, v)"]]} />
      {field("הפונקציה f(x, y)")}
      {mode === "uv" && <ChangeView board={board} f={f} setF={setF} />}
      {mode !== "uv" && <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {mode === "flat"
          ? FLAT.map(([name, e, o, p, q, l, h]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(e); setOuter(o); setA(p); setB(q); setLow(l); setHigh(h); setOrder("auto"); }}>{name}</button>)
          : POLAR.map(([name, e, p, q, l, h]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(e); setFrom(p); setTo(q); setR0(l); setR1(h); }}>{name}</button>)}
      </div>}
      {mode === "uv" ? null : mode === "flat" ? (
        <>
          <Choice label="למי יש גבולות מספריים (האינטגרל החיצוני)" value={outer} onChange={setOuter} options={[["x", "ל-x"], ["y", "ל-y"]]} />
          <div className="tool-row">
            <Field label={`${outer} מ-`} value={a} onChange={setA} width={90} />
            <Field label="עד" value={b} onChange={setB} width={90} />
          </div>
          <div className="tool-row">
            <Field label={`${inner} מ- (אפשר לפי ${outer})`} value={low} onChange={setLow} width={160} />
            <Field label="עד" value={high} onChange={setHigh} width={160} />
          </div>
          <Choice<Order> label="סדר האינטגרציה" value={order} onChange={setOrder} options={[["auto", "מה שעובד"], ["given", "הסדר הנתון"], ["other", "הסדר ההפוך"]]} />
        </>
      ) : (
        <>
          <div className="tool-row">
            <Field label="θ מ-" value={from} onChange={setFrom} width={90} />
            <Field label="עד" value={to} onChange={setTo} width={90} />
          </div>
          <div className="tool-row">
            <Field label="r מ- (אפשר לפי θ)" value={r0} onChange={setR0} width={160} />
            <Field label="עד" value={r1} onChange={setR1} width={160} />
          </div>
          <p className="tool-hint">את הפונקציה כותבים ב-x וב-y. המעבר ל-r ול-θ והיעקוביאן נעשים כאן. אפשר לכתוב t במקום θ.</p>
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.picture} />
          <p className="tool-hint">{mode === "flat" ? `באדום: ${outer} קבוע ו-${inner} נע. בירוק: ${inner} קבוע ו-${outer} נע.` : "באדום: θ קבוע ו-r נע."}</p>
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(value.picture)}>הוסף את ציור התחום</button>
            {mode === "flat" && [a, b, low, high].every((x) => !x.includes("∞")) && <button className="btn small" onClick={() => board.simulation("sweep", { f, outer, a, b, low, high, order: outer, t: 0.4 })}>הדמיה: סריקת התחום</button>}
            {value.polar && <button className="btn small" onClick={() => { const P = value.polar!; setFrom(shown(constant(P.a))); setTo(shown(constant(P.b))); setR0(shown(P.low)); setR1(shown(P.high)); setMode("polar"); }}>פתור בקוטביות</button>}
          </div>
          {!value.result.verified && <Problem text="לא נמצא ערך מדויק. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.result.steps} board={board} explained />
          {value.result.note && <p className="tool-hint">{value.result.note}</p>}
          {value.other && <StepList title="החלפת סדר האינטגרציה" steps={value.other} board={board} explained />}
        </>
      )}
    </ToolPanel>
  );
}
