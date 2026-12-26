import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { attempt, Problem, useKept } from "../draw/ui";
import { latexToSvg, svgToDataURL } from "../math/latexToSvg";
import { MathInput } from "../math/MathInput";
import { Icon } from "../ui/icons";
import { useFourUnits } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import { palette } from "./fromLatex";
import { fingerprint, newRow, toSeed, type FunctionList, type Row, type Slider } from "./list";
import { boundsOf, READY, readyList } from "./ready";

/** Waves, ellipses and the rest of what 4 units don't learn. */
const BEYOND_FOUR = ["sine", "ellipse", "canonical", "derivative", "accumulate", "taylor", "polar", "exp-density"];
const GROUPS = [...new Set(READY.map((g) => g.group))];

/** The functions of a graph in a Hebrew list: for a new graph, or for one that is on the board. */
export function GraphsPanel({ board, onClose, selected, editing }: ToolProps) {
  const [kept, setList] = useKept<FunctionList>(editing ? "graphs.list" : "graphs.new", { rows: [newRow(selected ?? "y=x^2")], sliders: [], from: [] });
  const four = useFourUnits();
  const [ready, setReady] = useKept("graphs.ready", "");
  const list = kept.rows.length ? kept : { ...kept, rows: [newRow()] };
  const { value, error } = useMemo(() => attempt(() => toSeed(list)), [list]);
  const sliders = value?.sliders ?? list.sliders;
  const setRow = (id: string, patch: Partial<Row>) => setList({ ...list, rows: list.rows.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const setSlider = (name: string, patch: Partial<Slider>) => setList({ ...list, sliders: sliders.map((x) => (x.name === name ? { ...x, ...patch } : x)) });
  const chosen = READY.find((g) => g.id === ready);
  const send = () => {
    if (!value) return;
    board.graph({ ...value.seed, ...(chosen && !editing ? { bounds: boundsOf(chosen) } : {}) });
    // from here on the panel knows what the graph has
    if (editing) setList({ rows: list.rows, sliders: value.sliders.map((s) => ({ ...s, id: s.id ?? `slider-${s.name.replace(/\W/g, "")}`, was: fingerprint(s) })), from: value.seed.expressions.filter((e) => !e.slider).map((e) => e.id!) });
  };
  return (
    <ToolPanel
      title={editing ? "הפונקציות של הגרף" : "פונקציות וגרפים מוכנים"}
      onClose={onClose}
      footer={<button className="btn primary" disabled={!value || value.seed.expressions.length + (value.seed.removed?.length ?? 0) === 0} onClick={send}>{editing ? "עדכן את הגרף" : "הוסף גרף"}</button>}
    >
      <div className="tool-section">
        <h3>הפונקציות</h3>
        {list.rows.map((row, i) => (
          <div key={row.id} className="graph-row">
            <input type="color" value={row.color ?? palette()[i % palette().length]} onChange={(e) => setRow(row.id, { color: e.target.value })} aria-label={`הצבע של שורה ${i + 1}`} title="צבע" />
            <MathInput label={`שורה ${i + 1}`} value={row.latex} onChange={(latex) => setRow(row.id, { latex })} />
            <button className="icon-btn small" onClick={() => setList({ ...list, rows: list.rows.filter((x) => x.id !== row.id) })} title="מחק את השורה" aria-label={`מחק את שורה ${i + 1}`}><Icon name="trash" size={15} /></button>
          </div>
        ))}
        <button className="btn small self-start" onClick={() => setList({ ...list, rows: [...list.rows, newRow("", palette()[list.rows.length % palette().length])] })}><Icon name="plus" size={14} /> עוד פונקציה</button>
        <p className="tool-hint">אפשר לכתוב פונקציה, משוואה או נקודה כמו (2,3). כל אות אחרת מקבלת מחוון.</p>
      </div>
      {error && <Problem text={error} />}
      {sliders.length > 0 && (
        <div className="tool-section">
          <h3>המחוונים</h3>
          {sliders.map((s) => (
            <div key={s.name} className="graph-slider">
              <img className="math-img" src={svgToDataURL(latexToSvg(s.name, { fontSize: 18, color: "#1e1e1e" }).svg)} alt={s.name} />
              {([["value", "ערך"], ["min", "מ-"], ["max", "עד"]] as const).map(([k, title]) => (
                <label key={k} className="mini-field">{title}<input dir="ltr" inputMode="decimal" value={s[k]} onChange={(e) => setSlider(s.name, { [k]: e.target.value })} aria-label={`${title} ${s.name}`} /></label>
              ))}
            </div>
          ))}
        </div>
      )}
      {!editing && GROUPS.map((group) => (
        <div key={group} className="tool-section" role="group" aria-label={group}>
          <h3>{group}</h3>
          <div className="chips">
            {READY.filter((g) => g.group === group && !(four && BEYOND_FOUR.includes(g.id))).map((g) => (
              <button key={g.id} type="button" className={`chip-btn ${g.id === ready ? "on" : ""}`} aria-pressed={g.id === ready} onClick={() => { setReady(g.id); setList(readyList(g)); }}>{g.title}</button>
            ))}
          </div>
        </div>
      ))}
    </ToolPanel>
  );
}
