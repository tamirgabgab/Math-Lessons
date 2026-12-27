import { addParagraph, elementsOf, expect, newLesson, pick, stored, test } from "./app";
import type { Locator, Page } from "@playwright/test";

const T = "שיעור בדיקה";
const bar = (page: Page) => page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" });

/** From the middle of something in a panel to a point of the screen. */
async function drag(page: Page, from: Locator, x: number, y: number) {
  await from.scrollIntoViewIfNeeded();
  const r = (await from.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 20, { steps: 4 });
  await page.mouse.move(x, y, { steps: 3 });
}
const canvasBox = async (page: Page) => (await page.locator(".excalidraw canvas.interactive").boundingBox())!;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("the tools are in tabs, inside the window, and the keyboard moves between them", async ({ page }) => {
  await page.locator('button[title="כלים"]').click();
  const menu = page.locator(".dropdown");
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(768);
  await expect(menu.getByRole("tab", { selected: true })).toContainText("לשיעור הזה");
  await expect(menu.getByRole("menuitem", { name: /לכסון/ })).toHaveCount(0);
  await menu.getByRole("tab", { name: "אלגברה לינארית" }).click();
  const item = menu.getByRole("menuitem", { name: /גרם/ });
  await item.hover();
  await expect(menu.locator(".menu-about")).not.toContainText("כאן כתוב");
  // up to the tab before it, and into its list
  await menu.getByRole("tab", { name: "אלגברה לינארית" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("tab", { selected: true })).toHaveText("פיזיקה");
  await page.keyboard.press("ArrowLeft");
  await expect(menu.locator(".menu-list [role=menuitem]").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(menu.getByRole("tab", { name: "פיזיקה" })).toBeFocused();
  await menu.locator("input").fill("לכסון");
  await menu.locator("input").press("Enter");
  await expect(page.locator(".tool-panel")).toContainText("לכסון");
});

test("the buttons of an item are always at the bottom, and go up only when the item is there", async ({ page }) => {
  await addParagraph(page, "שורה ראשונה");
  const canvas = await canvasBox(page);
  await expect(bar(page)).toBeVisible();
  const place = (await bar(page).boundingBox())!;
  const pens = (await page.locator(".pen-bar").boundingBox())!;
  expect(place.y + place.height).toBeLessThanOrEqual(pens.y);
  expect(pens.y - place.y - place.height).toBeLessThan(24);
  // another line under it: the buttons stay where they are, and don't cover it
  await addParagraph(page, "שורה שנייה");
  await expect.poll(async () => (await bar(page).boundingBox())!.y).toBe(place.y);
  // the board is scrolled, and the item comes to where the buttons are
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + 100);
  await expect(async () => {
    await page.mouse.wheel(0, -40);
    await expect(bar(page)).toHaveClass(/up/, { timeout: 100 });
  }).toPass();
  expect((await bar(page).boundingBox())!.y).toBeLessThan(canvas.y + 60);
  // and when it's out of sight they are gone
  await page.mouse.wheel(0, -600);
  await expect(bar(page)).toBeHidden();
});

test("shapes are in the pen bar, and the old bar comes back from the settings", async ({ page }) => {
  await expect(page.locator(".shapes-section")).toBeHidden();
  // also when the board is narrow and gets the phone layout
  await page.keyboard.press("Alt+w");
  await expect(page.locator(".excalidraw--mobile")).toBeVisible();
  await expect(page.locator('[data-testid="toolbar-rectangle"]')).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator(".excalidraw--mobile")).toHaveCount(0);
  const pens = page.locator(".pen-bar");
  await pens.getByRole("button", { name: "צורות" }).click();
  await page.getByRole("menuitem", { name: /^חץ/ }).click();
  await expect(pens.getByRole("button", { name: /^חץ/ })).toHaveAttribute("aria-pressed", "true");
  const c = await canvasBox(page);
  await page.mouse.move(c.x + 200, c.y + 200);
  await page.mouse.down();
  await page.mouse.move(c.x + 320, c.y + 260, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await elementsOf(page, T)).map((e) => e.type)).toEqual(["arrow"]);
  // a key chooses a shape too, and the button remembers it
  await page.keyboard.press("o");
  await expect(pens.getByRole("button", { name: /^אליפסה/ })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("v");
  await page.reload();
  await expect(pens.getByRole("button", { name: /^אליפסה/ })).toBeVisible();
  // one shape after the other
  await pens.getByRole("button", { name: "צורות" }).click();
  await page.getByRole("menuitem", { name: /להישאר בצורה/ }).click();
  await page.mouse.move(c.x + 400, c.y + 200);
  await page.mouse.down();
  await page.mouse.move(c.x + 460, c.y + 260, { steps: 4 });
  await page.mouse.up();
  await expect(pens.getByRole("button", { name: /^אליפסה/ })).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => localStorage.setItem("math-lessons:shapesBar", "true"));
  await page.reload();
  await expect(page.locator(".shapes-section")).toBeVisible();
  await expect(pens.getByRole("button", { name: "צורות" })).toHaveCount(0);
});

test("the colours of the screen are in the menu, and the calculator in their place", async ({ page }) => {
  await page.locator('button[title="עוד פעולות"]').click();
  await page.getByRole("menuitem", { name: "בהיר" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator('button[title="עוד פעולות"]').click();
  await page.getByRole("menuitem", { name: "אוטומטי" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator(".topbar").getByRole("button", { name: /מחשבון/ }).click();
  await expect(page.locator(".calculator")).toBeVisible();
});

test("a card is dragged to a place, and the next one goes under the line near it", async ({ page }) => {
  const cards = page.locator(".library-panel .lib-content");
  const c = await canvasBox(page);
  const [x, y] = [c.x + 300, c.y + 180];
  await drag(page, cards.nth(0), x, y);
  await expect(page.locator(".drag-ghost")).toBeVisible();
  await expect(page.locator(".drag-guide")).toBeHidden();
  await page.mouse.up();
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  // by its middle, and only once: the click after the drag adds nothing
  const at = page.locator(".library-panel");
  await expect(at).toBeVisible();
  await page.waitForTimeout(300);
  const [first] = await elementsOf(page, T);
  await drag(page, cards.nth(1), x + 30, y + first.height / 2 + 30);
  await expect(page.locator(".drag-guide")).toBeVisible();
  await page.mouse.up();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(2);
  const [a, b] = await elementsOf(page, T);
  expect(b.x).toBeCloseTo(a.x, 0);
  expect(b.y).toBeCloseTo(a.y + a.height + 18, 0);
  // one step of undo for each
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  // back to the panel, or Esc: nothing is added
  await drag(page, cards.nth(1), x, y + 200);
  await page.keyboard.press("Escape");
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  await page.mouse.up();
  const panel = (await at.boundingBox())!;
  await drag(page, cards.nth(0), panel.x + 60, panel.y + 300);
  await expect(page.locator(".drag-layer.off")).toBeVisible();
  await page.mouse.up();
  await page.waitForTimeout(1500);
  expect(await elementsOf(page, T)).toHaveLength(1);
  // a click still adds
  await cards.nth(0).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(2);
});

test("steps, exercises, drawings and simulations are dragged too", async ({ page }) => {
  const c = await canvasBox(page);
  await pick(page, "כלים", "ונגזרות בצעדים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await drag(page, panel.locator(".lin-steps li").first(), c.x + 300, c.y + 150);
  await page.mouse.up();
  await expect(panel).toContainText("נוספו 1 מתוך");
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);

  await pick(page, "כלים", "הדמיות");
  await drag(page, panel.locator(".sim-preview"), c.x + 350, c.y + 420);
  await page.mouse.up();
  await expect.poll(async () => (await elementsOf(page, T)).filter((e) => e.customData?.kind === "sim").length).toBe(1);
  const sim = (await elementsOf(page, T)).find((e) => e.customData?.kind === "sim")!;
  expect(sim.width).toBeGreaterThan(0);

  await pick(page, "כלים", "סרטוטי גאומטריה");
  await drag(page, panel.locator(".prob-preview").first(), c.x + 200, c.y + 200);
  await page.mouse.up();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBeGreaterThan(3);
  expect((await stored(page, T))!.pages).toHaveLength(1);
});
