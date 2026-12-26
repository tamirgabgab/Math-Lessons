import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { AnswerList } from "../ui/AnswerList";
import { StepList } from "../linalg/ui/parts";
import { useFourUnits } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import type { Answer } from "./answers";
import { grid } from "./grid";
import { solveGrowth, UNITS, type UnitId } from "./growth";
import { equals, need, nice } from "./nice";
import { sequenceFormulas, sequenceRows, terms, type SequenceInput, type SequenceKind } from "./sequence";
import { buildTriangle, solveTriangle, triangleFacts, type Part, type Triangle } from "./triangle";
import { triangleWays } from "../ways/geometry";
import { OtherWay } from "../ways/ui/OtherWay";
import { triangleSteps } from "./triangleSteps";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "./ui";

// ---------------- triangle ----------------

const PARTS: Part[] = ["a", "b", "c", "A", "B", "C"];
const EMPTY = { a: "", b: "", c: "", A: "", B: "", C: "" };
const GREEK = { A: "\\alpha", B: "\\beta", C: "\\gamma" } as const;
const isAngle = (p: Part): p is "A" | "B" | "C" => p in GREEK;

export function TrianglePanel({ board, onClose }: ToolProps) {
  const [raw, setRaw] = useKept<Record<Part, string>>("triangle", { ...EMPTY, a: "6", b: "8", A: "40" });
  const [index, setIndex] = useKept<"0" | "1">("triangle.solution", "0");
  const four = useFourUnits();
  const given = PARTS.filter((p) => raw[p].trim());
  const { value: solutions, error } = useMemo(() => attempt(() => {
    const filled = PARTS.filter((p) => raw[p].trim());
    if (filled.length < 3) return null;
    const found = solveTriangle(Object.fromEntries(filled.map((p) => [p, need(raw[p], p)])) as Partial<Triangle>);
    const facing = filled.some((p) => !isAngle(p) && filled.includes(p.toUpperCase() as Part));
    const sides = filled.filter((p) => !isAngle(p)).length;
    // without an angle and the side in front of it, only the law of cosines can start
    if (four && sides > 1 && !facing) throw new Error("לנתונים האלה צריך את משפט הקוסינוסים, שלא נמצא בתוכנית של 4 יחידות. חסרה זווית שמול אחת הצלעות");
    return found;
  }), [raw, four]);
  const t = solutions ? solutions[Number(index)] ?? solutions[0] : null;
  const write = (p: Part, v: number) => (isAngle(p) ? `${GREEK[p]} ${Math.abs(v - Number(v.toFixed(2))) < 1e-9 ? "=" : "\\approx"} ${Number(v.toFixed(2))}^{\\circ}` : equals(p, v));
  const answers = useMemo((): Answer[] => {
    if (!t) return [];
    const missing = PARTS.filter((p) => !raw[p].trim());
    const f = triangleFacts(t);
    return [
      ...missing.map((p) => ({ id: p, title: isAngle(p) ? `הזווית מול הצלע ${p.toLowerCase()}` : `הצלע ${p}`, question: isAngle(p) ? `מצא את הזווית $${GREEK[p]}$.` : `מצא את אורך הצלע $${p}$.`, answer: `$${write(p, t[p])}$` })),
      { id: "area", title: "השטח", question: "חשב את שטח המשולש.", answer: `$S = \\frac{1}{2}ab\\sin\\gamma$\n$${equals("S", f.area)}$` },
      { id: "R", title: "רדיוס המעגל החוסם", question: "חשב את רדיוס המעגל החוסם.", answer: `$2R = \\frac{a}{\\sin\\alpha}$\n$${equals("R", f.R)}$` },
      { id: "r", title: "רדיוס המעגל החסום", question: "חשב את רדיוס המעגל החסום.", answer: `$r = \\frac{2S}{a+b+c}$\n$${equals("r", f.r)}$` },
    ];
  }, [t]);
  const typed = useMemo(() => (solutions ? Object.fromEntries(PARTS.filter((p) => raw[p].trim()).map((p) => [p, need(raw[p], p)])) as Partial<Triangle> : null), [solutions]);
  const steps = useMemo(() => (typed ? triangleSteps(typed) : []), [typed]);
  const ways = useMemo(() => (typed && !four ? triangleWays(typed, steps, index === "1") : []), [typed, index, four]);
  const known = useMemo(() => (t ? buildTriangle(t, ["A", "B", "C"], (p) => Boolean(raw[p].trim())) : []), [t]);
  const full = useMemo(() => (t ? buildTriangle(t, ["A", "B", "C"], () => true) : []), [t]);
  const field = (p: Part) => <Field key={p} label={isAngle(p) ? `זווית ${p}` : `צלע ${p}`} value={raw[p]} onChange={(v) => setRaw({ ...raw, [p]: v })} width={106} />;
  return (
    <ToolPanel title="פותר משולשים" onClose={onClose}>
      <section className="tool-section">
        <h3>שלושה נתונים מתוך שישה</h3>
        <div className="tool-row">{PARTS.slice(0, 3).map(field)}</div>
        <div className="tool-row">{PARTS.slice(3).map(field)}</div>
        <p className="tool-hint">כל צלע נמצאת מול הזווית עם אותה אות. הזוויות במעלות.</p>
        <button className="btn small self-start" onClick={() => setRaw(EMPTY)}>נקה את הנתונים</button>
      </section>
      {error && <Problem text={error} />}
      {!error && given.length < 3 && <Problem text={`חסרים עוד ${3 - given.length} נתונים`} />}
      {solutions && solutions.length === 2 && (
        <>
          <Problem text="שים לב: לנתונים האלה מתאימים שני משולשים שונים." />
          <Choice label="איזה משולש להציג" value={index} onChange={setIndex} options={[["0", "הראשון"], ["1", "השני"]]} />
        </>
      )}
      {t && (
        <>
          <Preview skeletons={known} />
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(known)}>הוסף סרטוט עם הנתונים</button>
            <button className="btn small" onClick={() => board.diagram(full)}>הוסף סרטוט עם כל הערכים</button>
          </div>
          <StepList title={solutions!.length === 2 ? "הפתרון, לשני המשולשים" : "הפתרון"} steps={steps} board={board} explained />
          <OtherWay ways={ways} board={board} />
          <AnswerList title="תשובות בלבד" answers={answers} board={board} resetKey={t} />
        </>
      )}
    </ToolPanel>
  );
}

// ---------------- sequence ----------------

export function SequencePanel({ board, onClose }: ToolProps) {
  const [kind, setKind] = useKept<SequenceKind>("seq.kind", "arithmetic");
  const [first, setFirst] = useKept("seq.first", "3");
  const [step, setStep] = useKept("seq.step", "2");
  const [formula, setFormula] = useKept("seq.formula", "n^2+1");
  const [recursion, setRecursion] = useKept("seq.recursion", "2a+1");
  const [count, setCount] = useKept("seq.count", "8");
  const [sums, setSums] = useKept("seq.sums", true);
  const { value, error } = useMemo(() => attempt(() => {
    const n = need(count, "כמה איברים");
    if (!Number.isInteger(n) || n < 1 || n > 30) throw new Error("מספר האיברים צריך להיות שלם בין 1 ל-30");
    const input: SequenceInput = {
      kind,
      first: kind === "formula" ? 0 : need(first, "האיבר הראשון"),
      step: kind === "arithmetic" ? need(step, "ההפרש") : kind === "geometric" ? need(step, "המנה") : 0,
      formula: kind === "recursion" ? recursion : formula,
      count: n,
    };
    return { input, list: terms(input), formulas: sequenceFormulas(input) };
  }), [kind, first, step, formula, recursion, count]);
  const answers = useMemo((): Answer[] => {
    if (!value) return [];
    const last = value.list[value.list.length - 1];
    const out: Answer[] = [];
    if (value.formulas.length) {
      out.push({ id: "an", title: "האיבר הכללי", question: "מצא נוסחה לאיבר הכללי של הסדרה.", answer: `$${value.formulas[0]}$` });
      out.push({ id: "sn", title: "סכום n איברים", question: "מצא נוסחה לסכום n האיברים הראשונים.", answer: `$${value.formulas[1]}$` });
    }
    if (value.formulas[2]) out.push({ id: "inf", title: "סכום הסדרה האינסופית", question: "חשב את סכום הסדרה האינסופית.", answer: `$${value.formulas[2]}$` });
    out.push({ id: "last", title: `האיבר במקום ${last.n} והסכום`, question: `חשב את $a_{${last.n}}$ ואת $S_{${last.n}}$.`, answer: `$${equals(`a_{${last.n}}`, last.a)}$\n$${equals(`S_{${last.n}}`, last.sum)}$` });
    return out;
  }, [value]);
  const filled = useMemo(() => (value ? grid(sequenceRows(value.list, { sums })) : []), [value, sums]);
  const statement = !value ? "" : kind === "formula" ? `נתונה הסדרה $a_n = ${formula}$.` : kind === "recursion" ? `נתונה הסדרה $a_1 = ${nice(value.input.first).latex}$, $a_{n+1} = ${recursion.replace(/a(?!_)/g, "a_n")}$.` : `נתונה סדרה ${kind === "arithmetic" ? "חשבונית" : "הנדסית"}: $a_1 = ${nice(value.input.first).latex}$, $${kind === "arithmetic" ? "d" : "q"} = ${nice(value.input.step).latex}$.`;
  return (
    <ToolPanel title="טבלת סדרה" onClose={onClose}>
      <Choice label="סוג הסדרה" value={kind} onChange={setKind} options={[["arithmetic", "חשבונית"], ["geometric", "הנדסית"], ["formula", "לפי נוסחה"], ["recursion", "כלל נסיגה"]]} />
      <div className="tool-row">
        {kind !== "formula" && <Field label="איבר ראשון" value={first} onChange={setFirst} width={106} />}
        {kind === "arithmetic" && <Field label="הפרש d" value={step} onChange={setStep} width={106} />}
        {kind === "geometric" && <Field label="מנה q" value={step} onChange={setStep} width={106} />}
        {kind === "formula" && <Field label="aₙ לפי n" value={formula} onChange={setFormula} width={220} />}
        {kind === "recursion" && <Field label="aₙ₊₁ לפי a (האיבר הקודם) ו-n" value={recursion} onChange={setRecursion} width={220} />}
        <Field label="כמה איברים" value={count} onChange={setCount} width={106} />
      </div>
      <Check label="עמודה של סכומים Sₙ" value={sums} onChange={setSums} />
      {error && <Problem text={error} />}
      {value && (
        <>
          <section className="tool-section">
            <h3>הוספה ללוח</h3>
            <div className="tool-row">
              <button className="btn small" onClick={() => board.paragraph(statement)}>הנתונים</button>
              <button className="btn small" onClick={() => board.diagram(grid(sequenceRows(value.list, { sums, values: false })))}>טבלה ריקה</button>
              <button className="btn small" onClick={() => board.diagram(filled)}>טבלה מלאה</button>
            </div>
          </section>
          <details className="tool-details">
            <summary>הצג את הטבלה כאן</summary>
            <Preview skeletons={filled} />
          </details>
          <AnswerList title="תשובות" answers={answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}

// ---------------- growth ----------------

/** One quantity: three of the four numbers are known. The other questions are in growth/. */
export function OneGrowth({ board }: { board: ToolProps["board"] }) {
  const [m0, setM0] = useKept("growth.m0", "1000");
  const [rate, setRate] = useKept<"q" | "up" | "down">("growth.rate", "up");
  const [q, setQ] = useKept("growth.q", "5");
  const [t, setT] = useKept("growth.t", "10");
  const [mt, setMt] = useKept("growth.mt", "");
  const [unit, setUnit] = useKept<UnitId>("growth.unit", "year");
  const { value, error } = useMemo(() => attempt(() => {
    const opt = (raw: string, name: string) => (raw.trim() ? need(raw, name) : null);
    const r = opt(q, "קצב השינוי");
    return solveGrowth({ m0: opt(m0, "כמות בהתחלה"), q: r === null ? null : rate === "q" ? r : 1 + ((rate === "up" ? 1 : -1) * r) / 100, t: opt(t, "זמן"), mt: opt(mt, "כמות בסוף"), unit: UNITS[unit] });
  }), [m0, rate, q, t, mt, unit]);
  return (
    <>
      <section className="tool-section">
        <h3>שלושה נתונים. הרביעי נשאר ריק</h3>
        <div className="tool-row">
          <Field label="כמות בהתחלה M₀" value={m0} onChange={setM0} width={170} />
          <Field label="כמות בסוף M(t)" value={mt} onChange={setMt} width={170} />
        </div>
        <div className="tool-row">
          <Pick label="קצב השינוי" value={rate} onChange={setRate} options={[["up", "גדילה באחוזים"], ["down", "דעיכה באחוזים"], ["q", "מקדם q"]]} />
          <Field label={rate === "q" ? "המקדם q" : "אחוז לכל יחידת זמן"} value={q} onChange={setQ} width={150} />
        </div>
        <div className="tool-row">
          <Field label="הזמן t" value={t} onChange={setT} width={170} />
          <Pick label="יחידת זמן" value={unit} onChange={setUnit} options={(Object.keys(UNITS) as UnitId[]).map((u) => [u, UNITS[u].many] as const)} />
        </div>
      </section>
      {error && <Problem text={error} />}
      {value && <AnswerList title="תשובות" answers={value} board={board} resetKey={value} />}
    </>
  );
}
