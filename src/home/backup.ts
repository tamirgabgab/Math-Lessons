import { exportBackup, importBackup } from "../storage/db";

const BACKUP_KEY = "math-lessons:lastBackupAt";

export function readLastBackup(): number | null {
  try {
    const v = localStorage.getItem(BACKUP_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

/** Downloads everything as one JSON file. Returns the time of the backup. */
export async function downloadBackup(): Promise<number> {
  const blob = await exportBackup();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `גיבוי-שיעורים-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  const now = Date.now();
  try {
    localStorage.setItem(BACKUP_KEY, String(now));
  } catch {
    // storage unavailable: the reminder will just show again
  }
  return now;
}

export const restoreBackup = async (file: File) => importBackup(await file.text());
