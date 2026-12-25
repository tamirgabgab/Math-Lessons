import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { need } from "../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../draw/ui";
import { useFormula } from "../analysis/ui/useFormula";
import { svgToDataURL } from "../math/latexToSvg";
import { answersHidden } from "../settings";
import { ToolPanel } from "../ui/ToolPanel";
import { ALL, SIM_LIST, SIMS, simPicture } from "./index";
import { compile } from "./plane";
import type { SimId, SimState } from "./types";

const EXAMPLES = [["פרבולה", "f(x)=x^2"], ["סינוס", "f(x)=\\sin x"], ["שורש", "f(x)=\\sqrt{x}"], ["ערך מוחלט", "f(x)=\\left|x\\right|"]] as const;
const reads = (latex: string) => void compile(latex);

/** Picks a simulation and, where it works on a function, the function and the part of the axis. */
export function SimsPanel({ board, onClose, selected, editing }: ToolProps) {
  const [kept, setId] = useKept<SimId>("sims.id", "inscribed");
  // an equation that was selected on the board is there to be used
  const [latex, field] = useFormula("sims.f", "f(x)=x^2", selected, reads);
  const [from, setFrom] = useKept("sims.from", "0");
  const [to, setTo] = useKept("sims.to", "2");
  const id = kept in SIMS ? kept : "inscribed";
  const sim = SIMS[id];
  const onFunction = id === "secant" || id === "riemann";
  const { value, error } = useMemo(() => attempt((): SimState | undefined => {
    if (!onFunction) return undefined;
    const c = compile(latex);
    const [a, b] = [need(from, "מ-"), need(to, "עד")];
    if (!(a < b)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
    if (!Array.from({ length: 41 }, (_, i) => c.f(a + ((b - a) * i) / 40)).some(Number.isFinite)) throw new Error("הפונקציה לא מוגדרת בקטע הזה");
    if (id === "secant") return { latex, x0: Number((a + (b - a) * 0.4).toPrecision(3)), h: Number(((b - a) * 0.3).toPrecision(3)), left: a, right: b };
    const room = (b - a) / 4;
    return { latex, a, b, left: a - room, right: b + room };
  }), [onFunction, id, latex, from, to]);
  const picture = useMemo(() => (error ? null : svgToDataURL(simPicture(id, value ?? undefined, answersHidden() ? [] : [ALL]).svg)), [id, value, error]);
  return (
    <ToolPanel
      title="הדמיות"
      onClose={onClose}
      footer={<button className="btn primary" disabled={error !== null} onClick={() => board.simulation(id, value ?? undefined)}>{editing ? "עדכן את ההדמיה" : "הוסף את ההדמיה"}</button>}
    >
      {!editing && <Choice label="מה להראות" value={id} onChange={setId} options={SIM_LIST.map((s) => [s.id, s.title] as const)} />}
      <p className="tool-hint">{sim.about}</p>
      {onFunction && (
        <>
          {field("הפונקציה", EXAMPLES)}
          <div className="tool-row">
            <Field label={id === "secant" ? "ציר x, מ-" : "הקטע, מ-"} value={from} onChange={setFrom} width={100} />
            <Field label="עד" value={to} onChange={setTo} width={100} />
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {picture && <img className="sim-preview" src={picture} alt={`תצוגה מקדימה: ${sim.title}`} />}
    </ToolPanel>
  );
}
