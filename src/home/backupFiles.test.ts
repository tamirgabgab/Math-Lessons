import { describe, expect, it } from "vitest";
import { autoBackupName, backupProblem, oldBackups } from "./backupFiles";

const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}`);

describe("the files of the automatic backup", () => {
  it("have names that every system can write", () => {
    expect(autoBackupName("2026-12-25")).toMatch(/^[a-z0-9.-]+$/);
  });

  it("keeps the last 14, and counts files of the first version by their date", () => {
    expect(oldBackups(days(14).map(autoBackupName))).toEqual([]);
    const hebrew = days(3).map((d) => `גיבוי-אוטומטי-${d}.json`);
    const latin = days(16).slice(3).map(autoBackupName);
    expect(oldBackups([...latin, ...hebrew])).toEqual(hebrew.slice(0, 2));
  });

  it("never touches a file that isn't its own", () => {
    const others = ["גיבוי-שיעורים-2020-01-01.json", "math-lessons-auto-backup-2020-01-01 (1).json", "math-lessons-auto-backup-2020-01-01.json.bak", "שלי.json", "notes.txt"];
    expect(oldBackups([...others, ...days(20).map(autoBackupName)])).toEqual(days(6).map(autoBackupName));
  });

  it("explains a failure in Hebrew, also one that it doesn't know", () => {
    for (const e of [new DOMException("The path supplied exists", "TypeMismatchError"), new DOMException("gone", "NotFoundError"), new Error("Something in English"), undefined]) {
      expect(backupProblem(e)).toMatch(/^[א-ת ,.]+[^.]$/);
    }
  });
});
