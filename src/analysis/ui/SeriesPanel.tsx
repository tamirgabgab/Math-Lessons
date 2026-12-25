import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { GraphButton } from "../../graph/GraphButton";
import { grid } from "../../draw/grid";
import { decimal, need } from "../../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import type { GraphSeed } from "../../graph/seed";
import { parseExpr, type Expr } from "../../investigate/expr";
import { latexToGgb } from "../../solve/latexToGgb";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { analyseRecursion, analyseSequence, analyseSeries, readTerm, type SeriesResult } from "../series";
import { useFormula } from "./useFormula";

const r = String.raw;
const SERIES = [["עצרת", r`\frac{n!}{n^n}`], ["מתחלף", r`\frac{(-1)^n}{n}`], ["עם ln", r`\frac{1}{n\ln n}`], ["מנת פולינומים", r`\frac{n+1}{n^3+2}`], ["חזקת n", r`\left(\frac{n}{2n+1}\right)^n`]] as const;
const SEQUENCES = [["מנה", r`\frac{2n+1}{n+3}`], ["e", r`\left(1+\frac{1}{n}\right)^n`], ["שורש", r`\sqrt{n^2+n}-n`]] as const;

/** aₙ₊₁ in terms of a (and n). */
function readRule(latex: string): Expr {
  const { ggb, variables } = latexToGgb(latex.replace(/a_\{?n\}?/g, "a"));
  if (variables.some((v) => v !== "a" && v !== "n")) throw new Error("בכלל הנסיגה מותר להשתמש רק ב-a וב-n");
  return parseExpr(ggb);
}

/** The points as two lists, so that Desmos doesn't have to compute factorials or a sum. */
function pointsSeed(terms: SeriesResult["terms"], kind: "a" | "sum", limit: number | null): GraphSeed {
  const shown = terms.slice(0, 60).filter((t) => Math.abs(t[kind]) < 1e6);
  const list = (values: number[]) => `\\left[${values.map((v) => Number(v.toFixed(6))).join(",")}\\right]`;
  const ys = shown.map((t) => t[kind]).concat(limit ?? []);
  const [low, high] = [Math.min(0, ...ys), Math.max(0, ...ys)];
  const pad = (high - low || 1) * 0.15;
  return {
    expressions: [
      { latex: `\\left(${list(shown.map((t) => t.n))},${list(shown.map((t) => t[kind]))}\\right)`, color: kind === "a" ? "#2d70b3" : "#c74440" },
      ...(limit === null ? [] : [{ latex: `y=${Number(limit.toFixed(8))}`, color: "#388c46", dashed: true }]),
    ],
    bounds: { left: -2, right: (shown[shown.length - 1]?.n ?? 10) + 2, bottom: low - pad, top: high + pad },
  };
}

export function SeriesPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"series" | "sequence" | "recursion">("series.mode", "series");
  const [latex, field] = useFormula("series.term", SERIES[0][1], selected, readTerm);
  const [rule, ruleField] = useFormula("series.rule", r`\sqrt{2+a_n}`, undefined, readRule);
  const [from, setFrom] = useKept("series.from", "1");
  const [first, setFirst] = useKept("series.first", "1");

  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "recursion") return { ...analyseRecursion(readRule(rule), need(first, "האיבר הראשון")), from: 1 };
    const start = need(from, "n מתחיל מ-");
    const e = readTerm(latex);
    return mode === "series" ? { ...analyseSeries(e, start), limit: null, from: start } : { ...analyseSequence(e, start), from: start };
  }), [mode, latex, rule, from, first]);

  const table = value?.terms.slice(0, 8) ?? [];
  const cell = (v: number) => decimal(v).text;
  return (
    <ToolPanel title="מעבדת סדרות וטורים" onClose={onClose}>
      <Choice label="מה בודקים" value={mode} onChange={setMode} options={[["series", "טור"], ["sequence", "סדרה"], ["recursion", "כלל נסיגה"]]} />
      {mode === "recursion" ? (
        <>
          {ruleField("האיבר הבא, לפי a ו-n", [["שורש", r`\sqrt{2+a_n}`], ["בבלי", r`\frac{1}{2}\left(a_n+\frac{2}{a_n}\right)`]])}
          <Field label="האיבר הראשון" value={first} onChange={setFirst} width={120} />
        </>
      ) : (
        <>
          {field("האיבר הכללי", mode === "series" ? SERIES : SEQUENCES)}
          <Field label="n מתחיל מ-" value={from} onChange={setFrom} width={120} />
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <div className="tool-row">
            {mode === "series" && <button className="btn small" onClick={() => board.equation(`\\sum_{n=${value.from}}^{\\infty}${latex}`)}>הוסף את הטור</button>}
            <GraphButton board={board} slot="terms" seed={pointsSeed(value.terms, "a", value.limit)}>גרף האיברים</GraphButton>
            {mode === "series" && <GraphButton board={board} slot="sums" seed={pointsSeed(value.terms, "sum", null)}>גרף הסכומים החלקיים</GraphButton>}
            <button className="btn small" onClick={() => board.diagram(grid([["n", ...table.map((t) => String(t.n))], ["aₙ", ...table.map((t) => cell(t.a))], ...(mode === "series" ? [["Sₙ", ...table.map((t) => cell(t.sum))]] : [])], { headerColumn: true }))}>טבלת ערכים</button>
          </div>
          <AnswerList title="הבדיקה, שלב אחר שלב" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
