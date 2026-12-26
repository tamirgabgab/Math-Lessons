import { useEffect, useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { proofGrid } from "../../draw/proof";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { answersHidden } from "../../settings";
import { Examples, Solution } from "../../steps/ui/Solution";
import { useFourUnits } from "../../profiles/scope";
import { ToolPanel } from "../../ui/ToolPanel";
import { calcWays } from "../../ways/geometry";
import { OtherWay } from "../../ways/ui/OtherWay";
import { CALCS, calculate, type CalcKind } from "../calc";
import { drawScene } from "../figure";
import { PROOFS, reasonOf, sceneOf, TOPICS, type Topic } from "../library";

/** Theorems about secants and chords that 4 units don't learn. */
const BEYOND_FOUR = ["tangent-chord", "crossing-chords", "tangent-secant", "two-secants", "chords", "tangent", "secants"];

/** A formula keeps its own order inside a Hebrew line. */
const Text = ({ children }: { children: string }) => <bdi dir={/[א-ת]/.test(children) ? "rtl" : "ltr"}>{children}</bdi>;

/** Ready proofs, a row at a time: the drawing marks what the row is about. */
function Proofs({ board }: { board: ToolProps["board"] }) {
  const four = useFourUnits();
  const [topic, setTopic] = useKept<Topic>("proofs.topic", "congruence");
  const [id, setId] = useKept("proofs.id", PROOFS[0].id);
  const [reasons, setReasons] = useKept("proofs.reasons", true);
  const [variant, setVariant] = useState(0);
  const list = PROOFS.filter((p) => p.topic === topic && !(four && BEYOND_FOUR.includes(p.id)));
  const proof = list.find((p) => p.id === id) ?? list[0];
  const [seen, setSeen] = useState(0);
  const [hint, setHint] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const all = answersHidden() ? 0 : proof.rows.length;
    setSeen(all);
    setActive(-1);
    setHint(false);
    setVariant(0);
  }, [proof]);
  const scene = useMemo(() => sceneOf(proof, variant), [proof, variant]);
  const marks = active >= 0 ? proof.rows[active]?.claim.marks : undefined;
  const drawing = useMemo(() => drawScene(scene, marks), [scene, marks]);
  const next = () => { setActive(seen); setSeen(seen + 1); setHint(false); };
  const left = proof.rows.length - seen;
  const table = (count: number) => board.diagram(proofGrid({
    given: proof.given, prove: proof.prove.text, reasons, numbers: true, rows: proof.rows.slice(0, count).map((r) => ({ claim: r.claim.text, reason: reasonOf(r) })),
  }));
  return (
    <>
      <Choice label="הנושא" value={topic} onChange={(t) => { setTopic(t); setId(PROOFS.find((p) => p.topic === t)!.id); }} options={TOPICS} />
      <Pick label="ההוכחה" value={proof.id} onChange={setId} options={list.map((p) => [p.id, p.title] as const)} />
      <section className="tool-section" aria-label="מה מוכיחים">
        <h3>{proof.title}</h3>
        <p><strong>נתון: </strong><Text>{proof.given}</Text></p>
        <p><strong>צ״ל: </strong><Text>{proof.prove.text}</Text></p>
      </section>
      <Preview skeletons={drawing} />
      <div className="tool-row">
        <button className="btn small" onClick={() => setVariant(variant + 1)}>ציור אחר</button>
        <button className="btn small" onClick={() => board.diagram(drawing)}>הוסף את הציור</button>
      </div>
      <section className="tool-section" aria-label="ההוכחה">
        <header className="tool-section-head">
          <h3>ההוכחה</h3>
          <span className="muted small">{seen ? `${seen} מתוך ${proof.rows.length} שורות` : `${proof.rows.length} שורות`}</span>
        </header>
        <div className="tool-row">
          {left > 0 && <button className="btn primary small" onClick={next}>השורה הבאה</button>}
          {left > 0 && !hint && <button className="btn small" onClick={() => setHint(true)}>רמז: הנימוק</button>}
          <button className="btn small" onClick={() => { setSeen(left > 0 ? proof.rows.length : 0); setActive(-1); setHint(false); }}>{left > 0 ? "הצג הכול" : "הסתר"}</button>
        </div>
        {hint && left > 0 && <p className="tool-hint">השורה הבאה: <Text>{proof.rows[seen].reason}</Text></p>}
        {seen > 0 && (
          <table className="proof-rows">
            <thead><tr><th>#</th><th>טענה</th><th>נימוק</th></tr></thead>
            <tbody>
              {proof.rows.slice(0, seen).map((r, i) => (
                <tr key={i} className={i === active ? "active" : undefined}>
                  <td>{i + 1}</td>
                  <td><button aria-pressed={i === active} title="סמן בציור" onClick={() => setActive(i === active ? -1 : i)}><Text>{r.claim.text}</Text></button></td>
                  <td>{reasonOf(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {seen > 0 && <p className="tool-hint">לחיצה על טענה מסמנת בציור את הצלעות והזוויות שלה. המספרים בסוגריים הם השורות שהטענה נשענת עליהן.</p>}
      </section>
      <Check label="כתוב בטבלה גם את הנימוקים (בלי סימון, העמודה נשארת ריקה לתלמיד)" value={reasons} onChange={setReasons} />
      <div className="tool-row">
        <button className="btn primary" onClick={() => table(proof.rows.length)}>הוסף את הטבלה</button>
        {seen > 0 && left > 0 && <button className="btn" onClick={() => table(seen)}>רק את השורות שנחשפו</button>}
      </div>
    </>
  );
}

function Calculation({ board }: { board: ToolProps["board"] }) {
  const [id, setId] = useKept<CalcKind>("proofs.calc", "thales");
  const four = useFourUnits();
  const calcs = four ? CALCS.filter((c) => !BEYOND_FOUR.includes(c.id)) : CALCS;
  const calc = calcs.find((c) => c.id === id) ?? calcs[0];
  const [data, setData] = useKept("proofs.data", CALCS[0].examples[0][1]);
  const [target, setTarget] = useKept("proofs.target", CALCS[0].examples[0][2]);
  const { value, error } = useMemo(() => attempt(() => calculate(calc.id, data, target)), [calc, data, target]);
  const ways = useMemo(() => (value && !four ? calcWays(calc.id, data, target, value) : []), [value, four]);
  const use = (d: string, t: string) => { setData(d); setTarget(t); };
  return (
    <>
      <Pick label="המשפט" value={calc.id} onChange={(next) => { setId(next); const [, d, t] = CALCS.find((c) => c.id === next)!.examples[0]; use(d, t); }} options={calcs.map((c) => [c.id, c.label] as const)} />
      <Field label="הנתונים" value={data} onChange={setData} width={330} />
      <Field label="מה מחפשים" value={target} onChange={setTarget} width={160} />
      <Examples list={calc.examples} use={use} />
      <p className="tool-hint">האורכים כאן: <bdi dir="ltr">{calc.names.join(", ")}</bdi>. אפשר מספר, ביטוי עם x, אות (<bdi dir="ltr">3a</bdi>) או יחס (<bdi dir="ltr">{calc.names[0]}:{calc.names[1]}=2:3</bdi>).{calc.id === "similar" && " P1 ו-P2 הם ההיקפים, S1 ו-S2 השטחים."}</p>
      {error && <Problem text={error} />}
      <Preview skeletons={value?.drawing ?? drawScene(calc.scene)} />
      {value && <Solution answer={value} board={board} />}
      <OtherWay ways={ways} board={board} />
      {value && <button className="btn primary" onClick={() => board.diagram(value.drawing)}>הוסף את הציור</button>}
    </>
  );
}

export function ProofsPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<"proof" | "calc">("proofs.mode", "proof");
  return (
    <ToolPanel title="הוכחות וחישובים בגאומטריה" onClose={onClose}>
      <Choice label="מה עושים" value={mode} onChange={setMode} options={[["proof", "הוכחה מוכנה"], ["calc", "חישוב לפי משפט"]]} />
      {mode === "proof" ? <Proofs board={board} /> : <Calculation board={board} />}
    </ToolPanel>
  );
}
