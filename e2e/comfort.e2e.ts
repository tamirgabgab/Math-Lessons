import { expect, test, type Page } from "@playwright/test";
import { boardReady, elementsOf, FAKE_DESMOS, itemAction, newLesson, pick, stored } from "./app";

const code = (page: Page) => page.getByRole("textbox", { name: "קוד LaTeX" });
type El = Awaited<ReturnType<typeof elementsOf>>[number] & { groupIds: string[] };
const all = async (page: Page, title: string) => (await elementsOf(page, title)) as El[];
const kind = (els: El[], k: string) => els.find((e) => e.customData?.kind === k);
const inkOf = (els: El[]) => els.filter((e) => e.customData?.ink);

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  await code(page).fill(latex);
  await page.keyboard.press("Enter");
  await expect(code(page)).toBeHidden();
}
/** Where the equation is on the screen. The view doesn't move in these tests, so one item is enough to find it. */
async function onScreen(page: Page, title: string) {
  await expect.poll(async () => kind(await all(page, title), "math")).toBeTruthy();
  const el = kind(await all(page, title), "math")!;
  const view = await page.evaluate(async () => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const q = db.transaction("contents").objectStore("contents").getAll();
    const list = await new Promise<{ pages: { view?: { scrollX: number; scrollY: number; zoom: number } }[] }[]>((ok) => (q.onsuccess = () => ok(q.result)));
    db.close();
    return list.at(-1)!.pages[0].view ?? { scrollX: 0, scrollY: 0, zoom: 1 };
  });
  const canvas = (await page.locator(".excalidraw canvas.interactive").boundingBox())!;
  const at = (x: number, y: number): [number, number] => [canvas.x + (x + view.scrollX) * view.zoom, canvas.y + (y + view.scrollY) * view.zoom];
  const [left, top] = at(el.x, el.y);
  const [right, bottom] = at(el.x + el.width, el.y + el.height);
  return { left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2, at };
}
async function drag(page: Page, ...points: [number, number][]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 6 });
  await page.mouse.up();
}

test("an equation that was closed by mistake comes back, also after a reload", async ({ page }) => {
  await newLesson(page, "החזרה");
  await page.keyboard.press("Alt+=");
  await code(page).fill("x^2+17");
  await page.keyboard.press("Escape");
  await expect(code(page)).toBeHidden();
  await page.locator(".toast").getByRole("button", { name: "החזר" }).click();
  await expect(code(page)).toHaveValue("x^2+17");

  // closed again and missed: the next editor offers it
  await page.locator(".eq-dock").getByRole("button", { name: /סגור/ }).first().click();
  await expect(code(page)).toBeHidden();
  await page.reload();
  await boardReady(page);
  await page.keyboard.press("Alt+=");
  await page.getByRole("button", { name: "החזר את מה שנסגר" }).click();
  await expect(code(page)).toHaveValue("x^2+17");
  await expect(page.getByRole("button", { name: "החזר את מה שנסגר" })).toBeHidden();
  await code(page).press("Enter");
  await expect.poll(async () => kind(await all(page, "החזרה"), "math")?.customData?.latex).toBe("x^2+17");

  // what is on the board already isn't lost, so nothing is said
  await page.locator(".toast").waitFor({ state: "hidden", timeout: 12000 });
  await page.keyboard.press("Enter");
  await expect(code(page)).toHaveValue("x^2+17");
  await code(page).press("Escape");
  await expect(code(page)).toBeHidden();
  await page.keyboard.press("Alt+t");
  const text = page.locator(".canvas-column textarea").last();
  await expect(page.locator(".toast")).toHaveCount(0);
  await text.fill("פסקה שנשכחה");
  await text.press("Escape");
  await expect(page.locator(".toast")).toContainText("הפסקה נסגרה");

  // leaving the lesson while writing: another lesson offers it, and nothing on the home screen can lose it
  await page.keyboard.press("Alt+=");
  await code(page).fill("k=8");
  await page.getByRole("button", { name: "חזרה", exact: true }).click();
  await expect(page.getByRole("button", { name: "שיעור חדש" }).first()).toBeVisible();
  await expect(page.locator(".toast", { hasText: "המשוואה" })).toHaveCount(0);
  await newLesson(page, "אחר");
  await page.keyboard.press("Alt+=");
  await page.getByRole("button", { name: "החזר את מה שנסגר" }).click();
  await expect(code(page)).toHaveValue("k=8");
});

test("what is drawn on an equation moves, is deleted and comes back with it, until it's released", async ({ page }) => {
  await newLesson(page, "דיו");
  await equation(page, "y=3x^2+5x+1");
  const e = await onScreen(page, "דיו");
  await page.keyboard.press("p");
  await drag(page, [e.left + 10, e.bottom + 4], [e.x, e.bottom + 6], [e.right - 10, e.bottom + 4]);
  await expect.poll(async () => inkOf(await all(page, "דיו")).length).toBe(1);
  // far from it: just a drawing
  await drag(page, [e.x, e.bottom + 150], [e.x + 60, e.bottom + 190]);
  await expect.poll(async () => (await all(page, "דיו")).length).toBe(3);
  expect(inkOf(await all(page, "דיו"))).toHaveLength(1);

  const before = await all(page, "דיו");
  await page.keyboard.press("v");
  await drag(page, [e.x, e.y], [e.x + 80, e.y - 60]);
  const moved = async () => {
    const now = await all(page, "דיו");
    const by = (id: string) => { const [a, b] = [before, now].map((list) => list.find((x) => x.id === id)!); return [Math.round(b.x - a.x), Math.round(b.y - a.y)]; };
    return [by(kind(before, "math")!.id), by(inkOf(before)[0].id)];
  };
  await expect.poll(async () => (await moved())[0][0]).toBeGreaterThan(20);
  const [m, i] = await moved();
  expect(i).toEqual(m);

  // the item still has its own buttons
  await expect(page.getByRole("button", { name: "פתור בצעדים" }).or(page.getByRole("button", { name: "הצג בגרף" })).first()).toBeVisible();
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await all(page, "דיו")).length).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await all(page, "דיו")).length).toBe(3);

  await page.mouse.click(e.x + 80, e.y - 60);
  await itemAction(page, "נתק את הכתב");
  await expect.poll(async () => inkOf(await all(page, "דיו")).length).toBe(0);
  expect(kind(await all(page, "דיו"), "math")!.groupIds).toEqual([]);
});

test("the eraser takes the drawing and not the equation, and a frame sticks after it's put in place", async ({ page }) => {
  await newLesson(page, "מחק");
  await equation(page, "a+b=c");
  const e = await onScreen(page, "מחק");
  await page.keyboard.press("p");
  await drag(page, [e.left + 5, e.y], [e.right - 5, e.y - 4]);
  await expect.poll(async () => inkOf(await all(page, "מחק")).length).toBe(1);
  await page.keyboard.press("e");
  await drag(page, [e.x, e.top - 30], [e.x, e.bottom + 30]);
  await expect.poll(async () => (await all(page, "מחק")).map((x) => x.type)).toEqual(["image"]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => inkOf(await all(page, "מחק")).length).toBe(1);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(async () => (await all(page, "מחק")).length).toBe(1);

  await page.keyboard.press("r");
  await drag(page, [e.left - 14, e.top - 14], [e.right + 14, e.bottom + 14]);
  await expect.poll(async () => (await all(page, "מחק")).length).toBe(2);
  expect(inkOf(await all(page, "מחק"))).toHaveLength(0);
  await page.mouse.click(e.x, e.bottom + 180);
  await expect.poll(async () => inkOf(await all(page, "מחק")).length).toBe(1);

  // nothing drawn on it any more: the eraser works as always
  await page.keyboard.press("e");
  await page.mouse.click(e.right + 14, e.y);
  await expect.poll(async () => (await all(page, "מחק")).length).toBe(1);
  await page.mouse.click(e.x, e.y);
  await expect.poll(async () => (await all(page, "מחק")).length).toBe(0);
});

test("ink stays free when the setting is off", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("math-lessons:stickInk", "false"));
  await newLesson(page, "חופשי");
  await equation(page, "a+b=c");
  const e = await onScreen(page, "חופשי");
  await page.keyboard.press("p");
  await drag(page, [e.left + 5, e.y], [e.right - 5, e.y - 4]);
  await expect.poll(async () => (await all(page, "חופשי")).length).toBe(2);
  await page.waitForTimeout(300);
  expect(inkOf(await all(page, "חופשי"))).toHaveLength(0);
});

test("the right button on an empty place adds an item exactly there, and opens the canvas menu from its last row", async ({ page }) => {
  await newLesson(page, "כאן");
  await equation(page, "a=1");
  const e = await onScreen(page, "כאן");
  const spot: [number, number] = [e.x - 260, e.y + 140];
  const menu = page.getByRole("menu", { name: "הוספה במקום הזה" });
  await page.mouse.click(...spot, { button: "right" });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /^משוואה/ }).click();
  await expect(page.locator(".here-mark")).toHaveCount(1);
  await code(page).fill("b=2");
  await code(page).press("Enter");
  await expect(page.locator(".here-mark")).toHaveCount(0);
  await expect.poll(async () => (await all(page, "כאן")).length).toBe(2);
  const b = (await all(page, "כאן")).find((x) => x.customData?.latex === "b=2")!;
  const [left, middle] = e.at(b.x, b.y + b.height / 2);
  expect(Math.abs(left - spot[0])).toBeLessThan(3);
  expect(Math.abs(middle - spot[1])).toBeLessThan(6);

  // closing the editor gives the place up
  await page.mouse.click(e.x + 200, e.y + 320, { button: "right" });
  await menu.getByRole("menuitem", { name: /^פסקה/ }).click();
  await page.locator(".canvas-column textarea").last().press("Escape");
  await expect(page.locator(".here-mark")).toHaveCount(0);
  await page.waitForTimeout(300); // the canvas grows back

  await page.mouse.click(e.x + 200, e.y + 320, { button: "right" });
  await menu.getByRole("menuitem", { name: "עוד פעולות של הלוח" }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator(".excalidraw .context-menu")).toBeVisible();
  await page.keyboard.press("Escape");

  // the line of the space waits at the height of the click
  await page.mouse.click(e.x + 200, e.y + 320, { button: "right" });
  await menu.getByRole("menuitem", { name: /^רווח מכאן/ }).click();
  const line = (await page.locator(".space-line").boundingBox())!;
  expect(Math.abs(line.y - (e.y + 320))).toBeLessThan(5);
  await page.keyboard.press("Escape");

  // an item has a menu of its own, and the one of the canvas is behind its last row
  await page.mouse.click(e.x, e.y, { button: "right" });
  await page.getByRole("menu", { name: "פעולות על הפריט" }).getByRole("menuitem", { name: "עוד פעולות" }).click();
  await expect(page.locator(".excalidraw .context-menu")).toBeVisible();
  await expect(menu).toBeHidden();
});

test("paste at the place that was clicked", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await newLesson(page, "הדבקה");
  await equation(page, "a=1");
  const e = await onScreen(page, "הדבקה");
  await page.mouse.click(e.x, e.y);
  await page.keyboard.press("Control+c");
  const spot: [number, number] = [e.x - 200, e.y + 160];
  await page.mouse.click(...spot, { button: "right" });
  await page.getByRole("menuitem", { name: /^הדבק כאן/ }).click();
  await expect.poll(async () => (await all(page, "הדבקה")).length).toBe(2);
  const copy = (await all(page, "הדבקה"))[1];
  const [x, y] = e.at(copy.x + copy.width / 2, copy.y + copy.height / 2);
  expect(Math.hypot(x - spot[0], y - spot[1])).toBeLessThan(25);
});

test("the panels are dragged wider, each kind with its own width", async ({ page }) => {
  await newLesson(page, "רוחב");
  const width = (name: string) => page.locator(name).evaluate((e) => Math.round(e.getBoundingClientRect().width));
  if (!(await page.locator(".library-panel").isVisible())) await page.locator('.topbar button[title^="נוסחאות, משפטים"]').click();
  expect(await width(".library-panel")).toBe(364);
  const pull = async (name: string, by: number) => {
    const box = (await page.getByRole("separator", { name }).boundingBox())!;
    await drag(page, [box.x + 5, box.y + 300], [box.x + 5 + by, box.y + 300]);
  };
  await pull("רוחב פאנל הידע", 100);
  expect(await width(".library-panel")).toBe(464);
  await page.keyboard.press("Alt+q");
  expect(await width(".tool-panel")).toBe(400);
  await pull("רוחב פאנל הכלים", 60);
  expect(await width(".tool-panel")).toBe(460);
  await page.reload();
  await boardReady(page);
  await page.keyboard.press("Alt+q");
  expect(await width(".tool-panel")).toBe(460);
  await page.getByRole("separator", { name: "רוחב פאנל הכלים" }).dblclick();
  expect(await width(".tool-panel")).toBe(400);
});

test("the teacher arranges the top bar", async ({ page }) => {
  await newLesson(page, "סרגל");
  const bar = page.locator(".topbar");
  await pick(page, "עוד פעולות", "סדר את הסרגל הזה");
  const settings = page.locator(".settings-dialog");
  // it's at the end of the bar, and moves to the middle
  await settings.getByRole("button", { name: "הסר מהסרגל: מחשבון מדעי" }).first().click();
  await settings.getByRole("searchbox").fill("מחשבון");
  await settings.getByRole("button", { name: "הוסף לסרגל: מחשבון מדעי" }).click();
  await settings.getByRole("button", { name: "הסר מהסרגל: פסקה" }).first().click();
  // drag: the calculator to the beginning
  const items = settings.locator(".bar-zone.main .bar-item");
  await expect(items).toHaveCount(4);
  await items.nth(3).dragTo(items.nth(0), { targetPosition: { x: (await items.nth(0).boundingBox())!.width - 4, y: 10 } });
  await expect(items.first()).toContainText("מחשבון");
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();

  const middle = bar.locator(".topbar-group.tools");
  await expect(middle.locator("button").first()).toContainText("מחשבון");
  await expect(middle).not.toContainText("פסקה");
  await middle.locator("button").first().click();
  await expect(page.locator(".calculator")).toBeVisible();
  // what was taken off is still in the menu
  await pick(page, "עוד פעולות", "פסקה");
  await expect(page.locator(".canvas-column textarea").last()).toBeVisible();
  expect(await stored(page, "סרגל")).not.toBeNull();
});

test("ink follows the size of the letters, and undo and redo of a stroke keep the rest as it was", async ({ page }) => {
  await newLesson(page, "גודל");
  await equation(page, "a+b=c");
  const e = await onScreen(page, "גודל");
  await page.keyboard.press("p");
  await drag(page, [e.left + 5, e.bottom + 4], [e.right - 5, e.bottom + 4]);
  await expect.poll(async () => inkOf(await all(page, "גודל")).length).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await all(page, "גודל")).length).toBe(1);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(async () => inkOf(await all(page, "גודל")).length).toBe(1);

  const before = await all(page, "גודל");
  await page.keyboard.press("v");
  await page.mouse.click(e.x, e.y);
  await page.keyboard.press("Enter");
  await code(page).waitFor();
  await page.locator(".eq-dock select").first().selectOption({ index: 3 });
  await code(page).press("Enter");
  const ratio = async () => {
    const now = await all(page, "גודל");
    return [kind(now, "math")!.width / kind(before, "math")!.width, inkOf(now)[0].width / inkOf(before)[0].width];
  };
  await expect.poll(async () => Math.abs((await ratio())[0] - 1)).toBeGreaterThan(0.1);
  const [m, i] = await ratio();
  expect(Math.abs(m - i)).toBeLessThan(0.02);
});

test("a drawing on a figure moves with it, and the figure can still be edited", async ({ page }) => {
  await newLesson(page, "עץ");
  await page.keyboard.press("Alt+p");
  await page.getByRole("dialog").locator(".btn.primary").last().click();
  await expect.poll(async () => (await all(page, "עץ")).length).toBeGreaterThan(5);
  const figure = await all(page, "עץ");
  const text = figure.find((x) => x.type === "text")!;
  await page.waitForTimeout(400);
  // the view, as it was saved with the page
  await equation(page, "q");
  await expect.poll(async () => kind(await all(page, "עץ"), "math")).toBeTruthy();
  const { at } = await onScreen(page, "עץ");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await all(page, "עץ")).length).toBe(figure.length);
  await page.keyboard.press("p");
  const [x, y] = at(text.x, text.y + text.height + 2);
  await drag(page, [x, y], [x + 25, y + 1]);
  await expect.poll(async () => inkOf(await all(page, "עץ")).length).toBe(1);
  await page.keyboard.press("v");
  await page.mouse.click(...at(text.x + text.width / 2, text.y + text.height / 2));
  await expect(page.getByRole("button", { name: "ערוך ציור" })).toBeVisible();
  await page.getByRole("button", { name: "נתק את הכתב" }).click();
  await expect.poll(async () => inkOf(await all(page, "עץ")).length).toBe(0);
  await expect(page.getByRole("button", { name: "ערוך ציור" })).toBeVisible();
  expect((await all(page, "עץ")).find((x) => x.id === text.id)!.groupIds).toEqual(text.groupIds);
});

test("what is drawn on the picture of a graph moves with it, and stays with it when the graph is live again", async ({ page, context }) => {
  const dot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await context.route("https://www.desmos.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE_DESMOS.replace("f(null)", `f("${dot}")`) }));
  await newLesson(page, "גרף");
  await page.keyboard.press("Alt+g");
  await expect.poll(async () => kind(await all(page, "גרף"), "ggb")).toBeTruthy();
  const draw = page.getByRole("button", { name: "צייר עליו" });
  await expect(async () => {
    await draw.click({ timeout: 1000 });
    await expect(draw).toBeHidden({ timeout: 1500 });
  }).toPass();
  await expect.poll(async () => kind(await all(page, "גרף"), "photo")).toBeTruthy();
  const canvas = (await page.locator(".excalidraw canvas.interactive").boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  await page.keyboard.press("p");
  await drag(page, [x - 40, y], [x + 40, y + 20]);
  await expect.poll(async () => inkOf(await all(page, "גרף")).length).toBe(1);

  const before = await all(page, "גרף");
  await page.keyboard.press("v");
  await drag(page, [x + 20, y - 60], [x + 80, y - 60]);
  const shift = async (k: string) => {
    const now = await all(page, "גרף");
    return [kind(now, k)!.x - kind(before, "photo")!.x, inkOf(now)[0].x - inkOf(before)[0].x].map(Math.round);
  };
  await expect.poll(async () => (await shift("photo"))[0]).toBeGreaterThan(30);
  const [g, i] = await shift("photo");
  expect(i).toBe(g);

  await page.getByRole("button", { name: "חזור לגרף חי" }).click();
  await expect.poll(async () => kind(await all(page, "גרף"), "ggb")).toBeTruthy();
  const now = await all(page, "גרף");
  expect(kind(now, "ggb")!.groupIds).toEqual(inkOf(now)[0].groupIds);
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await all(page, "גרף")).length).toBe(0);
});
