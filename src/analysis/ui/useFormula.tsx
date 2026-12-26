import { useContext, useEffect, useState } from "react";
import { KeptScope, useKept } from "../../draw/ui";
import { MathInput } from "../../math/MathInput";

/** A formula field that starts from the selected equation when it fits the tool. */
export function useFormula(key: string, example: string, selected: string | undefined, accepts: (latex: string) => void) {
  const [kept, setKept] = useKept(key, example);
  const [latex, setLatex] = useState(() => {
    if (!selected) return kept;
    try {
      accepts(selected);
      return selected;
    } catch {
      return kept;
    }
  });
  // a drawing made from a selected equation has to remember that equation, not the last one that was typed
  const scope = useContext(KeptScope);
  useEffect(() => void scope?.set(key, latex), [scope, key, latex]);
  const set = (next: string) => {
    setLatex(next);
    setKept(next);
  };
  const field = (label: string, examples: readonly (readonly [string, string])[] = [], picked?: (name: string) => void) => (
    <>
      <div className="field">
        <span>{label}</span>
        <MathInput label={label} value={latex} onChange={set} />
      </div>
      {examples.length > 0 && (
        <div className="tool-row">
          <span className="muted small">דוגמאות:</span>
          {examples.map(([name, value]) => <button key={name} type="button" className="chip-btn" onClick={() => { set(value); picked?.(name); }}><bdi dir={/[א-ת]/.test(name) ? "rtl" : "ltr"}>{name}</bdi></button>)}
        </div>
      )}
    </>
  );
  return [latex, field, set] as const;
}
