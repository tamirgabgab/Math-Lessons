import { useMemo, useState } from "react";
import { MathInput } from "../math/MathInput";
import { useFourUnits } from "../profiles/scope";
import { getCas } from "../solve/cas";
import { investigate, readFunction, withParameters, type FunctionInput, type Investigation, type Range } from "./investigate";

const s = String.raw;
export const EXAMPLES = [s`f(x)=\frac{x^2-4}{x^2-1}`, s`f(x)=\frac{\sqrt{5x^2-8x}}{x^3}`, s`f(x)=\sin^2 x+\cos x-1`, s`f(x)=x e^{-x}`];

// remembered while the app is open, and shared by the two function tools
const memory = { latex: "", values: {} as Record<string, string>, range: { from: "0", to: "2π", closed: true } as Range, useRange: null as boolean | null };

const isFunction = (latex: string) => {
  try {
    readFunction(latex);
    return true;
  } catch {
    return false;
  }
};

export type Status = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "done"; result: Investigation; offline: boolean };

/** The function, its parameters and its range, and running the investigation on them. */
export function useFunction(selected?: string) {
  const four = useFourUnits();
  const [latex, setLatexState] = useState(() => (selected && isFunction(selected) ? selected : memory.latex || EXAMPLES[0]));
  const [values, setValues] = useState(memory.values);
  const [range, setRange] = useState(memory.range);
  const [useRange, setUseRange] = useState<boolean | null>(memory.useRange);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const f = useMemo<FunctionInput | null>(() => {
    try {
      return readFunction(latex);
    } catch {
      return null;
    }
  }, [latex]);
  // a trigonometric function has endless special points, so it gets a range unless told otherwise
  const ranged = useRange ?? f?.trig ?? false;
  Object.assign(memory, { latex, values, range, useRange });

  const reset = () => setStatus({ kind: "idle" });
  const setLatex = (next: string) => {
    setLatexState(next);
    reset();
  };

  const run = async () => {
    let input: FunctionInput;
    try {
      input = withParameters(readFunction(latex), values);
      if (input.trig && !ranged) throw new Error("לפונקציה טריגונומטרית צריך לבחור תחום, למשל בין 0 ל-2π");
    } catch (e) {
      return setStatus({ kind: "error", message: (e as Error).message });
    }
    setStatus({ kind: "loading" });
    let cas: ((cmd: string) => string) | null = null;
    try {
      const api = await getCas();
      cas = (cmd) => api.evalCommandCAS(cmd);
    } catch {
      // offline: the numeric side works alone, with fewer exact values
    }
    // let the "computing" line appear before the work blocks the page
    await new Promise((r) => setTimeout(r, 30));
    try {
      setStatus({ kind: "done", result: investigate(input, ranged ? range : null, cas ?? (() => "?")), offline: !cas });
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    }
  };

  const form = (action: string) => (
    <form
      className="tool-form"
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      <div className="field">
        <span id="fn-label">הפונקציה</span>
        <MathInput label="הפונקציה" value={latex} onChange={setLatex} onEnter={() => void run()} />
      </div>
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {["רציונלית", "עם שורש", "טריגונומטרית", "מעריכית"].map((name, i) => four && i === 2 ? null : (
          <button key={name} type="button" className="chip-btn" onClick={() => setLatex(EXAMPLES[i])}>{name}</button>
        ))}
      </div>
      {f && f.parameters.length > 0 && (
        <div className="tool-row">
          {f.parameters.map((p) => (
            <label key={p} className="mini-field">
              <bdi dir="ltr">{p} =</bdi>
              <input dir="ltr" value={values[p] ?? ""} onChange={(e) => { setValues({ ...values, [p]: e.target.value }); reset(); }} />
            </label>
          ))}
          <span className="muted small">הצב ערך לפרמטר כדי לחקור</span>
        </div>
      )}
      <div className="tool-row">
        <label className="check-label">
          <input type="checkbox" checked={ranged} onChange={(e) => { setUseRange(e.target.checked); reset(); }} /> בתחום נתון
        </label>
        {ranged && (
          <>
            <label className="mini-field">מ- <input dir="ltr" value={range.from} onChange={(e) => { setRange({ ...range, from: e.target.value }); reset(); }} /></label>
            <label className="mini-field">עד <input dir="ltr" value={range.to} onChange={(e) => { setRange({ ...range, to: e.target.value }); reset(); }} /></label>
            <label className="check-label">
              <input type="checkbox" checked={range.closed} onChange={(e) => { setRange({ ...range, closed: e.target.checked }); reset(); }} /> כולל הקצוות
            </label>
          </>
        )}
      </div>
      <button className="btn primary" disabled={status.kind === "loading"}>{action}</button>
      {status.kind === "loading" && <p className="muted small">מחשב… בפעם הראשונה נטען גם מנוע הפתרון.</p>}
      {status.kind === "error" && <div className="eq-error" role="alert">{status.message}</div>}
      {status.kind === "done" && status.offline && <p className="tool-warning">אין חיבור למנוע של GeoGebra. התוצאות חושבו מספרית, וחלק מהערכים מקורבים.</p>}
    </form>
  );

  return { latex, status, form };
}
