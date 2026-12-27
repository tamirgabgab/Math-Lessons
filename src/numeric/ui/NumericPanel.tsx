import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { useFormula } from "../../analysis/ui/useFormula";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Problem, SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { simPicture } from "../../sim";
import type { SimId, SimState } from "../../sim/types";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { area, compareAreas, RULES, type Rule } from "../areas";
import { readGiven } from "../common";
import { bisection, compareRoots, fixed, METHODS, newton, secant, type Method } from "../roots";

const r = String.raw;
type Kind = "root" | "area";
type Way = Method | "all";
type Shape = Rule | "all";
const WAYS = [...(Object.entries(METHODS) as [Method, string][]), ["all", "כל השיטות, זו מול זו"]] as [Way, string][];
const SHAPES = [...(Object.entries(RULES) as [Rule, string][]), ["all", "כל השיטות, זו מול זו"]] as [Shape, string][];
/** The equation, its ends, the starting point, and x = g(x) for the fixed point. */
const EQUATIONS: [string, string, string, string, string, string][] = [
  ["x³ − x − 1 = 0", "x^3-x-1=0", "1", "2", "2", r`\sqrt[3]{x+1}`],
  ["cos x = x", r`\cos x=x`, "0", "1", "1", r`\cos x`],
  ["x² = 2", "x^2=2", "1", "2", "2", r`\frac{1}{2}\left(x+\frac{2}{x}\right)`],
  ["e^x = 3x", "e^x=3x", "0", "1", "0", r`\frac{e^x}{3}`],
  ["x ln x = 1", r`x\ln x=1`, "1", "2", "2", r`e^{\frac{1}{x}}`],
];
const INTEGRALS: [string, string, string, string, string][] = [
  ["e^(−x²)", "e^{-x^2}", "0", "1", "4"],
  ["1/x", r`\frac{1}{x}`, "1", "2", "4"],
  ["sin x", r`\sin x`, "0", "π", "6"],
  ["√x", r`\sqrt{x}`, "0", "1", "4"],
  ["1/(1+x²)", r`\frac{1}{1+x^2}`, "0", "1", "4"],
];
const reads = (latex: string) => void readGiven(latex);
const isEquation = (latex: string | undefined) => (latex && /=/.test(latex) && !/^\s*[a-z]\s*(\\left)?\(/.test(latex) ? "root" : undefined);

export function NumericPanel({ board, onClose, selected }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("numeric.kind", "root", isEquation(selected) ?? null);
  const [way, setWay] = useKept<Way>("numeric.way", "bisection");
  const [shape, setShape] = useKept<Shape>("numeric.shape", "trapezoid");
  const [equation, equationField, setEquation] = useFormula("numeric.f", "x^3-x-1=0", kind === "root" ? selected : undefined, reads);
  const [g, gField, setG] = useFormula("numeric.g", r`\sqrt[3]{x+1}`, undefined, reads);
  const [integrand, integrandField, setIntegrand] = useFormula("numeric.h", "e^{-x^2}", kind === "area" ? selected : undefined, reads);
  const [a, setA] = useKept("numeric.a", "1");
  const [b, setB] = useKept("numeric.b", "2");
  const [x0, setX0] = useKept("numeric.x0", "2");
  const [eps, setEps] = useKept("numeric.eps", "0.0001");
  const [from, setFrom] = useKept("numeric.from", "0");
  const [to, setTo] = useKept("numeric.to", "1");
  const [n, setN] = useKept("numeric.n", "4");
  const { value, error } = useMemo(() => attempt(() => {
    const accuracy = need(eps, "הדיוק");
    if (kind === "area") {
      const t = { g: readGiven(integrand), a: need(from, "מ-"), b: need(to, "עד"), n: need(n, "מספר החלקים"), eps: accuracy };
      const answer = shape === "all" ? compareAreas(t) : area(t, shape);
      const pad = (t.b - t.a) / 5;
      const state: SimState = { latex: integrand, a: t.a, b: t.b, n: t.n, rule: shape === "all" ? "trapezoid" : shape, left: t.a - pad, right: t.b + pad };
      return { answer, sim: "area-rules" as SimId, state };
    }
    const ends = { a: need(a, "מ-"), b: need(b, "עד"), eps: accuracy };
    const start = way === "newton" || way === "fixed" || way === "all" ? { x0: need(x0, "נקודת ההתחלה") } : {};
    if (way === "fixed") {
      const pad = (ends.b - ends.a) / 3;
      return { answer: fixed({ ...ends, ...start, g: readGiven(g) }), sim: "cobweb" as SimId, state: { latex: g, first: start.x0!, n: 6, left: Math.min(ends.a, start.x0!) - pad, right: Math.max(ends.b, start.x0!) + pad } as SimState };
    }
    const given = readGiven(equation);
    const t = { ...ends, ...start, g: given };
    const answer = way === "bisection" ? bisection(t) : way === "newton" ? newton(t) : way === "secant" ? secant(t) : compareRoots(t);
    const [low, high] = [Math.min(t.a, start.x0 ?? t.a), Math.max(t.b, start.x0 ?? t.b)];
    const pad = (high - low) / 3;
    return { answer, sim: "roots" as SimId, state: { latex: given.tex, a: t.a, b: t.b, x0: start.x0 ?? t.b, method: way, k: way === "all" ? 6 : 2, close: false, left: low - pad, right: high + pad } as SimState };
  }), [kind, way, shape, equation, g, integrand, a, b, x0, eps, from, to, n]);
  const drawing = useMemo(() => (value ? simPicture(value.sim, value.state, []) : null), [value]);
  return (
    <ToolPanel title="שיטות נומריות" onClose={onClose}>
      <Choice<Kind> label="מה מחשבים" value={kind} onChange={setKind} options={[["root", "פתרון של משוואה"], ["area", "אינטגרל בקירוב"]]} />
      {kind === "root" ? (
        <>
          <Examples list={EQUATIONS} use={(f, p, q, start, alone) => { setEquation(f); setA(p); setB(q); setX0(start); setG(alone); }} />
          <Pick<Way> label="השיטה" value={way} onChange={setWay} options={WAYS} />
          {way === "fixed" ? gField("g(x), אחרי שמבודדים את x: x = g(x)") : equationField("המשוואה")}
          <div className="tool-row">
            <Field label="הקטע, מ-" value={a} onChange={setA} width={80} />
            <Field label="עד" value={b} onChange={setB} width={80} />
            {way !== "bisection" && way !== "secant" && <Field label="נקודת התחלה x₀" value={x0} onChange={setX0} width={110} />}
            <Field label="הדיוק" value={eps} onChange={setEps} width={90} />
          </div>
        </>
      ) : (
        <>
          <Examples list={INTEGRALS} use={(f, p, q, parts) => { setIntegrand(f); setFrom(p); setTo(q); setN(parts); }} />
          <Pick<Shape> label="השיטה" value={shape} onChange={setShape} options={SHAPES} />
          {integrandField("הפונקציה שבאינטגרל")}
          <div className="tool-row">
            <Field label="מ-" value={from} onChange={setFrom} width={80} />
            <Field label="עד" value={to} onChange={setTo} width={80} />
            <Field label="מספר החלקים n" value={n} onChange={setN} width={110} />
            <Field label="הדיוק" value={eps} onChange={setEps} width={90} />
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {value && drawing && (
        <Solution answer={value.answer} board={board}>
          <section className="tool-section" aria-label="הציור">
            <SimPreview src={svgToDataURL(drawing.svg)} alt="ציור של השיטה על הגרף" add={() => board.picture(drawing)} />
            <div className="tool-row">
              <button type="button" className="btn small" onClick={() => board.picture(drawing)}>הוסף את הציור</button>
              <button type="button" className="btn small" onClick={() => board.simulation(value.sim, value.state)}>הוסף הדמיה, צעד אחרי צעד</button>
            </div>
          </section>
        </Solution>
      )}
    </ToolPanel>
  );
}
