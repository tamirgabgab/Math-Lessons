import type { Page } from "@playwright/test";
import { addPage, addParagraph, boardReady, elementsOf, expect, newLesson, stored, test } from "./app";

const TITLE = "שיעור בדיקה";
const saved = (page: Page, count: number, index = 0) => expect.poll(async () => (await elementsOf(page, TITLE, index)).length).toBe(count);

/** A key as a Hebrew keyboard sends it: the letter is Hebrew, the place on the keyboard is the same. */
const hebrew = (page: Page, key: string, code: string, ctrlKey = false) =>
  page.evaluate(([key, code, ctrlKey]) => {
    const target = document.activeElement ?? document.body;
    for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key: key as string, code: code as string, ctrlKey: ctrlKey as boolean, bubbles: true, cancelable: true }));
  }, [key, code, ctrlKey] as const);

test("a lesson is open in one tab, and moves to another with everything in it", async ({ page, context }) => {
  await newLesson(page);
  await addParagraph(page, "ראשון");
  await saved(page, 1);

  const second = await context.newPage();
  await second.goto(page.url());
  await expect(second.getByText("פתוח בטאב או בחלון אחר")).toBeVisible();
  await addParagraph(page, "שני"); // not saved yet when the lesson moves
  await second.getByRole("button", { name: "העבר את השיעור לכאן" }).click();
  await boardReady(second);
  await expect(page.getByText("פתוח בטאב או בחלון אחר")).toBeVisible();
  await saved(second, 2);

  await addParagraph(second, "שלישי");
  await saved(second, 3);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(500);
  await saved(second, 3);

  // the lesson is free once the other tab leaves it
  await second.close();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await boardReady(page);
  await saved(page, 3);
});

test("a refresh opens the lesson again without asking", async ({ page }) => {
  await newLesson(page);
  await page.reload();
  await boardReady(page);
});

test("the Back button of the browser right after an edit keeps the page", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "ראשון");
  await saved(page, 1);
  await addParagraph(page, "שני");
  await page.goBack();
  await expect(page.getByRole("tab", { name: /שיעורים/ })).toBeVisible();
  await page.waitForTimeout(2500);
  await saved(page, 2);
});

test("looking at a lesson doesn't count as a change", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "ראשון");
  await saved(page, 1);
  const updated = () => page.evaluate(async () => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const all = await new Promise<{ updatedAt: number }[]>((ok) => { const q = db.transaction("boards").objectStore("boards").getAll(); q.onsuccess = () => ok(q.result); });
    db.close();
    return all[0].updatedAt;
  });
  await page.reload();
  await boardReady(page);
  await page.waitForTimeout(600);
  const before = await updated();
  await page.getByRole("button", { name: "חזרה" }).click();
  await expect(page.getByRole("tab", { name: /שיעורים/ })).toBeVisible();
  expect(await updated()).toBe(before);
});

test("the shortcuts of the pens and the shapes work with a Hebrew keyboard", async ({ page }) => {
  await newLesson(page);
  const on = (title: string) => expect(page.locator(".pen-bar .on")).toHaveAttribute("title", title);
  await hebrew(page, "פ", "KeyP");
  await on("עט שחור");
  await hebrew(page, "ק", "KeyE");
  await on("מחק (E)");
  await hebrew(page, "ל", "KeyK");
  await on("מצביע לייזר (K)");
  await hebrew(page, "ה", "KeyV");
  await on("בחירה והזזה (V)");
  for (const [key, code, tool] of [["ר", "KeyR", "rectangle"], ["ש", "KeyA", "arrow"], ["א", "KeyT", "text"]]) {
    await hebrew(page, key, code);
    await expect(page.locator(`[data-testid="toolbar-${tool}"]`)).toBeChecked();
  }
  // writing isn't touched
  await hebrew(page, "ה", "KeyV");
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.pressSequentially("פרק ראשון");
  await expect(field).toHaveValue("פרק ראשון");
});

test("a deleted page and a deleted lesson come back", async ({ page }) => {
  await newLesson(page);
  await addPage(page);
  await addParagraph(page, "עמוד שני");
  await saved(page, 1, 1);
  await page.getByRole("button", { name: "מחק עמוד" }).click();
  await expect(page.locator(".page-thumb")).toHaveCount(1);
  await page.locator(".toast button", { hasText: "בטל" }).click();
  await expect(page.locator(".page-thumb")).toHaveCount(2);
  await boardReady(page);
  await saved(page, 1, 1);

  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "מחק עמוד" }).click();
  await expect.poll(async () => (await stored(page, TITLE))!.pages.length).toBe(1);
  await page.reload();
  await boardReady(page);
  await page.getByRole("button", { name: "נמחקו (1)" }).click();
  await page.getByRole("button", { name: "החזר לשיעור" }).click();
  await expect(page.locator(".page-thumb")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /נמחקו/ })).toBeHidden();
  await boardReady(page);
  await saved(page, 1, 1);

  await page.getByRole("button", { name: "חזרה" }).click();
  await page.getByRole("tab", { name: /שיעורים/ }).click();
  await page.locator(".board-card").hover();
  await page.getByRole("button", { name: "מחק", exact: true }).click();
  await expect(page.locator(".board-card")).toHaveCount(0);
  await page.getByRole("tab", { name: /סל מיחזור/ }).click();
  await page.getByRole("button", { name: "החזר", exact: true }).click();
  await expect(page.getByRole("tab", { name: /סל מיחזור/ })).toBeHidden();
  await page.locator(".board-card-preview").click();
  await boardReady(page);
  expect((await stored(page, TITLE))!.pages).toHaveLength(2);
});

test("the search finds what is written in a lesson and opens the page", async ({ page }) => {
  await newLesson(page);
  await addPage(page);
  await addParagraph(page, "נתונה הפונקציה $f(x)=\\frac{x^2-4}{x-1}$");
  await saved(page, 1, 1);
  await page.getByRole("button", { name: "חזרה" }).click();
  await expect(page.getByRole("tab", { name: /שיעורים/ })).toBeVisible();
  await page.getByRole("searchbox").fill("x^2 - 4");
  await page.getByRole("button", { name: /מופיע בשיעור אחד/ }).click();
  await page.locator(".text-match", { hasText: "עמוד 2" }).click();
  await boardReady(page);
  await expect(page.locator(".page-thumb").nth(1)).toHaveClass(/active/);
  await page.getByRole("button", { name: "חזרה" }).click();
  await page.getByRole("tab", { name: /שיעורים/ }).click();
  await page.getByRole("searchbox").fill("אליפסה");
  await expect(page.locator(".board-card")).toHaveCount(0);
});

test("the backup is written to the chosen folder after a lesson", async ({ page }) => {
  // the browser's private folder stands in for one that the teacher picks
  await page.addInitScript(() => Object.assign(window, { showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle("גיבויים", { create: true }) }));
  const files = () => page.evaluate(async () => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("גיבויים", { create: true });
    const found: Record<string, { boards: { title: string }[]; contents: { pages: { elements: unknown[] }[] }[] }> = {};
    for await (const [name, handle] of (folder as unknown as { entries(): AsyncIterable<[string, FileSystemFileHandle]> }).entries()) {
      const text = await (await handle.getFile()).text();
      found[name] = text.startsWith("{") ? JSON.parse(text) : text;
    }
    return found;
  });
  await page.goto("/");
  await page.evaluate(async () => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("גיבויים", { create: true });
    const names = ["שלי.json", "גיבוי-שיעורים-2020-01-01.json", ...Array.from({ length: 16 }, (_, i) => `גיבוי-אוטומטי-2020-01-${String(i + 1).padStart(2, "0")}.json`)];
    for (const name of names) {
      const w = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await w.write("ישן");
      await w.close();
    }
  });
  await page.getByRole("button", { name: "הגדרות" }).click();
  await page.getByRole("button", { name: "בחר תיקייה" }).click();
  await expect(page.locator(".settings-dialog")).toContainText("הגיבוי האחרון");
  const names = Object.keys(await files());
  expect(names.filter((n) => n.startsWith("גיבוי-אוטומטי-"))).toHaveLength(14);
  expect(names).toEqual(expect.arrayContaining(["שלי.json", "גיבוי-שיעורים-2020-01-01.json"])); // only our own old files are removed

  await newLesson(page);
  await addParagraph(page, "ראשון");
  await page.getByRole("button", { name: "חזרה" }).click();
  await expect
    .poll(async () => {
      const today = Object.entries(await files()).filter(([n]) => n.startsWith("גיבוי-אוטומטי-")).sort().at(-1)![1];
      return [today.boards?.[0]?.title, today.contents?.[0]?.pages[0].elements.length];
    })
    .toEqual([TITLE, 1]);
  await expect(page.locator(".banner")).toHaveCount(0);
});

test("after the browser was closed, one click brings the folder back", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { showDirectoryPicker: () => navigator.storage.getDirectory() });
    // the browser forgets the permission when it closes, and remembers the folder
    let allowed = !localStorage.getItem("closed");
    const proto = FileSystemDirectoryHandle.prototype as unknown as Record<string, unknown>;
    proto.queryPermission = async () => (allowed ? "granted" : "prompt");
    proto.requestPermission = async () => ((allowed = true), "granted");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "הגדרות" }).click();
  await page.getByRole("button", { name: "בחר תיקייה" }).click();
  await expect(page.locator(".settings-dialog")).toContainText("הגיבוי האחרון");
  await page.evaluate(() => localStorage.setItem("closed", "1"));

  await page.reload();
  await page.waitForTimeout(2000);
  await expect(page.locator(".banner")).toHaveCount(0); // nothing changed, so there is nothing to ask
  await newLesson(page);
  await page.getByRole("button", { name: "חזרה" }).click();
  await page.locator(".banner").getByRole("button", { name: "אשר וגבה" }).click();
  await expect(page.locator(".banner")).toHaveCount(0);
});

test("the editor of equations leaves most of a laptop's screen to the board", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
  await page.keyboard.press("m");
  await expect(page.locator(".editor-dock math-field")).toBeVisible();
  expect((await page.locator(".editor-dock").boundingBox())!.height).toBeLessThan(270);
});
