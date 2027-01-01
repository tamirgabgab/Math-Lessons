import type { Page } from "@playwright/test";
import { addPage, addParagraph, boardReady, elementsOf, expect, newLesson, screenBox, stored, test } from "./app";

const T = "שיעור בדיקה";
type Spot = [number, number];
const drawn = async (page: Page) => (await elementsOf(page, T)).filter((el) => !el.isDeleted);
const onPage = async (page: Page, i: number) => (await stored(page, T))?.pages[i]?.elements.filter((el: { isDeleted: boolean }) => !el.isDeleted) ?? [];
const pin = (page: Page) => page.getByRole("region", { name: "שאלה נעוצה" });
const menu = (page: Page) => page.getByRole("menu", { name: "פעולות על הפריט" });
const row = (page: Page, name: string) => menu(page).getByRole("menuitem", { name: new RegExp(`^${name}`) });

async function stroke(page: Page, points: Spot[], hold: number) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  if (hold) await expect(page.locator(".straight-view path")).toHaveCount(1);
  await page.mouse.up();
}
/** The right button on the middle of an item of the page on the screen. */
async function rightClick(page: Page, i = 0) {
  await expect.poll(async () => (await drawn(page)).length).toBeGreaterThan(i); // it's saved
  const b = await screenBox(page, (await drawn(page))[i]);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
  await expect(menu(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test("resting at the end of a line makes it straight, and undo brings the drawing back", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("p");
  await stroke(page, [[500, 200], [700, 207]], 0);
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["freedraw"]);
  await stroke(page, [[500, 300], [700, 307]], 1);
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["freedraw", "line"]);
  expect((await drawn(page))[1].height).toBeLessThan(0.01);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["freedraw", "freedraw"]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
  // the pen is still in the hand
  const circle = Array.from({ length: 25 }, (_, i): Spot => [700 + 60 * Math.cos((i * Math.PI) / 12), 450 + 55 * Math.sin((i * Math.PI) / 12)]);
  await stroke(page, circle, 1);
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["freedraw", "ellipse"]);
  const round = (await drawn(page))[1];
  expect(round.width).toBeCloseTo(round.height);
});

test("the shape stays on the item that it was drawn on, and the setting turns it off", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "נתונה הפונקציה $f(x)=x^2$ ויש למצוא את נקודות הקיצון שלה");
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
  const b = await screenBox(page, (await drawn(page))[0]);
  await page.keyboard.press("p");
  await stroke(page, [[b.x + 40, b.y + b.height - 4], [b.x + 200, b.y + b.height - 1]], 1);
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["image", "line"]);
  const [para, line] = (await drawn(page)) as unknown as { groupIds: string[]; customData: Record<string, unknown> }[];
  expect(line.groupIds).toEqual(para.groupIds);
  expect(line.groupIds).toHaveLength(1);
  expect(line.customData.ink).toBeTruthy();

  await page.evaluate(() => localStorage.setItem("math-lessons:straighten", "false"));
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(700, 505, { steps: 10 });
  await page.waitForTimeout(700);
  await expect(page.locator(".straight-view path")).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(async () => (await drawn(page)).map((x) => x.type)).toEqual(["image", "line", "freedraw"]);
});

test("a pinned question stays on the screen, only on its own page", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שאלה ראשונה: מצאו את $x$");
  await rightClick(page);
  await row(page, "נעץ").click();
  await expect(pin(page)).toBeVisible();
  const first = (await pin(page).boundingBox())!;
  const canvas = (await page.locator(".canvas-wrap").boundingBox())!;
  expect(first.y - canvas.y).toBeLessThan(30);

  // dragged, made wider and folded
  await page.mouse.move(first.x + first.width / 2, first.y + 15);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2 + 200, first.y + 215, { steps: 5 });
  await page.mouse.up();
  const moved = (await pin(page).boundingBox())!;
  expect(Math.abs(moved.x - first.x - 200) + Math.abs(moved.y - first.y - 200)).toBeLessThan(4);
  await page.mouse.move(moved.x + moved.width - 6, moved.y + moved.height - 6);
  await page.mouse.down();
  await page.mouse.move(moved.x + moved.width + 94, moved.y + moved.height, { steps: 5 });
  await page.mouse.up();
  expect(Math.abs((await pin(page).boundingBox())!.width - moved.width - 100)).toBeLessThan(4);
  await pin(page).getByRole("button", { name: "קפל את השאלה" }).click();
  await expect(pin(page).locator("img")).toHaveCount(0);
  await pin(page).getByRole("button", { name: "פתח את השאלה" }).click();

  // the picture follows the item
  const before = await pin(page).locator("img").getAttribute("src");
  await page.keyboard.press("Enter");
  const field = page.locator(".para-input");
  await expect(field).toBeFocused();
  await field.fill("שאלה אחרת לגמרי");
  await field.press("Control+Enter");
  await expect.poll(() => pin(page).locator("img").getAttribute("src")).not.toBe(before);

  await addPage(page);
  await expect(pin(page)).toHaveCount(0);
  await page.keyboard.press("PageUp");
  await expect(pin(page)).toHaveCount(0); // PageUp scrolls, and doesn't turn the page
  await page.locator(".page-thumb").first().click();
  await boardReady(page);
  await expect(pin(page)).toBeVisible();
  await page.reload();
  await boardReady(page);
  await expect(pin(page)).toBeVisible();
  await pin(page).getByRole("button", { name: "הסר נעיצה" }).click();
  await expect(pin(page)).toHaveCount(0);
  await expect.poll(async () => (await stored(page, T))?.pages[0].pin).toBeUndefined();
  expect(await drawn(page)).toHaveLength(1);
});

test("the short menu of an item copies, duplicates and deletes", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await newLesson(page);
  await addParagraph(page, "שורה אחת");
  await page.mouse.click(1000, 600);
  await rightClick(page);
  await row(page, "העתק Ctrl").click(); // and not "העתק כתמונה"
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("excalidraw/clipboard");
  await rightClick(page);
  await row(page, "שכפל").click();
  await expect.poll(async () => (await drawn(page)).length).toBe(2);
  await rightClick(page);
  await row(page, "מחק").click();
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
  await rightClick(page);
  await row(page, "ערוך").click();
  await expect(page.locator(".para-input")).toBeFocused();
});

test("items move to another page, and undo, redo and the message keep them on one page", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "ראשונה");
  await addParagraph(page, "שנייה");
  const count = () => Promise.all([0, 1].map(async (i) => (await onPage(page, i)).length));
  await expect.poll(async () => (await drawn(page)).length).toBe(2);

  await rightClick(page, 1);
  await row(page, "העבר לעמוד").click();
  await page.getByRole("button", { name: "עמוד חדש, אחרי" }).click();
  await expect(page.locator(".toast")).toContainText("הפריט עבר לעמוד 2");
  await expect.poll(count).toEqual([1, 1]);
  await expect(page.locator(".page-thumb")).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toEqual([2, 0]);
  await expect(page.locator(".page-thumb")).toHaveCount(1);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(count).toEqual([1, 1]);

  await page.locator(".toast button", { hasText: "עבור לשם" }).click();
  await expect(page.locator(".goto-flash")).toBeVisible();
  await page.getByRole("button", { name: /חזור לעמוד 1/ }).click();
  await boardReady(page);
  await page.waitForTimeout(300);

  // the second one lands under what is there
  await rightClick(page);
  await row(page, "העבר לעמוד").click();
  await page.getByRole("button", { name: /עמוד 2 \(העמוד הבא\)/ }).click();
  await expect.poll(count).toEqual([0, 2]);
  const [a, b] = await onPage(page, 1);
  expect(b.y).toBeGreaterThan(a.y + a.height);
  await page.locator(".toast button", { hasText: "בטל" }).last().click();
  await expect.poll(count).toEqual([1, 1]);

  // taken back while the other page is on the screen: undo there sends it again, and it's still on one page only
  await rightClick(page);
  await row(page, "העבר לעמוד").click();
  await page.getByRole("button", { name: /עמוד 2 \(העמוד הבא\)/ }).click();
  await page.locator(".toast button", { hasText: "עבור לשם" }).last().click();
  await expect(page.locator(".goto-flash")).toBeVisible();
  await expect.poll(count).toEqual([0, 2]);
});

test("a move that is taken back on the other page, and undone there", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "ראשונה");
  await addParagraph(page, "שנייה");
  const count = () => Promise.all([0, 1].map(async (i) => (await onPage(page, i)).length));
  await rightClick(page, 1);
  await row(page, "העבר לעמוד").click();
  await page.getByRole("button", { name: "עמוד חדש, אחרי" }).click();
  await expect.poll(count).toEqual([1, 1]);
  await page.locator(".page-thumb").nth(1).click();
  await boardReady(page);
  await page.locator(".toast button", { hasText: "בטל" }).click();
  await expect.poll(count).toEqual([2, 0]);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toEqual([1, 1]);
});

test("a page and its copy don't share the items that move between them", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "אותה שורה");
  const count = () => Promise.all([0, 1].map(async (i) => (await onPage(page, i)).length));
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
  await page.locator(".pages-panel").hover();
  await page.getByRole("button", { name: "שכפל עמוד" }).click();
  await boardReady(page);
  await expect.poll(count).toEqual([1, 1]);
  await page.locator(".page-thumb").first().click();
  await boardReady(page);
  await page.waitForTimeout(300);
  await rightClick(page);
  await row(page, "העבר לעמוד").click();
  await page.getByRole("button", { name: /עמוד 2 \(העמוד הבא\)/ }).click();
  await expect.poll(count).toEqual([0, 2]);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toEqual([1, 1]);
});

test("a line shows where the PDF begins another sheet, and not while presenting", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שורה קצרה");
  await page.waitForTimeout(700);
  await expect(page.locator(".sheet-line")).toHaveCount(0);
  await addParagraph(page, Array.from({ length: 24 }, (_, i) => `שורה ${i + 1}`).join("\n\n"));
  await addParagraph(page, Array.from({ length: 24 }, (_, i) => `שורה ${i + 1}`).join("\n\n"));
  await expect(page.locator(".sheet-line").first()).toContainText("דף 2 ב-PDF");
  await page.keyboard.press("Alt+c");
  await expect(page.locator(".sheet-line")).toHaveCount(0);
  await page.keyboard.press("Alt+c");
  await expect(page.locator(".sheet-line").first()).toBeAttached();
});
