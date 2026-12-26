import { useContext, useEffect, useMemo, useState } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Problem, useKept } from "../../draw/ui";
import type { Step } from "../../linalg/answers";
import { StepList } from "../../linalg/ui/parts";
import { MathView } from "../../math/MathView";
import { Rich } from "../../math/Rich";
import { ProfileContext } from "../../profiles/scope";
import { answersHidden } from "../../settings";
import { ToolPanel } from "../../ui/ToolPanel";
import { checkUnits, guessUnits, type Field, type Verdict } from "../check";
import { readFormula } from "../formula";
import { parseUnit, unitText } from "../units";

const r = String.raw;
const EXAMPLES: Record<Field, [string, string][]> = {
  me: [["מתאים", r`v^2=v_0^2+2a\Delta x`], ["טעות בחזקה", r`v=v_0+at^2`], ["שבר הפוך", r`T=2\pi\sqrt{\frac{k}{m}}`], ["אנרגיה", r`mgh=\frac{1}{2}mv^2+\frac{1}{2}kx^2`]],
  em: [["מתאים", r`F=k\frac{q_1q_2}{r^2}`], ["טעות בחזקה", r`F=k\frac{q_1q_2}{r}`], ["במעריך", r`V_C=\varepsilon\left(1-e^{-t/RC}\right)`], ["הספק", r`P=\frac{V}{R}`]],
};
const SAID: Record<Verdict, string> = { ok: "היחידות מתאימות", wrong: "היחידות לא מתאימות", unclear: "אי אפשר לקבוע" };
/** Numbers in every formula, so there is nothing to choose. */
const PLAIN = new Set(["\\pi", "e", "j", "\\Delta"]);
const OTHER = "other";
/** Keeps a unit from left to right inside the Hebrew of a list. */
const ltr = (s: string) => `\u2066${s}\u2069`;

export function UnitsPanel({ board, onClose, selected }: ToolProps) {
  const profile = useContext(ProfileContext);
  const [field, setField] = useKept<Field>("units.field", "me", profile === "elec" ? "em" : profile === "mech" ? "me" : undefined);
  const [latex, formula, setLatex] = useFormula("units.formula", EXAMPLES[field][0][1], selected, readFormula);
  // what was changed by hand belongs to this formula
  const [own, setOwn] = useState<Record<string, string>>({});
  const [typing, setTyping] = useState<ReadonlySet<string>>(new Set());
  const [covered, setCovered] = useState(answersHidden);
  useEffect(() => {
    setOwn({});
    setTyping(new Set());
    setCovered(answersHidden());
  }, [latex, field]);

  const { value: guess, error } = useMemo(() => attempt(() => {
    const chains = readFormula(latex);
    return { chains, ...guessUnits(chains, field) };
  }), [latex, field]);
  const units = useMemo(() => ({ ...guess?.units, ...own }), [guess, own]);
  const checked = useMemo(() => guess && checkUnits(guess.chains, units), [guess, units]);
  const steps = useMemo<Step[]>(() => (checked ? [...checked.steps, { text: `**${SAID[checked.verdict]}**${checked.why ? `\n${checked.why}` : ""}` }] : []), [checked]);
  const changed = guess?.changed.filter((n) => !(n in own)) ?? [];

  const choose = (name: string, value: string) => {
    const next = new Set(typing);
    if (value === OTHER) next.add(name);
    else {
      next.delete(name);
      setOwn({ ...own, [name]: value });
    }
    setTyping(next);
  };
  const pickField = (next: Field) => {
    setField(next);
    // the example of the other subject says nothing here
    if (EXAMPLES[field].some(([, l]) => l === latex)) setLatex(EXAMPLES[next][0][1]);
  };

  return (
    <ToolPanel title="בדיקת יחידות" onClose={onClose}>
      <p className="tool-hint">אם שני הצדדים לא נמדדים באותה יחידה, או שמחברים דברים שונים, יש טעות בנוסחה. בדיקה שעוברת לא מוכיחה שהנוסחה נכונה: מספר כמו ½ לא משפיע על היחידות.</p>
      <Choice label="הנושא" value={field} onChange={pickField} options={[["me", "מכניקה"], ["em", "חשמל ומגנטיות"]]} />
      {formula("הנוסחה, עם אותיות", EXAMPLES[field])}
      {error && <Problem text={error} />}
      {guess && (
        <section className="tool-section" aria-label="היחידות של האותיות">
          <h3>היחידות של האותיות</h3>
          {guess.letters.filter((l) => !(PLAIN.has(l.name) && l.options.length === 1)).map(({ name, options }) => {
            const unit = units[name] ?? "";
            const other = typing.has(name) || !options.some((o) => o.unit === unit);
            return (
              <div key={name} className="unit-row">
                <span dir="ltr"><MathView latex={name} fontSize={16} /></span>
                <div className="tool-field"><select aria-label={`היחידה של ${name}`} value={other ? OTHER : unit} onChange={(e) => choose(name, e.target.value)}>
                  {options.map((o) => <option key={o.unit} value={o.unit}>{`${ltr(unitText(o.unit))} · ${o.text}`}</option>)}
                  <option value={OTHER}>יחידה אחרת…</option>
                </select></div>
                {other && <div className="tool-field"><input dir="ltr" value={unit} placeholder="kg*m/s^2" aria-label={`יחידה אחרת ל-${name}`} aria-invalid={!!unit && !parseUnit(unit)} spellCheck={false} onChange={(e) => setOwn({ ...own, [name]: e.target.value })} /></div>}
              </div>
            );
          })}
          {changed.length > 0 && <p className="tool-hint"><Rich text={`${changed.map((n) => `$${n}$`).join(", ")}: נבחרה משמעות פחות נפוצה, כי רק איתה היחידות מתאימות. אפשר לשנות.`} /></p>}
        </section>
      )}
      {checked && (covered ? (
        <button className="answer-hidden" onClick={() => setCovered(false)}>האם היחידות מתאימות? לחיצה מגלה</button>
      ) : (
        <div className={`unit-verdict ${checked.verdict}`} role="status">
          <strong>{SAID[checked.verdict]}</strong>
          {checked.why && <span><Rich text={checked.why} /></span>}
          {checked.verdict === "wrong" && <span className="small">יש טעות בנוסחה, או שאחת היחידות למעלה צריכה להיות אחרת.</span>}
        </div>
      ))}
      {checked && checked.steps.length > 0 && <StepList title="הבדיקה, צד אחרי צד" steps={steps} board={board} explained />}
    </ToolPanel>
  );
}
