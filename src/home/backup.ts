import { exportBackup } from "../storage/db";
import { download } from "../ui/download";

const BACKUP_KEY = "math-lessons:lastBackupAt";

export function readLastBackup(): number | null {
  try {
    const v = localStorage.getItem(BACKUP_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function markBackup(at: number) {
  try {
    localStorage.setItem(BACKUP_KEY, String(at));
  } catch {
    // storage unavailable: the reminder will just show again
  }
}

/** The date on this computer, for the name of a file. */
export const fileDate = (at = Date.now()) => new Date(at).toLocaleDateString("sv-SE"); // 2026-12-25

/** Downloads everything as one JSON file. Returns the time of the backup. */
export async function downloadBackup(): Promise<number> {
  const blob = await exportBackup();
  download(blob, "application/json", `גיבוי-שיעורים-${fileDate()}.json`);
  const now = Date.now();
  markBackup(now);
  return now;
}
