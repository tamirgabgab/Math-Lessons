import "fake-indexeddb/auto";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData } from "@excalidraw/excalidraw/types";
import {
  createBoard,
  createFromTemplate,
  createStudent,
  db,
  deleteBoards,
  emptyOldTrash,
  indexOldBoards,
  listTrash,
  trashBoard,
  untrashBoard,
  type BoardContent,
  type Page,
  deleteStudent,
  exportBackup,
  getBoard,
  listBoards,
  listStudents,
  openedDemos,
  planRestore,
  putDemo,
  restoreBackup,
  saveAsTemplate,
  createFilled,
  saveBoardContent,
  saveSnippet,
  updateStudent,
} from "./db";
import { readBackup } from "./backupFile";

const importBackup = async (text: string, options?: { replaceNewer?: boolean }) => restoreBackup(readBackup(text).backup, options);

const image = (id: string, fileId: string) =>
  ({ id, type: "image", fileId, isDeleted: false }) as unknown as ExcalidrawElement;
const file = (id: string) => ({ id, dataURL: "data:x", mimeType: "image/png", created: 1 }) as unknown as BinaryFileData;

beforeEach(async () => {
  await Promise.all([db.boards, db.contents, db.students, db.snippets].map((t) => t.clear()));
});

const oldBoard = (id: string, student: string, updatedAt: number) => ({
  id, title: `שיעור ${id}`, student, subject: "חדו\"א", isTemplate: false, pageCount: 1, createdAt: 1, updatedAt,
});

describe("upgrade from version 1", () => {
  it("keeps every lesson and turns student names into students", async () => {
    db.close();
    await Dexie.delete("math-lessons");
    const old = new Dexie("math-lessons");
    old.version(1).stores({ boards: "id, updatedAt", contents: "id" });
    await old.table("boards").bulkAdd([oldBoard("a", "דני", 5), oldBoard("b", "דני ", 9), oldBoard("c", "רוני", 7), oldBoard("d", "", 8)]);
    await old.table("contents").bulkAdd(["a", "b", "c", "d"].map((id) => ({ id, pages: [{ id: `p${id}`, elements: [] }], files: {} })));
    old.close();

    await db.open();
    expect((await listBoards()).map((b) => b.id)).toEqual(["b", "d", "c", "a"]);
    expect(await getBoard("a")).not.toBeNull();
    const students = await listStudents();
    expect(students.map((s) => s.name)).toEqual(["דני", "רוני"]);
    const boards = await listBoards();
    expect(boards.filter((b) => b.studentId === students[0].id)).toHaveLength(2);
    expect(boards.find((b) => b.id === "d")!.studentId).toBeUndefined();
  });
});

const oldSnippet = {
  id: "s-old", topic: "linear2", subtopic: "ערכים עצמיים ולכסון", title: "שלי", kind: "para", body: "**משפט.** $A$ לכסינה", builtin: false, createdAt: 1, updatedAt: 2,
};
const contentsOf = (...ids: string[]) => ids.map((id) => ({ id, pages: [{ id: `p${id}`, elements: [] }], files: {} }));

describe("upgrade from the two databases that were both called version 2", () => {
  it("the site of October 2026: lessons, templates and library items survive", async () => {
    db.close();
    await Dexie.delete("math-lessons");
    const old = new Dexie("math-lessons");
    old.version(1).stores({ boards: "id, updatedAt", contents: "id" });
    old.version(2).stores({ boards: "id, updatedAt", contents: "id", snippets: "id, topic, updatedAt" });
    await old.table("boards").bulkAdd([oldBoard("a", "דני", 5), { ...oldBoard("t", "", 6), isTemplate: true }]);
    await old.table("contents").bulkAdd(contentsOf("a", "t"));
    await old.table("snippets").add(oldSnippet);
    old.close();

    await db.open();
    expect(db.verno).toBe(3);
    expect((await listBoards()).map((b) => b.id)).toEqual(["t", "a"]);
    expect((await getBoard("a"))!.content.pages).toHaveLength(1);
    const [student] = await listStudents();
    expect(student.name).toBe("דני");
    expect((await getBoard("a"))!.meta.studentId).toBe(student.id);
    expect(await db.snippets.get("s-old")).toMatchObject({ topic: "linalg.eigen", kind: "theorem", title: "שלי", body: oldSnippet.body, builtin: false });
    // the new index works
    expect(await db.boards.where("studentId").equals(student.id).count()).toBe(1);
  });

  it("this version before the merge: students keep their profile, pins and progress", async () => {
    db.close();
    await Dexie.delete("math-lessons");
    const old = new Dexie("math-lessons");
    old.version(2).stores({ boards: "id, updatedAt, studentId", contents: "id", students: "id, name", snippets: "id, topic" });
    const dani = { id: "st1", name: "דני", profile: "al", pinned: ["linalg.det/2x2"], progress: { "alg.basics": "done" }, notes: "הערה", createdAt: 1, updatedAt: 9 };
    await old.table("students").add(dani);
    await old.table("boards").bulkAdd([{ ...oldBoard("a", "דני", 5), studentId: "st1" }, oldBoard("b", "רוני", 7)]);
    await old.table("contents").bulkAdd(contentsOf("a", "b"));
    const item = { id: "s1", topic: "calc.derivative", kind: "formula", title: "שלי", body: "x^2", keywords: [], builtin: false };
    await old.table("snippets").add(item);
    old.close();

    await db.open();
    expect(await db.students.get("st1")).toEqual(dani);
    expect((await listStudents()).map((s) => s.name)).toEqual(["דני", "רוני"]);
    expect((await listBoards()).map((b) => b.id)).toEqual(["b", "a"]);
    expect(await db.snippets.get("s1")).toEqual(item);
  });

  it("restores a backup of the October 2026 site", async () => {
    const file = { app: "math-lessons", version: 2, exportedAt: 1, boards: [oldBoard("a", "דני", 5)], contents: contentsOf("a"), snippets: [oldSnippet] };
    expect(await importBackup(JSON.stringify(file))).toBe(1);
    expect(await db.snippets.get("s-old")).toMatchObject({ topic: "linalg.eigen", kind: "theorem" });
    expect((await listStudents()).map((s) => s.name)).toEqual(["דני"]);
  });
});

describe("students", () => {
  it("renaming updates the lessons; deleting keeps them", async () => {
    const s = await createStudent("דני", "u5");
    const b = await createBoard({ title: "שיעור", student: s.name, studentId: s.id, subject: "" });
    await updateStudent(s.id, { name: "דניאל" });
    expect((await getBoard(b.id))!.meta.student).toBe("דניאל");
    await deleteStudent(s.id);
    const meta = (await getBoard(b.id))!.meta;
    expect(meta.student).toBe("דניאל");
    expect(meta.studentId).toBeUndefined();
  });

  it("restores an old backup file and links its students", async () => {
    const existing = await createStudent("דני", "u5");
    const file = { app: "math-lessons", version: 1, exportedAt: 1, boards: [oldBoard("a", "דני", 5), oldBoard("c", "רוני", 7)], contents: contentsOf("a", "c") };
    expect(await importBackup(JSON.stringify(file))).toBe(2);
    expect((await listStudents()).map((s) => s.name)).toEqual(["דני", "רוני"]);
    expect((await listBoards()).find((b) => b.id === "a")!.studentId).toBe(existing.id);
  });

  it("a demo lesson isn't in the lists and not in a backup, and its copy is a normal template", async () => {
    const page: Page = { id: "p", elements: [] };
    await putDemo({ id: "demo-u5", title: "שיעור דוגמה", profile: "u5" }, { id: "demo-u5", pages: [page], files: {} });
    await putDemo({ id: "demo-u5", title: "שיעור דוגמה", profile: "u5" }, { id: "demo-u5", pages: [page, page], files: {} });
    expect(await openedDemos()).toEqual(["demo-u5"]);
    expect(await listBoards()).toEqual([]);
    expect((await getBoard("demo-u5"))!.content.pages).toHaveLength(2);
    expect(JSON.parse(await (await exportBackup()).text())).toMatchObject({ boards: [], contents: [] });
    const copy = await saveAsTemplate("demo-u5", "שלי");
    expect((await listBoards()).map((b) => [b.id, b.isTemplate])).toEqual([[copy!.id, true]]);
  });

  it("a new backup carries students and snippets", async () => {
    await createStudent("דני", "u5");
    await saveSnippet({ id: "s1", topic: "calc.derivative", kind: "formula", title: "שלי", body: "x^2", keywords: [], builtin: false });
    const text = await (await exportBackup()).text();
    await db.students.clear();
    await db.snippets.clear();
    await importBackup(text);
    expect(await db.students.count()).toBe(1);
    expect((await db.snippets.get("s1"))!.title).toBe("שלי");
  });
});

describe("boards", () => {
  it("saves content and prunes files no page uses", async () => {
    const b = await createBoard({ title: "שיעור", student: "דני", subject: "חדו\"א" });
    const content = (await getBoard(b.id))!.content;
    content.pages[0].elements = [image("e1", "f1")];
    content.pages.push({ id: "p2", elements: [] });
    content.files = { f1: file("f1"), unused: file("unused") };
    await saveBoardContent(content);

    const saved = (await getBoard(b.id))!;
    expect(Object.keys(saved.content.files)).toEqual(["f1"]);
    expect(saved.meta.pageCount).toBe(2);
  });

  it("a lesson that comes with its pages is saved whole, or not at all", async () => {
    const page = { id: "p1", elements: [image("e1", "f1")] };
    const made = await createFilled({ title: "מקובץ", student: "", subject: "" }, { pages: [page, { id: "p2", elements: [] }], files: { f1: file("f1") } });
    expect((await getBoard(made.id))!.meta.pageCount).toBe(2);
    // a function can't be saved, like a file that has no room
    await expect(createFilled({ title: "נכשל", student: "", subject: "" }, { pages: [{ ...page, bad: () => 0 } as never], files: {} })).rejects.toThrow();
    expect((await listBoards()).map((b) => b.title)).not.toContain("נכשל");
  });

  it("templates are copies without the student, and lessons made from them are independent", async () => {
    const lesson = await createBoard({ title: "נגזרות", student: "דני", subject: "חדו\"א", tags: ["חזרה"] });
    const content = (await getBoard(lesson.id))!.content;
    content.pages[0].elements = [image("e1", "f1")];
    content.files = { f1: file("f1") };
    await saveBoardContent(content);

    const tpl = (await saveAsTemplate(lesson.id, "תבנית נגזרות"))!;
    expect(tpl.isTemplate).toBe(true);
    expect(tpl.student).toBe("");
    expect(tpl.tags).toEqual(["חזרה"]);
    expect(tpl.id).not.toBe(lesson.id);

    const fromTpl = (await createFromTemplate(tpl.id, { title: "נגזרות — רוני", student: "רוני", subject: "" }))!;
    expect(fromTpl.isTemplate).toBe(false);
    expect(fromTpl.student).toBe("רוני");
    expect(fromTpl.tags).toEqual(["חזרה"]);
    expect((await createFromTemplate(tpl.id, { title: "", student: "", subject: "", tags: [] }))!.tags).toEqual([]);
    const copy = (await getBoard(fromTpl.id))!.content;
    expect(copy.pages[0].elements).toHaveLength(1);
    expect(copy.pages[0].id).not.toBe(content.pages[0].id);
    expect(copy.files.f1).toBeDefined();

    // deleting the template does not touch lessons created from it
    await deleteBoards([tpl.id]);
    expect(await getBoard(fromTpl.id)).not.toBeNull();
  });

  it("a pinned card that was replaced leads to the card that took its place", async () => {
    const s = { id: "p1", name: "נועה", profile: "calc1" as const, pinned: ["inf.sup/def", "inf.sup/sup", "geo.circle"], progress: {}, notes: "", createdAt: 1, updatedAt: 1 };
    await db.students.add(s);
    expect((await db.students.get("p1"))!.pinned).toEqual(["inf.sup/sup", "geo.circle"]);
    expect((await listStudents()).find((x) => x.id === "p1")!.pinned).toEqual(["inf.sup/sup", "geo.circle"]);
    await db.students.delete("p1");
  });

  it("the trash keeps a lesson for 30 days, and gives it back as it was", async () => {
    const a = await createBoard({ title: "נמחק בטעות", student: "", subject: "" });
    await trashBoard(a.id);
    expect((await listBoards()).some((b) => b.id === a.id)).toBe(false);
    expect(await getBoard(a.id)).toBeNull();
    expect((await listTrash()).map((b) => b.id)).toEqual([a.id]);
    expect((JSON.parse(await (await exportBackup()).text()) as { boards: { id: string }[] }).boards.some((b) => b.id === a.id)).toBe(false);

    await emptyOldTrash();
    await untrashBoard(a.id);
    expect((await getBoard(a.id))!.meta).toEqual(a);

    await db.boards.update(a.id, { deletedAt: Date.now() - 31 * 24 * 3600 * 1000 });
    await emptyOldTrash();
    expect(await db.boards.get(a.id)).toBeUndefined();
    expect(await db.contents.get(a.id)).toBeUndefined();
  });

  it("restoring a backup brings back a lesson that is in the trash", async () => {
    const a = await createBoard({ title: "מהגיבוי", student: "", subject: "" });
    const text = await (await exportBackup()).text();
    await trashBoard(a.id);
    expect(await importBackup(text)).toBe(1);
    expect((await getBoard(a.id))!.meta.title).toBe("מהגיבוי");
    expect(await listTrash()).toHaveLength(0);
    await deleteBoards([a.id]);
  });

  it("a deleted page keeps its pictures, and leaves after 30 days", async () => {
    const a = await createBoard({ title: "עמודים", student: "", subject: "" });
    const { content } = (await getBoard(a.id))!;
    const picture = (id: string) => ({ id, elements: [{ id: `e-${id}`, type: "image", fileId: `f-${id}` }] }) as unknown as Page;
    const file = { dataURL: "data:," } as unknown as BoardContent["files"][string];
    const day = 24 * 3600 * 1000;
    const trash = [
      { page: picture("new"), index: 1, deletedAt: Date.now() },
      { page: picture("old"), index: 0, deletedAt: Date.now() - 31 * day },
    ];
    await saveBoardContent({ ...content, files: { "f-new": file, "f-old": file }, trash });
    const saved = (await getBoard(a.id))!.content;
    expect(saved.trash!.map((t) => t.page.id)).toEqual(["new"]);
    expect(Object.keys(saved.files)).toEqual(["f-new"]);
    const backup = JSON.parse(await (await exportBackup()).text()) as { contents: BoardContent[] };
    expect(backup.contents.find((c) => c.id === a.id)).toEqual({ id: a.id, pages: saved.pages, files: {} });
    await deleteBoards([a.id]);
  });

  it("keeps the words of a lesson, also of one from before the search", async () => {
    const a = await createBoard({ title: "חיפוש", student: "", subject: "" });
    const { content } = (await getBoard(a.id))!;
    const elements = [{ id: "m", type: "image", customData: { kind: "math", latex: "x^{2}=4" } }] as unknown as Page["elements"];
    await saveBoardContent({ ...content, pages: [{ id: "p", elements }] });
    const saved = (await db.boards.get(a.id))!;
    expect(saved.text).toEqual(["x^2=4"]);

    await db.boards.where("id").equals(a.id).modify((b) => void delete b.text);
    await indexOldBoards();
    expect(await db.boards.get(a.id)).toEqual(saved);
    expect(await indexOldBoards()).toBe(0);

    await saveBoardContent({ ...content, pages: [{ id: "p", elements, view: { scrollX: 5, scrollY: 0, zoom: 1 } }] }, { changed: false });
    expect(await db.boards.get(a.id)).toEqual(saved); // a lesson that was only read isn't newer
    await deleteBoards([a.id]);
  });

  it("backup → delete everything → restore", async () => {
    const a = await createBoard({ title: "א", student: "", subject: "" });
    await createBoard({ title: "ב", student: "", subject: "" });
    const blob = await exportBackup();

    await deleteBoards([a.id]);
    await db.boards.clear();
    await db.contents.clear();
    expect(await listBoards()).toHaveLength(0);

    const count = await importBackup(await blob.text());
    expect(count).toBe(2);
    expect((await listBoards()).map((b) => b.title).sort()).toEqual(["א", "ב"]);
    expect(await getBoard(a.id)).not.toBeNull();
  });

  it("keeps a lesson that is newer on this computer, unless asked to replace it", async () => {
    const own = await createBoard({ title: "ישן", student: "", subject: "" });
    const text = await (await exportBackup()).text();
    await db.boards.update(own.id, { title: "עבודה חדשה", updatedAt: own.updatedAt + 1000 });
    const other = await createBoard({ title: "נמחק", student: "", subject: "" });
    await deleteBoards([other.id]);

    const plan = await planRestore(readBackup(text).backup);
    expect(plan.boards).toMatchObject({ added: [], older: [], newer: [{ id: own.id }] });
    expect(await importBackup(text)).toBe(0);
    expect((await getBoard(own.id))!.meta.title).toBe("עבודה חדשה");

    expect(await importBackup(text, { replaceNewer: true })).toBe(1);
    expect((await getBoard(own.id))!.meta.title).toBe("ישן");
  });

  it("replaces a lesson that is older on this computer, with its pages", async () => {
    const own = await createBoard({ title: "חדש", student: "", subject: "" });
    const content = (await getBoard(own.id))!.content;
    await saveBoardContent({ ...content, pages: [...content.pages, { id: "p2", elements: [] }] });
    const text = await (await exportBackup()).text();
    await db.boards.update(own.id, { title: "גרסה ישנה", updatedAt: 1 });
    await db.contents.put(content);

    expect(await importBackup(text)).toBe(1);
    const restored = (await getBoard(own.id))!;
    expect(restored.meta.title).toBe("חדש");
    expect(restored.content.pages).toHaveLength(2);
  });

  it("keeps students and library items that were changed since the backup", async () => {
    const s = await createStudent("דני", "u5");
    await saveSnippet({ id: "s1", topic: "calc.derivative", kind: "formula", title: "שלי", body: "x^2", keywords: [], builtin: false });
    const text = await (await exportBackup()).text();
    await db.students.update(s.id, { notes: "חדש", updatedAt: s.updatedAt + 1000 });
    await db.snippets.update("s1", { body: "x^3" });
    await importBackup(text);
    expect((await db.students.get(s.id))!.notes).toBe("חדש");
    expect((await db.snippets.get("s1"))!.body).toBe("x^3");
    await importBackup(text, { replaceNewer: true });
    expect((await db.students.get(s.id))!.notes).toBe("");
    expect((await db.snippets.get("s1"))!.body).toBe("x^2");
  });

  it("leaves out a damaged lesson and says which", () => {
    const file = {
      app: "math-lessons", version: 3, exportedAt: 1,
      boards: [oldBoard("a", "", 5), oldBoard("b", "", 5), oldBoard("c", "", 5)],
      contents: [...contentsOf("a"), { id: "b", pages: "x", files: {} }],
      students: [{ id: "s" }], snippets: [],
    };
    const { backup, damaged } = readBackup(JSON.stringify(file));
    expect(backup.boards.map((b) => b.id)).toEqual(["a"]);
    expect(backup.contents.map((c) => c.id)).toEqual(["a"]);
    expect(damaged).toEqual(["שיעור b", "שיעור c", "תלמיד ללא שם"]);
  });

  it("rejects files that are not backups", () => {
    const valid = { app: "math-lessons", version: 3, boards: [], contents: [] };
    expect(() => readBackup("hello")).toThrow("נקטע");
    expect(() => readBackup(JSON.stringify({ hello: 1 }))).toThrow("אינו קובץ גיבוי");
    expect(() => readBackup(JSON.stringify({ ...valid, version: 99 }))).toThrow("גרסה חדשה יותר");
    expect(() => readBackup(JSON.stringify(valid))).not.toThrow();
  });
});
