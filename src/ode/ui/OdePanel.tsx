import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { desmosNumber, type GraphSeed } from "../../graph/seed";
import { evaluate, toLatex, type Expr } from "../../investigate/expr";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { INK } from "../../sim/svg";
import type { SimState } from "../../sim/types";
import { ToolPanel } from "../../ui/ToolPanel";
import { frameOf, springOf } from "../pictures";
import { solveFirst, WAYS, type OdeSolution, type Way } from "../first";
import { readOde, type Ode } from "../read";
import { PATHS, solveSecond, type Path } from "../second";

const r = String.raw;
const EXAMPLES: Record<"first" | "second", [string, string][]> = {
  first: [
    ["הפרדת משתנים", r`y'=xy,\ y(0)=2`],
    ["לינארית", r`y'+\frac{2}{x}y=x`],
    ["הומוגנית", r`y'=\frac{x^2+y^2}{xy}`],
    ["ברנולי", r`y'+y=xy^2`],
    ["מדויקת", r`(2xy+1)dx+(x^2+2y)dy=0`],
    ["לוגיסטית", r`y'=y(1-y),\ y(0)=\frac{1}{4}`],
  ],
  second: [
    ["שני שורשים", r`y''-5y'+6y=0,\ y(0)=1,\ y'(0)=0`],
    ["שורש כפול", r`y''-4y'+4y=0`],
    ["מרוכבים", r`y''+2y'+5y=0`],
    ["ניחוש", r`y''-3y'+2y=x^2`],
    ["תהודה", r`y''+4y=\cos 2x`],
    ["וריאציה", r`y''+y=\frac{1}{\cos x}`],
    ["אוילר", r`x^2y''-2xy'+2y=0`],
  ],
};
const COLORS = [INK.blue, INK.purple];

/** The family of curves with a slider for every constant, and the solution of the conditions in red. */
function graphOf(e: Ode, s: OdeSolution, bounds?: SimState): GraphSeed | null {
  const names = e.order === 1 ? ["C"] : ["C_1", "C_2"];
  const curve = (Y: Expr) => `y=${toLatex(Y)}`;
  const family = s.general.map((Y, i) => ({ latex: curve(Y), color: COLORS[i % 2] }));
  const closed = s.implicit ? [{ latex: `${toLatex(s.implicit[0])}=${toLatex(s.implicit[1])}`, color: INK.blue }] : [];
  const used = [...family, ...closed];
  if (!used.length && !s.particular) return null;
  const sliders = names.filter((n) => used.some((x) => x.latex.includes(n)));
  const [at, value] = e.conditions[0]?.order === 0 ? [evaluate(e.conditions[0].at, {}), evaluate(e.conditions[0].value, {})] : [NaN, NaN];
  return {
    expressions: [
      ...sliders.map((n) => ({ latex: `${n}=1`, slider: { min: -5, max: 5, step: 0.1, caption: n === "C" ? "הקבוע" : n === "C_1" ? "הקבוע הראשון" : "הקבוע השני" } })),
      ...used,
      ...(s.particular ? [{ latex: curve(s.particular), color: INK.red }] : []),
      ...(Number.isFinite(at) ? [{ latex: `\\left(${desmosNumber(at)},${desmosNumber(value)}\\right)`, color: INK.line }] : []),
    ],
    ...(bounds ? { bounds: { left: Number(bounds.left), right: Number(bounds.right), bottom: Number(bounds.low), top: Number(bounds.high) } } : {}),
  };
}

export function OdePanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("ode.equation", r`y'=xy,\ y(0)=2`, selected, readOde);
  const [kind, setKind] = useKept<"first" | "second">("ode.kind", "first");
  const [way, setWay] = useKept<string>("ode.way", "");
  const { value, error } = useMemo(() => attempt(() => {
    const e = readOde(latex);
    if (e.order === 1) {
      const s = solveFirst(e, way as Way);
      return { e, s, now: s.way as string, ways: s.ways.map((w): [string, string] => [w, WAYS[w]]) };
    }
    const s = solveSecond(e, way in PATHS ? (way as Path) : "guess");
    return { e, s, now: s.path ?? "", ways: s.paths.map((w): [string, string] => [w, PATHS[w]]) };
  }), [latex, way]);
  // the direction field is there also for an equation without a formula
  const pictures = useMemo((): { slope?: SimState; spring?: SimState } => {
    try {
      const e = readOde(latex);
      return e.order === 1 ? { slope: frameOf(e, value?.s.particular) } : { spring: springOf(e) ?? undefined };
    } catch {
      return {};
    }
  }, [latex, value]);
  const graph = value && graphOf(value.e, value.s, pictures.slope);
  return (
    <ToolPanel title="מד״ר בצעדים" onClose={onClose}>
      <Choice<"first" | "second"> label="דוגמאות של" value={kind} onChange={setKind} options={[["first", "סדר ראשון"], ["second", "סדר שני"]]} />
      {field("המשוואה, ואחרי פסיק תנאי ההתחלה", EXAMPLES[kind])}
      {error && <Problem text={error} />}
      {value && (
        <>
          {!value.s.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          {value.ways.length > 1 && <Choice label="הדרך" value={value.now} onChange={setWay} options={value.ways} />}
          <StepList title="הפתרון" steps={value.s.steps} board={board} explained />
          {value.s.note && <p className="tool-hint"><ParaView source={value.s.note} fontSize={13} /></p>}
        </>
      )}
      <div className="tool-row">
        {pictures.slope && <button className="btn small" onClick={() => board.simulation("slope", pictures.slope!)}>הדמיה: שדה כיוונים</button>}
        {pictures.spring && <button className="btn small" onClick={() => board.simulation("spring", pictures.spring!)}>הדמיה: קפיץ וריסון</button>}
        {graph && <GraphButton board={board} seed={graph}>גרף: משפחת הפתרונות</GraphButton>}
      </div>
    </ToolPanel>
  );
}
