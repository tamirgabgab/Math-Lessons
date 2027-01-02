import type { Page } from "@playwright/test";
import { elementsOf, equation, expect, newLesson, pick, setting, test } from "./app";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
type Data = { kind?: string; latex?: string; sim?: string; state?: Record<string, unknown> };
const dataOf = async (page: Page) => ((await elementsOf(page, "שיעור בדיקה")) as unknown as { customData?: Data }[]).map((e) => e.customData);
const simOf = async (page: Page, sim: string) => (await dataOf(page)).find((d) => d?.sim === sim)?.state;
const latexOf = async (page: Page) => (await dataOf(page)).filter((d) => d?.kind === "math").map((d) => d!.latex!.replace(/\s/g, ""));

test.beforeEach(async ({ page }) => {
  await setting(page, "panelOpen", false);
  await newLesson(page);
});

test("the sum and the product of the selected lines are written under them", async ({ page }) => {
  for (const latex of ["x=\\frac{1}{2}", "2x+1", "3x"]) await equation(page, latex);
  await page.keyboard.press("Control+a");
  const bar = page.locator(".context-bar");
  await bar.getByRole("button", { name: "סכום" }).click();
  await expect.poll(async () => (await latexOf(page)).at(-1)).toBe("5x+\\frac{3}{2}");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await latexOf(page)).length).toBe(3);
  await page.keyboard.press("Control+a");
  await bar.getByRole("button", { name: "מכפלה" }).click();
  await expect.poll(async () => (await latexOf(page)).length).toBe(4);
  // an equation has no value
  await equation(page, "x+y=5");
  await page.keyboard.press("Control+a");
  await expect(bar.getByRole("button", { name: "חבר למערכת" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "סכום" })).toHaveCount(0);
});

test("a motion problem opens from its tool, x is guessed, and the graph is uncovered by a click", async ({ page }) => {
  await pick(page, "כלים", "בעיות מילוליות");
  const panel = page.getByRole("complementary", { name: "בעיות מילוליות" });
  await panel.getByLabel("משוואה", { exact: true }).fill("s1+s2=400");
  await panel.getByRole("button", { name: "הוסף כהדמיה" }).click();
  const body = page.locator(".sim-body");
  await expect.poll(async () => String((await simOf(page, "word-motion"))?.problem)).toContain("s1+s2=400");
  await expect(body).toContainText("לחיצה מציגה את הגרף");
  await expect(body.locator(".sim-facts")).not.toContainText("70");
  await body.getByLabel("ניחוש", { exact: true }).check();
  await expect(body).toContainText("חסרים");
  await shot(page, "guess");
  await body.getByLabel("הניחוש של x").fill("70");
  await expect(body).toContainText("✓ מתקיים");
  const box = (await body.locator("svg").first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.75);
  await expect(body).not.toContainText("לחיצה מציגה את הגרף");
  await expect.poll(async () => (await simOf(page, "word-motion"))?.graph).toBe(true);
  await shot(page, "motion");
});

test("the reflection: the source leaves the focus and comes back, and the tangent goes to the board", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  const panel = page.getByRole("complementary", { name: "הדמיות" });
  await panel.getByRole("button", { name: "תכונת ההחזרה", exact: true }).click();
  // the hyperbola isn't in the program of this profile
  await expect(panel.getByRole("button", { name: /היפרבולה/ })).toHaveCount(0);
  await panel.getByRole("button", { name: "פרבולה: פנס" }).click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const body = page.locator(".sim-body");
  const facts = body.locator(".sim-facts");
  await expect(facts).not.toContainText("x + 2");
  await body.getByRole("button", { name: /משוואת המשיק/ }).click();
  await expect(facts).toContainText("y = x + 2");
  const source = (await page.getByRole("button", { name: "מקור האור" }).boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(source.x + 60, source.y + 50, { steps: 6 });
  await page.mouse.up();
  await expect(body).toContainText("מקור האור לא במוקד");
  await shot(page, "moved");
  await body.getByRole("button", { name: "החזר את המקור למוקד" }).click();
  await expect(body).not.toContainText("מקור האור לא במוקד");
  await expect.poll(async () => (await simOf(page, "reflect"))?.dx).toBe(0);
  await page.locator(".context-bar").getByRole("button", { name: "משיק ונורמל ללוח" }).click();
  await expect.poll(() => latexOf(page)).toEqual(["y=x+2", "y=-x+6"]);
  await shot(page, "lines");
});
