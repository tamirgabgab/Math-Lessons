import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { substitute, toLatex, variable, type Expr } from "../../investigate/expr";
import { INK } from "../../sim/svg";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { inverse } from "../inverse";
import { convolution, integralEquation, readProblem, solveProblem } from "../solve";
import { transform } from "../transform";

const r = String.raw;
type Kind = "solve" | "transform" | "inverse" | "convolution" | "integral";
const KINDS: [Kind, string][] = [["solve", "פתרון מד״ר עם תנאי התחלה"], ["transform", "התמרה של פונקציה"], ["inverse", "התמרה הפוכה"], ["convolution", "קונבולוציה"], ["integral", "משוואה אינטגרלית"]];
const SOLVE: [string, string][] = [
  ["סדר ראשון", r`y'+2y=4,\ y(0)=1`],
  ["שורשים ממשיים", r`y''+3y'+2y=e^{-t},\ y(0)=1,\ y'(0)=0`],
  ["השלמה לריבוע", r`y''-2y'+5y=0,\ y(0)=2,\ y'(0)=1`],
  ["עם sin", r`y''+y=\sin 2t,\ y(0)=0,\ y'(0)=1`],
  ["תהודה", r`y''+4y=\sin 2t,\ y(0)=0,\ y'(0)=0`],
  ["סדר שלישי", r`y'''-y'=0,\ y(0)=1,\ y'(0)=0,\ y''(0)=1`],
];
const TRANSFORM: [string, string][] = [["לינאריות", r`3t^2-2e^{-t}+5`], ["הזזה", r`e^{2t}\cos 3t`], ["כפל ב-t", r`t\sin 2t`], ["חזקה כפול e", r`t^2e^{-t}`], ["זהות", r`\sin^2 t`], ["cosh", r`\cosh 2t`]];
const INVERSE: [string, string][] = [
  ["גורמים שונים", r`\frac{1}{s(s+2)}`],
  ["גורם כפול", r`\frac{2s+1}{(s-1)^2(s+2)}`],
  ["השלמה לריבוע", r`\frac{s+3}{s^2+2s+5}`],
  ["ריבועי ולינארי", r`\frac{s}{(s^2+1)(s-1)}`],
  ["חזקה", r`\frac{5}{(s-2)^4}`],
  ["ריבועי בריבוע", r`\frac{1}{(s^2+4)^2}`],
];
/** Two functions together. */
const PAIRS: Record<"convolution" | "integral", [string, string, string][]> = {
  convolution: [["t ו-sin t", "t", r`\sin t`], ["שתי אקספוננטות", "e^{t}", "e^{2t}"], ["cos ו-cos", r`\cos t`, r`\cos t`], ["t² ו-e", "t^2", "e^{-t}"]],
  integral: [["גרעין sin", "t", r`-\sin t`], ["גרעין קבוע", "1", "1"], ["גרעין t", "t^2", "-t"], ["גרעין e", r`\cos t`, "e^{-t}"]],
};
const TITLES: Record<Kind, string> = { solve: "", transform: "", inverse: "", convolution: "הקונבולוציה", integral: "y(t)" };

export function LaplacePanel({ board, onClose, selected }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("laplace.kind", "solve");
  const [equation, equationField] = useFormula("laplace.equation", SOLVE[1][1], selected, readProblem);
  const [time, timeField] = useFormula("laplace.time", TRANSFORM[0][1], undefined, transform);
  const [freq, freqField] = useFormula("laplace.freq", INVERSE[1][1], undefined, inverse);
  const [f, fField, setF] = useFormula("laplace.f", "t", undefined, transform);
  const [g, gField, setG] = useFormula("laplace.g", r`\sin t`, undefined, transform);
  const [free, freeField, setFree] = useFormula("laplace.free", "t", undefined, transform);
  const [kernel, kernelField, setKernel] = useFormula("laplace.kernel", r`-\sin t`, undefined, transform);
  const { value, error } = useMemo(() => attempt((): { answer: Parameters<typeof Solution>[0]["answer"]; curve?: Expr } => {
    if (kind === "solve") { const a = solveProblem(equation); return { answer: a, curve: a.y }; }
    if (kind === "transform") return { answer: transform(time) };
    if (kind === "inverse") { const a = inverse(freq); return { answer: a, curve: a.f }; }
    if (kind === "convolution") { const a = convolution(f, g); return { answer: a, curve: a.h }; }
    const a = integralEquation(free, kernel);
    return { answer: a, curve: a.y };
  }), [kind, equation, time, freq, f, g, free, kernel]);
  const chips = (list: [string, string, string][], use: (a: string, b: string) => void) => (
    <div className="tool-row">
      <span className="muted small">דוגמאות:</span>
      {list.map(([name, a, b]) => <button key={name} type="button" className="chip-btn" onClick={() => use(a, b)}><bdi>{name}</bdi></button>)}
    </div>
  );
  return (
    <ToolPanel title="התמרת לפלס" onClose={onClose}>
      <Pick<Kind> label="מה עושים" value={kind} onChange={setKind} options={KINDS} />
      {kind === "solve" && equationField("המשוואה, ואחרי פסיקים תנאי ההתחלה ב-0", SOLVE)}
      {kind === "transform" && timeField("הפונקציה f(t)", TRANSFORM)}
      {kind === "inverse" && freqField("ההתמרה F(s)", INVERSE)}
      {kind === "convolution" && (
        <>
          {chips(PAIRS.convolution, (a, b) => { setF(a); setG(b); })}
          {fField("f(t)")}
          {gField("g(t)")}
        </>
      )}
      {kind === "integral" && (
        <>
          <p className="tool-hint">המשוואה היא <bdi dir="ltr">y(t) = g(t) + ∫₀ᵗ k(t−τ)·y(τ) dτ</bdi>. אם לפני האינטגרל יש מינוס, כותבים אותו ב-k.</p>
          {chips(PAIRS.integral, (a, b) => { setFree(a); setKernel(b); })}
          {freeField("הפונקציה g(t)")}
          {kernelField("הגרעין k(t)")}
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <Solution answer={value.answer} board={board}>
          {value.curve && (
            <GraphButton board={board} seed={{ expressions: [{ latex: `y=${toLatex(substitute(value.curve, "t", variable("x")))}\\left\\{x\\ge 0\\right\\}`, color: INK.blue }], bounds: { left: -1, right: 10, bottom: -4, top: 4 } }}>
              {`גרף של ${TITLES[kind] || (kind === "inverse" ? "f(t)" : "הפתרון")}`}
            </GraphButton>
          )}
        </Solution>
      )}
    </ToolPanel>
  );
}
