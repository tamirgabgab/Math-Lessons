import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { simPicture } from "../../sim";
import { tripleState } from "../../sim/triple";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { BODIES, kindOf, SYSTEMS, type BodyId, type Sys } from "../bodies";
import { readDensity, solveTriple, TASKS, type Task } from "../triple";

const r = String.raw;
/** Title, body, its sizes in one string, the function. */
const EXAMPLES: [string, string, string, string][] = [
  ["חרוט", "cone", "1|1", "z"],
  ["כדור", "ball", "1", "x^2+y^2+z^2"],
  ["פירמידה מתחת למישור", "tetra", "x+y+z=1", "x"],
  ["קערה", "bowl", "4", r`\sqrt{x^2+y^2}`],
  ["בין שני פרבולואידים", "between", "x^2+y^2|2-x^2-y^2|1", "z"],
  ["גביע גלידה", "icecream", "2|π/4", "z"],
  ["קליפה", "shell", "1|2", r`\frac{1}{x^2+y^2+z^2}`],
  ["כדור עם קדח", "hole", "2|1", "x^2+y^2"],
  ["מעריכית בכדור", "ball", "1", r`e^{(x^2+y^2+z^2)^{\frac{3}{2}}}`],
  ["גבולות שלי", "own", "0|1|0|x|0|x+y", "y^2"],
];
/** What an equation on the board can be: an integrand in x, y and z. */
const reads = (l: string) => { if (/=/.test(l) || !/z/.test(l)) throw new Error("not an integrand"); readDensity(l); };

export function TriplePanel({ board, onClose, selected }: ToolProps) {
  const [task, setTask] = useKept<Task>("triple.task", "integral");
  const [kind, setKind] = useKept<BodyId>("triple.body", "cone");
  const [sys, setSys] = useKept<Sys | "auto">("triple.sys", "auto");
  const [given, setGiven] = useKept<Record<string, string[]>>("triple.parts", {});
  const [latex, field, setLatex] = useFormula("triple.f", "z", selected, reads);
  const own = kindOf(kind);
  const parts = own.parts.map((p, i) => given[kind]?.[i] ?? p.initial);
  // the other coordinates are offered only where the body has them
  const ways = useMemo(() => attempt(() => Object.keys(kindOf(kind).build(parts).ways) as Sys[]).value ?? [], [kind, parts.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  const wanted = sys !== "auto" && ways.includes(sys) ? sys : "auto";
  const { value, error } = useMemo(() => attempt(() => {
    const answer = solveTriple(task, kind, parts, latex, wanted);
    const state = tripleState(kind, answer.sys, parts);
    const picture = simPicture("triple", state, ["*"]);
    return { answer, state, picture, url: svgToDataURL(picture.svg) };
  }), [task, kind, parts.join("|"), latex, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ToolPanel title="אינטגרל משולש" onClose={onClose}>
      <Pick<Task> label="השאלה" value={task} onChange={setTask} options={TASKS} />
      <Examples list={EXAMPLES} use={(id, list, f) => { setKind(id as BodyId); setGiven({ ...given, [id]: list.split("|") }); setLatex(f); setSys("auto"); }} />
      <Pick<BodyId> label="הגוף" value={kind} onChange={setKind} options={BODIES.map((b) => [b.id, b.title] as [BodyId, string])} />
      <div className="tool-row">
        {own.parts.map((p, i) => <Field key={p.label} label={p.label} value={parts[i]} onChange={(v) => setGiven({ ...given, [kind]: parts.map((o, j) => (j === i ? v : o)) })} width={p.formula ? 150 : 100} />)}
      </div>
      {ways.length > 1 && <Pick<Sys | "auto"> label="קואורדינטות" value={wanted} onChange={setSys} options={[["auto", "הנוחות ביותר"], ...ways.map((w) => [w, SYSTEMS[w].title] as [Sys, string])]} />}
      {task !== "volume" && field(task === "centre" || task === "inertia" ? "הצפיפות (1 לגוף אחיד)" : "הפונקציה f(x, y, z)")}
      {error && <Problem text={error} />}
      {value && (
        <Solution answer={value.answer} board={board}>
          <SimPreview src={value.url} alt={`ציור: ${own.title}`} add={() => board.picture(value.picture)} />
          <div className="tool-row">
            <button className="btn small" onClick={() => board.picture(value.picture)}>הוסף את הציור</button>
            <button className="btn small" onClick={() => board.simulation("triple", value.state)}>הוסף הדמיה של הגוף</button>
          </div>
        </Solution>
      )}
    </ToolPanel>
  );
}
