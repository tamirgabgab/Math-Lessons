import { useEffect, useState } from "react";
import { DEMOS, demoId } from "../demos/list";
import { PROFILES, type ProfileId } from "../profiles/profiles";
import { openedDemos } from "../storage/db";
import { askConfirm, toast } from "../ui/dialogs";
import { Modal } from "../ui/Modal";

/** A ready lesson for every profile. It's written when it's first opened, and what the teacher changed in it stays. */
export function DemosDialog({ onOpen, onClose }: { onOpen: (id: string) => void; onClose: () => void }) {
  const [opened, setOpened] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<ProfileId | null>(null);
  useEffect(() => void openedDemos().then(setOpened), []);

  const open = async (profile: ProfileId, again = false) => {
    if (!again && opened?.includes(demoId(profile))) return onOpen(demoId(profile));
    if (again && !(await askConfirm({ title: "להתחיל את שיעור הדוגמה מחדש?", message: "מה שהוספת או שינית בשיעור הדוגמה הזה יימחק.", action: "התחל מחדש", danger: true }))) return;
    setBusy(profile);
    try {
      const { buildDemo } = await import("../demos/build"); // needs Excalidraw and the tools
      onOpen(await buildDemo(profile));
    } catch (e) {
      console.error(e);
      toast("השיעור לא נבנה. כדאי לרענן את הדף ולנסות שוב.", "error");
      setBusy(null);
    }
  };

  return (
    <Modal title="שיעורי דוגמה" className="demos-dialog" onClose={onClose}>
      <p className="muted small">שיעור מוכן לכל פרופיל: שאלה, גרף, פתרון של כלי ודף נוסחאות. הוא לא נספר בשיעורים ולא נכנס לגיבוי.</p>
      <ul className="demo-list">
        {DEMOS.map((d) => (
          <li key={d.profile}>
            <button className="demo-open" disabled={busy !== null || !opened} onClick={() => void open(d.profile)}>
              <span className="chip">{PROFILES[d.profile].title}</span>
              <b>{d.title}</b>
              <span className="muted small">{busy === d.profile ? "בונה את השיעור…" : d.about}</span>
            </button>
            {opened?.includes(demoId(d.profile)) && (
              <button className="btn small" disabled={busy !== null} onClick={() => void open(d.profile, true)} title="מוחק את השינויים שעשית בשיעור הדוגמה הזה">התחל מחדש</button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
