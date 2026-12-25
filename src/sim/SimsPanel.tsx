import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { need } from "../draw/nice";
import { attempt, Field, Problem, useKept } from "../draw/ui";
import { useFormula } from "../analysis/ui/useFormula";
import { svgToDataURL } from "../math/latexToSvg";
import { answersHidden } from "../settings";
import { ToolPanel } from "../ui/ToolPanel";
import { ALL, SIM_GROUPS, SIMS, simPicture } from "./index";
import { compile } from "./plane";
import type { SimId, SimState } from "./types";

const EXAMPLES = [["פרבולה", "f(x)=x^2"], ["סינוס", "f(x)=\\sin x"], ["שורש", "f(x)=\\sqrt{x}"], ["ערך מוחלט", "f(x)=\\left|x\\right|"]] as const;
const reads = (latex: string) => void compile(latex);

/** The state of a simulation of a function on [a, b]. `p` is the point it looks at. */
const ON_FUNCTION: Partial<Record<SimId, { range: string; point?: string; make: (latex: string, a: number, b: number, p: number) => SimState }>> = {
  secant: { range: "ציר x, מ-", make: (latex, a, b) => ({ latex, x0: Number((a + (b - a) * 0.4).toPrecision(3)), h: Number(((b - a) * 0.3).toPrecision(3)), left: a, right: b }) },
  riemann: { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, left: a - (b - a) / 4, right: b + (b - a) / 4 }) },
  limit: { range: "ציר x, מ-", point: "הנקודה a", make: (latex, left, right, a) => ({ latex, a, left, right, auto: true }) },
  taylor: { range: "ציר x, מ-", point: "המרכז a", make: (latex, left, right, at) => ({ latex, at, left, right, x: Number((at + (right - at) / 2).toPrecision(3)) }) },
  "mean-value": { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, t: a + (b - a) / 4, left: a - (b - a) / 5, right: b + (b - a) / 5 }) },
  solid: { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, x: (a + b) / 2 }) },
};

/** Picks a simulation and, where it works on a function, the function and the part of the axis. */
export function SimsPanel({ board, onClose, selected, editing }: ToolProps) {
  const [kept, setId] = useKept<SimId>("sims.id", "inscribed");
  // an equation that was selected on the board is there to be used
  const [latex, field] = useFormula("sims.f", "f(x)=x^2", selected, reads);
  const [from, setFrom] = useKept("sims.from", "0");
  const [to, setTo] = useKept("sims.to", "2");
  const [point, setPoint] = useKept("sims.point", "1");
  // dynamic geometry is added by its own tool
  const id = kept in SIMS && kept !== "geo" ? kept : "secant";
  const sim = SIMS[id];
  const onFunction = ON_FUNCTION[id];
  const { value, error } = useMemo(() => attempt((): SimState | undefined => {
    if (!onFunction) return undefined;
    const c = compile(latex);
    const [a, b] = [need(from, "מ-"), need(to, "עד")];
    if (!(a < b)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
    if (!Array.from({ length: 41 }, (_, i) => c.f(a + ((b - a) * i) / 40)).some(Number.isFinite)) throw new Error("הפונקציה לא מוגדרת בקטע הזה");
    const p = onFunction.point ? need(point, onFunction.point) : a;
    if (p < a || p > b) throw new Error(`${onFunction.point} צריכה להיות בין ${from} ל-${to}`.replace("המרכז a צריכה", "המרכז a צריך"));
    return onFunction.make(latex, a, b, p);
  }), [onFunction, latex, from, to, point]);
  const picture = useMemo(() => (error ? null : svgToDataURL(simPicture(id, value ?? undefined, answersHidden() ? [] : [ALL]).svg)), [id, value, error]);
  return (
    <ToolPanel
      title="הדמיות"
      onClose={onClose}
      footer={<button className="btn primary" disabled={error !== null} onClick={() => board.simulation(id, value ?? undefined)}>{editing ? "עדכן את ההדמיה" : "הוסף את ההדמיה"}</button>}
    >
      {!editing && SIM_GROUPS.map((group) => (
        <div key={group.title} className="tool-section" role="group" aria-label={group.title}>
          <h3>{group.title}</h3>
          <div className="chips">
            {group.sims.map((s) => <button key={s} type="button" className={`chip-btn ${s === id ? "on" : ""}`} aria-pressed={s === id} onClick={() => setId(s)}>{SIMS[s].title}</button>)}
          </div>
        </div>
      ))}
      <p className="tool-hint">{sim.about}</p>
      {onFunction && (
        <>
          {field("הפונקציה", EXAMPLES)}
          <div className="tool-row">
            <Field label={onFunction.range} value={from} onChange={setFrom} width={100} />
            <Field label="עד" value={to} onChange={setTo} width={100} />
            {onFunction.point && <Field label={onFunction.point} value={point} onChange={setPoint} width={100} />}
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {picture && <img className="sim-preview" src={picture} alt={`תצוגה מקדימה: ${sim.title}`} />}
    </ToolPanel>
  );
}
