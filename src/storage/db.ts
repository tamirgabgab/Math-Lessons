import Dexie, { type Table } from "dexie";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { currentIds } from "../library/aliases";
import { upgradeSnippet, type OldSnippet } from "../library/legacy";
import type { LibraryItem, TopicId } from "../library/types";
import { isDemo } from "../demos/list";
import type { ProfileId } from "../profiles/profiles";
import { loadSetting, type PageBackground } from "../settings";
import { relinked } from "../board/links";
import { pageText } from "./searchText";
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
  /** Missing: squares. */
  background?: PageBackground;
  /** The colour of the paper, as it is in the light theme. Missing: white. */
  color?: string;
  /** "שאלה 3, סעיף ב": shown beside the number, and found by the search. */
  name?: string;
  /** The id of an item that stays on the screen in a small window while this page is scrolled. */
  pin?: string;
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
  /** The teacher's own words, for the filter on the home screen. */
  tags?: string[];
  isTemplate: boolean;
  /** The teacher's own notes for this lesson, shown only in the teacher window. */
  notes?: string;
  pageCount: number;
  thumbnail?: string;
  /** The words of every page, for the search. Missing in a lesson that wasn't saved since the search was added. */
  text?: string[];
  /** When it was moved to the trash. It's kept there for the days in the settings. */
  deletedAt?: number;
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
  /** Pages that were deleted and still kept, the newest first. */
  trash?: DeletedPage[];
}

export interface DeletedPage {
  page: Page;
  /** Where it was, to put it back there. */
  index: number;
  deletedAt: number;
}

const trashLimit = () => Date.now() - loadSetting("trashDays") * 24 * 3600 * 1000;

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

export const newPage = (background?: PageBackground, color?: string): Page => ({ id: newId(), elements: [], ...(background && background !== "squares" ? { background } : {}), ...(color ? { color } : {}) });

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
  return db.boards.orderBy("updatedAt").reverse().filter((b) => !b.deletedAt && !isDemo(b)).toArray();
}

/** Lessons and templates in the trash, the last deleted first. */
export async function listTrash(): Promise<BoardMeta[]> {
  const boards = await db.boards.filter((b) => Boolean(b.deletedAt)).toArray();
  return boards.sort((a, b) => b.deletedAt! - a.deletedAt!);
}

export async function createBoard(
  fields: Pick<BoardMeta, "title" | "student" | "subject" | "tags"> & { isTemplate?: boolean; studentId?: string },
): Promise<BoardMeta> {
  const now = Date.now();
  const meta: BoardMeta = {
    id: newId(),
    title: fields.title.trim() || "שיעור ללא שם",
    student: fields.student.trim(),
    studentId: fields.studentId,
    subject: fields.subject.trim(),
    tags: fields.tags,
    isTemplate: fields.isTemplate ?? false,
    pageCount: 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.add(meta);
    await db.contents.add({ id: meta.id, pages: [newPage(loadSetting("pageBackground"))], files: {} });
  });
  return meta;
}

export async function getBoard(id: string) {
  const [meta, content] = await Promise.all([db.boards.get(id), db.contents.get(id)]);
  if (!meta || !content || meta.deletedAt) return null;
  return { meta, content };
}

/** Writes a demo lesson, over the one with the same id. */
export async function putDemo(fields: Pick<BoardMeta, "id" | "title" | "profile">, content: BoardContent) {
  const now = Date.now();
  const meta: BoardMeta = { ...fields, student: "", subject: "", isTemplate: false, pageCount: content.pages.length, thumbnail: content.pages[0]?.thumbnail, text: [], createdAt: now, updatedAt: now };
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.put(meta);
    await db.contents.put(content);
  });
}
/** Ids of the demo lessons that were opened on this computer. */
export const openedDemos = async (): Promise<string[]> => (await db.boards.toCollection().primaryKeys()).filter((id) => isDemo({ id }));

export async function updateBoardMeta(id: string, patch: Partial<Omit<BoardMeta, "id">>) {
  await db.boards.update(id, { ...patch, updatedAt: Date.now() });
}

/** `changed: false` is for a page that was only scrolled: the lesson doesn't count as edited. */
export async function saveBoardContent(content: BoardContent, { changed = true } = {}) {
  const trash = content.trash?.filter((t) => t.deletedAt > trashLimit());
  const files = pruneUnusedFiles({ ...content, trash });
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.contents.put({ id: content.id, pages: content.pages, files, ...(trash?.length ? { trash } : {}) });
    if (!changed) return;
    await db.boards.update(content.id, {
      pageCount: content.pages.length,
      thumbnail: content.pages[0]?.thumbnail,
      text: content.pages.map((p) => pageText(p.elements, p.name)),
      updatedAt: Date.now(),
    });
  });
}

/** Writes the text of lessons that were last saved before the search was added. Returns how many there were. */
export async function indexOldBoards(): Promise<number> {
  const ids = await db.boards.filter((b) => !b.text).primaryKeys();
  for (const id of ids) {
    // one at a time, because a lesson with pictures is big. A lesson that is saved meanwhile has a newer text
    await db.transaction("rw", db.boards, db.contents, async () => {
      const content = await db.contents.get(id);
      const text = content?.pages.map((p) => pageText(p.elements, p.name)) ?? [];
      await db.boards.where("id").equals(id).modify((b) => void (b.text ??= text));
    });
  }
  return ids.length;
}

/** A lesson that comes with its pages. Nothing is left of it when they can't be saved. */
export const createFilled = (fields: Parameters<typeof createBoard>[0], content: Pick<BoardContent, "pages" | "files">): Promise<BoardMeta> =>
  db.transaction("rw", db.boards, db.contents, async () => {
    const board = await createBoard(fields);
    await saveBoardContent({ id: board.id, ...content });
    return board;
  });

/** Copies a board (or template) with fresh ids. */
export async function duplicateBoard(
  id: string,
  overrides: Partial<Pick<BoardMeta, "title" | "student" | "studentId" | "subject" | "tags" | "notes" | "isTemplate">> = {},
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
  const ids = new Map(source.content.pages.map((p) => [p.id, newId()]));
  const content: BoardContent = {
    id: meta.id,
    files: source.content.files,
    pages: source.content.pages.map((p) => ({ ...p, id: ids.get(p.id)!, elements: relinked(p.elements, ids) })),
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
  fields: Pick<BoardMeta, "title" | "student" | "subject" | "studentId" | "tags">,
) {
  return duplicateBoard(templateId, {
    title: fields.title.trim() || "שיעור ללא שם",
    student: fields.student.trim(),
    studentId: fields.studentId,
    subject: fields.subject.trim(),
    ...(fields.tags && { tags: fields.tags }),
    isTemplate: false,
  });
}

/** Moves a lesson or a template to the trash. */
export const trashBoard = (id: string) => db.boards.update(id, { deletedAt: Date.now() });

export async function untrashBoard(id: string) {
  await db.boards.where("id").equals(id).modify((b) => {
    delete b.deletedAt;
  });
}

/** Deletes for good. */
export async function deleteBoards(ids: string[]) {
  await db.transaction("rw", db.boards, db.contents, async () => {
    await db.boards.bulkDelete(ids);
    await db.contents.bulkDelete(ids);
  });
}

/** Deletes what has been in the trash for longer than the days in the settings. */
export async function emptyOldTrash() {
  const limit = trashLimit();
  await deleteBoards(await db.boards.filter((b) => b.deletedAt !== undefined && b.deletedAt <= limit).primaryKeys());
}

function pruneUnusedFiles(content: BoardContent): BinaryFiles {
  const used = new Set<string>();
  for (const page of [...content.pages, ...(content.trash ?? []).map((t) => t.page)]) {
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

/** The lessons and templates that a backup holds: not the trash, and not the demo lessons, which the site can always write again. */
export const listForBackup = () => db.boards.filter((b) => !b.deletedAt && !isDemo(b)).toArray();

/** Everything but the trash, as one JSON file. */
export async function exportBackup(): Promise<Blob> {
  const boards = await listForBackup();
  const head: Omit<BackupFile, "contents"> = {
    app: "math-lessons",
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    boards,
    students: await db.students.toArray(),
    snippets: await db.snippets.toArray(),
  };
  // lesson after lesson, so that many pictures are never in memory twice and the screen doesn't freeze
  const parts: string[] = [`${JSON.stringify(head).slice(0, -1)},"contents":[`];
  for (const { id } of boards) {
    const content = await db.contents.get(id);
    if (!content) continue;
    const { trash: _, ...kept } = content;
    parts.push(`${parts.length > 1 ? "," : ""}${JSON.stringify({ ...kept, files: pruneUnusedFiles(kept) })}`);
  }
  return new Blob([...parts, "]}"], { type: "application/json" });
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
    boards: compare(backup.boards, boards.filter((b) => !b.deletedAt)), // one that is in the trash here comes back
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
