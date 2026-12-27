import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { Field, SimPreview, useKept } from "../draw/ui";
import { svgToDataURL } from "../math/latexToSvg";
import { answersHidden } from "../settings";
import { ALL, simPicture } from "../sim";
import { useFourUnits } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import { buildDynamic, DYNAMIC, dynamicById, GROUPS } from "./templates";

/** Theorems that 4 units don't learn. */
export const BEYOND_FOUR = ["euler", "varignon", "tangent-chord", "chords", "secants", "tangent-secant", "two-circles"];

/** Ready figures whose points can be dragged, and an empty board to build on. */
export function DynamicPanel({ board, onClose }: ToolProps) {
  const [kept, setId] = useKept("dynamic.id", "medians");
  const [names, setNames] = useKept("dynamic.letters", "");
  const four = useFourUnits();
  const template = dynamicById(kept) ?? DYNAMIC[0];
  const { id } = template;
  const state = useMemo(() => ({ doc: JSON.stringify(buildDynamic(id, names)) }), [id, names]);
  const picture = useMemo(() => svgToDataURL(simPicture("geo", state, answersHidden() ? [] : [ALL]).svg), [state]);
  return (
    <ToolPanel
      title="גאומטריה דינמית"
      onClose={onClose}
      footer={<>
        <button className="btn primary" onClick={() => board.simulation("geo", state)}>הוסף את הסרטוט</button>
        <button className="btn" onClick={() => board.simulation("geo", { doc: "[]", build: true, tool: "point" })} title="לוח ריק עם כלי הבנייה">בנייה חופשית</button>
      </>}
    >
      <SimPreview src={picture} alt={`תצוגה מקדימה: ${template.title}`} add={() => board.simulation("geo", state)} />
      <p className="tool-hint">{template.about}. אחרי ההוספה גוררים את הנקודות הכחולות והכתומות, ו״בנייה חופשית״ מתחת לסרטוט מוסיפה עליו.</p>
      {Object.entries(GROUPS).map(([group, title]) => (
        <div key={group} className="tool-section" role="group" aria-label={title}>
          <h3>{title}</h3>
          <div className="chips">
            {DYNAMIC.filter((t) => t.group === group && !(four && BEYOND_FOUR.includes(t.id))).map((t) => (
              <button key={t.id} type="button" className={`chip-btn ${t.id === id ? "on" : ""}`} aria-pressed={t.id === id} onClick={() => { setId(t.id); setNames(""); }}>{t.title}</button>
            ))}
          </div>
        </div>
      ))}
      <Field label={`אותיות, לפי הסדר (${template.letters.split(" ").length})`} value={names} onChange={setNames} hint={template.letters} />
    </ToolPanel>
  );
}
