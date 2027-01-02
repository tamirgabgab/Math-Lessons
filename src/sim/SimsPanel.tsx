import { useMemo, useState } from "react";
import type { ToolProps } from "../board/boardActions";
import { need } from "../draw/nice";
import { attempt, Field, Problem, SimPreview, useKept } from "../draw/ui";
import { readTerm } from "../analysis/series";
import { readFunction } from "../investigate/investigate";
import { useFormula } from "../analysis/ui/useFormula";
import { svgToDataURL } from "../math/latexToSvg";
import { answersHidden } from "../settings";
import { useFourUnits, useUniversity } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import { FOUR_SIMS, ALL, SIM_GROUPS, SIMS, simPicture } from "./index";
import { ownDensity } from "./density";
import { ownImproper } from "./improper";
import { compile } from "./plane";
import { ownParameters } from "./parameters";
import type { SimId, SimState } from "./types";

const EXAMPLES = [["פרבולה", "f(x)=x^2"], ["סינוס", "f(x)=\\sin x"], ["שורש", "f(x)=\\sqrt{x}"], ["ערך מוחלט", "f(x)=\\left|x\\right|"]] as const;
const TERMS = [["חיובית", "a_n=\\frac{2n+1}{n+3}"], ["מתחלפת", "a_n=1+\\frac{(-1)^n}{n}"], ["בלי גבול", "a_n=\\sin n"]] as const;
const WITH_LETTERS = [["פולינום", "f(x)=x^3-3ax"], ["רציונלית", "f(x)=\\frac{x^2+a}{x-b}"], ["מעריכית", "f(x)=axe^{-bx}"], ["ארבע אותיות", "f(x)=\\frac{ax+b}{cx+d}"]] as const;
const DENSITIES = [["cx²", "f(x)=cx^2"], ["cx(4−x)", "f(x)=cx(4-x)"], ["ce⁻²ˣ", "f(x)=ce^{-2x}"]] as const;
const reads = (latex: string) => void compile(latex);
const readsLetters = (latex: string) => void ownParameters(latex);
const readsDensity = (latex: string) => { if (readFunction(latex).parameters.length > 1) throw new Error("יותר מקבוע אחד"); };
const readsTerm = (latex: string) => void readTerm(latex);
const round = (v: number) => Number(v.toPrecision(3));
/** How far apart the values of f are. */
const height = (latex: string, a: number, b: number) => {
  const ys = Array.from({ length: 41 }, (_, i) => compile(latex).f(a + ((b - a) * (i + 0.5)) / 41)).filter(Number.isFinite).sort((x, y) => x - y);
  return [ys[2] ?? 0, ys[ys.length - 3] ?? 1] as const;
};

/** The state of a simulation of a function on [a, b]. `p` is the point it looks at; `free`: it may be anywhere. */
const ON_FUNCTION: Partial<Record<SimId, { range?: string; point?: string; free?: boolean; term?: boolean; letters?: boolean; make: (latex: string, a: number, b: number, p: number) => SimState } & { /** Here an end may be ∞, so the ends stay as they were typed. */ typed?: (latex: string, from: string, to: string) => SimState }>> = {
  improper: { range: "האינטגרל, מ-", typed: ownImproper, make: () => ({}) },
  density: { range: "התחום, מ-", typed: ownDensity, make: () => ({}) },
  secant: { range: "ציר x, מ-", make: (latex, a, b) => ({ latex, x0: Number((a + (b - a) * 0.4).toPrecision(3)), h: Number(((b - a) * 0.3).toPrecision(3)), left: a, right: b }) },
  riemann: { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, left: a - (b - a) / 4, right: b + (b - a) / 4 }) },
  limit: { range: "ציר x, מ-", point: "הנקודה a", make: (latex, left, right, a) => ({ latex, a, left, right, auto: true }) },
  taylor: { range: "ציר x, מ-", point: "המרכז a", make: (latex, left, right, at) => ({ latex, at, left, right, x: Number((at + (right - at) / 2).toPrecision(3)) }) },
  "mean-value": { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, t: a + (b - a) / 4, left: a - (b - a) / 5, right: b + (b - a) / 5 }) },
  solid: { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, x: (a + b) / 2 }) },
  ivt: { range: "הקטע, מ-", point: "הערך c", free: true, make: (latex, a, b, y) => ({ latex, a, b, y, k: 0, left: a - (b - a) / 5, right: b + (b - a) / 5 }) },
  ftc: { range: "ציר x, מ-", point: "נקודת ההתחלה a", make: (latex, left, right, a) => ({ latex, a, x: round(a + (right - a) / 3), left, right }) },
  uniform: { range: "התחום, מ-", make: (latex, left, right) => { const [low, high] = height(latex, left, right); return { latex, left, right, x: round((left + right) / 2), eps: round((high - low) / 5) || 0.5, delta: round((right - left) / 12) }; } },
  inverse: { range: "הקטע, מ-", make: (latex, a, b) => { const [low, high] = height(latex, a, b); const [l, r] = [Math.min(a, low), Math.max(b, high)]; const pad = (r - l) / 8; return { latex, a, b, x: round(a + (b - a) * 0.6), left: round(l - pad), right: round(r + pad) }; } },
  cobweb: { range: "ציר x, מ-", point: "האיבר הראשון", make: (latex, left, right, first) => ({ latex, left, right, first, n: 0 }) },
  parameters: { letters: true, make: (latex) => ownParameters(latex) },
  sequence: { term: true, make: (latex) => ({ latex, pick: "all" }) },
  roots: { range: "הקטע, מ-", point: "נקודת ההתחלה", make: (latex, a, b, x0) => ({ latex, a, b, x0, k: 0, method: "newton", left: a - (b - a) / 3, right: b + (b - a) / 3 }) },
  "area-rules": { range: "הקטע, מ-", make: (latex, a, b) => ({ latex, a, b, left: a - (b - a) / 5, right: b + (b - a) / 5 }) },
  transform: { make: (latex) => ({ latex, A: 1, B: 1, C: 0, D: 0 }) },
  "integral-test": { make: (latex) => ({ latex }) },
};

const OWN = "-1";

/** Picks a simulation and, where it works on a function, the function and the part of the axis. */
export function SimsPanel({ board, onClose, selected, editing }: ToolProps) {
  const [kept, setId] = useKept<SimId>("sims.id", "inscribed");
  // an equation that was selected on the board is there to be used
  const [latex, field] = useFormula("sims.f", "f(x)=x^2", selected, reads);
  const [term, termField] = useFormula("sims.term", "a_n=\\frac{2n+1}{n+3}", selected, readsTerm);
  const [lettered, letterField] = useFormula("sims.letters", "f(x)=x^3-3ax", selected, readsLetters);
  const [law, lawField] = useFormula("sims.density", "f(x)=cx^2", selected, readsDensity);
  const [from, setFrom] = useKept("sims.from", "0");
  const [to, setTo] = useKept("sims.to", "2");
  const [point, setPoint] = useKept("sims.point", "1");
  // dynamic geometry is added by its own tool
  const four = useFourUnits();
  const id = kept in SIMS && kept !== "geo" && (editing || !four || FOUR_SIMS.includes(kept)) ? kept : "secant";
  const sim = SIMS[id];
  const onFunction = ON_FUNCTION[id];
  const [example, setExample] = useState(editing || selected ? OWN : "0");
  const more = useUniversity();
  const first = sim.controls("more" in sim.initial ? { ...sim.initial, more } : sim.initial)[0];
  const examples = !editing && first?.kind === "choice" && first.label === "דוגמה" ? first : null;
  // a simulation without a function has nothing of the teacher's own
  const chosen = examples && (example !== OWN || !onFunction) ? examples.options.find(([value]) => value === example)?.[0] ?? "0" : OWN;
  const { value, error } = useMemo(() => attempt((): SimState | undefined => {
    if (examples && chosen !== OWN) return examples.set(chosen);
    if (!onFunction) return undefined;
    if (onFunction.term) { readTerm(term); return onFunction.make(term, 0, 0, 0); }
    if (onFunction.letters) return onFunction.make(lettered, 0, 0, 0);
    if (onFunction.typed) return onFunction.typed(id === "density" ? law : latex, from, to);
    const c = compile(latex);
    if (!onFunction.range) return onFunction.make(latex, 0, 0, 0);
    const [a, b] = [need(from, "מ-"), need(to, "עד")];
    if (!(a < b)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
    if (!Array.from({ length: 41 }, (_, i) => c.f(a + ((b - a) * i) / 40)).some(Number.isFinite)) throw new Error("הפונקציה לא מוגדרת בקטע הזה");
    const p = onFunction.point ? need(point, onFunction.point) : a;
    if (!onFunction.free && (p < a || p > b)) throw new Error(`${onFunction.point}: צריך ערך בין ${from} ל-${to}`);
    return onFunction.make(latex, a, b, p);
  }), [examples, chosen, onFunction, id, latex, term, lettered, law, from, to, point]);
  const picture = useMemo(() => (error ? null : svgToDataURL(simPicture(id, value ?? undefined, answersHidden() ? [] : [ALL]).svg)), [id, value, error]);
  return (
    <ToolPanel
      title="הדמיות"
      onClose={onClose}
      footer={<button className="btn primary" disabled={error !== null} onClick={() => board.simulation(id, value ?? undefined)}>{editing ? "עדכן את ההדמיה" : "הוסף את ההדמיה"}</button>}
    >
      {!editing && SIM_GROUPS.map((g) => (four ? { ...g, sims: g.sims.filter((s) => FOUR_SIMS.includes(s)) } : g)).filter((g) => g.sims.length).map((group) => (
        <div key={group.title} className="tool-section" role="group" aria-label={group.title}>
          <h3>{group.title}</h3>
          <div className="chips">
            {group.sims.map((s) => <button key={s} type="button" className={`chip-btn ${s === id ? "on" : ""}`} aria-pressed={s === id} onClick={() => { setId(s); if (!selected) setExample("0"); }}>{SIMS[s].title}</button>)}
          </div>
        </div>
      ))}
      <p className="tool-hint">{sim.about}</p>
      {examples && (
        <div className="chips" role="group" aria-label="דוגמה">
          {examples.options.map(([value, title]) => <button key={value} type="button" className={`chip-btn ${value === chosen ? "on" : ""}`} aria-pressed={value === chosen} onClick={() => setExample(value)}>{title}</button>)}
          {onFunction && <button type="button" className={`chip-btn ${chosen === OWN ? "on" : ""}`} aria-pressed={chosen === OWN} onClick={() => setExample(OWN)}>{onFunction.term ? "סדרה שלי" : id === "density" ? "צפיפות שלי" : "פונקציה שלי"}</button>}
        </div>
      )}
      {onFunction && chosen === OWN && (
        <>
          {onFunction.letters ? letterField("הפונקציה, עם אות אחת עד ארבע", WITH_LETTERS) : onFunction.term ? termField("הסדרה", TERMS) : id === "density" ? lawField("הצפיפות, אפשר עם קבוע c", DENSITIES) : field(id === "cobweb" ? "הכלל f, כאשר x הוא האיבר הקודם" : "הפונקציה", EXAMPLES)}
          {onFunction.range && <div className="tool-row">
            <Field label={onFunction.range} value={from} onChange={setFrom} width={100} />
            <Field label="עד" hint={onFunction.typed && "אפשר ∞"} value={to} onChange={setTo} width={100} />
            {onFunction.point && <Field label={onFunction.point} value={point} onChange={setPoint} width={100} />}
          </div>}
        </>
      )}
      {error && <Problem text={error} />}
      {picture && <SimPreview src={picture} alt={`תצוגה מקדימה: ${sim.title}`} add={!editing && (() => board.simulation(id, value ?? undefined))} />}
    </ToolPanel>
  );
}
