import { useEffect, useState } from "react";
import type { ReadBackup } from "../storage/backupFile";
import { planRestore, restoreBackup, type RestorePlan } from "../storage/db";
import { toast } from "../ui/dialogs";
import { Modal } from "../ui/Modal";

const SHOWN = 6;
const names = (list: string[]) => list.slice(0, SHOWN).map((n) => `"${n}"`).join(", ") + (list.length > SHOWN ? ` ועוד ${list.length - SHOWN}` : "");

/** Shows what a backup would add and replace. Nothing is written before the teacher agrees. */
export function RestoreDialog({ backup, damaged, onClose, onRestored }: ReadBackup & { onClose: () => void; onRestored?: () => void }) {
  const [plan, setPlan] = useState<RestorePlan | null>(null);
  const [replaceNewer, setReplaceNewer] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    planRestore(backup).then(setPlan, (e) => toast(`השחזור נכשל: ${(e as Error).message}`, "error"));
  }, [backup]);

  if (!plan) return null;

  const all = (k: "added" | "older" | "newer") => [
    ...plan.boards[k].map((b) => b.title),
    ...plan.students[k].map((s) => s.name),
    ...plan.snippets[k].map((s) => s.title),
  ];
  const [added, older, newer] = [all("added"), all("older"), all("newer")];
  const willReplace = older.length + (replaceNewer ? newer.length : 0);
  const nothing = added.length + willReplace === 0;

  const restore = async () => {
    setBusy(true);
    try {
      const count = await restoreBackup(backup, { replaceNewer });
      toast(count === 0 ? "השחזור הסתיים." : count === 1 ? "שוחזר שיעור אחד." : `שוחזרו ${count} שיעורים ותבניות.`);
      onClose();
      onRestored?.();
    } catch (e) {
      toast(`השחזור נכשל, ושום דבר לא השתנה: ${(e as Error).message}`, "error");
      setBusy(false);
    }
  };

  return (
    <Modal
      title="שחזור מגיבוי"
      onClose={onClose}
      className="small-dialog"
      footer={
        <>
          <button className="btn" onClick={onClose}>ביטול</button>
          <button className={`btn ${willReplace ? "danger" : "primary"}`} onClick={() => void restore()} disabled={nothing || busy}>
            {willReplace ? `שחזר והחלף ${willReplace}` : "שחזר"}
          </button>
        </>
      }
    >
      {backup.exportedAt > 0 && <p>הגיבוי מ-{new Date(backup.exportedAt).toLocaleString("he-IL", { dateStyle: "long", timeStyle: "short" })}.</p>}
      <ul className="restore-list">
        {added.length > 0 && <li><b>יתווספו {added.length}:</b> {names(added)}</li>}
        {older.length > 0 && <li><b>יוחלפו {older.length} שישנים יותר במחשב:</b> {names(older)}</li>}
        {newer.length > 0 && <li><b>{replaceNewer ? "יוחלפו גם" : "יישארו כמו שהם"} {newer.length} שהשתנו במחשב אחרי הגיבוי:</b> {names(newer)}</li>}
        {added.length + older.length + newer.length === 0 && <li>כל מה שבקובץ כבר נמצא במחשב הזה.</li>}
        {damaged.length > 0 && <li className="error-text"><b>פגומים בקובץ, ולכן לא ישוחזרו {damaged.length}:</b> {names(damaged)}</li>}
      </ul>
      {newer.length > 0 && (
        <label className="check-label">
          <input type="checkbox" checked={replaceNewer} onChange={(e) => setReplaceNewer(e.target.checked)} /> החלף גם את אלה בגרסה הישנה מהגיבוי
        </label>
      )}
    </Modal>
  );
}
