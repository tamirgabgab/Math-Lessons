import { useEffect, useMemo, useRef, useState } from "react";
import { getCas } from "./cas";
import { planSolve, runPlan, SOLVE_GROUPS, SOLVE_OPS, type SolveOp, type SolveOptions, type SolveOutcome } from "./quickSolve";
import { byLikelyUnknown, integralParts, latexToGgb } from "./latexToGgb";
import { MathView } from "../math/MathView";
import { answersHidden } from "../settings";

type Status =
  | { kind: "idle" }
  | { kind: "loading"; firstTime: boolean }
  | { kind: "error"; message: string }
  | { kind: "done"; op: SolveOp; outcome: SolveOutcome };

/** Ops that need an extra value before computing. */
const NEEDS_PARAMS: SolveOp[] = ["limit", "integral", "taylor", "series"];

/** The editor already holds the whole question ("\\int_0^2 … dx", "\\lim_{x\\to 0} …", "\\sum_{k=1}^{n} …"). */
const isComplete = (op: SolveOp, latex: string) =>
  op === "integral" ? integralParts(latex) !== null : op === "limit" ? /^\s*\\lim/.test(latex) : op === "series" ? /^\s*\\(sum|prod)/.test(latex) : false;

let casLoadedOnce = false;

function lettersIn(latex: string): string[] {
  try {
    return byLikelyUnknown(latexToGgb(latex).variables);
  } catch {
    return [];
  }
}

export function QuickSolvePanel({
  latex,
  getLatex,
  onInsert,
  onUseInEditor,
}: {
  /** Live content of the editor (for the variable chips). */
  latex: string;
  /** Content of the equation editor at the moment of the click. */
  getLatex: () => string;
  /** Adds a LaTeX line to the board as a new equation. */
  onInsert: (latex: string) => void;
  /** Replaces the editor content. */
  onUseInEditor: (latex: string) => void;
}) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, setPending] = useState<SolveOp | null>(null);
  const [limitTo, setLimitTo] = useState("0");
  const [side, setSide] = useState<"" | "+" | "-">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [point, setPoint] = useState("0");
  const [degree, setDegree] = useState("3");
  const [sumFrom, setSumFrom] = useState("1");
  const [sumTo, setSumTo] = useState("∞");
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [variable, setVariable] = useState("");
  const [complex, setComplex] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);

  // on a low screen the panel scrolls, so the answer is brought into view
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // the braces matter: newer Chrome returns a promise from scrollIntoView, and React would take it for a cleanup function
    resultRef.current?.scrollIntoView({ block: "nearest" });
  }, [status, revealed]);

  const letters = useMemo(() => lettersIn(latex), [latex]);
  const isComplex = complex ?? (letters.includes("z") && !letters.includes("x"));
  const unknowns = isComplex ? letters.filter((l) => l !== "i") : letters;
  const chosen = unknowns.includes(variable) ? variable : unknowns[0];

  const compute = async (op: SolveOp, override: SolveOptions = {}) => {
    const options: SolveOptions = {
      variable: unknowns.includes(variable) ? variable : undefined,
      complex: complex ?? undefined,
      limitTo,
      side: side || undefined,
      from: op === "series" ? sumFrom : from,
      to: op === "series" ? sumTo : to,
      point,
      degree,
      sumVar: op === "series" && unknowns.includes(variable) ? variable : undefined,
      ...override,
    };
    let plan;
    try {
      plan = planSolve(op, getLatex(), options);
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
      return;
    }
    setStatus({ kind: "loading", firstTime: !casLoadedOnce });
    let cas;
    try {
      cas = await getCas();
      casLoadedOnce = true;
    } catch {
      setStatus({ kind: "error", message: "מנוע הפתרון של GeoGebra לא נטען. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב." });
      return;
    }
    try {
      const outcome = runPlan(plan, (cmd) => cas.evalCommandCAS(cmd), op);
      setRevealed(!answersHidden());
      setStatus({ kind: "done", op, outcome });
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    }
  };

  const onOp = (op: SolveOp) => {
    const complete = isComplete(op, getLatex());
    if (NEEDS_PARAMS.includes(op) && pending !== op && !complete) {
      setPending(op);
      setStatus({ kind: "idle" });
      return;
    }
    if (!NEEDS_PARAMS.includes(op) || complete) setPending(null);
    void compute(op);
  };

  const buttons = (ops: SolveOp[]) =>
    SOLVE_OPS.filter((o) => ops.includes(o.op)).map((o) => (
      <button
        key={o.op}
        className={`btn small ${pending === o.op ? "active" : ""}`}
        title={o.title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onOp(o.op)}
      >
        {o.label}
      </button>
    ));
  const [general, ...special] = SOLVE_GROUPS;

  return (
    <div className="quick-solve">
      <div className="quick-solve-row">
        <span className="quick-solve-title">{general.title}:</span>
        {buttons(general.ops)}
        <button
          className={`chip-btn ${seriesOpen ? "on" : ""}`}
          aria-expanded={seriesOpen}
          title="סכום של טור ופולינום טיילור"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setSeriesOpen(!seriesOpen);
            setPending(null);
          }}
        >
          טורים
        </button>
        {unknowns.length > 1 && (
          <span className="chips" role="radiogroup" aria-label="המשתנה">
            <span className="muted small">המשתנה:</span>
            {unknowns.map((l) => (
              <button
                key={l}
                role="radio"
                aria-checked={l === chosen}
                className={`chip-btn ${l === chosen ? "on" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setVariable(l)}
              >
                <bdi>{l.replace(/_\{(.*)\}/, "$1")}</bdi>
              </button>
            ))}
          </span>
        )}
        {letters.length > 0 && (
          <button
            className={`chip-btn ${isComplex ? "on" : ""}`}
            aria-pressed={isComplex}
            title="פתרון גם במספרים מרוכבים (i הוא היחידה המדומה)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setComplex(!isComplex)}
          >
            מעל ℂ
          </button>
        )}
      </div>
      {special
        .filter((g) => g.when(latex) || (g.id === "series" && seriesOpen))
        .map((g) => (
          <div key={g.id} className="quick-solve-row">
            <span className="quick-solve-title">{g.title}:</span>
            {buttons(g.ops)}
          </div>
        ))}

      {pending === "limit" && (
        <div className="quick-solve-params">
          <label>
            המשתנה שואף ל-
            <input dir="ltr" value={limitTo} onChange={(e) => setLimitTo(e.target.value)} placeholder="0, ∞, -∞" />
          </label>
          <button className="btn small" onClick={() => setLimitTo("∞")}>∞</button>
          <button className="btn small" onClick={() => setLimitTo("-∞")}>‎-∞</button>
          <select value={side} onChange={(e) => setSide(e.target.value as "" | "+" | "-")} aria-label="כיוון">
            <option value="">משני הצדדים</option>
            <option value="+">מימין</option>
            <option value="-">משמאל</option>
          </select>
          <button className="btn small primary" onClick={() => compute("limit")}>חשב גבול</button>
        </div>
      )}
      {pending === "integral" && (
        <div className="quick-solve-params">
          <label>
            מ-
            <input dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="a" />
          </label>
          <label>
            עד
            <input dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} placeholder="b" />
          </label>
          <span className="muted small">בלי גבולות: אינטגרל לא מסוים</span>
          <button className="btn small primary" onClick={() => compute("integral")}>חשב אינטגרל</button>
        </div>
      )}

      {pending === "taylor" && (
        <div className="quick-solve-params">
          <label>
            סביב הנקודה
            <input dir="ltr" value={point} onChange={(e) => setPoint(e.target.value)} placeholder="0" />
          </label>
          <label>
            עד דרגה
            <input dir="ltr" inputMode="numeric" value={degree} onChange={(e) => setDegree(e.target.value)} placeholder="3" />
          </label>
          <button className="btn small primary" onClick={() => compute("taylor")}>חשב פולינום</button>
        </div>
      )}
      {pending === "series" && (
        <div className="quick-solve-params">
          <label>
            הסכום מ-
            <input dir="ltr" value={sumFrom} onChange={(e) => setSumFrom(e.target.value)} placeholder="1" />
          </label>
          <label>
            עד
            <input dir="ltr" value={sumTo} onChange={(e) => setSumTo(e.target.value)} placeholder="n, ∞" />
          </label>
          <button className="btn small" onClick={() => setSumTo("∞")}>∞</button>
          <button className="btn small primary" onClick={() => compute("series")}>חשב סכום</button>
        </div>
      )}

      {status.kind === "loading" && (
        <div className="muted small">{status.firstTime ? "טוען את מנוע הפתרון (רק בפעם הראשונה)…" : "מחשב…"}</div>
      )}
      {status.kind === "error" && <div className="eq-error" role="alert">{status.message}</div>}
      {status.kind === "done" && (
        <div className="quick-solve-result" ref={resultRef}>
          {revealed ? (
            <div className="quick-solve-answer" dir="ltr">
              <MathView latex={status.outcome.line} fontSize={22} />
            </div>
          ) : (
            <button className="quick-solve-hidden" onClick={() => setRevealed(true)}>
              התשובה מוכנה. לחיצה חושפת אותה
            </button>
          )}
          {revealed && status.outcome.note && <span className="quick-solve-note">{status.outcome.note}</span>}
          <div className="quick-solve-actions">
            {revealed && status.outcome.tryComplex && (
              <button
                className="btn small"
                onClick={() => {
                  setComplex(true);
                  void compute(status.op, { complex: true });
                }}
              >
                פתור מעל ℂ
              </button>
            )}
            <button className="btn small primary" onClick={() => onInsert(status.outcome.line)}>הוסף ללוח</button>
            {revealed && <button className="btn small" onClick={() => onUseInEditor(status.outcome.line)}>העבר לעורך</button>}
          </div>
        </div>
      )}
    </div>
  );
}
