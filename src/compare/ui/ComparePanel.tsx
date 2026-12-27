import { useContext, useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { PROFILES } from "../../profiles/profiles";
import { ProfileContext } from "../../profiles/scope";
import { answersHidden } from "../../settings";
import { ALL, simPicture } from "../../sim";
import { compareState } from "../../sim/compare";
import { ToolPanel } from "../../ui/ToolPanel";
import { pairGroups } from "../pairs";

/** Picks one of the ready pairs. Both halves move together with one slider. */
export function ComparePanel({ board, onClose, editing }: ToolProps) {
  const profile = useContext(ProfileContext);
  const [kept, setId] = useKept<string>(editing ? "compare.edited" : "compare.pair", "");
  const groups = useMemo(() => pairGroups(profile, Boolean(PROFILES[profile].closed)), [profile]);
  const all = groups.flatMap((g) => g.pairs);
  const pair = all.find((p) => p.id === kept) ?? all[0];
  const picture = useMemo(() => svgToDataURL(simPicture("compare", compareState(pair.id), answersHidden() ? [] : [ALL]).svg), [pair]);
  const list = (mine: boolean) => groups.filter((g) => g.mine === mine).map((g) => (
    <div key={g.title} className="tool-section" role="group" aria-label={g.title}>
      <h3>{g.title}</h3>
      <div className="chips">
        {g.pairs.map((p) => <button key={p.id} type="button" className={`chip-btn ${p === pair ? "on" : ""}`} aria-pressed={p === pair} onClick={() => setId(p.id)}>{p.title}</button>)}
      </div>
    </div>
  ));
  return (
    <ToolPanel
      title="השוואה זה מול זה"
      onClose={onClose}
      footer={<button className="btn primary" onClick={() => board.simulation("compare", compareState(pair.id))}>{editing ? "החלף את ההשוואה" : "הוסף את ההשוואה"}</button>}
    >
      <p className="tool-hint">{pair.about}</p>
      <SimPreview src={picture} alt={`תצוגה מקדימה: ${pair.title}`} add={!editing && (() => board.simulation("compare", compareState(pair.id)))} />
      <p className="tool-hint">המחוון "{pair.slider.label}" מזיז את שני הצדדים יחד. התוצאות מוסתרות עד שלוחצים עליהן.</p>
      {list(true)}
      {groups.some((g) => !g.mine) && <p className="tool-hint">מנושאים אחרים:</p>}
      {list(false)}
    </ToolPanel>
  );
}
