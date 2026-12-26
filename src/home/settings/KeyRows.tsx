import { useEffect, useRef, useState } from "react";
import { ACTION_IDS, actionInfo, comboOf, defaultKeys, keysOf, problemWith, setKeys, type ActionId, type KeyProblem } from "../../board/keys";
import { Icon } from "../../ui/icons";

/** Keys that belong to what is being written, and stay as they are. */
const FIXED: [string, string][] = [
  ["Enter", "הוספת המשוואה וסגירת העורך, ועריכת הפריט המסומן"],
  ["Shift+Enter", "הוספת שורה והמשך כתיבה"],
  ["Ctrl+Enter", "הוספת הפסקה"],
  ["/", "סימנים ותבניות, בפסקה ובקוד LaTeX"],
  ["\\", "בדף משוואות: תפריט הסמלים והקיצורים"],
  ["Ctrl+Z", "ביטול פעולה"],
  ["Ctrl+D", "שכפול הפריט המסומן"],
  ["Esc", "סגירה וביטול"],
];

const normalize = (s: string) => s.toLowerCase().replace(/[״"׳'`]/g, "").trim();

type Waiting = { id: ActionId; keys?: string; problem?: KeyProblem | { kind: "none" } };

/** Waits for the new keys of one action, and asks before it takes keys that already do something. */
function Capture({ waiting, onChange }: { waiting: Waiting; onChange: (next: Waiting | null) => void }) {
  const { id, keys, problem } = waiting;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [id]);
  const save = (value: string) => {
    setKeys(id, value);
    onChange(null);
  };
  return (
    <div
      ref={box}
      data-keys
      className="key-capture"
      tabIndex={0}
      role="group"
      aria-label={`קיצור חדש: ${actionInfo(id).title}`}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onChange(null)}
      onKeyDown={(e) => {
        const onButton = (e.target as HTMLElement).tagName === "BUTTON" && (e.key === "Enter" || e.key === " " || e.key === "Tab");
        if (onButton || (e.key === "Tab" && problem)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") return onChange(null);
        if (["Control", "Alt", "Shift", "Meta", "AltGraph"].includes(e.key)) return;
        const combo = comboOf(e.nativeEvent);
        if (!combo) return onChange({ id, problem: { kind: "none" } });
        const found = problemWith(id, combo);
        if (found) onChange({ id, keys: combo, problem: found });
        else save(combo);
      }}
    >
      <span role="status">
        {!problem && "לוחצים עכשיו על הקיצור החדש. Esc מבטל"}
        {problem?.kind === "none" && "המקש הזה לא יכול להיות קיצור. מנסים אחר, למשל Alt עם אות"}
        {problem?.kind === "taken" && <><kbd dir="ltr">{keys}</kbd> שמור לדפדפן או להעתקה וביטול. לוחצים על קיצור אחר</>}
        {problem?.kind === "used" && <><kbd dir="ltr">{keys}</kbd> כבר שייך ל"{actionInfo(problem.by).title}", שתישאר בלי קיצור</>}
        {problem?.kind === "covers" && <><kbd dir="ltr">{keys}</kbd> עושה כבר משהו אחר ({problem.what}), ויפסיק לעשות אותו</>}
      </span>
      {(problem?.kind === "used" || problem?.kind === "covers") && <button type="button" className="btn small primary" onClick={() => save(keys!)}>השתמש בכל זאת</button>}
      {!problem && keysOf(id) && <button type="button" className="btn small" onClick={() => save("")}>הסר קיצור</button>}
      <button type="button" className="btn small" onClick={() => onChange(null)}>ביטול</button>
    </div>
  );
}

/** Every shortcut of the app, by what it does. A click on the keys changes them. */
export function KeyRows() {
  const [query, setQuery] = useState("");
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const q = normalize(query);
  const list = ACTION_IDS.map((id) => ({ id, info: actionInfo(id), keys: keysOf(id) })).filter((a) => !q || normalize(`${a.info.title} ${a.info.about ?? ""}`).includes(q) || a.keys.toLowerCase().includes(q));
  const groups = [...new Set(list.map((a) => a.info.group))];
  return (
    <>
      <input type="search" className="key-search" aria-label="חיפוש קיצור" placeholder="חיפוש לפי שם הפעולה או לפי הקיצור" value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.map((group) => (
        <section key={group}>
          <h3>{group}</h3>
          {list.filter((a) => a.info.group === group).map(({ id, info, keys }) => (
            <div key={id} className="key-row">
              <div className="setting-row">
                <span>{info.title}</span>
                <div className="setting-control">
                  <button type="button" className="key-btn" aria-label={`${info.title}: ${keys || "בלי קיצור"}. לחיצה מחליפה`} title="החלף קיצור" onClick={() => setWaiting({ id })}>{keys ? <kbd dir="ltr">{keys}</kbd> : <span className="muted small">בלי קיצור</span>}</button>
                  <button type="button" className="icon-btn setting-reset" style={{ visibility: keys === defaultKeys(id) ? "hidden" : "visible" }} aria-label={`החזר לברירת מחדל: ${info.title}`} title={defaultKeys(id) ? `החזר ל-${defaultKeys(id)}` : "החזר לברירת מחדל"} onClick={() => setKeys(id, defaultKeys(id))}><Icon name="undo" size={16} /></button>
                </div>
              </div>
              {waiting?.id === id && <Capture waiting={waiting} onChange={setWaiting} />}
            </div>
          ))}
        </section>
      ))}
      {list.length === 0 && <p className="muted">אין פעולה או קיצור כזה.</p>}
      {!q && (
        <section>
          <h3>קבועים, בזמן כתיבה</h3>
          {FIXED.map(([keys, what]) => <div key={keys} className="setting-row"><span>{what}</span><kbd dir="ltr">{keys}</kbd></div>)}
          <span className="muted small">את הקיצורים של הסמלים בדף המשוואות מחליפים במקרא שלידו.</span>
        </section>
      )}
    </>
  );
}
