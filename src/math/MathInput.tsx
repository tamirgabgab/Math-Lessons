import { useEffect, useRef } from "react";
import { MathfieldElement } from "mathlive";
import { assetUrl } from "../assetUrl";
import { EXTRA_SHORTCUTS } from "./palette";

MathfieldElement.fontsDirectory = assetUrl("mathlive/fonts");
MathfieldElement.soundsDirectory = null;

/** One-line visual formula field for tools (the full editor is EquationEditor). */
export function MathInput({ value, onChange, onEnter, label }: { value: string; onChange: (latex: string) => void; onEnter?: () => void; label: string }) {
  const ref = useRef<MathfieldElement>(null);
  const handlers = useRef({ onChange, onEnter });
  handlers.current = { onChange, onEnter };
  const typed = useRef<string | null>(null);

  useEffect(() => {
    const mf = ref.current!;
    mf.smartFence = true;
    mf.inlineShortcuts = { ...mf.inlineShortcuts, ...EXTRA_SHORTCUTS };
    const read = () => {
      typed.current = mf.getValue("latex-expanded").replace(/\\placeholder(\[[^\]]*\])?\{[^}]*\}/g, "{}").trim();
      handlers.current.onChange(typed.current);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !handlers.current.onEnter) return;
      e.preventDefault();
      e.stopPropagation();
      read();
      handlers.current.onEnter();
    };
    mf.addEventListener("input", read);
    mf.addEventListener("keydown", onKey, { capture: true });
    return () => {
      mf.removeEventListener("input", read);
      mf.removeEventListener("keydown", onKey, { capture: true });
    };
  }, []);

  // a value that didn't come from typing (an example, the selected equation)
  useEffect(() => {
    if (typed.current !== value) ref.current!.setValue(value, { silenceNotifications: true });
    typed.current = value;
  }, [value]);

  return (
    <div className="math-input" dir="ltr">
      <math-field ref={ref} math-virtual-keyboard-policy="manual" aria-label={label} style={{ color: "#1e1e1e" }} />
    </div>
  );
}
