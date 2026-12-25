import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { Area, attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { meanInterval, proportionInterval, sampleSize, varianceInterval } from "../intervals";
import { MLE_EXAMPLES } from "../mle";
import { readList } from "../write";
import { PictureSection } from "./PictureSection";
import { useMeans } from "./samples";

type Mode = "interval" | "size" | "mle";
type Of = "one" | "two" | "paired" | "share" | "variance";

export function IntervalPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<Mode>("interval.mode", "interval");
  return (
    <ToolPanel title="אמידה ורווח סמך" onClose={onClose}>
      <Choice label="מה עושים" value={mode} onChange={setMode} options={[["interval", "רווח סמך"], ["size", "גודל מדגם"], ["mle", "נראות מרבית"]]} />
      {mode === "interval" && <Interval board={board} />}
      {mode === "size" && <Size board={board} />}
      {mode === "mle" && <Mle board={board} />}
    </ToolPanel>
  );
}
type Props = { board: ToolProps["board"] };

function Level({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="tool-row">
      <Field label="רמת סמך (באחוזים)" value={value} onChange={onChange} width={130} />
      {["90", "95", "99"].map((v) => <button key={v} type="button" className={`chip-btn ${v === value ? "on" : ""}`} onClick={() => onChange(v)}>{v}%</button>)}
    </div>
  );
}

function Interval({ board }: Props) {
  const [of, setOf] = useKept<Of>("interval.of", "one");
  const [level, setLevel] = useKept("interval.level", "95");
  const [k, setK] = useKept("share.k", "60");
  const [n, setN] = useKept("share.n", "100");
  const [size, setSize] = useKept("variance.n", "10");
  const [sd, setSd] = useKept("variance.sd", "2");
  const means = useMeans(of === "two" || of === "paired" ? of : "one");
  const { value, error } = useMemo(() => attempt(() => {
    const percent = need(level, "רמת סמך");
    if (of === "share") return proportionInterval(need(k, "ההצלחות"), need(n, "n"), percent);
    if (of === "variance") return varianceInterval(need(size, "n"), need(sd, "S"), percent);
    return meanInterval(means.read(), percent);
  }), [of, level, k, n, size, sd, means.key]);
  return (
    <>
      <Pick label="רווח סמך עבור" value={of} onChange={setOf} options={[["one", "תוחלת"], ["two", "הפרש תוחלות, מדגמים בלתי תלויים"], ["paired", "הפרש תוחלות, מדגם מזווג"], ["share", "פרופורציה"], ["variance", "שונות"]]} />
      {of === "share" ? (
        <div className="tool-row"><Field label="מספר ההצלחות" value={k} onChange={setK} width={130} /><Field label="n" value={n} onChange={setN} width={92} /></div>
      ) : of === "variance" ? (
        <div className="tool-row"><Field label="n" value={size} onChange={setSize} width={92} /><Field label="S" value={sd} onChange={setSd} width={92} /></div>
      ) : means.fields}
      <Level value={level} onChange={setLevel} />
      {error && <Problem text={error} />}
      {value && (
        <>
          <AnswerList title="הפתרון" answers={value.answers} board={board} resetKey={value} />
          <PictureSection title="השטח שבין הערכים הקריטיים" skeletons={value.picture} add={() => board.diagram(value.picture)} resetKey={value} />
        </>
      )}
    </>
  );
}

function Size({ board }: Props) {
  const [kind, setKind] = useKept<"mean" | "share">("size.kind", "mean");
  const [level, setLevel] = useKept("interval.level", "95");
  const [sigma, setSigma] = useKept("size.sigma", "15");
  const [p, setP] = useKept("size.p", "");
  const [errors, setErrors] = useKept("size.E", { mean: "2", share: "0.03" });
  const { value, error } = useMemo(() => attempt(() => {
    const E = need(errors[kind], "הטעות E");
    return sampleSize(kind === "mean" ? { kind, sigma: need(sigma, "σ"), E } : { kind, p: p.trim() ? need(p, "p") : null, E }, need(level, "רמת סמך"));
  }), [kind, level, sigma, p, errors]);
  return (
    <>
      <Choice label="אומדים" value={kind} onChange={setKind} options={[["mean", "תוחלת"], ["share", "פרופורציה"]]} />
      <div className="tool-row">
        <Field label="הטעות המותרת E" value={errors[kind]} onChange={(v) => setErrors({ ...errors, [kind]: v })} width={130} />
        {kind === "mean" ? <Field label="σ" value={sigma} onChange={setSigma} width={92} /> : <Field label="הערכה ל-p, אם יש" value={p} onChange={setP} width={140} />}
      </div>
      <Level value={level} onChange={setLevel} />
      {error && <Problem text={error} />}
      {value && <AnswerList title="הפתרון" answers={value.answers} board={board} resetKey={value} />}
    </>
  );
}

function Mle({ board }: Props) {
  const [id, setId] = useKept("mle.id", MLE_EXAMPLES[0].id);
  const [samples, setSamples] = useKept<Record<string, string>>("mle.samples", {});
  const example = MLE_EXAMPLES.find((e) => e.id === id) ?? MLE_EXAMPLES[0];
  const raw = samples[example.id] ?? example.sample;
  const { value, error } = useMemo(() => attempt(() => {
    const xs = readList(raw, "המדגם");
    if (xs.length < 2) throw new Error("צריך לפחות שתי תצפיות");
    example.check(xs);
    return example.steps(xs);
  }), [example, raw]);
  return (
    <>
      <Pick label="ההתפלגות והפרמטר" value={example.id} onChange={setId} options={MLE_EXAMPLES.map((e) => [e.id, e.title] as const)} />
      <Area label="מדגם, כדי לקבל גם מספר" value={raw} onChange={(v) => setSamples({ ...samples, [example.id]: v })} rows={2} />
      {error && <Problem text={error} />}
      {value && <AnswerList title="הפתרון בצעדים" answers={value} board={board} resetKey={value} />}
    </>
  );
}
