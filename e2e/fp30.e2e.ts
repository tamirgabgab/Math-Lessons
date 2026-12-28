import type { Page } from "@playwright/test";
import { boardReady, elementsOf, expect, newLesson, pick, test } from "./app";

const T = "שיעור בדיקה";
type Spot = [number, number];
type El = Awaited<ReturnType<typeof elementsOf>>[number] & { groupIds: string[]; points: Spot[]; text?: string };
const all = async (page: Page) => (await elementsOf(page, T)) as El[];
async function stroke(page: Page, points: Spot[]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => { await newLesson(page, T); await boardReady(page); });

test("a rectangle and a triangle are drawn again by the sizes on them", async ({ page }) => {
  await page.keyboard.press("r");
  await stroke(page, [[600, 250], [760, 410]]);
  await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
  const field = page.locator(".label-field");
  const scale = page.getByRole("button", { name: "צייר לפי המידות" });
  await scale.click();
  await expect(page.getByText("כותבים קודם מידות")).toBeVisible();
  for (const [place, size] of [["צלע 1", "8"], ["צלע 2", "2"]]) {
    await page.locator(`.label-dot[aria-label^="${place}"]`).click();
    await field.fill(size);
  }
  // the last size is still being typed
  await scale.click();
  const box = async () => (await all(page)).find((el) => el.type === "rectangle")!;
  const shape = async () => { const b = await box(); return b && Number((b.width / b.height).toFixed(3)); };
  await expect.poll(shape).toBe(4);
  const texts = (await all(page)).filter((el) => el.type === "text");
  expect(texts).toHaveLength(2);
  const b = await box();
  const eight = texts.find((el) => el.text === "8")!;
  expect(eight.y + eight.height).toBeLessThan(b.y + 1);
  expect(Math.abs(eight.x + eight.width / 2 - b.x - b.width / 2)).toBeLessThan(2);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/scale.png` });
  // one step of undo, with the labels
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await expect.poll(shape).toBe(1);
});

test("the circuit in time with an alternating source and a battery together", async ({ page }) => {
  await pick(page, "כלים", "ציור מעגל חשמלי");
  const bar = page.getByRole("toolbar", { name: "מעגל חשמלי" });
  const at = ([x, y]: Spot): Spot => [520 + x * 40, 292 + y * 40];
  const add = async (kind: string, a: Spot, b: Spot, value?: string) => {
    await bar.getByRole("button", { name: kind, exact: true }).click();
    await stroke(page, [at(a), at(b)]);
    if (value) { await page.keyboard.type(value); await page.keyboard.press("Enter"); }
  };
  await add("מקור חילופין", [0, 0], [0, 4], "10");
  await add("מפסק", [0, 0], [3, 0]);
  await add("נגד", [3, 0], [6, 0], "3");
  await add("סליל", [6, 0], [6, 4], "4");
  await add("סוללה", [6, 4], [0, 4], "6");
  await page.getByLabel("ω או תדירות").fill("1");
  await page.getByLabel("ω או תדירות").press("Enter");
  const window = page.getByRole("region", { name: "המעגל בזמן" });
  await bar.getByRole("button", { name: "בזמן" }).click();
  await expect(window).toContainText("המצב היציב");
  await expect(window.locator('svg [stroke-dasharray]').first()).toBeAttached();
  await window.getByRole("button", { name: "גלה את τ" }).click();
  await expect(window.getByRole("img", { name: /tau=/ })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ac.png` });
});

test("letters inside a sine: the study and finding them", async ({ page }) => {
  const panel = page.locator(".tool-panel");
  await pick(page, "כלים", "חקירת פונקציה");
  await panel.getByRole("button", { name: "פרמטר בתוך הסינוס" }).click();
  await expect(panel).toContainText("המחזור");
  await expect(panel.getByRole("button", { name: "הוסף הדמיה" })).toHaveCount(0);
  await panel.getByRole("button", { name: "מציאת הפרמטרים לפי נתונים" }).click();
  await panel.getByRole("button", { name: "פרמטר בתוך הסינוס" }).last().click();
  await expect(panel.locator("select").first()).toHaveValue("greatest");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).toContainText("החיובי הקטן ביותר");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/wave.png` });
  const before = (await all(page)).length;
  await panel.getByRole("button", { name: "הוסף ציור" }).click();
  await expect.poll(async () => (await all(page)).length).toBeGreaterThan(before + 5);
});
