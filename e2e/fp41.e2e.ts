import { elementsOf, equation, expect, itemAction, lines, newLesson, pick, select, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const LESSON = "שיעור בדיקה";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("negation on the board: every line at once, the words wait under a cover, and one undo takes it all back", async ({ page }) => {
  await equation(page, "\\forall x\\exists y:\\ y>x");
  await page.keyboard.press("Escape");
  await itemAction(page, "שלול");
  await expect.poll(async () => (await lines(page)).length).toBe(6);
  const all = await lines(page);
  expect(all[1]).toMatch(/^\\neg/);
  expect(all[4]).toMatch(/\\exists x\\ \\forall y:\\ y\\le x$/);
  expect(all[5]).toMatch(/^קיים \$x\$ כך שלכל/);
  const words = async () => (await elementsOf(page, LESSON)).find((e) => e.customData?.kind === "para") as { locked?: boolean; customData?: { covered?: boolean } } | undefined;
  expect((await words())?.customData?.covered).toBe(true);
  await shot(page, "negate-covered");
  // the keyboard doesn't reach what is covered, or its editor would show the answer
  await page.keyboard.press("Alt+ArrowDown");
  await expect(page.getByRole("button", { name: "שורה הבאה" })).toBeVisible();
  await page.getByRole("button", { name: "הצג את המשפט" }).click();
  await expect.poll(async () => Boolean((await words())?.customData?.covered)).toBe(false);
  expect((await words())?.locked).toBe(false);
  await shot(page, "negate-open");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await lines(page)).length).toBe(1);
  // an equation without quantifiers has no such button
  await equation(page, "x^2=4");
  await page.keyboard.press("Escape");
  await select(page, "x^2=4");
  await expect(page.locator(".context-bar")).toBeVisible();
  await expect(page.locator(".context-bar").getByRole("button", { name: "שלול" })).toHaveCount(0);
});

test("the tool of the negation: ready definitions, and the lines go to the board", async ({ page }) => {
  await pick(page, "כלים", "שלילה של טענה");
  const panel = page.getByRole("complementary", { name: "שלילה של טענה" });
  await panel.getByLabel("הגדרה").selectOption({ label: "רציפות במידה שווה" });
  await panel.getByRole("button", { name: /חשוף הכול|הצג הכול/ }).click();
  await expect(panel).toContainText("הפונקציה לא רציפה במידה שווה");
  await shot(page, "negate-tool");
  await panel.getByRole("button", { name: "הוסף את הטענה ללוח" }).click();
  await expect.poll(async () => (await lines(page))[0]).toContain("|f(x)-f(y)|");
});

const simOf = async (page: Page, sim: string) => (await elementsOf(page, LESSON)).map((e) => e.customData as { sim?: string; state?: Record<string, unknown> } | undefined).find((d) => d?.sim === sim)?.state;
async function open(page: Page, title: string) {
  await pick(page, "כלים", "הדמיות");
  const panel = page.getByRole("complementary", { name: "הדמיות" });
  await panel.getByRole("button", { name: title, exact: true }).click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const body = page.locator(".sim-body");
  await expect(body).toBeVisible();
  return body;
}

test("the squeeze theorem: typed functions are checked, and the limit is covered", async ({ page }) => {
  const body = await open(page, "משפט הסנדוויץ׳");
  await expect(body.locator(".sim-facts")).not.toContainText("לפי המשפט");
  await body.getByRole("button", { name: /הגבול של מה שביניהם/ }).click();
  await expect(body.locator(".sim-facts")).toContainText("לפי המשפט");
  await shot(page, "sandwich");
  const middle = body.getByLabel("באמצע");
  await middle.fill("x");
  await middle.press("Enter");
  await expect(body.locator(".tool-warning")).toContainText("לא נכון");
  await expect.poll(async () => (await simOf(page, "sandwich"))?.mid).toBe("x");
});

test("the length of a curve: more pieces, another triangle, and the integral", async ({ page }) => {
  const body = await open(page, "אורך עקומה בקווים שבורים");
  await body.getByRole("slider", { name: /כמה קטעים/ }).fill("10");
  await expect(body.locator(".sim-picture")).toContainText("סכום");
  await body.locator(".sim-handle").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await body.getByRole("button", { name: "האינטגרל" }).click();
  await expect.poll(async () => { const s = await simOf(page, "arc-length"); return [s?.n, s?.stage]; }).toEqual([10, 2]);
  await shot(page, "arc-length");
});

test("a conditional density: the cut is dragged, X given Y, and a region of the teacher's own", async ({ page }) => {
  const body = await open(page, "התפלגות מותנית כפרוסה");
  const handle = (await body.locator(".sim-handle .sim-dot").boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + 60, handle.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number((await simOf(page, "slice"))?.part)).toBeGreaterThan(0.35);
  await body.getByRole("button", { name: "Y, מחפשים את X" }).click();
  const high = body.getByLabel("y עד");
  await high.fill("x");
  await high.press("Enter");
  await body.getByRole("button", { name: "חשוף הכול" }).click();
  // x + y over the triangle has the integral 1/2
  await expect(body.locator(".sim-hint")).toContainText("1/2");
  await expect(body.locator(".sim-facts")).toContainText("E(X | Y");
  await shot(page, "slice");
});
