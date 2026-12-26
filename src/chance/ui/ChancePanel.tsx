import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { useFourUnits } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { binomialWays, drawsWays, stagesWays, tableWays } from "../../ways/chance";
import type { Way } from "../../ways/common";
import { OtherWay } from "../../ways/ui/OtherWay";
import { solveBinomial, type BinomialGoal } from "../binomial";
import type { Chance } from "../common";
import { solveTable } from "../table";
import { solveDraws, solveStages, type DrawGoal, type Group, type StageGoal } from "../tree";
import { QuickBinomial, QuickTable } from "./Quick";

type Mode = "stages" | "draws" | "table" | "binomial";
const MODES: [Mode, string][] = [["stages", "עץ"], ["draws", "הוצאה מכד"], ["table", "טבלה"], ["binomial", "בינומית"]];
const STAGE: [StageGoal, string][] = [["total", "ההסתברות של המאורע"], ["bayes", "הקבוצה, אם המאורע קרה"], ["bayesNot", "הקבוצה, אם המאורע לא קרה"], ["both", "גם הקבוצה וגם המאורע"]];
const DRAW: [DrawGoal, string][] = [["exactly", "בדיוק כך וכך מהצבע הראשון"], ["least", "לפחות כך וכך מהצבע הראשון"], ["allFirst", "כולם מהצבע הראשון"], ["same", "כולם מאותו צבע"], ["different", "כולם מצבעים שונים"], ["sameFirst", "כולם מהראשון, אם ידוע: אותו צבע"], ["firstGiven", "כולם מהראשון, אם ידוע: לפחות כך וכך"]];
const BINOMIAL: [BinomialGoal, string][] = [["exactly", "בדיוק k"], ["least", "לפחות k"], ["most", "לכל היותר k"], ["between", "בין שני מספרים"], ["given", "לפחות k, אם ידוע לפחות j"], ["findP", "מציאת p, לפי לפחות הצלחה אחת"], ["ratio", "מציאת p, לפי יחס"], ["findN", "כמה ניסויים צריך"]];
const GROUPS: Group[] = [{ name: "בנים", p: "0.4", q: "0.3" }, { name: "בנות", p: "", q: "0.5" }];
const BAG = [{ name: "אדומים", count: "5" }, { name: "כחולים", count: "3" }];
const TABLES: [string, string, string][] = [
  ["נתון מותנה", "P(A)=0.6, P(B|A)=0.5, P(B|A')=0.25", "P(A|B)"],
  ["איחוד", "P(A)=0.6, P(B)=0.5, P(A∪B)=0.8", "P(A|B')"],
  ["עם נעלם", "P(A|B)=0.8, P(A|B')=0.3, P(A)=0.5", "P(B|A)"],
];

/** A table can be written as data or typed into its cells, and a binomial question has a quick answer too. */
const HOW = {
  table: [["full", "נתונים, עם כל הדרך"], ["quick", "למלא טבלה, גם עם נעלם"]],
  binomial: [["full", "כל הדרך"], ["quick", "תשובה מהירה, כל תנאי"]],
} as const;

/** The rows of the groups and of the colours: the same buttons for both. */
function Rows<T>({ rows, set, empty, most, children }: { rows: T[]; set: (rows: T[]) => void; empty: T; most: number; children: (row: T, change: (part: Partial<T>) => void, i: number) => React.ReactNode }) {
  return (
    <>
      {rows.map((row, i) => (
        <div className="tool-row" key={i}>
          {children(row, (part) => set(rows.map((x, j) => (j === i ? { ...x, ...part } : x))), i)}
          {rows.length > 2 && <button type="button" className="btn small" aria-label={`הסר את שורה ${i + 1}`} onClick={() => set(rows.filter((_, j) => j !== i))}>הסר</button>}
        </div>
      ))}
      {rows.length < most && <div className="tool-row"><button type="button" className="btn small" onClick={() => set([...rows, empty])}>הוסף שורה</button></div>}
    </>
  );
}

export function ChancePanel({ board, onClose }: ToolProps) {
  const four = useFourUnits();
  const [kept, setMode] = useKept<Mode>("chance.mode", "stages");
  const mode = four && kept === "binomial" ? "stages" : kept;
  const [how, setHow] = useKept<"full" | "quick">("chance.how", "full");
  const quick = how === "quick" && (mode === "table" || mode === "binomial");
  const [groups, setGroups] = useKept<Group[]>("chance.groups", GROUPS);
  const [event, setEvent] = useKept("chance.event", "משחקים");
  const [stage, setStage] = useKept<StageGoal>("chance.stage", "bayes");
  const [which, setWhich] = useKept("chance.which", 0);
  const [bag, setBag] = useKept("chance.bag", BAG);
  const [draws, setDraws] = useKept("chance.draws", "2");
  const [back, setBack] = useKept("chance.back", false);
  const [goal, setGoal] = useKept<DrawGoal>("chance.goal", "exactly");
  const [some, setSome] = useKept("chance.some", "1");
  const [data, setData] = useKept("chance.data", TABLES[0][1]);
  const [ask, setAsk] = useKept("chance.ask", TABLES[0][2]);
  const [independent, setIndependent] = useKept("chance.independent", true);
  const [b, setB] = useKept("chance.binomial", { goal: "exactly" as BinomialGoal, n: "5", p: "0.3", k: "2", j: "4", q: "0.9" });
  const { value, error } = useMemo(
    () => attempt(() => {
      if (quick) return null;
      const both = <T,>(ask: T, solve: (ask: T) => Chance, other: (ask: T, main: Chance) => Way[]) => { const answer = solve(ask); return { answer, ways: other(ask, answer) }; };
      if (mode === "stages") return both({ groups, event, goal: stage, which }, solveStages, stagesWays);
      if (mode === "draws") return both({ colours: bag, draws: Number(draws), back, goal, k: Number(some.trim() || NaN) }, solveDraws, drawsWays);
      if (mode === "table") return both({ data, ask, independent }, solveTable, tableWays);
      return both(b, solveBinomial, binomialWays);
    }),
    [quick, mode, groups, event, stage, which, bag, draws, back, goal, some, data, ask, independent, b],
  );
  const input = (id: "n" | "p" | "k" | "j" | "q", label: string) => <Field label={label} value={b[id]} onChange={(v) => setB({ ...b, [id]: v })} width={80} />;
  const named = (i: number) => groups[i]?.name.trim() || `קבוצה ${i + 1}`;
  const drawing = { stages: "העץ", draws: "העץ", table: "הטבלה", binomial: "התרשים" }[mode];
  return (
    <ToolPanel
      title="הסתברות בצעדים"
      onClose={onClose}
      footer={quick ? undefined : <button className="btn primary" disabled={!value?.answer.sketch.length} onClick={() => value && board.diagram(value.answer.sketch)}>{`הוסף את ${drawing}`}</button>}
    >
      <Choice label="סוג השאלה" value={mode} onChange={setMode} options={four ? MODES.filter(([id]) => id !== "binomial") : MODES} />
      {(mode === "table" || mode === "binomial") && <Choice label="איך" value={how} onChange={setHow} options={HOW[mode]} />}
      {quick && (mode === "table" ? <QuickTable board={board} /> : <QuickBinomial board={board} />)}
      {mode === "stages" && (
        <>
          <Field label="המאורע" value={event} onChange={setEvent} width={140} />
          <Rows rows={groups} set={setGroups} empty={{ name: "", p: "", q: "" }} most={4}>
            {(g, change) => (
              <>
                <Field label="הקבוצה" value={g.name} onChange={(name) => change({ name })} width={90} />
                <Field label="ההסתברות שלה" value={g.p} onChange={(p) => change({ p })} width={80} />
                <Field label="המאורע בתוכה" value={g.q} onChange={(q) => change({ q })} width={80} />
              </>
            )}
          </Rows>
          <p className="tool-hint">הסתברות של קבוצה אחת אפשר להשאיר ריקה. כותבים 0.3, ‏1/4 או 25%.</p>
          <div className="tool-row">
            <Pick label="מה מחפשים" value={stage} onChange={setStage} options={STAGE} />
            {stage !== "total" && <Pick label="הקבוצה" value={String(Math.min(which, groups.length - 1))} onChange={(v) => setWhich(Number(v))} options={groups.map((_, i) => [String(i), named(i)] as [string, string])} />}
          </div>
        </>
      )}
      {mode === "draws" && (
        <>
          <Rows rows={bag} set={setBag} empty={{ name: "ירוקים", count: "2" }} most={4}>
            {(c, change, i) => (
              <>
                <Field label={i ? "הצבע" : "הצבע הראשון"} value={c.name} onChange={(name) => change({ name })} width={100} />
                <Field label="כמה כדורים" value={c.count} onChange={(count) => change({ count })} width={70} />
              </>
            )}
          </Rows>
          <div className="tool-row">
            <Field label="כמה מוציאים" value={draws} onChange={setDraws} width={70} />
            <Choice label="החזרה" value={back ? "with" : "without"} onChange={(v) => setBack(v === "with")} options={[["without", "בלי החזרה"], ["with", "עם החזרה"]]} />
          </div>
          <div className="tool-row">
            <Pick label="מה מחפשים" value={goal} onChange={setGoal} options={DRAW} />
            {(goal === "exactly" || goal === "least" || goal === "firstGiven") && <Field label="כמה" value={some} onChange={setSome} width={60} />}
          </div>
        </>
      )}
      {mode === "table" && !quick && (
        <>
          <Field label="הנתונים" value={data} onChange={setData} width={330} />
          <Examples list={TABLES} use={(d, a) => { setData(d); setAsk(a); }} />
          <Field label="מה מחפשים" value={ask} onChange={setAsk} width={140} />
          <p className="tool-hint">מפרידים בפסיקים. משלים כותבים בגרש: A'. חיתוך ∩ אפשר לכתוב גם &amp;, ואיחוד ∪ גם U.</p>
          <Check label="לבדוק אם המאורעות בלתי תלויים" value={independent} onChange={setIndependent} />
        </>
      )}
      {mode === "binomial" && !quick && (
        <>
          <Pick label="מה מחפשים" value={b.goal} onChange={(next) => setB({ ...b, goal: next, ...(next === "ratio" ? { q: "2", k: "3", j: "2" } : next === "findP" || next === "findN" ? { q: "0.9" } : next === "between" ? { k: "2", j: "4" } : next === "given" ? { k: "3", j: "1" } : {}) })} options={BINOMIAL} />
          <div className="tool-row">
            {b.goal !== "findN" && input("n", "מספר הניסויים n")}
            {b.goal !== "findP" && b.goal !== "ratio" && input("p", "ההסתברות p")}
            {!/find/.test(b.goal) && input("k", b.goal === "between" ? "מ-" : "k")}
            {b.goal === "between" && input("j", "עד")}
            {b.goal === "given" && input("j", "j שידוע")}
            {b.goal === "ratio" && <>{input("j", "לעומת j")}{input("q", "פי כמה")}</>}
            {/find/.test(b.goal) && input("q", "ההסתברות ללפחות הצלחה אחת")}
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value.answer} board={board} />
          <OtherWay ways={value.ways} board={board} />
          {value.answer.sketch.length > 0 && <Covered title={drawing} skeletons={value.answer.sketch} />}
        </>
      )}
    </ToolPanel>
  );
}
