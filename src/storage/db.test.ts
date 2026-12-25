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
  deleteBoard,
  deleteStudent,
  exportBackup,
  getBoard,
  importBackup,
  listBoards,
  listStudents,
  saveAsTemplate,
  saveBoardContent,
  saveSnippet,
  updateStudent,
} from "./db";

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

describe("upgrade from the October 2026 site (also called version 2)", () => {
  it("keeps lessons and personal snippets, and adds students", async () => {
    db.close();
    await Dexie.delete("math-lessons");
    const old = new Dexie("math-lessons");
    old.version(2).stores({ boards: "id, updatedAt", contents: "id", snippets: "id, topic, updatedAt" });
    await old.table("boards").bulkAdd([oldBoard("a", "דני", 5), oldBoard("b", "", 9)]);
    await old.table("contents").bulkAdd(["a", "b"].map((id) => ({ id, pages: [{ id: `p${id}`, elements: [] }], files: {} })));
    await old.table("snippets").add({ id: "s", topic: "infi1", subtopic: "סדרות", title: "שלי", kind: "para", body: "**משפט.** $a_n$", builtin: false, createdAt: 1, updatedAt: 1 });
    old.close();

    await db.open();
    expect((await listBoards()).map((b) => b.id)).toEqual(["b", "a"]);
    const [student] = await listStudents();
    expect(student.name).toBe("דני");
    expect((await getBoard("a"))!.meta.studentId).toBe(student.id);
    expect(await db.snippets.toArray()).toEqual([
      { id: "s", topic: "inf.sequences", kind: "theorem", title: "שלי", body: "**משפט.** $a_n$", keywords: ["סדרות"], builtin: false },
    ]);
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
    const file = { app: "math-lessons", version: 1, exportedAt: 1, boards: [oldBoard("a", "דני", 5), oldBoard("c", "רוני", 7)], contents: [] };
    expect(await importBackup(JSON.stringify(file))).toBe(2);
    expect((await listStudents()).map((s) => s.name)).toEqual(["דני", "רוני"]);
    expect((await listBoards()).find((b) => b.id === "a")!.studentId).toBe(existing.id);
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

  it("templates are copies without the student, and lessons made from them are independent", async () => {
    const lesson = await createBoard({ title: "נגזרות", student: "דני", subject: "חדו\"א" });
    const content = (await getBoard(lesson.id))!.content;
    content.pages[0].elements = [image("e1", "f1")];
    content.files = { f1: file("f1") };
    await saveBoardContent(content);

    const tpl = (await saveAsTemplate(lesson.id, "תבנית נגזרות"))!;
    expect(tpl.isTemplate).toBe(true);
    expect(tpl.student).toBe("");
    expect(tpl.id).not.toBe(lesson.id);

    const fromTpl = (await createFromTemplate(tpl.id, { title: "נגזרות — רוני", student: "רוני", subject: "" }))!;
    expect(fromTpl.isTemplate).toBe(false);
    expect(fromTpl.student).toBe("רוני");
    const copy = (await getBoard(fromTpl.id))!.content;
    expect(copy.pages[0].elements).toHaveLength(1);
    expect(copy.pages[0].id).not.toBe(content.pages[0].id);
    expect(copy.files.f1).toBeDefined();

    // deleting the template does not touch lessons created from it
    await deleteBoard(tpl.id);
    expect(await getBoard(fromTpl.id)).not.toBeNull();
  });

  it("backup → delete everything → restore", async () => {
    const a = await createBoard({ title: "א", student: "", subject: "" });
    await createBoard({ title: "ב", student: "", subject: "" });
    const blob = await exportBackup();

    await deleteBoard(a.id);
    await db.boards.clear();
    await db.contents.clear();
    expect(await listBoards()).toHaveLength(0);

    const count = await importBackup(await blob.text());
    expect(count).toBe(2);
    expect((await listBoards()).map((b) => b.title).sort()).toEqual(["א", "ב"]);
    expect(await getBoard(a.id)).not.toBeNull();
  });

  it("rejects files that are not backups", async () => {
    await expect(importBackup(JSON.stringify({ hello: 1 }))).rejects.toThrow();
  });
});
