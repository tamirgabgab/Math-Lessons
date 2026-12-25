import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { clt, cltGrowth, cltPicture, type CltInput, type Scale } from "../clt";
import { FAMILIES, FAMILY_IDS, type FamilyId } from "../distributions";

export function CltPanel({ board, onClose }: ToolProps) {
  const [id, setId] = useKept<FamilyId>("clt.id", "exponential");
  const [params, setParams] = useKept<Partial<Record<FamilyId, string[]>>>("clt.params", {});
  const [n, setN] = useKept("clt.n", "30");
  const [scale, setScale] = useKept<Scale>("clt.scale", "mean");
  const [kind, setKind] = useKept<CltInput["kind"]>("clt.kind", "le");
  const [a, setA] = useKept("clt.a", "2.5");
  const [b, setB] = useKept("clt.b", "3");
  const family = FAMILIES[id];
  const raw = params[id] ?? family.params.map((x) => x.initial);
  const { value, error } = useMemo(() => attempt(() => {
    const values = raw.map((x, i) => need(x, family.params[i].label));
    const size = need(n, "n");
    const r = clt({ id, values, n: size, scale, kind, a: need(a, "הערך"), b: kind === "between" ? need(b, "עד") : 0 });
    return { ...r, values, picture: cltPicture(r.law, size, scale) };
  }), [id, raw.join("|"), n, scale, kind, a, b]);
  return (
    <ToolPanel title="משפט הגבול המרכזי" onClose={onClose}>
      <Pick label="ההתפלגות של כל משתנה" value={id} onChange={setId} options={FAMILY_IDS.map((f) => [f, FAMILIES[f].title] as const)} />
      <div className="tool-row">
        {family.params.map((x, i) => <Field key={id + x.id} label={x.label} value={raw[i]} onChange={(v) => setParams({ ...params, [id]: raw.map((y, j) => (j === i ? v : y)) })} width={family.params.length > 2 ? 106 : 170} />)}
      </div>
      <div className="tool-row">
        <Field label="מספר המשתנים n" value={n} onChange={setN} width={130} />
        {["1", "2", "5", "30", "100"].map((k) => <button key={k} type="button" className="chip-btn" onClick={() => setN(k)}>{k}</button>)}
      </div>
      <Choice label="על מה מסתכלים" value={scale} onChange={setScale} options={[["mean", "הממוצע"], ["sum", "הסכום"]]} />
      <div className="tool-row">
        <Pick label={scale === "mean" ? "הממוצע" : "הסכום"} value={kind} onChange={setKind} options={[["le", "לכל היותר"], ["ge", "לפחות"], ["between", "בין"]]} />
        <Field label={kind === "between" ? "מ-" : "הערך"} value={a} onChange={setA} width={80} />
        {kind === "between" && <Field label="עד" value={b} onChange={setB} width={80} />}
      </div>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.picture} />
          <p className="tool-hint">בכחול ההתפלגות המדויקת, באדום הנורמלית עם אותן תוחלת ושונות.</p>
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(value.picture)}>הוסף ציור</button>
            <button className="btn small" onClick={() => board.diagram(cltGrowth(id, value.values, scale))}>הוסף השוואה: n = 1, 2, 5, 30</button>
          </div>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
