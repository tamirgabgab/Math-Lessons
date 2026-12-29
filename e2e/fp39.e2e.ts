import { addParagraph, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const LESSON = "שיעור בדיקה";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("both sides: separation of variables, the integral, y alone in the line, and an integral with ends", async ({ page }) => {
  const bar = page.getByRole("form", { name: "פעולה על שני האגפים" });
  const lastOf = async () => (await lines(page)).at(-1);
  await equation(page, "\\frac{dy}{dx}=2xy");
  await page.keyboard.press("Escape");
  await itemAction(page, "פעולה על האגפים");
  await bar.getByRole("button", { name: "הפרדת משתנים" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await lines(page)).length).toBe(2);
  await shot(page, "separate");
  await bar.getByRole("textbox").fill("∫");
  await page.keyboard.press("Enter");
  await expect.poll(lastOf).toContain("\\ln");
  await bar.getByRole("button", { name: "בידוד" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(lastOf).toMatch(/^y=C/);
  await shot(page, "alone");
});

test("a marker on words: in the editor, and on the board by a click and by dragging", async ({ page }) => {
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill("מכונית נוסעת במהירות של $v=5$ מטרים לשנייה. מה המרחק שעברה?");
  await field.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(3, 3));
  await page.locator(".editor-dock .tints").getByRole("button", { name: "חשוב" }).click();
  await expect(field).toHaveValue(/^!!מכונית!! נוסעת/);
  await page.locator(".editor-dock .tints").getByRole("button", { name: "חשוב" }).click();
  await expect(field).toHaveValue(/^מכונית נוסעת/);
  await page.keyboard.press("Control+Enter");
  await expect(field).toBeHidden();

  await page.keyboard.press("Alt+8");
  const hand = page.locator(".hand-bar");
  await expect(hand).toBeVisible();
  await expect.poll(async () => (await lines(page)).length).toBe(1);
  const box = await screenBox(page, (await elementsOf(page, LESSON))[0]);
  const y = box.y + box.height / 2;
  // the text is from the right: a click near its start is on the first word
  await page.mouse.click(box.x + box.width - 15, y);
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^==מכונית== נוסעת/);
  await hand.getByRole("button", { name: "מבקשים" }).click();
  await page.mouse.move(box.x + 15, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, y, { steps: 5 });
  await shot(page, "words-drag");
  await page.mouse.up();
  await expect.poll(async () => (await lines(page))[0]).toMatch(/\?\?.*שעברה\?\?/);
  await shot(page, "words");
  await hand.getByRole("button", { name: "בלי צבע" }).click();
  await page.mouse.click(box.x + box.width - 15, y);
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^מכונית נוסעת/);
  await page.keyboard.press("Escape");
  await expect(hand).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^==מכונית== נוסעת/);
});

test("a marker in the writing page covers text and an equation", async ({ page }) => {
  const keys = page.keyboard;
  await keys.press("Alt+w");
  const paper = page.getByRole("textbox", { name: "הדף" });
  await expect(paper).toBeFocused();
  await keys.type("נתון ");
  await keys.press("Alt+=");
  await keys.type("v=5");
  await keys.press("Alt+=");
  await keys.type(" מטרים");
  await keys.press("Control+a");
  await page.locator(".tints").getByRole("button", { name: "נתון" }).click();
  await expect.poll(() => paper.textContent()).toContain("==נתון");
  await expect(paper.locator(".pf")).toHaveCSS("background-color", "rgb(165, 216, 255)");
  await shot(page, "words-page");
  await keys.press("Control+Enter");
  await expect.poll(async () => (await lines(page))[0]).toBe("==נתון $v=5$ מטרים==");
});
