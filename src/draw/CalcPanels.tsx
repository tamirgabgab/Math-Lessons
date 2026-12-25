import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { AnswerList } from "../ui/AnswerList";
import { ToolPanel } from "../ui/ToolPanel";
import type { Answer } from "./answers";
import { binomial, buildBinomialChart, conditional, inRange, probability, round4 } from "./binomial";
import { completeTable } from "./completeTable";
import { grid } from "./grid";
import { solveGrowth, UNITS, type UnitId } from "./growth";
import { decimal, equals, nice, readNumber } from "./nice";
import { sequenceFormulas, sequenceRows, terms, type SequenceInput, type SequenceKind } from "./sequence";
import { buildTriangle, solveTriangle, triangleFacts, type Part, type Triangle } from "./triangle";
import { lineAndPlane, planeAnswers, planeLatex as planeText, twoLines, twoVectors, vec, type V3 } from "./vectors";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "./ui";

const need = (raw: string, name: string): number => {
  const v = readNumber(raw);
  if (v === null) throw new Error(raw.trim() ? `לא הצלחתי לקרוא את "${raw}" בשדה ${name}. אפשר לכתוב למשל 1/2 או √3` : `חסר ערך בשדה ${name}`);
  return v;
};

// ---------------- triangle ----------------

const PARTS: Part[] = ["a", "b", "c", "A", "B", "C"];
const EMPTY = { a: "", b: "", c: "", A: "", B: "", C: "" };
const GREEK = { A: "\\alpha", B: "\\beta", C: "\\gamma" } as const;
const isAngle = (p: Part): p is "A" | "B" | "C" => p in GREEK;

export function TrianglePanel({ board, onClose }: ToolProps) {
  const [raw, setRaw] = useKept<Record<Part, string>>("triangle", { ...EMPTY, a: "6", b: "8", A: "40" });
  const [index, setIndex] = useKept<"0" | "1">("triangle.solution", "0");
  const given = PARTS.filter((p) => raw[p].trim());
  const { value: solutions, error } = useMemo(() => attempt(() => {
    const filled = PARTS.filter((p) => raw[p].trim());
    if (filled.length < 3) return null;
    return solveTriangle(Object.fromEntries(filled.map((p) => [p, need(raw[p], p)])) as Partial<Triangle>);
  }), [raw]);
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
          <AnswerList title="תשובות" answers={answers} board={board} resetKey={t} />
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

// ---------------- binomial ----------------

type Cond = "eq" | "ge" | "le" | "between";
const CONDS = [["eq", "בדיוק"], ["ge", "לפחות"], ["le", "לכל היותר"], ["between", "בין"]] as const;

function condition(kind: Cond, raw: string, raw2: string, n: number) {
  const k = need(raw, "k");
  const m = kind === "between" ? need(raw2, "עד") : 0;
  if (![k, m].every(Number.isInteger) || k < 0 || k > n || m > n) throw new Error(`מספר ההצלחות צריך להיות שלם בין 0 ל-${n}`);
  if (kind === "between" && m < k) throw new Error("בטווח, המספר השני צריך להיות גדול מהראשון");
  const [from, to] = kind === "eq" ? [k, k] : kind === "ge" ? [k, n] : kind === "le" ? [0, k] : [k, m];
  const latex = kind === "eq" ? `X = ${k}` : kind === "ge" ? `X \\ge ${k}` : kind === "le" ? `X \\le ${k}` : `${k} \\le X \\le ${m}`;
  const words = kind === "eq" ? `בדיוק ${k} הצלחות` : kind === "ge" ? `לפחות ${k} הצלחות` : kind === "le" ? `לכל היותר ${k} הצלחות` : `בין ${k} ל-${m} הצלחות`;
  return { test: inRange(from, to), latex, words, from, to };
}

export function BinomialPanel({ board, onClose }: ToolProps) {
  const [n, setN] = useKept("bin.n", "5");
  const [p, setP] = useKept("bin.p", "0.3");
  const [kind, setKind] = useKept<Cond>("bin.kind", "ge");
  const [k, setK] = useKept("bin.k", "2");
  const [m, setM] = useKept("bin.m", "4");
  const [given, setGiven] = useKept<Cond | "none">("bin.given", "none");
  const [gk, setGk] = useKept("bin.gk", "1");
  const [gm, setGm] = useKept("bin.gm", "3");
  const { value, error } = useMemo(() => attempt(() => {
    const N = need(n, "n");
    const P = need(p, "p");
    const dist = binomial(N, P);
    const a = condition(kind, k, m, N);
    const b = given === "none" ? null : condition(given, gk, gm, N);
    const value = probability(dist, a.test);
    // written the way the teacher typed it
    const show = p.includes("/") ? nice : decimal;
    const pl = show(P).latex;
    const term = (i: number) => `\\binom{${N}}{${i}} \\cdot ${/frac/.test(pl) ? `\\left(${pl}\\right)` : pl}^{${i}} \\cdot ${/frac/.test(pl) ? `\\left(${show(1 - P).latex}\\right)` : show(1 - P).latex}^{${N - i}}`;
    const size = a.to - a.from + 1;
    const direct = size === 1 ? `= ${term(a.from)} ` : size <= 3 ? `= ${Array.from({ length: size }, (_, i) => `P(X=${a.from + i})`).join(" + ")} ` : N + 1 - size <= 3 && size <= N ? `= 1 - ${N + 1 - size === 1 ? `P(X=${a.from > 0 ? 0 : N})` : `\\left(${Array.from({ length: N + 1 }, (_, i) => i).filter((i) => !a.test(i)).map((i) => `P(X=${i})`).join(" + ")}\\right)`} ` : "";
    const answers: Answer[] = [{ id: "p", title: "ההסתברות", question: `ההסתברות להצלחה בניסוי היא $${pl}$. מבצעים ${N} ניסויים בלתי תלויים. מה ההסתברות ל${a.words}?`, answer: `$P(${a.latex}) ${direct}\\approx ${round4(value)}$` }];
    if (b) {
      const c = conditional(dist, a.test, b.test);
      const both = probability(dist, (i) => a.test(i) && b.test(i));
      answers.push({ id: "cond", title: "הסתברות מותנית", question: `ידוע שהיו ${b.words}. מה ההסתברות ל${a.words}?`, answer: c === null ? "ההסתברות של התנאי היא 0, ולכן ההסתברות המותנית לא מוגדרת" : `$P(${a.latex} \\mid ${b.latex}) = \\frac{P(${a.latex}\\ \\cap\\ ${b.latex})}{P(${b.latex})} \\approx \\frac{${round4(both)}}{${round4(probability(dist, b.test))}} \\approx ${round4(c)}$` });
    }
    answers.push({ id: "e", title: "תוחלת וסטיית תקן", answer: `$E(X) = np = ${show(N * P).latex}$\n$${equals("\\sigma = \\sqrt{np(1-p)}", Math.sqrt(N * P * (1 - P)))}$` });
    return { dist, a, answers };
  }), [n, p, kind, k, m, given, gk, gm]);
  const chart = useMemo(() => (value ? buildBinomialChart(value.dist, value.a.test) : []), [value]);
  const range = (which: Cond, x: string, setX: (v: string) => void, y: string, setY: (v: string) => void) => (
    <>
      <Field label={which === "between" ? "מ-" : "k"} value={x} onChange={setX} width={70} />
      {which === "between" && <Field label="עד" value={y} onChange={setY} width={70} />}
    </>
  );
  return (
    <ToolPanel title="התפלגות בינומית" onClose={onClose}>
      <div className="tool-row">
        <Field label="מספר ניסויים n" value={n} onChange={setN} width={130} />
        <Field label="הסתברות להצלחה p" value={p} onChange={setP} hint="0.3 או 1/4" width={150} />
      </div>
      <div className="tool-row">
        <Pick label="מספר ההצלחות" value={kind} onChange={setKind} options={CONDS} />
        {range(kind, k, setK, m, setM)}
      </div>
      <div className="tool-row">
        <Pick label="בהינתן שהיו" value={given} onChange={setGiven} options={[["none", "בלי תנאי"], ...CONDS]} />
        {given !== "none" && range(given, gk, setGk, gm, setGm)}
      </div>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={chart} />
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(chart)}>הוסף דיאגרמת עמודות</button>
            {value.dist.length <= 11 && <button className="btn small" onClick={() => board.diagram(grid([["k", "P(X=k)"], ...value.dist.map((x, i) => [String(i), round4(x)])]))}>הוסף טבלת התפלגות</button>}
          </div>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}

// ---------------- two-way table ----------------

const BLANK = [["", "", ""], ["", "", ""], ["", "", ""]];

export function TablePanel({ board, onClose }: ToolProps) {
  const [rows, setRows] = useKept("table.rows", ["A", "Ā"]);
  const [cols, setCols] = useKept("table.cols", ["B", "B̄"]);
  const [cells, setCells] = useKept("table.cells", [["0.2", "", "0.5"], ["", "", ""], ["0.6", "", ""]]);
  const { value, error } = useMemo(() => attempt(() => completeTable(cells)), [cells]);
  const layout = (body: string[][]) => grid([["", ...cols, "סה״כ"], [rows[0], ...body[0]], [rows[1], ...body[1]], ["סה״כ", ...body[2]]], { rtl: true, headerColumn: true, minWidth: 84 });
  const completed = useMemo(() => (value ? layout(value.cells) : []), [value, rows, cols]);
  const answers = useMemo((): Answer[] => {
    if (!value) return [];
    const out: Answer[] = [];
    const show = cells.flat().some((s) => s.includes("/")) ? nice : decimal;
    if (value.x) out.push({ id: "x", title: `הנעלם ${value.x.name}`, question: `מצא את $${value.x.name}$.`, answer: `$${value.x.name} = ${show(readNumber(value.x.value)!).latex}$` });
    const v = value.numbers;
    // Ā must be written in LaTeX as \bar{A}
    const name = (s: string) => (/^[A-Za-z]\u0304?$|^Ā$/.test(s.normalize("NFC")) ? (s.normalize("NFD").length > 1 ? `\\bar{${s.normalize("NFD")[0]}}` : s) : `\\text{${s}}`);
    if (value.complete) {
      const [a, b] = [name(rows[0]), name(cols[0])];
      const [ab, pa, pb] = [v[0][0]!, v[0][2]!, v[2][0]!];
      const one = (top: string, bottom: string, x: number, y: number) => ({ answer: y === 0 ? "לא מוגדר, כי ההסתברות של התנאי היא 0" : `$P(${top}\\mid ${bottom}) = \\frac{P(${top}\\cap ${bottom})}{P(${bottom})} ${show(x / y).exact ? "=" : "\\approx"} ${show(x / y).latex}$` });
      out.push({ id: "ab", title: "הסתברות מותנית, לפי העמודה", question: `חשב את $P(${a}\\mid ${b})$.`, ...one(a, b, ab, pb) });
      out.push({ id: "ba", title: "הסתברות מותנית, לפי השורה", question: `חשב את $P(${b}\\mid ${a})$.`, ...one(b, a, ab, pa) });
      const independent = Math.abs(ab - pa * pb) < 1e-9;
      out.push({ id: "ind", title: "תלות", question: `האם המאורעות $${a}$ ו-$${b}$ בלתי תלויים?`, answer: `$P(${a}\\cap ${b}) = ${show(ab).latex}$, $P(${a})\\cdot P(${b}) = ${show(pa * pb).latex}$\nלכן המאורעות ${independent ? "בלתי תלויים" : "תלויים"}.` });
    }
    return out;
  }, [value, rows, cols]);
  const input = (label: string, v: string, set: (x: string) => void, hint = "") => <input aria-label={label} dir="auto" value={v} placeholder={hint} onChange={(e) => set(e.target.value)} />;
  const cell = (r: number, c: number) => <td key={c}>{input(`שורה ${r + 1}, עמודה ${c + 1}`, cells[r][c], (x) => setCells(cells.map((row, i) => (i === r ? row.map((y, j) => (j === c ? x : y)) : row))), r === 2 && c === 2 ? "1" : "")}</td>;
  return (
    <ToolPanel title="טבלה דו-ממדית משלימה" onClose={onClose}>
      <section className="tool-section">
        <h3>מה שידוע</h3>
        <table className="table-editor">
          <thead><tr><th />{cols.map((c, i) => <th key={i}>{input(`שם עמודה ${i + 1}`, c, (x) => setCols(cols.map((y, j) => (j === i ? x : y))))}</th>)}<th>סה״כ</th></tr></thead>
          <tbody>
            {[0, 1].map((r) => <tr key={r}><th>{input(`שם שורה ${r + 1}`, rows[r], (x) => setRows(rows.map((y, j) => (j === r ? x : y))))}</th>{[0, 1, 2].map((c) => cell(r, c))}</tr>)}
            <tr><th>סה״כ</th>{[0, 1, 2].map((c) => cell(2, c))}</tr>
          </tbody>
        </table>
        <p className="tool-hint">אפשר לכתוב 0.3, ‏1/4 או ביטוי עם נעלם אחד, כמו x, ‏2x או 0.6-x.</p>
        <button className="btn small self-start" onClick={() => setCells(BLANK)}>נקה את הטבלה</button>
      </section>
      {error && <Problem text={error} />}
      {value && (
        <>
          {!value.complete && <Problem text="הנתונים עדיין לא מספיקים כדי למלא את כל הטבלה." />}
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(layout(cells))}>הוסף טבלה עם הנתונים</button>
            <button className="btn small" onClick={() => board.diagram(completed)}>הוסף טבלה מלאה</button>
          </div>
          <details className="tool-details">
            <summary>הצג את הטבלה המלאה כאן</summary>
            <Preview skeletons={completed} />
          </details>
          {answers.length > 0 && <AnswerList title="תשובות" answers={answers} board={board} resetKey={value} />}
        </>
      )}
    </ToolPanel>
  );
}

// ---------------- growth ----------------

export function GrowthPanel({ board, onClose }: ToolProps) {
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
    <ToolPanel title="גדילה ודעיכה" onClose={onClose}>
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
    </ToolPanel>
  );
}

// ---------------- vectors ----------------

type VectorMode = "two" | "plane" | "line-plane" | "lines";

function readVector(raw: string, name: string): V3 {
  const parts = raw.replace(/[()]/g, "").split(/[,;]|\s+(?=[-\d√])/).map((s) => s.trim()).filter(Boolean);
  if (parts.length !== 3) throw new Error(`בשדה ${name} צריך שלושה מספרים, למשל 1, 2, -3`);
  return parts.map((x) => need(x, name)) as unknown as V3;
}

export function VectorsPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<VectorMode>("vec.mode", "two");
  const [raw, setRaw] = useKept<Record<string, string>>("vec.raw", { u: "1, 2, 2", v: "2, 0, 1", A: "1, 0, 0", B: "0, 2, 0", C: "0, 0, 3", P: "", p: "1, 0, 2", d: "1, 1, 0", n: "1, 2, 2", k: "-6", p2: "0, 1, 0", d2: "0, 1, 1" });
  const { value, error } = useMemo(() => attempt((): { given: string; answers: Answer[] } => {
    const get = (key: string, name: string) => readVector(raw[key], name);
    if (mode === "two") {
      const [u, v] = [get("u", "u"), get("v", "v")];
      return { given: `נתונים הווקטורים $\\underline{u} = ${vec(u)}$ ו-$\\underline{v} = ${vec(v)}$.`, answers: twoVectors(u, v) };
    }
    if (mode === "plane") {
      const [a, b, c] = [get("A", "A"), get("B", "B"), get("C", "C")];
      const p = raw.P.trim() ? get("P", "P") : null;
      return { given: `נתונות הנקודות $A${vec(a)}$, $B${vec(b)}$, $C${vec(c)}$${p ? ` ו-$P${vec(p)}$` : ""}.`, answers: planeAnswers(a, b, c, p) };
    }
    const [p, d] = [get("p", "נקודה על הישר"), get("d", "כיוון הישר")];
    if (mode === "line-plane") {
      const n = get("n", "הנורמל");
      const k = need(raw.k, "d");
      return { given: `נתון הישר $\\underline{x} = ${vec(p)} + t${vec(d)}$ והמישור $${planeText(n, k)}$.`, answers: lineAndPlane(p, d, { n, d: k }) };
    }
    const [p2, d2] = [get("p2", "נקודה על הישר השני"), get("d2", "כיוון הישר השני")];
    return { given: `נתונים הישרים $\\underline{x} = ${vec(p)} + t${vec(d)}$ ו-$\\underline{x} = ${vec(p2)} + s${vec(d2)}$.`, answers: twoLines(p, d, p2, d2) };
  }), [mode, raw]);
  const f = (key: string, label: string) => <Field key={key} label={label} value={raw[key]} onChange={(v) => setRaw({ ...raw, [key]: v })} hint="1, 2, -3" width={170} />;
  return (
    <ToolPanel title="מחשבון וקטורים" onClose={onClose}>
      <Choice label="מה לחשב" value={mode} onChange={setMode} options={[["two", "שני וקטורים"], ["plane", "מישור דרך 3 נקודות"], ["line-plane", "ישר ומישור"], ["lines", "שני ישרים"]]} />
      <div className="tool-row">
        {mode === "two" && [f("u", "הווקטור u"), f("v", "הווקטור v")]}
        {mode === "plane" && [f("A", "הנקודה A"), f("B", "הנקודה B"), f("C", "הנקודה C"), f("P", "נקודה P (לא חובה)")]}
        {(mode === "line-plane" || mode === "lines") && [f("p", "נקודה על הישר"), f("d", "כיוון הישר")]}
        {mode === "line-plane" && [f("n", "הנורמל (a, b, c)"), <Field key="k" label="d במשוואה ax+by+cz+d=0" value={raw.k} onChange={(v) => setRaw({ ...raw, k: v })} width={170} />]}
        {mode === "lines" && [f("p2", "נקודה על הישר השני"), f("d2", "כיוון הישר השני")]}
      </div>
      {error && <Problem text={error} />}
      {value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(value.given)}>הוסף את הנתונים ללוח</button>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
