import type { Page } from "@playwright/test";
import { elementsOf, expect, newLesson, pick, setting, test } from "./app";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const simOf = async (page: Page, sim: string) =>
  ((await elementsOf(page, "שיעור בדיקה")) as unknown as { customData?: { sim?: string; state?: Record<string, unknown> } }[]).map((e) => e.customData).find((d) => d?.sim === sim)?.state;
/** Drags a point of the simulation by so much on the screen. */
async function dragPoint(page: Page, name: RegExp, dx: number, dy: number) {
  const box = (await page.getByRole("button", { name }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await setting(page, "panelOpen", false);
  await newLesson(page);
});

test("the vector product: points that are dragged, keys, a covered determinant, and a negative charge", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  const panel = page.getByRole("complementary", { name: "הדמיות" });
  await panel.getByRole("button", { name: "מכפלה וקטורית, כוח ומומנט", exact: true }).click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const body = page.locator(".sim-body");
  const facts = body.locator(".sim-facts");
  await expect(facts).not.toContainText("(0, 0, 6)");
  await body.getByRole("button", { name: /^a×b/ }).click();
  await expect(facts).toContainText("(0, 0, 6)");
  await dragPoint(page, /הגובה של b/, 0, -60);
  await expect.poll(async () => String((await simOf(page, "cross"))?.b)).toMatch(/^1, 2, [\d.]+$/);
  // the points stop at half units, and one press of a key still moves them
  const before = (await simOf(page, "cross"))!.b;
  await page.getByRole("button", { name: /הגובה של b/ }).press("ArrowUp");
  await expect.poll(async () => (await simOf(page, "cross"))?.b).not.toBe(before);
  await body.getByLabel("וקטור שלישי c ומקבילון").check();
  await expect(facts).toContainText("נפח המקבילון");
  await shot(page, "cross");
  await body.getByLabel("דוגמה").selectOption({ label: "מטען שלילי בשדה" });
  await expect(body).toContainText("הפוך לכיוון שהאגודל מראה");
  await expect(facts).not.toContainText("נפח המקבילון");
  await shot(page, "charge");
});

test("the four spaces open from the tool of linear maps with the typed matrix, and b is dragged into the image", async ({ page }) => {
  await pick(page, "כלים", "העתקות לינאריות");
  const panel = page.getByRole("complementary", { name: "העתקות לינאריות" });
  await panel.getByLabel("ההעתקה", { exact: true }).fill("T(x,y) = (x, y, 0)");
  await panel.getByRole("button", { name: "הוסף הדמיה של ארבעת המרחבים" }).click();
  const body = page.locator(".sim-body");
  await expect.poll(async () => (await simOf(page, "four-spaces"))?.A).toBe("1, 0; 0, 1; 0, 0");
  await shot(page, "four");
  await body.getByRole("button", { name: /האם יש פתרון/ }).click();
  await expect(body.locator(".sim-facts")).toContainText("לא, כי b לא בתמונה");
  await expect(body.locator(".sim-facts")).not.toContainText("ממד 2");
  await body.getByLabel("b", { exact: true }).fill("2, 1, 0");
  await expect(body.locator(".sim-facts")).toContainText("כן, כי b בתמונה");
  await dragPoint(page, /הגובה של b/, 0, -40);
  await expect(body.locator(".sim-facts")).toContainText("לא, כי b לא בתמונה");
  // a letter has no picture
  await panel.getByLabel("ההעתקה", { exact: true }).fill("T(x,y) = (ax, y)");
  await expect(panel.getByRole("button", { name: "הוסף הדמיה של ארבעת המרחבים" })).toHaveCount(0);
});
