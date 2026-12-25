/** The files of the automatic backup: their names, which are old, and what to say when one can't be written. Pure. */

const KEEP_DAYS = 14;

/**
 * In Latin letters: Chrome can't create a file with a Hebrew name on Linux without a UTF-8 locale,
 * and says that "the path supplied exists".
 */
export const autoBackupName = (date: string) => `math-lessons-auto-backup-${date}.json`;

/** The Hebrew name is from the first version. Nothing else in the folder is ours to delete. */
const OURS = /^(?:math-lessons-auto-backup|גיבוי-אוטומטי)-(\d{4}-\d\d-\d\d)\.json$/;

/** Our files that can be deleted: all but the last KEEP_DAYS. */
export function oldBackups(names: string[]): string[] {
  const date = (name: string) => OURS.exec(name)![1];
  return names
    .filter((name) => OURS.test(name))
    .sort((a, b) => date(a).localeCompare(date(b)))
    .slice(0, -KEEP_DAYS);
}

const REASONS: Record<string, string> = {
  NotFoundError: "התיקייה לא נמצאה. ייתכן שהיא נמחקה, הועברה או נמצאת בכונן שלא מחובר",
  QuotaExceededError: "אין מספיק מקום בדיסק",
  NotAllowedError: "הדפדפן לא מאפשר לכתוב לתיקייה",
  SecurityError: "הדפדפן לא מאפשר לכתוב לתיקייה",
  NoModificationAllowedError: "קובץ הגיבוי תפוס כרגע בתוכנה אחרת",
  InvalidStateError: "קובץ הגיבוי השתנה בזמן הכתיבה",
  TypeMismatchError: "אי אפשר ליצור בתיקייה את קובץ הגיבוי. כדאי לבחור תיקייה אחרת",
};

/** What went wrong, in Hebrew and without a full stop. The browser's own words are in English, and go to the console. */
export const backupProblem = (e: unknown): string => REASONS[(e as Error | undefined)?.name ?? ""] ?? "הכתיבה לתיקייה נכשלה";
