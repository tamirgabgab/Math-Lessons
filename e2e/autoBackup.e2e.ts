import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addParagraph, expect, newLesson, test as base } from "./app";

/**
 * A profile on the disk, like the teacher's own. The other tests run in incognito windows,
 * and there Chrome crashes when a folder is kept in IndexedDB.
 */
const test = base.extend({
  context: async ({ playwright, baseURL, locale, viewport }, use) => {
    const profile = await mkdtemp(join(tmpdir(), "math-lessons-e2e-"));
    const context = await playwright.chromium.launchPersistentContext(profile, { baseURL, locale, viewport });
    await use(context);
    await context.close();
    await rm(profile, { recursive: true, force: true });
  },
});

const TITLE = "שיעור בדיקה";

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
