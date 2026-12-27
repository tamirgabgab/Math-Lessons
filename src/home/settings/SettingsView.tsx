import { lazy, Suspense, useState, type ReactNode } from "react";
import { isDefault, resetSettings } from "../../settings";
import { ThemeSwitch } from "../../theme/ThemeSwitch";
import { askConfirm } from "../../ui/dialogs";
import { Icon } from "../../ui/icons";
import { useSettingsVersion } from "../../useSettings";
import { FontChoice } from "../FontChoice";
import { BackupRows, DesmosKey } from "./DataRows";
import { BarRows } from "./BarRows";
import { ItemBarRows } from "./ItemBarRows";
import { KeyRows } from "./KeyRows";
import { GROUPS, keysOfGroup, type GroupId } from "./rows";
import { Reset, SettingLine } from "./SettingRows";

const Preview = lazy(() => import("./Preview"));

// the group stays for the next time
let last: GroupId = "view";

/** All the settings: a list of groups, and the group that was chosen. The same in the home screen and in a lesson. */
export function SettingsView({ onRestored, start, apply }: { onRestored?: () => void; start?: GroupId; /** In a lesson: what is shown under the groups that can change what is already written. */ apply?: ReactNode }) {
  useSettingsVersion();
  const [id, setId] = useState<GroupId>(start ?? last);
  last = id;
  const group = GROUPS.find((g) => g.id === id)!;
  const keys = keysOfGroup(group);
  const all = GROUPS.flatMap(keysOfGroup);

  const resetAll = async () => {
    if (await askConfirm({ title: "החזרת כל ההגדרות לברירת המחדל", message: "גם קיצורי המקלדת והצבעים שבחרת יחזרו. השיעורים לא משתנים.", action: "החזר הכול" })) resetSettings(all);
  };

  return (
    <div className="settings">
      <nav className="settings-nav" role="tablist" aria-label="קבוצות של הגדרות" aria-orientation="vertical">
        {GROUPS.map((g) => (
          <button key={g.id} type="button" role="tab" id={`settings-tab-${g.id}`} aria-selected={g.id === id} aria-controls="settings-group" className={g.id === id ? "on" : ""} onClick={() => setId(g.id)}>
            <Icon name={g.icon} /> {g.title}
            {keysOfGroup(g).some((k) => !isDefault(k)) && <span className="settings-changed" title="יש כאן הגדרה ששינית" />}
          </button>
        ))}
      </nav>
      <div className="settings-group" id="settings-group" role="tabpanel" aria-labelledby={`settings-tab-${id}`} key={id}>
        <p className="muted">{group.about}</p>
        {(id === "writing" || id === "board") && <Suspense fallback={<div className="settings-preview" />}><Preview /></Suspense>}
        {id === "view" && (
          <section>
            <h3>צבעים וגופן</h3>
            <div className="setting-row">
              <div>
                <b>צבעים</b>
                <span className="muted small">כרגע "אוטומטי" מציג כהה</span>
              </div>
              <div className="setting-control"><ThemeSwitch /><Reset of="theme" title="צבעים" /></div>
            </div>
            <FontChoice />
          </section>
        )}
        {id === "bar" && <><BarRows /><ItemBarRows /></>}
        {id === "keys" && <KeyRows />}
        {id === "data" && <BackupRows onRestored={onRestored} />}
        {group.sections.map((s) => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            {s.rows.map((r) => <SettingLine key={r.key} row={r} />)}
            {s.title === "גרפים" && <DesmosKey />}
          </section>
        ))}
        <footer className="settings-foot">
          {(id === "writing" || id === "board" || id === "view") && apply}
          <button type="button" className="btn small" disabled={keys.every(isDefault)} onClick={() => resetSettings(keys)}><Icon name="undo" size={16} /> החזר את "{group.title}" לברירת המחדל</button>
          <button type="button" className="btn small" disabled={all.every(isDefault)} onClick={() => void resetAll()}>החזר את כל ההגדרות</button>
        </footer>
      </div>
    </div>
  );
}
