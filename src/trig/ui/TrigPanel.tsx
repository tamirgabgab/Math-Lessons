import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Check, Choice, Field, Problem, useKept } from "../../draw/ui";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { hasWave, lettersOf, readRelation, splitRange, unitOf, type Unit } from "../angles";
import { isInequality, solveTrigInequality } from "../inequality";
import { proveIdentity } from "../prove";
import { solveTrig } from "../solve";

const r = String.raw;
const EQUATIONS: [string, string][] = [
  ["בסיסית", r`2\sin x=1`],
  ["ריבועית", r`2\sin^2 x-3\sin x+1=0`],
  ["זווית כפולה", r`\sin 2x=\cos x`],
  ["עם הזזה", r`\cos\left(2x-40^{\circ}\right)=\frac{1}{2}`],
  ["הומוגנית", r`3\sin^2 x-2\sin x\cos x-\cos^2 x=0`],
  ["זווית עזר", r`\sin x+\sqrt{3}\cos x=1`],
  ["סכום למכפלה", r`\sin x+\sin 2x+\sin 3x=0`],
  ["עם מכנה", r`\tan x=2\sin x`],
  ["אי־שוויון", r`2\sin x>1`],
  ["עם תחום", r`\sin 2x=\cos x,\ 0\le x\le 2\pi`],
];
const IDENTITIES: [string, string][] = [
  ["טנגנס", r`\tan x+\cot x=\frac{1}{\sin x\cos x}`],
  ["זווית כפולה", r`\frac{1-\cos 2x}{\sin 2x}=\tan x`],
  ["מכנה משותף", r`\frac{\sin x}{1+\cos x}+\frac{1+\cos x}{\sin x}=\frac{2}{\sin x}`],
  ["חזקה רביעית", r`\cos^4 x-\sin^4 x=\cos 2x`],
  ["סכום זוויות", r`\sin(\alpha+\beta)\sin(\alpha-\beta)=\sin^2\alpha-\sin^2\beta`],
];
const sidesOf = (latex: string) => { const { L, R } = readRelation(latex); return [L, R]; };
const accepts = (latex: string) => {
  if (!sidesOf(latex).some(hasWave)) throw new Error("אין כאן פונקציה טריגונומטרית");
};

/** Several letters are an identity: an equation has one unknown. */
const modeOf = (latex: string | undefined) => {
  try {
    accepts(latex ?? "");
    return new Set(sidesOf(latex!).flatMap((e) => [...lettersOf(e)])).size > 1 ? "identity" : "equation";
  } catch {
    return null;
  }
};

export function TrigPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"equation" | "identity">("trig.mode", "equation", modeOf(selected));
  const [equation, equationField] = useFormula("trig.equation", EQUATIONS[1][1], selected, accepts);
  const [identity, identityField] = useFormula("trig.identity", IDENTITIES[1][1], selected, accepts);
  const [unit, setUnit] = useKept<Unit>("trig.unit", "rad");
  const [ranged, setRanged] = useKept("trig.ranged", true);
  const [from, setFrom] = useKept("trig.from", { deg: "0", rad: "0" });
  const [to, setTo] = useKept("trig.to", { deg: "360", rad: "2π" });
  const latex = mode === "equation" ? equation : identity;
  // a degree sign or π in the exercise decides
  const real = unitOf(latex, unit);
  // so does a range after a comma
  const typed = useMemo(() => { try { return Boolean(splitRange(latex).range); } catch { return true; } }, [latex]);
  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "identity") return proveIdentity(latex, unit);
    const solve = isInequality(latex) ? solveTrigInequality : solveTrig;
    if (!ranged || typed) return solve(latex, unit);
    const [lo, hi] = [need(from[real], "מ-"), need(to[real], "עד")];
    if (lo >= hi) throw new Error("הקצה השמאלי של התחום צריך להיות קטן מהימני");
    return solve(latex, unit, () => ({ lo, hi, open: [false, false] }));
  }), [mode, latex, unit, real, ranged, typed, from, to]);
  return (
    <ToolPanel title="משוואות וזהויות טריגונומטריות" onClose={onClose}>
      <Choice label="מה עושים" value={mode} onChange={setMode} options={[["equation", "פתרון משוואה או אי־שוויון"], ["identity", "הוכחת זהות"]]} />
      {mode === "equation" ? equationField("המשוואה או אי־השוויון", EQUATIONS) : identityField("הזהות", IDENTITIES)}
      <Choice label="הזוויות" value={real} onChange={setUnit} options={[["deg", "במעלות"], ["rad", "ברדיאנים"]]} />
      {real !== unit && <p className="tool-hint">{real === "deg" ? "יש בתרגיל סימן מעלות, ולכן הזוויות במעלות." : "יש בתרגיל π, ולכן הזוויות ברדיאנים."}</p>}
      {mode === "equation" && typed && <p className="tool-hint">התחום נקרא מהתרגיל.</p>}
      {mode === "equation" && !typed && (
        <>
          <Check label="למצוא גם את הפתרונות בתחום" value={ranged} onChange={setRanged} />
          {ranged && (
            <div className="tool-row">
              <Field label="מ-" value={from[real]} onChange={(v) => setFrom({ ...from, [real]: v })} width={90} />
              <Field label="עד" value={to[real]} onChange={(v) => setTo({ ...to, [real]: v })} width={90} />
            </div>
          )}
        </>
      )}
      {error && <Problem text={error} />}
      {value && <Solution answer={value} title={mode === "equation" ? "הפתרון" : "ההוכחה"} board={board} />}
    </ToolPanel>
  );
}
