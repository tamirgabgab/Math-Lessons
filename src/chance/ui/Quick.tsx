import { useMemo } from "react";
import type { BoardActions } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { binomial, buildBinomialChart, conditional, inRange, probability, round4 } from "../../draw/binomial";
import { completeTable } from "../../draw/completeTable";
import { grid } from "../../draw/grid";
import { decimal, equals, need, nice, readNumber } from "../../draw/nice";
import { attempt, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";

/** The quick side of the probability tool: answers and drawings, without the way. */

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

/** Any condition, and any condition that is given: the answer at once, with the bars. */
export function QuickBinomial({ board }: { board: BoardActions }) {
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
    <>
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
    </>
  );
}

// ---------------- two-way table ----------------

const BLANK = [["", "", ""], ["", "", ""], ["", "", ""]];

/** A table with empty cells that is filled in, also with a letter in it. */
export function QuickTable({ board }: { board: BoardActions }) {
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
    <>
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
    </>
  );
}
