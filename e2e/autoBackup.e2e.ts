import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";
import { addParagraph, expect, fakeSites, newLesson, test as base } from "./app";

/**
 * A profile on the disk, like the teacher's own. The other tests run in incognito windows,
 * and there Chrome crashes when a folder is kept in IndexedDB.
 */
const test = base.extend<{ openChrome: () => Promise<BrowserContext> }>({
  /** Opens Chrome with the profile of the test. A second call closes it first, so this is the teacher who comes back tomorrow. */
  openChrome: async ({ playwright, baseURL, locale, viewport }, use) => {
    const profile = await mkdtemp(join(tmpdir(), "math-lessons-e2e-"));
    let open: BrowserContext | undefined;
    await use(async () => {
      await open?.close();
      open = await playwright.chromium.launchPersistentContext(profile, { baseURL, locale, viewport });
      return open;
    });
    await open?.close();
    await rm(profile, { recursive: true, force: true });
  },
  context: async ({ openChrome }, use) => use(await openChrome()),
});

const TITLE = "שיעור בדיקה";
const OURS = "math-lessons-auto-backup-";
type Backup = { boards: { title: string }[]; contents: { pages: { elements: unknown[] }[] }[] };

/** The window for choosing a folder can't be clicked by a test, so a folder in the browser's private storage is "chosen". */
const pickBackups = (page: Page) =>
  page.addInitScript(() => Object.assign(window, { showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle("backups", { create: true }) }));

/** What is really written in the folder. A file that Chrome is replacing at this moment can't be read, and comes out empty. */
const files = (page: Page) =>
  page.evaluate(async () => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("backups", { create: true });
    const found: Record<string, string> = {};
    for await (const [name, handle] of (folder as unknown as { entries(): AsyncIterable<[string, FileSystemFileHandle]> }).entries()) found[name] = await handle.getFile().then((f) => f.text()).catch(() => "");
    return found;
  });
/** The titles of the lessons in the newest backup, and how many items are on the first page of each. */
const newest = async (page: Page) => {
  const all = await files(page);
  const name = Object.keys(all).filter((n) => n.startsWith(OURS)).sort().at(-1);
  if (!name || !all[name]) return null; // not there yet, so poll again
  const backup = JSON.parse(all[name]) as Backup;
  return backup.boards.map((b, i) => [b.title, backup.contents[i].pages[0].elements.length]);
};

async function choose(page: Page) {
  await page.getByRole("tab", { name: "הגדרות" }).click();
  await page.getByRole("tab", { name: "שמירה וגיבוי" }).click();
  await page.getByRole("button", { name: "בחר תיקייה" }).click();
}

async function writeLesson(page: Page) {
  await newLesson(page);
  await addParagraph(page, "ראשון");
  await page.getByRole("button", { name: "חזרה" }).click();
}

test("the backup is written to the chosen folder after a lesson", async ({ page }) => {
  await pickBackups(page);
  await page.goto("/");
  await page.evaluate(async (ours) => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("backups", { create: true });
    for (const name of ["mine.json", ...Array.from({ length: 16 }, (_, i) => `${ours}2020-01-${String(i + 1).padStart(2, "0")}.json`)]) {
      const w = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await w.write("old");
      await w.close();
    }
  }, OURS);
  await choose(page);
  await expect(page.locator(".settings")).toContainText("הגיבוי האחרון");
  await expect.poll(() => newest(page)).toEqual([]);
  const names = Object.keys(await files(page));
  expect(names.filter((n) => n.startsWith(OURS))).toHaveLength(14);
  expect(names).toContain("mine.json"); // only our own old files are removed

  await writeLesson(page);
  await expect.poll(() => newest(page)).toEqual([[TITLE, 1]]);
  await expect(page.locator(".banner")).toHaveCount(0);
});

test("after the browser was closed, one click brings the folder back", async ({ page, openChrome }) => {
  await pickBackups(page);
  await page.goto("/");
  await choose(page);
  await expect(page.locator(".settings")).toContainText("הגיבוי האחרון");

  const context = await openChrome();
  await fakeSites(context);
  const next = await context.newPage();
  // Chrome remembers a real folder, and asks for the permission again. A private folder is always allowed, so this is played here.
  await next.addInitScript(() => {
    let allowed = false;
    Object.assign(FileSystemDirectoryHandle.prototype, {
      queryPermission: async () => (allowed ? "granted" : "prompt"),
      requestPermission: async () => ((allowed = navigator.userActivation.isActive), allowed ? "granted" : "prompt"),
    });
  });
  await next.goto("/");
  await next.waitForTimeout(2000);
  await expect(next.locator(".banner")).toHaveCount(0); // nothing changed, so there is nothing to ask
  await writeLesson(next);
  const banner = next.locator(".banner");
  await expect(banner).toContainText("אישור");
  await expect.poll(() => newest(next)).toEqual([]);
  await banner.getByRole("button", { name: "אשר וגבה" }).click();
  await expect(banner).toHaveCount(0);
  await expect.poll(() => newest(next)).toEqual([[TITLE, 1]]);
});

test("a backup that fails says so in Hebrew, and works again in another folder", async ({ page }) => {
  await pickBackups(page);
  await page.goto("/");
  // something else already has the name of the file, which is when Chrome gives the error in English
  await page.evaluate(async (ours) => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("backups", { create: true });
    await folder.getDirectoryHandle(`${ours}${new Date().toLocaleDateString("sv-SE")}.json`, { create: true });
  }, OURS);
  await choose(page);
  const dialog = page.locator(".settings");
  await expect(dialog).toContainText("הגיבוי נכשל: אי אפשר ליצור בתיקייה את קובץ הגיבוי");
  await expect(dialog).not.toContainText("path supplied");

  await page.evaluate(() => Object.assign(window, { showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle("other", { create: true }) }));
  await page.getByRole("button", { name: "החלף תיקייה" }).click();
  await expect(dialog).toContainText("הגיבוי האחרון");
});
