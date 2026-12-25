import Dexie, { type Table } from "dexie";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { currentIds } from "../library/aliases";
import { upgradeSnippet, type OldSnippet } from "../library/legacy";
import type { LibraryItem, TopicId } from "../library/types";
import type { ProfileId } from "../profiles/profiles";
import { BACKUP_VERSION, compare, compareSnippets, type BackupFile, type Comparison } from "./backupFile";

export interface PageView {
  scrollX: number;
  scrollY: number;
  zoom: number;
  /** Canvas width when saved, so the page can be shown the same way on a wider or narrower canvas. */
  width?: number;
}

export interface Page {
  id: string;
  elements: readonly ExcalidrawElement[];
  view?: PageView;
  thumbnail?: string;
}

/** Light-weight record shown in the lesson library. */
export interface BoardMeta {
  id: string;
  title: string;
  /** Student's name as text (also kept when the student record is deleted). */
  student: string;
  studentId?: string;
  /** Overrides the student's profile for this lesson only. */
  profile?: ProfileId;
  subject: string;
  isTemplate: boolean;
  /** The teacher's own notes for this lesson, shown only in the teacher window. */
  notes?: string;
  pageCount: number;
  thumbnail?: string;
  createdAt: number;
  updatedAt: number;
}

export type Progress = "learning" | "done";

export interface Student {
  id: string;
  name: string;
  profile: ProfileId | null;
  /** Library item ids borrowed from any profile. */
  pinned: string[];
  /** A missing topic means "not started". */
  progress: Record<TopicId, Progress>;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

/** Heavy record: the actual drawing data of a board. */
export interface BoardContent {
  id: string;
  pages: Page[];
  files: BinaryFiles;
}

const makeStudent = (name: string, at: number): Student => ({
  id: newId(),
  name,
  profile: null,
  pinned: [],
  progress: {},
  notes: "",
  createdAt: at,
  updatedAt: at,
});

/** Finds (or prepares) a student record for every lesson that only has a student name. */
export function linkStudents(boards: readonly BoardMeta[], existing: readonly Student[]) {
  const byName = new Map(existing.map((s) => [s.name.trim(), s]));
  const students: Student[] = [];
  const links: Record<string, string> = {};
  for (const b of boards) {
    const name = b.student?.trim();
    if (!name || b.studentId || b.isTemplate) continue;
    let student = byName.get(name);
    if (!student) {
      student = makeStudent(name, b.createdAt);
      byName.set(name, student);
      students.push(student);
    }
    student.updatedAt = Math.max(student.updatedAt, b.updatedAt);
    links[b.id] = student.id;
  }
  return { students, links };
}

class LessonsDB extends Dexie {
  boards!: Table<BoardMeta, string>;
  contents!: Table<BoardContent, string>;
  students!: Table<Student, string>;
  snippets!: Table<LibraryItem, string>;

  constructor() {
    super("math-lessons");
    this.version(1).stores({
      boards: "id, updatedAt",
      contents: "id",
    });
    // Two versions of the app used number 2: the site of October 2026 (snippets only, in the old format)
    // and this one (students as well). Version 2 therefore lists the tables of both, so that nothing is
    // dropped, and version 3 brings either of them to the current format. Don't merge the two steps.
    const tables = { boards: "id, updatedAt, studentId", students: "id, name", snippets: "id, topic" };
    this.version(2).stores(tables);
    // v3: students used to be free text on every lesson
    this.version(3)
      .stores(tables)
      .upgrade(async (tx) => {
        const snippets = tx.table<LibraryItem | OldSnippet>("snippets");
        await snippets.bulkPut((await snippets.toArray()).map(upgradeSnippet));
        const boards = await tx.table<BoardMeta>("boards").toArray();
        const { students, links } = linkStudents(boards, await tx.table<Student>("students").toArray());
        await tx.table("students").bulkPut(students);
        await tx
          .table<BoardMeta>("boards")
          .toCollection()
          .modify((b) => {
            if (links[b.id]) b.studentId = links[b.id];
          });
      });
    // done on reading and not as version 4, so that an older copy of the app can still open the lessons
    this.students.hook("reading", (s) => (s?.pinned ? { ...s, pinned: currentIds(s.pinned) } : s));
  }
}

export const db = new LessonsDB();

export function newId() {
  return crypto.randomUUID() as string;
}

export const newPage = (): Page => ({ id: newId(), elements: [] });

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // not supported — nothing to do
  }
}

export async function listBoards(): Promise<BoardMeta[]> {
  return db.boards.orderBy("updatedAt").reverse().toArray();
}

export async function createBoard(
  fields: Pick<BoardMeta, "title" | "student" | "subject"> & { isTemplate?: boolean; studentId?: string },
): Promise<BoardMeta> {
  const now = Date.now();
  const meta: BoardMeta = {
    id: newId(),
    title: fields.title.trim() || "שיעור ללא שם",
    student: fields.student.trim(),
    studentId: fields.studentId,
    subject: fields.subject.trim(),
    isTemplate: fields.isTemplate ?? false,
    pageCount: 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.add(meta);
    await db.contents.add({ id: meta.id, pages: [newPage()], files: {} });
  });
  return meta;
}

export async function getBoard(id: string) {
  const [meta, content] = await Promise.all([db.boards.get(id), db.contents.get(id)]);
  if (!meta || !content) return null;
  return { meta, content };
}

export async function updateBoardMeta(id: string, patch: Partial<Omit<BoardMeta, "id">>) {
  await db.boards.update(id, { ...patch, updatedAt: Date.now() });
}

export async function saveBoardContent(content: BoardContent) {
  const files = pruneUnusedFiles(content);
  const firstThumb = content.pages[0]?.thumbnail;
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.contents.put({ ...content, files });
    await db.boards.update(content.id, {
      pageCount: content.pages.length,
      thumbnail: firstThumb,
      updatedAt: Date.now(),
    });
  });
}

/** Copies a board (or template) with fresh ids. */
export async function duplicateBoard(
  id: string,
  overrides: Partial<Pick<BoardMeta, "title" | "student" | "studentId" | "subject" | "notes" | "isTemplate">> = {},
): Promise<BoardMeta | null> {
  const source = await getBoard(id);
  if (!source) return null;
  const now = Date.now();
  const meta: BoardMeta = {
    ...source.meta,
    title: `${source.meta.title} (עותק)`,
    ...overrides,
    id: newId(),
    createdAt: now,
    updatedAt: now,
  };
  const content: BoardContent = {
    id: meta.id,
    files: source.content.files,
    pages: source.content.pages.map((p) => ({ ...p, id: newId() })),
  };
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.add(meta);
    await db.contents.add(content);
  });
  return meta;
}

/** Saves a copy of a lesson as a reusable template (without the student). */
export function saveAsTemplate(boardId: string, title: string) {
  return duplicateBoard(boardId, { title: title.trim() || "תבנית ללא שם", student: "", studentId: undefined, notes: undefined, isTemplate: true });
}

/** Starts a new lesson from a template. */
export function createFromTemplate(
  templateId: string,
  fields: Pick<BoardMeta, "title" | "student" | "subject" | "studentId">,
) {
  return duplicateBoard(templateId, {
    title: fields.title.trim() || "שיעור ללא שם",
    student: fields.student.trim(),
    studentId: fields.studentId,
    subject: fields.subject.trim(),
    isTemplate: false,
  });
}

export async function deleteBoard(id: string) {
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.delete(id);
    await db.contents.delete(id);
  });
}

function pruneUnusedFiles(content: BoardContent): BinaryFiles {
  const used = new Set<string>();
  for (const page of content.pages) {
    for (const el of page.elements) {
      if (el.type === "image" && el.fileId) used.add(el.fileId);
    }
  }
  const files: BinaryFiles = {};
  for (const [fileId, file] of Object.entries(content.files)) {
    if (used.has(fileId)) files[fileId] = file;
  }
  return files;
}

// ---------- students ----------

export const listStudents = () => db.students.orderBy("name").toArray();

export async function createStudent(name: string, profile: ProfileId | null): Promise<Student> {
  const student = { ...makeStudent(name.trim() || "תלמיד ללא שם", Date.now()), profile };
  await db.students.add(student);
  return student;
}

export async function updateStudent(id: string, patch: Partial<Omit<Student, "id" | "createdAt">>) {
  await db.transaction("rw", db.students, db.boards, async () => {
    await db.students.update(id, { ...patch, updatedAt: Date.now() });
    if (patch.name) await db.boards.where("studentId").equals(id).modify({ student: patch.name });
  });
}

/** Removes the student's record. The lessons stay in the library, with the name as text. */
export async function deleteStudent(id: string) {
  await db.transaction("rw", db.students, db.boards, async () => {
    await db.students.delete(id);
    await db.boards.where("studentId").equals(id).modify((b) => {
      delete b.studentId;
    });
  });
}

// ---------- the teacher's own library items ----------

export const listSnippets = () => db.snippets.toArray();
export const saveSnippet = (item: LibraryItem) => db.snippets.put({ ...item, builtin: false });
export const deleteSnippet = (id: string) => db.snippets.delete(id);

// ---------- backup ----------

export async function exportBackup(): Promise<Blob> {
  const backup: BackupFile = {
    app: "math-lessons",
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    boards: await db.boards.toArray(),
    contents: await db.contents.toArray(),
    students: await db.students.toArray(),
    snippets: await db.snippets.toArray(),
  };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

export interface RestorePlan {
  boards: Comparison<BoardMeta>;
  students: Comparison<Student>;
  snippets: Comparison<LibraryItem>;
}

/** What restoring this backup would change on this computer. Writes nothing. */
export async function planRestore(backup: BackupFile): Promise<RestorePlan> {
  const [boards, students, snippets] = await Promise.all([db.boards.toArray(), db.students.toArray(), db.snippets.toArray()]);
  return {
    boards: compare(backup.boards, boards),
    students: compare(backup.students, students),
    snippets: compareSnippets(backup.snippets.map(upgradeSnippet), snippets),
  };
}

/**
 * Adds what the backup holds. A record that is newer on this computer is kept, unless `replaceNewer`.
 * Returns the number of lessons and templates that were written.
 */
export async function restoreBackup(backup: BackupFile, { replaceNewer = false } = {}): Promise<number> {
  return db.transaction("rw", db.boards, db.contents, db.students, db.snippets, async () => {
    const plan = await planRestore(backup);
    const chosen = <T>(c: Comparison<T>) => [...c.added, ...c.older, ...(replaceNewer ? c.newer : [])];
    const boards = chosen(plan.boards);
    const ids = new Set(boards.map((b) => b.id));
    await db.students.bulkPut(chosen(plan.students));
    await db.snippets.bulkPut(chosen(plan.snippets));
    const { students, links } = linkStudents(boards, await db.students.toArray());
    await db.students.bulkAdd(students);
    await db.boards.bulkPut(boards.map((b) => (links[b.id] ? { ...b, studentId: links[b.id] } : b)));
    await db.contents.bulkPut(backup.contents.filter((c) => ids.has(c.id)));
    return boards.length;
  });
}
