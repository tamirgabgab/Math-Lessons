import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Field, Problem, SimPreview, useKept } from "../../draw/ui";
import { decide, type Outcome } from "../../epsilon/prove";
import { isFar, readClaim, type Question } from "../../epsilon/question";
import { GraphButton } from "../../graph/GraphButton";
import { svgToDataURL } from "../../math/latexToSvg";
import { answersHidden } from "../../settings";
import { ALL, simPicture } from "../../sim/index";
import { holdsLimit } from "../../steps/hopital";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { functionEpsilon, sequenceEpsilon } from "../epsilon";
import { useFormula } from "./useFormula";

const r = String.raw;
const EXAMPLES = [
  ["נקודה", r`\lim_{x\to 2}x^2=4`], ["חד-צדדי", r`\lim_{x\to 0^{+}}\sqrt{x}=0`], ["חסומה כפול x", r`\lim_{x\to 0}x\sin\frac{1}{x}=0`],
  ["סדרה", r`\lim_{n\to\infty}\frac{2n+1}{n+3}=2`], ["x לאינסוף", r`\lim_{x\to\infty}\frac{3x-1}{x+2}=3`],
  ["אינסופי בנקודה", r`\lim_{x\to 0}\frac{1}{x^2}=\infty`], ["סדרה לאינסוף", r`\lim_{n\to\infty}(n^2-3n)=\infty`],
  ["גבול לא נכון", r`\lim_{x\to 2}x^2=5`], ["קפיצה", r`\lim_{x\to 0}\frac{|x|}{x}=1`], ["תנודות", r`\lim_{x\to 0}\sin\frac{1}{x}=0`],
] as const;

/** The graph in Desmos, for the kinds that it has: a sequence, and a point that is approached from both sides. */
const desmos = ({ f, v, a, whole, L }: Question, eps: number) => (whole ? sequenceEpsilon(f, eps, L) : functionEpsilon(f, v, a, eps, L)).seed;

/** A limit that can't be read gets in too, and then the reason is shown. */
const isLimit = (latex: string) => { if (!holdsLimit(latex)) throw new Error("לא גבול"); };

export function EpsilonPanel({ board, onClose, selected, editing }: ToolProps) {
  const [claim, field] = useFormula("eps.claim", r`\lim_{x\to 2}x^2=4`, selected, isLimit);
  const [eps, setEps] = useKept("eps.eps", "0.5");
  const [K, setK] = useKept("eps.K", "10");
  const read = useMemo(() => attempt(() => readClaim(claim)), [claim]);
  const q = read.value;
  const solved = useMemo(() => attempt((): Outcome | null => (q ? decide(q) : null)), [q]);
  const outcome = solved.value;
  const finite = !q || Number.isFinite(q.L);
  const refuted = outcome?.holds === false;
  const state = useMemo(() => attempt(() => {
    if (!q) return null;
    // a claim that is wrong opens with the ε that shows it
    const level = outcome?.against ?? need(finite ? eps : K, finite ? "ε" : "K");
    if (!(level > 0)) throw new Error(`${finite ? "ε" : "K"} צריך להיות חיובי`);
    return { claim, auto: true, [finite ? "eps" : "K"]: level };
  }), [q, outcome, finite, eps, K, claim]);
  const sim = state.value;
  const seed = useMemo(() => (q && sim && !refuted && finite && (q.whole || (!isFar(q) && !q.side)) ? attempt(() => desmos(q, Number(sim.eps))).value : null), [q, sim, refuted, finite]);
  const picture = useMemo(() => sim && svgToDataURL(simPicture("limit", sim, answersHidden() ? [] : [ALL]).svg), [sim]);
  const add = () => sim && board.simulation("limit", sim);
  return (
    <ToolPanel title="גבול לפי ההגדרה" onClose={onClose} footer={<button className="btn primary" disabled={!sim} onClick={add}>{editing ? "עדכן את השרטוט" : "הוסף את השרטוט"}</button>}>
      {field("הגבול, ואחרי = המספר שמוכיחים", EXAMPLES)}
      {!refuted && (finite ? <Field label="ε לשרטוט" value={eps} onChange={setEps} width={110} /> : <Field label="K לשרטוט" value={K} onChange={setK} width={110} />)}
      {(read.error ?? state.error) && <Problem text={(read.error ?? state.error)!} />}
      {picture && <SimPreview src={picture} alt="הרצועה של ε משמאל, והגרף של δ או N לפי ε מימין" add={!editing && add} />}
      {seed && <GraphButton board={board} seed={seed}>גרף ב-Desmos עם מחוון ל-ε</GraphButton>}
      {solved.error && <Problem text={solved.error} />}
      {outcome && (
        <>
          {refuted && <p className="tool-hint">הגבול שנכתב לא נכון. במקום הוכחה, כאן מראים למה.</p>}
          <Solution answer={outcome} title={refuted ? "ההפרכה" : "ההוכחה"} board={board} />
        </>
      )}
    </ToolPanel>
  );
}
