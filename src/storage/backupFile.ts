import type { LibraryItem } from "../library/types";
import type { OldSnippet } from "../library/legacy";
import type { BoardContent, BoardMeta, Student } from "./db";

/** The newest version of the file that this copy of the app knows. */
export const BACKUP_VERSION = 3;

export interface BackupFile {
  app: "math-lessons";
  /** 1 had no students and snippets. 2 may hold library items in the old format. */
  version: number;
  exportedAt: number;
  boards: BoardMeta[];
  contents: BoardContent[];
  students: Student[];
  snippets: (LibraryItem | OldSnippet)[];
}

export interface ReadBackup {
  backup: BackupFile;
  /** Names of lessons, students and library items that can't be used, and are therefore left out. */
  damaged: string[];
}

type Fields = Record<string, unknown>;

const isObject = (x: unknown): x is Fields => typeof x === "object" && x !== null && !Array.isArray(x);
const hasId = (x: unknown): x is Fields & { id: string } => isObject(x) && typeof x.id === "string" && x.id !== "";

const isBoard = (x: unknown) => hasId(x) && typeof x.title === "string" && typeof x.updatedAt === "number";
const isPage = (x: unknown) => hasId(x) && Array.isArray(x.elements) && x.elements.every((e) => hasId(e) && typeof e.type === "string");
const isContent = (x: unknown) => hasId(x) && Array.isArray(x.pages) && x.pages.length > 0 && x.pages.every(isPage) && (x.files === undefined || isObject(x.files));
const isStudent = (x: unknown) => hasId(x) && typeof x.name === "string" && Array.isArray(x.pinned) && isObject(x.progress);
const isSnippet = (x: unknown) => hasId(x) && typeof x.topic === "string" && typeof x.title === "string" && typeof x.body === "string";

/** Checks a backup file before anything is written. Throws with a message for the teacher when it can't be used. */
export function readBackup(text: string): ReadBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("הקובץ אינו קובץ גיבוי, או שהוא נקטע באמצע ההורדה");
  }
  if (!isObject(data) || data.app !== "math-lessons" || !Array.isArray(data.boards) || !Array.isArray(data.contents)) {
    throw new Error("הקובץ אינו קובץ גיבוי של לוח השיעורים");
  }
  if (typeof data.version !== "number") throw new Error("בקובץ חסר מספר הגרסה, ולכן אי אפשר לשחזר ממנו");
  if (data.version > BACKUP_VERSION) {
    throw new Error("הגיבוי נוצר בגרסה חדשה יותר של האתר. רענן את הדף ונסה שוב");
  }

  const contents = (data.contents as unknown[]).filter(isContent) as BoardContent[];
  const readable = new Set(contents.map((c) => c.id));
  const boards: BoardMeta[] = [];
  const damaged: string[] = [];
  for (const b of data.boards as unknown[]) {
    if (isBoard(b) && readable.has((b as BoardMeta).id)) boards.push(b as BoardMeta);
    else damaged.push(isObject(b) && typeof b.title === "string" && b.title ? b.title : "שיעור ללא שם");
  }
  const kept = new Set(boards.map((b) => b.id));
  const usable = (list: unknown, ok: (x: unknown) => boolean, name: (x: Fields) => unknown, missing: string) =>
    (Array.isArray(list) ? (list as unknown[]) : []).filter((x) => {
      if (ok(x)) return true;
      damaged.push(String((isObject(x) && name(x)) || missing));
      return false;
    });
  return {
    backup: {
      app: "math-lessons",
      version: data.version,
      exportedAt: typeof data.exportedAt === "number" ? data.exportedAt : 0,
      boards,
      contents: contents.filter((c) => kept.has(c.id)).map((c) => ({ ...c, files: c.files ?? {} })),
      students: usable(data.students, isStudent, (x) => x.name, "תלמיד ללא שם") as Student[],
      snippets: usable(data.snippets, isSnippet, (x) => x.title, "פריט ספרייה ללא שם") as (LibraryItem | OldSnippet)[],
    },
    damaged,
  };
}

export interface Comparison<T> {
  /** Only in the file. */
  added: T[];
  /** On this computer too, in an older version. */
  older: T[];
  /** On this computer too, in a newer version. Kept unless the teacher asks to replace them. */
  newer: T[];
}

/** Sorts what the file holds by what is already on this computer. Identical records are in none of the lists. */
export function compare<T extends { id: string; updatedAt: number }>(incoming: readonly T[], existing: readonly T[]): Comparison<T> {
  const here = new Map(existing.map((x) => [x.id, x.updatedAt]));
  const result: Comparison<T> = { added: [], older: [], newer: [] };
  for (const x of incoming) {
    const at = here.get(x.id);
    if (at === undefined) result.added.push(x);
    else if (at < x.updatedAt) result.older.push(x);
    else if (at > x.updatedAt) result.newer.push(x);
  }
  return result;
}

/** The teacher's own library items have no date, so one that differs counts as newer on this computer. */
export function compareSnippets(incoming: readonly LibraryItem[], existing: readonly LibraryItem[]): Comparison<LibraryItem> {
  const here = new Map(existing.map((x) => [x.id, x]));
  const same = (a: LibraryItem, b: LibraryItem) =>
    a.title === b.title && a.body === b.body && a.topic === b.topic && a.kind === b.kind && (a.keywords ?? []).join("\n") === (b.keywords ?? []).join("\n");
  const result: Comparison<LibraryItem> = { added: [], older: [], newer: [] };
  for (const x of incoming) {
    const own = here.get(x.id);
    if (!own) result.added.push(x);
    else if (!same(own, x)) result.newer.push(x);
  }
  return result;
}
