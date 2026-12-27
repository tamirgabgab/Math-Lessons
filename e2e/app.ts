import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";

/** Stands in for Desmos, so that the tests don't depend on the internet. */
export const FAKE_DESMOS = `window.Desmos = { GraphingCalculator(el) {
  let list = []; const changed = [];
  const show = () => { el.textContent = list.map((x) => x.latex).join(" | "); };
  return {
    setExpression(e) { list = list.filter((x) => x.id !== e.id).concat({ type: "expression", ...e }); show(); changed.forEach((f) => f()); },
    removeExpression(e) { list = list.filter((x) => x.id !== e.id); show(); changed.forEach((f) => f()); },
    getState: () => ({ expressions: { list } }),
    setState(s) { list = s.expressions.list; show(); },
    getExpressions: () => list,
    HelperExpression: () => ({ observe() {}, unobserve() {}, numericValue: 1 }),
    observeEvent(_, f) { changed.push(f); },
    asyncScreenshot(_, f) { f(null); },
    resize() {}, updateSettings() {}, setMathBounds() {},
  };
} };`;

/** The tests never reach the sites of the graphs. */
export async function fakeSites(context: BrowserContext) {
  await context.route("https://www.geogebra.org/**", (r) => r.abort());
  await context.route("https://www.desmos.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE_DESMOS }));
}

/** A page of the app that fails the test on any uncaught error. */
export const test = base.extend({
  page: async ({ page, context }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => {
      if (e.message !== "offline") errors.push(e.message); // GeoGebra's engine without the internet (cas.html)
    });
    await fakeSites(context);
    await use(page);
    expect(errors).toEqual([]);
  },
});
export { expect };

export async function newLesson(page: Page, title = "שיעור בדיקה") {
  await page.goto("/");
  await page.getByRole("button", { name: "שיעור חדש" }).first().click();
  await page.locator(".modal input").first().fill(title);
  await page.locator(".modal .btn.primary").click();
  await boardReady(page);
}

export async function boardReady(page: Page) {
  await page.locator(".pen-bar").waitFor();
  await page.locator(".excalidraw canvas.interactive").waitFor();
}

/** A new page is a new canvas, and until it's ready the board ignores the keyboard. */
export async function addPage(page: Page) {
  const pages = page.locator(".pages-panel");
  const canvas = await page.locator(".excalidraw canvas.interactive").elementHandle();
  await pages.getByRole("button", { name: "עמוד", exact: true }).click();
  await expect.poll(() => canvas!.evaluate((e) => e.isConnected)).toBe(false);
  await boardReady(page);
  await page.waitForTimeout(300);
}

export async function pick(page: Page, menu: string, item: string) {
  await page.locator(`button[title="${menu}"]`).click();
  await page.locator(".dropdown button", { hasText: item }).first().click();
}

export async function addParagraph(page: Page, text: string) {
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill(text);
  await field.press("Control+Enter");
  await expect(field).toBeHidden();
}

export interface StoredPage {
  id: string;
  elements: { id: string; type: string; isDeleted: boolean; fileId?: string; x: number; y: number; width: number; height: number; customData?: Record<string, unknown> }[];
}

/** What is in the browser's database, by the title of the lesson. */
export const stored = (page: Page, title: string) =>
  page.evaluate(async (title) => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const all = (table: string) =>
      new Promise<any[]>((ok) => {
        const q = db.transaction(table).objectStore(table).getAll();
        q.onsuccess = () => ok(q.result);
      });
    const [boards, contents] = [await all("boards"), await all("contents")];
    db.close();
    const board = boards.find((b) => b.title === title);
    const content = contents.find((c) => c.id === board?.id);
    return board && content ? { id: board.id as string, pages: content.pages as StoredPage[], files: content.files as Record<string, { dataURL: string }> } : null;
  }, title);

/** Elements of the lesson after it was saved, without deleted ones. */
export const elementsOf = async (page: Page, title: string, pageIndex = 0) =>
  ((await stored(page, title))?.pages[pageIndex]?.elements ?? []).filter((e) => !e.isDeleted);
