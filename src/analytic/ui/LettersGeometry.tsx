import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { MathView } from "../../math/MathView";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { drawFigure } from "../figure";
import { FACTS, findByFacts, inLetters, position, type Fact, type FactKind, type GeneralKind } from "../letters";

type Mode = "find" | "all" | "position";
const fact = (kind: FactKind, text = "", value = ""): Fact => ({ kind, text, value });
const FIND: [string, string, Fact[], string][] = [
  ["מעגל, שני פרמטרים", "(x-a)^2+(y-b)^2=25", [fact("point", "(0, 0)"), fact("centre", "y=x+1")], ""],
  ["מעגל משיק לציר", "(x-a)^2+(y-a)^2=b^2", [fact("point", "(1, 2)"), fact("axisY")], "a>0, b>0"],
  ["משיק למעגל", "(x-a)^2+(y-2)^2=5", [fact("tangent", "y=2x+3")], ""],
  ["מיתר ומרחק", "(x-a)^2+y^2=r^2", [fact("chord", "y=x", "2sqrt(2)"), fact("distance", "(0, 3)", "5")], "a>0, r>0"],
  ["ישר ושטח", "y=ax+b", [fact("point", "(2, 3)"), fact("area", "12")], "b>0"],
  ["פרבולה ומשיק", "y^2=2px", [fact("tangent", "y=x+3")], ""],
  ["אליפסה ומוקד", "x^2/a^2+y^2/b^2=1", [fact("focus", "(3, 0)"), fact("point", "(0, 4)")], "a>0, b>0"],
];
const ALL: { id: GeneralKind; label: string; points: string[]; curves: string[]; known: string }[] = [
  { id: "curve", label: "זיהוי עקום", points: [], curves: ["x^2+y^2-2ax+4ay=0"], known: "a>0" },
  { id: "segment", label: "קטע וישר", points: ["(a, 2a)", "(3a, -2a)"], curves: [], known: "a>0" },
  { id: "triangle", label: "משולש", points: ["(0, 0)", "(2a, 0)", "(0, 2b)"], curves: [], known: "a>0, b>0" },
  { id: "diameter", label: "מעגל לפי קוטר", points: ["(a, 0)", "(-a, 2b)"], curves: [], known: "" },
  { id: "pointLine", label: "נקודה וישר", points: ["(a, b)"], curves: ["y=2x"], known: "" },
  { id: "cross", label: "חיתוך עם ישר", points: [], curves: ["x^2+y^2=5a^2", "y=x+a"], known: "a>0" },
  { id: "touchAt", label: "משיק בנקודה", points: ["(a, 2a)"], curves: ["y^2=4ax"], known: "a>0" },
];
const POSITION: [string, string, string, string][] = [
  ["מעגל וישר", "x^2+y^2=8", "y=x+k", ""],
  ["שני מעגלים", "x^2+y^2=9", "(x-k)^2+y^2=1", ""],
  ["פרבולה וישר", "y^2=4x", "y=kx+1", ""],
  ["שני ישרים", "y=kx+1", "2x-y+k=0", ""],
  ["שלושה פרמטרים", "x^2+y^2=r^2", "y=mx+n", "r>0"],
];
const HINT: Partial<Record<FactKind, string>> = Object.fromEntries(FACTS.map(([k, , hint]) => [k, hint]));

/** Analytic geometry where the equations have letters, up to four of them. */
export function LettersGeometry({ board }: { board: ToolProps["board"] }) {
  const [mode, setMode] = useKept<Mode>("analytic.letters.mode", "find");
  const [main, setMain] = useKept("analytic.letters.main", FIND[0][1]);
  const [facts, setFacts] = useKept<Fact[]>("analytic.letters.facts", FIND[0][2]);
  const [known, setKnown] = useKept("analytic.letters.known", FIND[0][3]);
  const [kind, setKind] = useKept<GeneralKind>("analytic.letters.kind", "curve");
  // each question remembers its own texts
  const [typed, setTyped] = useKept<Record<string, string>>("analytic.letters.typed", {});
  const [pair, setPair] = useKept<[string, string, string]>("analytic.letters.pair", [POSITION[0][1], POSITION[0][2], POSITION[0][3]]);
  const task = ALL.find((t) => t.id === kind)!;
  const value = (key: string, start: string) => typed[`${kind}.${key}`] ?? start;
  const set = (key: string, v: string) => setTyped({ ...typed, [`${kind}.${key}`]: v });
  const points = task.points.map((p, i) => value(`p${i}`, p));
  const curves = task.curves.map((c, i) => value(`c${i}`, c));
  const allKnown = value("known", task.known);
  const key = JSON.stringify(mode === "find" ? [main, facts, known] : mode === "all" ? [kind, points, curves, allKnown] : pair);
  const { value: answer, error } = useMemo(() => attempt(() => {
    const a = JSON.parse(key);
    const solved = mode === "find" ? findByFacts(a[0], a[1], a[2]) : mode === "all" ? inLetters(a[0], a[1], a[2], a[3]) : position(a[0], a[1], a[2]);
    return { ...solved, drawing: drawFigure(solved.figure) };
  }), [mode, key]);
  const change = (i: number, part: Partial<Fact>) => setFacts(facts.map((f, k) => (k === i ? { ...f, ...part } : f)));

  return (
    <>
      <Choice label="מה מחפשים" value={mode} onChange={setMode} options={[["find", "הפרמטרים לפי נתונים"], ["all", "הכול באותיות"], ["position", "מצב הדדי לפי הפרמטר"]]} />
      {mode === "find" && (
        <>
          <Examples list={FIND} use={(m, f, k) => { setMain(m); setFacts(f); setKnown(k); }} />
          <Field label="המשוואה" value={main} onChange={setMain} width={220} hint="למשל (x-a)^2+y^2=b^2" />
          <section className="tool-section" aria-label="הנתונים">
            <h3>הנתונים</h3>
            {facts.map((f, i) => (
              <div key={i} className="tool-row datum">
                <Pick label={`נתון ${i + 1}`} value={f.kind} onChange={(k) => change(i, { kind: k, text: HINT[k] ?? "" })} options={FACTS.map(([k, name]) => [k, name] as const)} />
                {f.kind !== "axisX" && f.kind !== "axisY" && <Field label="הערך" value={f.text} onChange={(text) => change(i, { text })} width={100} />}
                {(f.kind === "chord" || f.kind === "distance") && <Field label={FACTS.find(([k]) => k === f.kind)![3]!} value={f.value} onChange={(v) => change(i, { value: v })} width={80} />}
                {facts.length > 1 && <button className="btn small" aria-label={`הסר את נתון ${i + 1}`} onClick={() => setFacts(facts.filter((_, k) => k !== i))}>✕</button>}
              </div>
            ))}
            {facts.length < 6 && <button className="btn small" onClick={() => setFacts([...facts, fact("point", "(0, 0)")])}>הוסף נתון</button>}
          </section>
          <Field label="תנאים על הפרמטרים (לא חובה)" value={known} onChange={setKnown} hint="למשל a>0" />
        </>
      )}
      {mode === "all" && (
        <>
          <Choice label="השאלה" value={kind} onChange={setKind} options={ALL.map((t) => [t.id, t.label] as const)} />
          <div className="tool-row">
            {points.map((p, i) => <Field key={`${kind}.p${i}`} label={`הנקודה ${points.length === 1 ? (kind === "touchAt" ? "T" : "P") : "ABC"[i]}`} value={p} onChange={(v) => set(`p${i}`, v)} width={110} />)}
            {curves.map((c, i) => <Field key={`${kind}.c${i}`} label={curves.length === 1 ? (kind === "pointLine" ? "הישר" : "המשוואה") : i ? "הישר" : "העקום"} value={c} onChange={(v) => set(`c${i}`, v)} width={190} />)}
          </div>
          <Field label="תנאים על הפרמטרים (לא חובה)" value={allKnown} onChange={(v) => set("known", v)} hint="למשל a>0" />
        </>
      )}
      {mode === "position" && (
        <>
          <Examples list={POSITION} use={(a, b, k) => setPair([a, b, k])} />
          <div className="tool-row">
            <Field label="המשוואה הראשונה" value={pair[0]} onChange={(v) => setPair([v, pair[1], pair[2]])} width={190} />
            <Field label="המשוואה השנייה" value={pair[1]} onChange={(v) => setPair([pair[0], v, pair[2]])} width={190} />
          </div>
          <Field label="תנאים על הפרמטרים (לא חובה)" value={pair[2]} onChange={(v) => setPair([pair[0], pair[1], v])} hint="למשל 0<k<5" />
        </>
      )}
      <p className="tool-hint">עד ארבעה פרמטרים. שורש כותבים <bdi dir="ltr">sqrt(2)</bdi>.</p>
      {error && <Problem text={error} />}
      {answer && (
        <>
          <Solution answer={answer} board={board} />
          <Covered title="הציור" skeletons={answer.drawing} />
          {answer.example && <p className="tool-hint">הציור הוא עבור <MathView latex={answer.example} fontSize={13} />.</p>}
          <button className="btn primary" onClick={() => void board.diagram(answer.drawing)}>הוסף את הציור</button>
        </>
      )}
    </>
  );
}
