import { equation, expect, itemAction, lines, newLesson, pick, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const all = async (page: Page) => (await lines(page)).filter((l) => l !== "undefined").map((l) => l.replace(/\s/g, ""));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("two graphs are compared by two clicks, and everything is uncovered together", async ({ page }) => {
  for (const latex of ["y=x^2", "y=x+2"]) {
    await equation(page, latex);
    await itemAction(page, "הצג בגרף");
    await expect(page.frameLocator("iframe.graph-frame").locator("#calc")).toContainText(latex === "y=x^2" ? "y=x^{2}" : "y=x+2");
  }
  const calc = page.frameLocator("iframe.graph-frame").locator("#calc");
  await page.keyboard.press("Escape");
  const head = (await page.locator(".graph-grip").boundingBox())!;
  await page.mouse.click(head.x + head.width / 2, head.y + head.height / 2);
  await page.getByRole("toolbar", { name: "פעולות על הפריט" }).getByRole("button", { name: "אי־שוויון" }).click();
  const panel = page.locator(".tool-panel");
  if (await panel.getByRole("button", { name: "הוסף אי־שוויון" }).isVisible()) await panel.getByRole("button", { name: "הוסף אי־שוויון" }).click();
  // on y = x², and then on y = x + 2
  await calc.click({ position: { x: 330, y: 120 } });
  await expect(panel.getByText("הגרף הראשון")).toBeVisible();
  await calc.click({ position: { x: 330, y: 60 } });
  const row = panel.getByRole("region", { name: "אי־שוויון 1" });
  await expect(row).toBeVisible();
  // nothing of the answer is on the graph before the click
  await expect(calc).not.toContainText("left\\{F_{w1}");
  const before = (await calc.textContent())!;
  await row.getByRole("button", { name: "הצג הכול" }).click();
  await expect(calc).toContainText("(-1,1\\right)");
  await expect(calc).toContainText("(2,4\\right)");
  await shot(page, "where-open");
  await row.getByRole("button", { name: "הסתר" }).click();
  await expect(calc).toHaveText(before);
  await row.getByRole("button", { name: "תשובה ללוח" }).click();
  await expect.poll(async () => (await all(page)).at(-1)).toMatch(/^x\^\{?2\}?>x\+2\\\\?Rightarrow\\?x<-1.*x>2$/);
  const count = (await all(page)).length;
  await row.getByLabel("הסימן").selectOption({ index: 1 });
  await row.getByRole("button", { name: "עם הדרך" }).click();
  await expect.poll(async () => (await all(page)).length).toBeGreaterThan(count + 1);
  await row.getByRole("button", { name: "מחק" }).click();
  await expect(calc).not.toContainText("_{w1}");
  await shot(page, "where-board");
});

test("an improper integral: the zoom, the result behind a click, and a function of the teacher's own", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "אינטגרל לא אמיתי" }).click();
  await panel.getByRole("button", { name: "פונקציה שלי" }).click();
  await expect(panel.getByText(/אינטגרל רגיל/)).toBeVisible();
  await panel.getByLabel("האינטגרל, מ-").fill("1");
  await panel.getByLabel("עד").fill("∞");
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const sim = page.locator(".sim-body").last();
  await expect(sim.locator(".sim-facts")).toContainText("?");
  await sim.getByRole("button", { name: "פי 100" }).click();
  await sim.locator(".sim-fact").click();
  await expect(sim.locator(".sim-facts")).toContainText("מתבדר");
  await shot(page, "improper");
});

test("a direction is turned on the map, and a surface that is typed wrong keeps its field", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name: "נגזרת כיוונית על משטח" }).click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const sim = page.locator(".sim-body").last();
  await sim.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(sim.locator(".sim-facts")).toContainText("(2, 1)");
  const before = await sim.locator(".sim-facts").textContent();
  await sim.getByRole("button", { name: /הכיוון u במפה/ }).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect(sim.locator(".sim-facts")).not.toHaveText(before!);
  const field = sim.getByLabel("הפונקציה f(x, y)");
  await field.fill("x^2+");
  await expect(sim.getByText("אי אפשר לצייר")).toBeVisible();
  await field.fill("xy");
  await expect(sim.locator(".sim-facts")).toContainText("(1/2, 1)");
  await shot(page, "directional");
});

test("a density and its cumulative distribution: an interval, a percentile and a typed one", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name: "צפיפות והתפלגות מצטברת" }).click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const sim = page.locator(".sim-body").last();
  await sim.getByLabel("מה גוררים").selectOption("interval");
  await sim.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(sim.locator(".sim-facts")).toContainText("0.8");
  await sim.getByLabel("מה גוררים").selectOption("inverse");
  await sim.getByRole("button", { name: "הרבעון העליון" }).first().click();
  await expect(sim.locator(".sim-facts")).toContainText("4.75");
  await shot(page, "density");
  await page.getByRole("toolbar", { name: "פעולות על הפריט" }).getByRole("button", { name: "החלף פונקציה" }).click();
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("עד").fill("2");
  await panel.getByRole("button", { name: "עדכן את ההדמיה" }).click();
  await expect(sim.locator(".sim-facts")).toContainText("הקבוע c");
  await shot(page, "density-typed");
});
