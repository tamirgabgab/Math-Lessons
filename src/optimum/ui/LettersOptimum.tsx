import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { useFourUnits } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { letterFunction, letterSituation, LETTER_SITUATIONS } from "../letters";
import { BEYOND_FOUR } from "../situations";
import type { Goal } from "../solve";

const r = String.raw;
type Kind = (typeof LETTER_SITUATIONS)[number]["id"] | "own";
interface Facts { known: string; best: string; at: string }
const NONE: Facts = { known: "", best: "", at: "" };
const OWN: readonly (readonly [string, string, string, string, Goal, Facts])[] = [
  ["פולינום", "f(x)=x(a-x)^2", "0", "a", "max", { ...NONE, known: "a>0" }],
  ["מוצאים את a", r`f(x)=x+\frac{a}{x}`, "0", "", "min", { known: "a>0", best: "10", at: "" }],
  ["שני פרמטרים", r`f(x)=axe^{-bx}`, "", "", "max", { known: "a>0, b>0", best: "2/e", at: "1/2" }],
];

/** Extremum problems whose sizes are letters, and finding the letters from a given extremum. */
export function LettersOptimum({ board }: { board: ToolProps["board"] }) {
  const four = useFourUnits();
  const situations = LETTER_SITUATIONS.filter((s) => !(four && BEYOND_FOUR.includes(s.id)));
  const [kept, setKind] = useKept<Kind>("optimum.letters.kind", "parabola");
  const kind = kept === "own" || situations.some((s) => s.id === kept) ? kept : "parabola";
  const [sizes, setSizes] = useKept<Record<string, string[]>>("optimum.letters.sizes", {});
  const [facts, setFacts] = useKept<Record<string, Facts>>("optimum.letters.facts", { own: OWN[0][5] });
  const [latex, field, setLatex] = useFormula("optimum.letters.f", OWN[0][1], undefined, (l) => void readFunction(l));
  const [range, setRange] = useKept<readonly [string, string]>("optimum.letters.range", [OWN[0][2], OWN[0][3]]);
  const [goal, setGoal] = useKept<Goal>("optimum.letters.goal", "max");
  const own = kind === "own" ? null : LETTER_SITUATIONS.find((s) => s.id === kind)!;
  const typed = useMemo(() => own?.params.map((p, i) => sizes[own.id]?.[i] ?? p[1]) ?? [], [own, sizes]);
  const given = facts[kind] ?? NONE;
  const { value, error } = useMemo(() => attempt(() => (own ? letterSituation(own.id, typed, given) : letterFunction({ f: latex, from: range[0], to: range[1], goal }, given))), [own, typed, given, latex, range, goal]);
  const what = own?.what ?? "הערך";
  const word = (own?.goal ?? goal) === "max" ? "הגדול" : "הקטן";
  const change = (part: Partial<Facts>) => setFacts({ ...facts, [kind]: { ...given, ...part } });
  return (
    <>
      <Choice label="המצב" value={kind} onChange={setKind} options={[...situations.map((s) => [s.id, s.title] as const), ["own", "פונקציה משלי"] as const]} />
      {own ? (
        <div className="tool-row">{own.params.map(([label], i) => <Field key={`${own.id}${i}`} label={label} value={typed[i]} onChange={(t) => setSizes({ ...sizes, [own.id]: typed.map((x, k) => (k === i ? t : x)) })} width={130} />)}</div>
      ) : (
        <>
          {field("הפונקציה")}
          <Examples list={OWN} use={(f, a, b, g, known) => { setLatex(f); setRange([a, b]); setGoal(g); setFacts({ ...facts, own: known }); }} />
          <div className="tool-row">
            <Field label="התחום, מ-" value={range[0]} onChange={(v) => setRange([v, range[1]])} width={90} />
            <Field label="עד" value={range[1]} onChange={(v) => setRange([range[0], v])} width={90} />
          </div>
          <Choice label="מה מחפשים" value={goal} onChange={setGoal} options={[["max", "מקסימום"], ["min", "מינימום"]]} />
        </>
      )}
      <Field label="תנאים על האותיות (לא חובה)" value={given.known} onChange={(known) => change({ known })} width="100%" hint="למשל a>0" />
      <section className="tool-section" aria-label="מציאת האותיות">
        <h3>כדי למצוא את האותיות (לא חובה)</h3>
        <div className="tool-row">
          <Field label={`${what} ${word} ביותר הוא`} value={given.best} onChange={(best) => change({ best })} width={150} />
          <Field label="והוא מתקבל ב-x =" value={given.at} onChange={(at) => change({ at })} width={120} />
        </div>
      </section>
      <p className="tool-hint">בכל גודל אפשר לכתוב אות, מספר או ביטוי כמו 2a. עד ארבע אותיות.</p>
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board} />}
    </>
  );
}
