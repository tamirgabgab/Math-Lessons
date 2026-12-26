import { useState } from "react";
import { loadSetting } from "../settings";
import { toast } from "../ui/dialogs";
import { allowFolder, chooseFolder, useAutoBackup } from "./autoBackup";
import { downloadBackup, readLastBackup } from "./backup";
import { backupProblem } from "./backupFiles";

const DAY = 24 * 3600 * 1000;

/** Opens the folder window of the browser. Shows what went wrong instead of throwing. */
export const pickFolder = () =>
  chooseFolder().catch((e) => {
    console.error(e);
    toast(`התיקייה לא נבחרה: ${backupProblem(e)}.`, "error");
  });

/** Reminds the teacher only when something is missing: there is no recent backup, or the folder needs a click. */
export function BackupBanner({ hasLessons }: { hasLessons: boolean }) {
  const auto = useAutoBackup();
  const [downloaded, setDownloaded] = useState(0);

  if (auto.state === "permission") {
    return (
      <div className="banner">
        <span>הדפדפן צריך אישור כדי להמשיך לגבות לתיקייה "{auto.folder}". אם מופיעה האפשרות "אפשר בכל ביקור", כדאי לבחור בה.</span>
        <button className="btn small primary" onClick={() => void allowFolder()}>אשר וגבה</button>
      </div>
    );
  }
  if (auto.state === "error") {
    return (
      <div className="banner" role="alert">
        <span>הגיבוי לתיקייה "{auto.folder}" נכשל: {auto.message}.</span>
        <button className="btn small primary" onClick={() => void pickFolder()}>בחר תיקייה</button>
      </div>
    );
  }
  if (auto.state !== "off" && auto.state !== "unsupported") return null;

  const remind = loadSetting("backupReminder");
  const last = Math.max(downloaded, readLastBackup() ?? 0);
  if (!hasLessons || !remind || Date.now() - last <= remind * DAY) return null;
  return (
    <div className="banner">
      <span>
        {last === 0 ? "עדיין אין גיבוי." : `הגיבוי האחרון היה לפני ${Math.floor((Date.now() - last) / DAY)} ימים.`} השיעורים שמורים רק בדפדפן הזה, וקובץ
        גיבוי מגן עליהם.
      </span>
      <div className="button-row">
        <button className={`btn small ${auto.state === "off" ? "" : "primary"}`} onClick={async () => setDownloaded(await downloadBackup())}>הורד גיבוי</button>
        {auto.state === "off" && <button className="btn small primary" onClick={() => void pickFolder()}>גבה אוטומטית לתיקייה</button>}
      </div>
    </div>
  );
}
