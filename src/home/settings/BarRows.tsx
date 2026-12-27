import { useState, type DragEvent, type KeyboardEvent } from "react";
import { actionInfo, type ActionId } from "../../board/keys";
import { CHOICES, MOST, nudged, placed, readBar, saveBar, shortName, sizeOfBar, without, zoneOf, ZONES, type Zone } from "../../board/topBar";
import { Icon, SigmaIcon } from "../../ui/icons";

const normalize = (s: string) => s.toLowerCase().replace(/[״"׳'`]/g, "").trim();
const Look = ({ id }: { id: ActionId }) => (id === "equation" ? <SigmaIcon /> : <Icon name={actionInfo(id).icon} size={18} />);

/** The top bar as it will look, where the buttons are dragged, and the list of everything that can be in it. */
export function BarRows() {
  const bar = readBar();
  const [query, setQuery] = useState("");
  const [dragged, setDragged] = useState<ActionId | null>(null);
  const [drop, setDrop] = useState<{ zone: Zone; at: number } | null>(null);
  const [chosen, setChosen] = useState<ActionId | null>(null);
  const full = sizeOfBar(bar) >= MOST;

  const finish = () => {
    setDragged(null);
    setDrop(null);
  };
  const over = (e: DragEvent, zone: Zone, at: number) => {
    if (!dragged) return;
    e.preventDefault();
    e.stopPropagation();
    if (drop?.zone !== zone || drop.at !== at) setDrop({ zone, at });
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    if (dragged && drop && (!full || zoneOf(bar, dragged))) saveBar(placed(bar, dragged, drop.zone, drop.at));
    finish();
  };
  const onKeyDown = (e: KeyboardEvent, id: ActionId) => {
    // the bar goes from right to left
    const by = ({ ArrowLeft: 1, ArrowRight: -1 } as const)[e.key as "ArrowLeft"];
    if (by) saveBar(nudged(bar, id, by));
    else if (e.key === "Delete" || e.key === "Backspace") saveBar(without(bar, id));
    else return;
    e.preventDefault();
  };
  const drag = (id: ActionId) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", actionInfo(id).title);
      setDragged(id);
    },
    onDragEnd: finish,
  });

  const zone = (which: Zone) => (
    <ul key={which} className={`bar-zone ${which}`} aria-label={which === "main" ? "באמצע, עם שמות" : "בצד, רק סמלים"} onDragOver={(e) => over(e, which, bar[which].length)}>
      {bar[which].map((id, i) => {
        const at = drop?.zone === which ? drop.at : -1;
        const named = which === "main" || id === "knowledge" || id === "theme";
        return (
          <li
            key={id}
            {...drag(id)}
            className={`bar-item ${dragged === id ? "dragged" : ""} ${chosen === id ? "chosen" : ""} ${at === i ? "drop-before" : ""} ${at === i + 1 && i + 1 === bar[which].length ? "drop-after" : ""}`}
            tabIndex={0}
            role="listitem"
            aria-label={`${actionInfo(id).title}, מקום ${i + 1}. חצים מזיזים, Delete מסיר`}
            title={actionInfo(id).title}
            onFocus={() => setChosen(id)}
            onKeyDown={(e) => onKeyDown(e, id)}
            onDragOver={(e) => {
              const { left, width } = e.currentTarget.getBoundingClientRect();
              over(e, which, e.clientX > left + width / 2 ? i : i + 1);
            }}
          >
            <Look id={id} />
            {named && <span>{shortName(id)}</span>}
            <button type="button" tabIndex={-1} aria-label={`הסר מהסרגל: ${actionInfo(id).title}`} title="הסר מהסרגל" onClick={() => saveBar(without(bar, id))}><Icon name="close" size={12} /></button>
          </li>
        );
      })}
      {bar[which].length === 0 && <li className="muted small">{dragged ? "אפשר להניח כאן" : "ריק"}</li>}
    </ul>
  );

  const q = normalize(query);
  const list = CHOICES.filter((id) => !q || normalize(`${actionInfo(id).title} ${actionInfo(id).about ?? ""} ${shortName(id)}`).includes(q));
  const groups = [...new Set(list.map((id) => actionInfo(id).group))];
  return (
    <>
      <section>
        <h3>כך ייראה הסרגל</h3>
        <div className="bar-preview" onDrop={onDrop} onDragOver={(e) => dragged && e.preventDefault()}>
          <span className="bar-fixed" title="תמיד בסרגל"><Icon name="back" size={18} /> שם השיעור</span>
          {ZONES.map((which) => [zone(which), <span key={`${which}-end`} className="bar-fixed" title="תמיד בסרגל">{which === "main" ? <><Icon name="tools" size={18} /> כלים</> : <><Icon name="more" size={18} /> <Icon name="present" size={18} /> הצג</>}</span>])}
        </div>
        <p className="muted small" role="status">{full ? `יש בסרגל ${MOST} כפתורים, וזה המקסימום. כדי להוסיף עוד אחד, מסירים אחד.` : "גוררים כפתור למקום אחר, או בוחרים אותו ומזיזים בחצים. בחלון צר השמות נעלמים והסמלים נשארים."}</p>
      </section>
      <input type="search" className="key-search" aria-label="חיפוש פעולה או כלי" placeholder="חיפוש פעולה או כלי להוספה" value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.map((group) => (
        <section key={group}>
          <h3>{group}</h3>
          {list.filter((id) => actionInfo(id).group === group).map((id) => {
            const there = zoneOf(bar, id);
            return (
              <div key={id} className="setting-row bar-choice" {...(full && !there ? {} : drag(id))}>
                <span><Look id={id} /> {actionInfo(id).title}</span>
                <div className="setting-control">
                  {there ? (
                    <button type="button" className="btn small" aria-label={`הסר מהסרגל: ${actionInfo(id).title}`} onClick={() => saveBar(without(bar, id))}><Icon name="close" size={16} /> הסר</button>
                  ) : (
                    <button type="button" className="btn small" disabled={full} aria-label={`הוסף לסרגל: ${actionInfo(id).title}`} onClick={() => { saveBar(placed(bar, id, "main")); setChosen(id); }}><Icon name="plus" size={16} /> הוסף</button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ))}
      {list.length === 0 && <p className="muted">לא נמצא "{query.trim()}".</p>}
    </>
  );
}
