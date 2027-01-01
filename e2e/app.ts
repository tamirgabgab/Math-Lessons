import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";

/** Stands in for Desmos, so that the tests don't depend on the internet. */
export const FAKE_DESMOS = `window.Desmos = { GraphingCalculator(el) {
  let list = []; const changed = []; let viewport = { xmin: -10, xmax: 10, ymin: -5, ymax: 5 };
  const show = () => { el.textContent = list.map((x) => x.latex).join(" | "); };
  return {
    setExpression(e) { list = list.filter((x) => x.id !== e.id).concat({ type: "expression", ...list.find((x) => x.id === e.id), ...e }); show(); changed.forEach((f) => f()); },
    removeExpression(e) { list = list.filter((x) => x.id !== e.id); show(); changed.forEach((f) => f()); },
    getState: () => ({ expressions: { list }, graph: { viewport } }),
    setState(s) { list = s.expressions.list; viewport = s.graph?.viewport ?? viewport; show(); },
    getExpressions: () => list,
    HelperExpression: () => ({ observe() {}, unobserve() {}, numericValue: 1 }),
    observeEvent(_, f) { changed.push(f); },
    asyncScreenshot(_, f) { f(null); },
    pixelsToMath: ({ x, y }) => ({ x: (x - 300) / 30, y: (150 - y) / 30 }),
    resize() {}, updateSettings() {},
    setMathBounds({ left, right, bottom, top }) { viewport = { xmin: left, xmax: right, ymin: bottom, ymax: top }; changed.forEach((f) => f()); },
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

/** A setting of the browser, from the next time that the page loads. */
export const setting = (page: Page, key: string, value: unknown) => page.addInitScript(([k, v]) => localStorage.setItem(`math-lessons:${k}`, v), [key, JSON.stringify(value)]);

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
  // the tools are in tabs, and the search finds the ones of every tab
  const search = page.locator(".dropdown input");
  if (await search.count()) await search.fill(item);
  await page.locator(".dropdown button", { hasText: item }).first().click();
}

/** A button of the selected equation, which can be in its ⋯ menu. */
export async function itemAction(page: Page, name: string) {
  const bar = page.locator(".context-bar");
  const button = bar.getByRole("button", { name, exact: true });
  const more = bar.locator('[data-menu="item"]');
  await expect(button.or(more).first()).toBeVisible();
  if (await button.count()) return button.click();
  await more.click();
  await page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click();
}

export async function addParagraph(page: Page, text: string) {
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill(text);
  await field.press("Control+Enter");
  await expect(field).toBeHidden();
}

export interface StoredPage {
  pin?: string;
  id: string;
  elements: { id: string; type: string; isDeleted: boolean; fileId?: string; x: number; y: number; width: number; height: number; locked?: boolean; customData?: Record<string, unknown> }[];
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

/** Where an item of the open page is on the screen. */
export async function screenBox(page: Page, el: { x: number; y: number; width: number; height: number }) {
  const s = await page.evaluate(async () => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const q = db.transaction("contents").objectStore("contents").getAll();
    const list = await new Promise<{ pages: { view?: { scrollX: number; scrollY: number; zoom: number; width?: number } }[] }[]>((ok) => (q.onsuccess = () => ok(q.result)));
    db.close();
    return list.at(-1)!.pages[0].view ?? { scrollX: 0, scrollY: 0, zoom: 1, width: undefined };
  });
  const canvas = (await page.locator(".excalidraw canvas.interactive").boundingBox())!;
  const wider = canvas.width - (s.width ?? canvas.width); // the board stays fixed to its right edge
  return { x: canvas.x + wider + (el.x + s.scrollX) * s.zoom, y: canvas.y + (el.y + s.scrollY) * s.zoom, width: el.width * s.zoom, height: el.height * s.zoom };
}

/** The lines of the page from the top: the LaTeX of an equation, or the text of a paragraph. */
export const lines = async (page: Page) => (await elementsOf(page, "שיעור בדיקה")).sort((a, b) => a.y - b.y).map((e) => String(e.customData?.latex ?? e.customData?.source));
export async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill(latex);
  await page.keyboard.press("Enter");
  await expect.poll(() => lines(page)).toContain(latex);
}
export async function select(page: Page, latex: string) {
  const b = await screenBox(page, (await elementsOf(page, "שיעור בדיקה")).find((e) => e.customData?.latex === latex)!);
  await page.mouse.click(b.x + b.width * 0.2, b.y + b.height / 2);
}
/** A part of the equation that a bar works on, by its path. */
export const onPart = (page: Page, path: string) => page.locator(`.parts-copy [id="p0_${path}"]`).first();
export async function clickPart(page: Page, path: string) {
  const b = (await onPart(page, path).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
