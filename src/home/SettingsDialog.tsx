import { useRef, useState } from "react";
import { loadSetting, saveSetting, type Settings } from "../settings";
import { ThemeSwitch } from "../theme/ThemeSwitch";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import { useInstallPrompt } from "../pwa";
import { readBackup, type ReadBackup } from "../storage/backupFile";
import { downloadBackup } from "./backup";
import { RestoreDialog } from "./RestoreDialog";

/** Read by public/desmos.html. */
const DESMOS_KEY = "math-lessons:desmosApiKey";

const readKey = () => {
  try {
    return localStorage.getItem(DESMOS_KEY) ?? "";
  } catch {
    return "";
  }
};

type Switch = "hideAnswers" | "invertImages" | "teacherWindow";

const SWITCHES: { key: Switch; title: string; hint: string }[] = [
  { key: "hideAnswers", title: "הסתר תשובות עד לחיצה", hint: "התלמיד רואה את המסך, ולכן תשובה מהפתרון המהיר נחשפת רק כשלוחצים עליה" },
  { key: "invertImages", title: "התאם צילומי מסך לרקע כהה", hint: "צילום לבן שמודבק ללוח הופך לכהה. ב-PDF הוא נשאר לבן" },
  { key: "teacherWindow", title: "חלון מורה נפרד", hint: "מוסיף לתפריט של הלוח חלון עם פאנל הידע, התשובות וההערות. ב-Zoom משתפים רק את חלון הלוח" },
];

export function SettingsDialog({ onClose, onRestored }: { onClose: () => void; onRestored?: () => void }) {
  const [values, setValues] = useState<Pick<Settings, Switch>>({
    hideAnswers: loadSetting("hideAnswers"),
    invertImages: loadSetting("invertImages"),
    teacherWindow: loadSetting("teacherWindow"),
  });
  const [key, setKey] = useState(readKey);
  const [savedKey, setSavedKey] = useState(readKey);
  const [restoring, setRestoring] = useState<ReadBackup | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const install = useInstallPrompt();

  const toggle = (k: Switch) => {
    const next = !values[k];
    setValues((v) => ({ ...v, [k]: next }));
    saveSetting(k, next);
  };

  const saveKey = () => {
    try {
      if (key.trim()) localStorage.setItem(DESMOS_KEY, key.trim());
      else localStorage.removeItem(DESMOS_KEY);
      setSavedKey(key.trim());
      toast("המפתח נשמר. הוא ישפיע על גרפים שייפתחו מעכשיו.");
    } catch {
      toast("הדפדפן חוסם שמירה, ולכן המפתח לא נשמר.", "error");
    }
  };

  const openBackup = async (file: File) => {
    try {
      setRestoring(readBackup(await file.text()));
    } catch (e) {
      toast(`אי אפשר לשחזר מהקובץ: ${(e as Error).message}.`, "error");
    }
  };

  return (
    <Modal title="הגדרות" onClose={onClose} className="settings-dialog">
      <section>
        <h3>תצוגה</h3>
        <div className="setting-row">
          <div>
            <b>צבעים</b>
            <span className="muted small">כרגע Auto מציג כהה</span>
          </div>
          <ThemeSwitch />
        </div>
        {SWITCHES.map((s) => (
          <label key={s.key} className="setting-row">
            <div>
              <b>{s.title}</b>
              <span className="muted small">{s.hint}</span>
            </div>
            <input type="checkbox" className="switch" checked={values[s.key]} onChange={() => toggle(s.key)} />
          </label>
        ))}
      </section>
      <section>
        <h3>גרפים</h3>
        <label className="field">
          מפתח API של Desmos
          <span className="field-row">
            <input dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} autoComplete="off" />
            <button className="btn" onClick={saveKey} disabled={key.trim() === savedKey}>שמור מפתח</button>
          </span>
          <span className="muted small">
            אפשר להשאיר ריק: האתר משתמש במפתח המובנה. מפתח אחר שתשמור כאן נשמר רק בדפדפן הזה.
          </span>
        </label>
      </section>
      <section>
        <h3>נתונים</h3>
        <div className="button-row">
          <button className="btn" onClick={() => void downloadBackup()}><Icon name="download" /> הורד גיבוי</button>
          <button className="btn" onClick={() => fileInput.current?.click()}><Icon name="upload" /> שחזר מגיבוי</button>
          {install && <button className="btn" onClick={() => void install()}><Icon name="window" /> התקן כתוכנה</button>}
        </div>
        <span className="muted small">לפני השחזור רואים מה יתווסף ומה יוחלף. שיעור שחדש יותר במחשב הזה נשאר כמו שהוא.</span>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void openBackup(f);
            e.target.value = "";
          }}
        />
      </section>
      {restoring && <RestoreDialog {...restoring} onClose={() => setRestoring(null)} onRestored={onRestored} />}
    </Modal>
  );
}
