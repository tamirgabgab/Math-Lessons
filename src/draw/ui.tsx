import { Rich } from "../math/Rich";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Skeleton } from "../probability/shapes";
import { draggable } from "../board/drag";
import { previewSvg } from "../probability/materialize";

const memory = new Map<string, unknown>();

/** Collects the settings of the tool it surrounds, so that they can be saved with the figure. */
export const KeptScope = createContext<Map<string, unknown> | null>(null);
/** Adds the drawing of a preview that was dragged to the board. Without it a preview is only for looking. */
export const PreviewDrag = createContext<((skeletons: Skeleton[]) => void) | null>(null);
/** Brings settings back before the tool is opened. */
export const restoreKept = (config: Record<string, unknown>) => Object.entries(config).forEach(([key, value]) => memory.set(key, value));

/** Like useState, but the value is still there when the tool is opened again (until the page is reloaded). */
export function useKept<T>(key: string, initial: T, start?: T | null): [T, (value: T) => void] {
  // `start` comes before what was kept, for example the kind of exercise that is selected on the board
  const [value, setValue] = useState<T>(() => start ?? (memory.has(key) ? (memory.get(key) as T) : initial));
  const scope = useContext(KeptScope);
  useEffect(() => void scope?.set(key, value), [scope, key, value]);
  const set = (next: T) => {
    memory.set(key, next);
    setValue(next);
  };
  return [value, set];
}

/** The result, or a message in Hebrew that says what to fix. */
export function attempt<T>(run: () => T): { value: T; error: null } | { value: null; error: string } {
  try {
    return { value: run(), error: null };
  } catch (e) {
    const text = (e as Error).message;
    return { value: null, error: /[א-ת]/.test(text) ? text : "לא הצלחתי לקרוא את הנתונים. אפשר לכתוב מספרים, שברים כמו 1/2 ושורשים כמו √3" };
  }
}

export function Preview({ skeletons }: { skeletons: Skeleton[] }) {
  const add = useContext(PreviewDrag);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const svg = await previewSvg(skeletons);
      if (cancelled || !ref.current) return;
      ref.current.replaceChildren();
      if (svg) {
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        ref.current.appendChild(svg);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [skeletons]);
  return <div className="prob-preview" ref={ref} role="img" aria-label="תצוגה מקדימה" {...(add ? draggable(() => add(skeletons), "figure") : {})} />;
}

/** The picture of what a tool adds. With `add` it can be dragged to the board. */
export const SimPreview = ({ src, alt, add }: { src: string; alt: string; add?: (() => void) | false }) => (
  <img className="sim-preview" src={src} alt={alt} {...(add ? draggable(add, "figure") : {})} />
);

export function Field({ label, value, onChange, hint, width, dir = "ltr" }: { label: ReactNode; value: string; onChange: (v: string) => void; hint?: string; width?: number | string; dir?: "ltr" | "rtl" | "auto" }) {
  return (
    <label className="tool-field" style={{ width }}>
      <span>{label}</span>
      <input dir={dir} value={value} placeholder={hint} spellCheck={false} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** A field of several lines, for data that is pasted. */
export function Area({ label, value, onChange, rows = 4, hint }: { label: ReactNode; value: string; onChange: (v: string) => void; rows?: number; hint?: string }) {
  return (
    <label className="tool-field" style={{ width: "100%" }}>
      <span>{label}</span>
      <textarea dir="ltr" rows={rows} value={value} placeholder={hint} spellCheck={false} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Pick<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <label className="tool-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select>
    </label>
  );
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="check-label"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}

/** Chips for one choice out of a few. */
export function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [T, ReactNode])[] }) {
  const id = useId();
  return (
    <div className="tool-section" role="group" aria-labelledby={id}>
      <h3 id={id}>{label}</h3>
      <div className="chips">
        {options.map(([o, title]) => (
          <button key={o} type="button" className={`chip-btn ${o === value ? "on" : ""}`} aria-pressed={o === value} onClick={() => onChange(o)}>{title}</button>
        ))}
      </div>
    </div>
  );
}

export const Problem = ({ text }: { text: string }) => <p className="tool-warning" role="status"><Rich text={text} /></p>;
