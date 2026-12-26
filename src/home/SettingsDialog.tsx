import { useState } from "react";
import type { ApplyKey } from "../board/changeItems";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import type { GroupId } from "./settings/rows";
import { SettingsView } from "./settings/SettingsView";

const APPLY: { key: ApplyKey; title: string; one: string; many: (n: number) => string }[] = [
  { key: "equationSize", title: "גודל המשוואות", one: "משוואה אחת", many: (n) => `${n} משוואות` },
  { key: "equationColor", title: "צבע המשוואות", one: "משוואה אחת", many: (n) => `${n} משוואות` },
  { key: "frameStyle", title: "סגנון המסגרות", one: "מסגרת אחת", many: (n) => `${n} מסגרות` },
  { key: "paragraphSize", title: "גודל הפסקאות", one: "פסקה אחת", many: (n) => `${n} פסקאות` },
  { key: "paragraphColor", title: "צבע הפסקאות", one: "פסקה אחת", many: (n) => `${n} פסקאות` },
  { key: "paragraphWidth", title: "רוחב הפסקאות", one: "פסקה אחת", many: (n) => `${n} פסקאות` },
  { key: "textFont", title: "גופן הטקסט", one: "פסקה אחת", many: (n) => `${n} פסקאות` },
  { key: "pageBackground", title: "רקע העמודים", one: "עמוד אחד", many: (n) => `${n} עמודים` },
];
/** A colour may have been chosen by hand for one item, so it's changed only when asked. */
const ASKED: ApplyKey[] = ["equationColor", "paragraphColor"];

/** Which of the settings to put on what is already written in the lesson. */
function ApplyDialog({ counts, onApply, onClose }: { counts: ReadonlyMap<ApplyKey, number>; onApply: (keys: ReadonlySet<ApplyKey>) => void; onClose: () => void }) {
  const rows = APPLY.filter((a) => counts.has(a.key));
  const [chosen, setChosen] = useState<ReadonlySet<ApplyKey>>(() => new Set(rows.map((r) => r.key).filter((k) => !ASKED.includes(k))));
  const toggle = (key: ApplyKey) => setChosen((now) => new Set(now.has(key) ? [...now].filter((k) => k !== key) : [...now, key]));
  return (
    <Modal
      title="החלת ההגדרות על השיעור הזה"
      onClose={onClose}
      footer={rows.length > 0 && <><button className="btn primary" disabled={chosen.size === 0} onClick={() => onApply(chosen)}>החל על השיעור</button><button className="btn" onClick={onClose}>ביטול</button></>}
    >
      {rows.length === 0 ? (
        <p>כל מה שכתוב בשיעור כבר לפי ההגדרות.</p>
      ) : (
        <>
          <p>מה לשנות בכל העמודים של השיעור:</p>
          {rows.map((r) => (
            <label key={r.key} className="setting-row">
              <div><b>{r.title}</b><span className="muted small">{counts.get(r.key) === 1 ? r.one : r.many(counts.get(r.key)!)}</span></div>
              <input type="checkbox" checked={chosen.has(r.key)} onChange={() => toggle(r.key)} />
            </label>
          ))}
          <p className="muted small">כשהמשוואות גדלות, מה שמתחתיהן יורד. ציורים ביד לא משתנים, רק זזים עם השאר.</p>
        </>
      )}
    </Modal>
  );
}

/** The settings in a window over the board. */
export function SettingsDialog({ start, onClose, onRestored, counts, onApply }: {
  start?: GroupId;
  onClose: () => void;
  onRestored?: () => void;
  /** How many items of the lesson each setting would change. */
  counts: () => ReadonlyMap<ApplyKey, number>;
  onApply: (keys: ReadonlySet<ApplyKey>) => void;
}) {
  const [applying, setApplying] = useState<ReadonlyMap<ApplyKey, number> | null>(null);
  return (
    <Modal title="הגדרות" onClose={onClose} className="settings-dialog">
      <SettingsView start={start} onRestored={onRestored} apply={<button type="button" className="btn small primary" onClick={() => setApplying(counts())}><Icon name="check" size={16} /> החל על השיעור הזה</button>} />
      {applying && <ApplyDialog counts={applying} onClose={() => setApplying(null)} onApply={(keys) => { setApplying(null); onClose(); onApply(keys); }} />}
    </Modal>
  );
}
