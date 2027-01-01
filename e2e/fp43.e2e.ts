import { addPage, elementsOf, equation, expect, newLesson, pick, select, setting, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const LESSON = "שיעור בדיקה";
const strip = (page: Page) => page.locator(".panel-strip");
const canvasBox = async (page: Page) => (await page.locator(".excalidraw canvas.interactive").boundingBox())!;

test.beforeEach(({ page }) => page.setViewportSize({ width: 1366, height: 768 }));

/** A line by hand, near the left top corner of the board. */
async function draw(page: Page) {
  const pen = page.locator(".pen-bar button:has(.pen-dot)").first();
  if (!(await pen.getAttribute("class"))!.includes(" on")) await pen.click();
  const c = await canvasBox(page);
  await page.mouse.move(c.x + 150, c.y + 150);
  await page.mouse.down();
  await page.mouse.move(c.x + 300, c.y + 250, { steps: 6 });
  await page.mouse.up();
}

test("the knowledge panel folds when drawing begins, comes back with a click, and stays with the pin", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".library-panel");
  await expect(panel).toBeVisible();
  // looking for a place on the board isn't work yet
  const c = await canvasBox(page);
  await page.mouse.click(c.x + 100, c.y + 100);
  await page.waitForTimeout(600);
  await expect(panel).toBeVisible();
  await panel.getByRole("searchbox").first().fill("שורש");
  const wide = c.width;
  await draw(page);
  await expect(strip(page)).toBeVisible();
  await expect(panel).toBeHidden();
  expect((await canvasBox(page)).width).toBeGreaterThan(wide + 250);
  await strip(page).click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("searchbox").first()).toHaveValue("שורש");
  await panel.getByRole("button", { name: "השאר פתוח" }).click();
  await draw(page);
  await page.waitForTimeout(700);
  await expect(panel).toBeVisible();
  await expect.poll(async () => (await elementsOf(page, LESSON)).length).toBe(2);
});

test("an open tool folds too, also when an equation is written, and comes back exactly as it was", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "טבלת סדרה");
  const tool = page.locator(".tool-panel");
  const field = tool.locator("input").first();
  await field.fill("7");
  await page.locator(".topbar").getByRole("button", { name: "משוואה" }).click();
  await expect(strip(page)).toContainText("טבלת סדרה");
  await expect(tool).toBeHidden();
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill("x=1");
  await page.keyboard.press("Enter");
  await strip(page).click();
  await expect(tool).toBeVisible();
  await expect(field).toHaveValue("7");
  // another tool opens open, also after this one was folded
  await draw(page);
  await expect(strip(page)).toBeVisible();
  await pick(page, "כלים", "חקירת פרמטר");
  await expect(tool).toBeVisible();
  await expect(strip(page)).toBeHidden();
});

test("the column of the pages is narrow with one page, and has pictures from the second one", async ({ page }) => {
  await newLesson(page);
  const column = page.locator(".pages-panel");
  expect((await column.boundingBox())!.width).toBeLessThan(60);
  await column.getByRole("button", { name: "עמוד", exact: true }).hover();
  await page.waitForTimeout(400); // the column that opens under the mouse doesn't cover the button
  await column.getByRole("button", { name: "עמוד", exact: true }).click();
  await expect.poll(async () => (await column.boundingBox())!.width).toBeGreaterThan(100);
  await addPage(page);
  await expect(column.locator(".page-item, .page-thumb").first()).toBeVisible();
});

test("while presenting the bars go away, come back at the bottom, and an item has only a small menu", async ({ page }) => {
  await setting(page, "presentHide", 1);
  await newLesson(page);
  await equation(page, "x^2=4");
  await page.keyboard.press("Escape");
  await select(page, "x^2=4");
  await page.keyboard.press("Alt+c");
  const bar = page.locator(".pen-bar");
  const more = page.locator('.item-bar [data-menu="item"]');
  await expect(bar).toBeVisible();
  await expect(page.locator(".item-bar button")).toHaveCount(1);
  await expect(bar).toBeHidden({ timeout: 4000 });
  await expect(more).toBeHidden();
  const frame = () => page.locator("canvas.interactive").evaluate((c) => getComputedStyle(c).opacity);
  expect(await frame()).toBe("0");
  await shot(page, "present-clean");
  // moving the mouse brings only the item back, which stayed selected
  await page.mouse.move(400, 300);
  await expect(more).toBeVisible();
  expect(await frame()).toBe("1");
  await expect(bar).toBeHidden();
  await more.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "פתור בצעדים" })).toBeVisible();
  await page.waitForTimeout(1500); // it doesn't go away in the middle
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.move(400, 300);
  await expect(bar).toBeHidden({ timeout: 4000 });
  await page.mouse.move(600, 750);
  await expect(bar).toBeVisible();
  await page.mouse.move(600, 300);
  await expect(bar).toBeHidden({ timeout: 4000 });
  await page.keyboard.press("Alt+c");
  await expect(bar).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(bar).toBeVisible();
});

test("the ⋯ menu: clearing the page with a question and one undo, and a colour for the page", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await equation(page, "x=2");
  await page.keyboard.press("Escape");
  const count = async () => (await elementsOf(page, LESSON)).length;
  const open = () => page.locator(".topbar").getByRole("button", { name: "עוד" }).click();
  await open();
  await shot(page, "more");
  const menu = page.getByRole("menu");
  await menu.getByRole("menuitem", { name: "נקה את העמוד" }).hover();
  await expect(page.locator(".menu-about")).toContainText("Ctrl+Z");
  await menu.getByRole("menuitem", { name: "נקה את העמוד" }).click();
  await expect(page.locator(".modal")).toContainText("עמוד 1");
  await page.locator(".modal .btn.primary, .modal .btn.danger").last().click();
  await expect.poll(count).toBe(0);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toBe(2);
  await open();
  await menu.getByRole("menuitem", { name: "שמנת" }).click();
  await open();
  await expect(menu.getByRole("menuitem", { name: "שמנת" })).toHaveAttribute("aria-current", "true");
  await menu.getByRole("menuitem", { name: "הורד כתמונה" }).click();
  await expect(page.locator(".ImageExportModal")).toBeVisible();
  await expect(page.locator(".main-menu-trigger")).toBeHidden();
  // the paper of a page with lines is in the picture too, and the lines are there again afterwards
  await page.keyboard.press("Escape");
  await page.locator(".pages-panel").hover();
  await pick(page, "רקע העמוד", "שורות");
  await open();
  await menu.getByRole("menuitem", { name: "הורד כתמונה" }).click();
  const corner = (selector: string) => page.locator(selector).first().evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(2, 2, 1, 1).data]);
  await expect.poll(() => corner(".ImageExportModal canvas")).toEqual([255, 248, 219, 255]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".ImageExportModal")).toHaveCount(0);
  await expect.poll(async () => (await corner(".excalidraw canvas.static"))[3]).toBe(0);
});

test("a very large interface: the menus stay inside the window, panels follow the mouse, and the board isn't changed", async ({ page }) => {
  await setting(page, "uiSize", 1.3);
  await setting(page, "panelsStay", true);
  await newLesson(page);
  await equation(page, "x^2=4");
  await page.keyboard.press("Escape");
  const inside = async (selector: string) => {
    const b = (await page.locator(selector).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(1366);
    expect(b.y + b.height).toBeLessThanOrEqual(768);
  };
  await page.locator('.item-bar [data-menu="item"]').click();
  await inside(".dropdown");
  await shot(page, "large-item");
  await page.keyboard.press("Escape");
  await page.locator('.topbar button[title="כלים"]').click();
  await inside(".dropdown");
  await shot(page, "large-tools");
  await page.keyboard.press("Escape");
  // the edge of the panel stays under the mouse
  const panel = page.locator(".library-panel");
  const before = (await panel.boundingBox())!;
  const edge = (await panel.locator(".panel-edge").boundingBox())!;
  await page.mouse.move(edge.x + edge.width / 2, 400);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + 60, 400, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await panel.boundingBox())!.width - before.width - 60)).toBeLessThan(2);
  // so does the calculator
  await page.keyboard.press("Alt+m");
  const calculator = page.locator(".calculator");
  const head = (await calculator.locator("header h2").boundingBox())!;
  await page.mouse.move(head.x + 20, head.y + 8);
  await page.mouse.down();
  await page.mouse.move(900, 300, { steps: 5 });
  await page.mouse.up();
  const now = (await calculator.locator("header h2").boundingBox())!;
  expect(Math.abs(now.x + 20 - 900)).toBeLessThan(3);
  expect(Math.abs(now.y + 8 - 300)).toBeLessThan(3);
  await shot(page, "large-panel");
  // back to the regular size while the lesson is open
  const el = (await elementsOf(page, LESSON))[0];
  await page.locator(".topbar").getByRole("button", { name: "עוד" }).click();
  await page.getByRole("menuitem", { name: "כל ההגדרות" }).click();
  await inside(".modal");
  await shot(page, "large-settings");
  await page.locator(".modal").getByText("רגיל", { exact: true }).first().click();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ui"))).toBe("1");
  expect((await elementsOf(page, LESSON))[0]).toMatchObject({ width: el.width, height: el.height });
});
