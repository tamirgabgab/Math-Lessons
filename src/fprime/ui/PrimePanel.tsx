import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { useFourUnits } from "../../profiles/scope";
import { ToolPanel } from "../../ui/ToolPanel";
import { byAreas, type AreaTable } from "../areas";
import { conclude, type PrimeAsk } from "../conclude";
import { move, type MoveAsk } from "../transform";

const r = String.raw;
type Topic = "conclude" | "areas" | "move";
type Way = "formula" | "points";
type Points = Pick_<PrimeAsk, "zeros" | "turns" | "positive" | "through">;
type Pick_<T, K extends keyof T> = { [P in K]: T[P] };
type Moves = Omit<MoveAsk, "way" | "formula">;

const PRIMES: [string, string, string][] = [["פולינום", r`f'(x)=3x^2-12x+9`, "(0, 2)"], ["נוגעת בציר", r`f'(x)=x^2(x-3)`, ""], ["מנה", r`f'(x)=\frac{x-2}{x}`, "(1, 3)"], ["מעריכית", r`f'(x)=(x-1)e^x`, "(0, 1)"]];
const DRAWN: [string, Points][] = [
  ["שלושה אפסים", { zeros: "-2, 1, 4", turns: "(-1, 3), (2.5, -4)", positive: false, through: "(1, 5)" }],
  ["נוגעת בציר", { zeros: "-1", turns: "(1, 4), (3, 0)", positive: false, through: "" }],
  ["תמיד חיובית", { zeros: "", turns: "(1, 4), (3, 1)", positive: true, through: "" }],
  ["רק אפסים", { zeros: "0, 3", turns: "", positive: true, through: "" }],
];
const TABLES: [string, AreaTable][] = [
  ["מוצאים ערכים", { xs: "0, 2, 5", values: "5, ?, ?", areas: "4, 9", signs: "- +" }],
  ["מוצאים שטחים", { xs: "-1, 1, 3", values: "2, 6, 1", areas: "?, ?", signs: "" }],
  ["הערך באמצע", { xs: "0, 3, 4", values: "?, 7, ?", areas: "5, 2", signs: "+ -" }],
];
const KNOWN: Omit<Moves, "g"> = { max: "(1, 4)", min: "(3, -2)", bends: "(2, 1)", zeros: "", verticals: "", levels: "" };
const MOVES: [string, string][] = [["הזזה", "f(x-3)+1"], ["שיקוף ומתיחה", "-2f(x)"], ["כיווץ", "f(2x)"], ["שיקוף בציר y", "f(-x)"], ["הכול יחד", "3-2f(2x+4)"]];

/** From the graph of the derivative to the function. */
export function PrimePanel({ board, onClose, selected }: ToolProps) {
  const noBends = useFourUnits();
  const [topic, setTopic] = useKept<Topic>("fprime.topic", "conclude");
  const [way, setWay] = useKept<Way>("fprime.way", "formula");
  const [formula, field, setFormula] = useFormula("fprime.f", PRIMES[0][1], selected?.includes("'") ? selected : undefined, () => undefined);
  const [through, setThrough] = useKept("fprime.through", PRIMES[0][2]);
  const [points, setPoints] = useKept<Points>("fprime.points", DRAWN[0][1]);
  const [table, setTable] = useKept<AreaTable>("fprime.areas", TABLES[0][1]);
  const [moveWay, setMoveWay] = useKept<Way>("fprime.moveWay", "points");
  const [f, moved, setF] = useFormula("fprime.move", r`f(x)=x^3-3x`, undefined, () => undefined);
  const [moves, setMoves] = useKept<Moves>("fprime.moves", { ...KNOWN, g: MOVES[0][1] });

  const first = useMemo(() => attempt(() => (topic === "conclude" ? conclude(way === "formula" ? { way, formula, zeros: "", turns: "", positive: true, through, noBends } : { way, formula: "", ...points, noBends }) : null)), [topic, way, formula, through, points, noBends]);
  const second = useMemo(() => attempt(() => (topic === "areas" ? byAreas(table) : null)), [topic, table]);
  const third = useMemo(() => attempt(() => (topic === "move" ? move({ ...moves, way: moveWay, formula: f, noBends }) : null)), [topic, moves, moveWay, f, noBends]);
  const error = first.error ?? second.error ?? third.error;
  const text = <T extends object>(from: T, set: (next: T) => void) => (id: keyof T & string, label: string, width: number | string = "100%", hint?: string) => <Field key={id} label={label} value={String(from[id])} onChange={(v) => set({ ...from, [id]: v })} width={width} hint={hint} />;
  const [P, T, M] = [text(points, setPoints), text(table, setTable), text(moves, setMoves)];
  const picture = first.value?.sketch ?? second.value?.sketch ?? third.value?.sketch;
  const start = first.value?.given ?? null;

  return (
    <ToolPanel
      title="גרף הנגזרת והקשר ל-f"
      onClose={onClose}
      footer={
        <>
          {start && <button className="btn" onClick={() => board.diagram(start)}>הוסף את הגרף של f′</button>}
          <button className="btn primary" disabled={!picture} onClick={() => picture && board.diagram(picture)}>{topic === "conclude" ? "הוסף את שני הגרפים" : "הוסף את הציור"}</button>
          {first.value?.seed && <GraphButton board={board} seed={first.value.seed} slot="fprime">הוסף גרף</GraphButton>}
        </>
      }
    >
      <Pick label="השאלה" value={topic} onChange={setTopic} options={[["conclude", "מהגרף של הנגזרת לתכונות של f"], ["areas", "שטחים מתחת לנגזרת וערכים של f"], ["move", "הזזה, שיקוף ומתיחה: f(x-a)+c, f(ax)"]]} />
      {topic === "conclude" && (
        <>
          <Choice label="הנגזרת נתונה" value={way} onChange={setWay} options={[["formula", "נוסחה"], ["points", "נקודות מהגרף"]]} />
          {way === "formula" ? (
            <>
              {field("הנגזרת")}
              <Examples list={PRIMES} use={(latex, point) => { setFormula(latex); setThrough(point); }} />
              <Field label="נקודה על הגרף של f (אפשר להשאיר ריק)" value={through} onChange={setThrough} width={110} />
            </>
          ) : (
            <>
              <Examples list={DRAWN} use={(values) => setPoints(values)} />
              {P("zeros", "איפה f′ חותכת את ציר x")}
              {P("turns", "נקודות הקיצון של f′", "100%", "בצורה (1, 4), (3, -2). נקודה שבה הגרף רק נוגע בציר: (3, 0)")}
              {!points.turns.trim() && <Choice label="משמאל לאפס הראשון f′" value={points.positive ? "+" : "-"} onChange={(s) => setPoints({ ...points, positive: s === "+" })} options={[["+", "חיובית"], ["-", "שלילית"]]} />}
              {P("through", "נקודה על הגרף של f (אפשר להשאיר ריק)", 110)}
            </>
          )}
        </>
      )}
      {topic === "areas" && (
        <>
          <Examples list={TABLES} use={(values) => setTable(values)} />
          {T("xs", "ערכי x: איפה f′ חותכת את הציר, והקצוות")}
          {T("signs", "f′ מעל הציר (+) או מתחתיו (-) בכל קטע", 110, "אפשר להשאיר ריק כשיודעים את הערכים של f")}
          {T("areas", "השטח בכל קטע")}
          {T("values", "ערכי f בנקודות האלה")}
          <p className="tool-hint">במקום מה שלא יודעים כותבים סימן שאלה.</p>
        </>
      )}
      {topic === "move" && (
        <>
          <Choice label="הפונקציה f נתונה" value={moveWay} onChange={setMoveWay} options={[["points", "נקודות"], ["formula", "נוסחה"]]} />
          {moveWay === "formula" ? moved("הפונקציה f", [["פולינום", r`f(x)=x^3-3x`], ["מנה", r`f(x)=\frac{x^2+1}{x-1}`], ["שורש", r`f(x)=x\sqrt{4-x}`]]) : (
            <>
              {M("max", "נקודות מקסימום של f")}
              {M("min", "נקודות מינימום של f")}
              {!noBends && M("bends", "נקודות פיתול של f")}
              <div className="tool-row">
                {M("zeros", "חיתוך עם ציר x", 90)}
                {M("verticals", "אסימפטוטות x =", 80)}
                {M("levels", "אסימפטוטות y =", 80)}
              </div>
            </>
          )}
          {M("g", "הפונקציה החדשה g(x) =", 140)}
          <Examples list={MOVES} use={(g) => { setMoves({ ...moves, g }); if (moveWay === "formula" && !f.trim()) setF(r`f(x)=x^3-3x`); }} />
        </>
      )}
      {error && <Problem text={error} />}
      {first.value && (
        <>
          <Solution answer={first.value} board={board}><section className="tool-section" aria-label="הגרף של הנגזרת"><h3>הגרף של f′</h3><Preview skeletons={first.value.given} /></section></Solution>
          <Covered title="שני הגרפים, זה מתחת לזה" skeletons={first.value.sketch} />
        </>
      )}
      {second.value && <><Solution answer={second.value} board={board}><Preview skeletons={second.value.sketch} /></Solution></>}
      {third.value && <><Solution answer={third.value} board={board} /><Covered title="שני הגרפים" skeletons={third.value.sketch} /></>}
    </ToolPanel>
  );
}
