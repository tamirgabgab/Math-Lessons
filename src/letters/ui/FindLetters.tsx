import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { MathView } from "../../math/MathView";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { useFourUnits } from "../../profiles/scope";
import { DATA, findLetters, type Datum, type DatumKind } from "../find";

const r = String.raw;
const row = (kind: DatumKind, x = "", y = "", line = ""): Datum => ({ kind, x, y, line });
const EXAMPLES: [string, string, Datum[]][] = [
  ["קיצון אחד, שני פרמטרים", r`f(x)=x^3+ax^2+bx`, [row("extremum", "1", "4")]],
  ["ארבעה פרמטרים", r`f(x)=ax^3+bx^2+cx+d`, [row("extremum", "0", "4"), row("extremum", "2", "0")]],
  ["רציונלית", r`f(x)=\frac{ax^2+b}{x-c}`, [row("vertical", "1"), row("extremum", "3", "6")]],
  ["אסימפטוטות", r`f(x)=\frac{ax+b}{cx-4}`, [row("vertical", "2"), row("horizontal", "", "3"), row("point", "0", "1")]],
  ["מעריכית", r`f(x)=(x^2+a)e^{bx}`, [row("extremum", "1"), row("extremum", "3")]],
  ["לוגריתמית", r`f(x)=a\ln x+\frac{b}{x}`, [row("point", "1", "2"), row("extremum", "e")]],
  ["טריגונומטרית", r`f(x)=a\sin x+b\cos(2x)`, [row("extremum", "π/6", "3")]],
];

/** The letters of a function from what is given about its graph. */
export function FindLetters({ board, latex, setLatex, investigate }: { board: ToolProps["board"]; latex: string; setLatex: (l: string) => void; investigate: (l: string) => void }) {
  const four = useFourUnits();
  const [data, setData] = useKept<Datum[]>("letters.data", EXAMPLES[0][2]);
  const [known, setKnown] = useKept("letters.known", "");
  const { value, error } = useMemo(() => attempt(() => findLetters(latex, data, known)), [latex, data, known]);
  const change = (i: number, part: Partial<Datum>) => setData(data.map((d, k) => (k === i ? { ...d, ...part } : d)));
  return (
    <>
      <Examples list={EXAMPLES} use={(l, d) => { setLatex(l); setData(d); }} />
      <section className="tool-section" aria-label="הנתונים">
        <h3>הנתונים</h3>
        {data.map((d, i) => (
          <div key={i} className="tool-row datum">
            <Pick label={`נתון ${i + 1}`} value={d.kind} onChange={(kind) => change(i, { kind })} options={four ? DATA.filter(([k]) => k !== "inflection") : DATA} />
            {d.kind !== "horizontal" && d.kind !== "relation" && <Field label="x =" value={d.x} onChange={(x) => change(i, { x })} width={64} />}
            {(d.kind === "point" || d.kind === "horizontal" || d.kind === "extremum" || d.kind === "inflection" || d.kind === "slope") && (
              <Field label={d.kind === "slope" ? "השיפוע" : "y ="} value={d.y} onChange={(y) => change(i, { y })} width={64} hint={d.kind === "extremum" || d.kind === "inflection" ? "לא חובה" : undefined} />
            )}
            {(d.kind === "tangent" || d.kind === "relation") && <Field label={d.kind === "tangent" ? "המשיק" : "השוויון"} value={d.line} onChange={(line) => change(i, { line })} width={110} hint={d.kind === "tangent" ? "y=3x-1" : "a+b=5"} />}
            {data.length > 1 && <button className="btn small" aria-label={`הסר את נתון ${i + 1}`} onClick={() => setData(data.filter((_, k) => k !== i))}>✕</button>}
          </div>
        ))}
        {data.length < 6 && <button className="btn small" onClick={() => setData([...data, row("point", "0", "0")])}>הוסף נתון</button>}
      </section>
      <Field label="תנאים על הפרמטרים (לא חובה)" value={known} onChange={setKnown} hint="למשל a>0" />
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board} />
          <Covered title="הציור" skeletons={value.sketch} />
          <div className="tool-row">
            <button className="btn primary" onClick={() => void board.diagram(value.sketch)}>הוסף ציור</button>
            <GraphButton board={board} seed={value.seed} slot="study">הוסף גרף</GraphButton>
            {value.functions.map((f) => (
              <button key={f.latex} className="btn" onClick={() => investigate(f.latex)}>
                חקור את הפונקציה{value.functions.length > 1 && <> עבור <MathView latex={f.values} fontSize={13} /></>}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
