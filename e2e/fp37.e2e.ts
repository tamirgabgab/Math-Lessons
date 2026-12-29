import { equation, expect, itemAction, lines, newLesson, pick, select, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const all = async (page: Page) => (await lines(page)).filter((l) => l !== "undefined").map((l) => l.replace(/\s/g, ""));
const simOf = async (page: Page, name: string) => {
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name }).click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  return page.locator(".sim-body").last();
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("partial fractions: line by line, the whole way, and one step of undo", async ({ page }) => {
  await equation(page, "\\int\\frac{2x+3}{x^2-x-2}dx");
  await page.keyboard.press("Escape");
  await itemAction(page, "שברים חלקיים");
  const bar = page.getByRole("form", { name: "שברים חלקיים" });
  // the bar says what comes next, and never the line itself
  await expect(bar).toContainText("השורה הבאה:");
  await bar.getByRole("button", { name: "השורה הבאה" }).click();
  await expect.poll(async () => (await all(page)).length).toBe(2);
  await bar.getByRole("button", { name: "השורה הבאה" }).click();
  await expect.poll(async () => (await all(page)).length).toBe(3);
  await bar.getByRole("button", { name: "השוואת מקדמים" }).click();
  await shot(page, "fractions-bar");
  await bar.getByRole("button", { name: "כל הדרך" }).click();
  await expect.poll(async () => (await all(page)).at(-1)).toContain("\\frac{7}{3}\\int");
  expect((await all(page)).some((l) => l.includes("\\begin{cases}"))).toBe(true);
  await expect(bar).toBeHidden();
  await shot(page, "fractions");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await all(page)).length).toBe(3);
});

test("a development of partial fractions goes on after its letter is replaced", async ({ page }) => {
  await equation(page, "\\frac{1}{x^2-1}");
  await page.keyboard.press("Escape");
  await itemAction(page, "שברים חלקיים");
  const bar = page.getByRole("form", { name: "שברים חלקיים" });
  for (const n of [2, 3, 4]) {
    await bar.getByRole("button", { name: "השורה הבאה" }).click();
    await expect.poll(async () => (await all(page)).length).toBe(n);
  }
  await bar.getByRole("button", { name: "ביטול" }).click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Alt+x");
  await page.getByRole("radio", { name: "x", exact: true }).click();
  await page.locator(".modal input").fill("t");
  await page.locator(".modal .btn.primary").click();
  await expect.poll(async () => (await all(page)).filter((l) => l.includes("x")).length).toBe(0);
  await page.keyboard.press("Escape");
  await select(page, (await lines(page)).at(-1)!);
  await itemAction(page, "שברים חלקיים");
  await bar.getByRole("button", { name: "כל הדרך" }).click();
  await expect.poll(async () => (await all(page)).at(-1)).toMatch(/^\\frac\{1\}\{t\^\{?2\}?-1\}=\\frac\{1\}\{2/);
});

test("a sequence of functions: the answers are covered, and a series is typed", async ({ page }) => {
  const sim = await simOf(page, "סדרת פונקציות מתקרבת");
  await expect(sim.locator(".sim-facts")).not.toContainText("רק נקודתית");
  await sim.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(sim.locator(".sim-facts")).toContainText("לא, רק נקודתית");
  await sim.getByLabel("הקטע").fill("[0,0.5]");
  await expect(sim.locator(".sim-facts")).toContainText("0.125");
  await sim.getByLabel("מה מתקרב").selectOption("series");
  await sim.getByLabel("האיבר הכללי").fill("x^");
  await expect(sim.getByText("אי אפשר לצייר")).toBeVisible();
  await sim.getByLabel("האיבר הכללי").fill("x^n/n!");
  await expect(sim.locator(".sim-facts")).toContainText("כן");
  await shot(page, "converge");
});

test("a change of variables, a p-value and a beam", async ({ page }) => {
  const warp = await simOf(page, "החלפת משתנים מעוותת רשת");
  await warp.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(warp.locator(".sim-facts")).toContainText("1.875");
  await warp.getByLabel("x =", { exact: true }).fill("2r cos θ");
  await expect(warp.locator(".sim-facts")).toContainText("3.75");
  await warp.getByRole("button", { name: "הפינה שמזיזה את התא" }).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect(warp.locator(".sim-facts")).not.toContainText("3.75");
  await shot(page, "warp");
  const p = await simOf(page, "מה זה p-value");
  await p.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(p.locator(".sim-facts")).toContainText("לא דוחים");
  await p.getByLabel("ממוצע", { exact: true }).fill("105.5");
  await expect(p.locator(".sim-facts")).toContainText("0.0278");
  await expect(p.locator(".sim-facts")).not.toContainText("לא דוחים");
  await shot(page, "p-value");
  const beam = await simOf(page, "קורה בשיווי משקל");
  await beam.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(beam.locator(".sim-facts")).toContainText("200 N");
  await beam.getByRole("button", { name: "הוסף משקולת" }).click();
  await expect(beam.getByRole("slider", { name: "משקולת 2" })).toBeVisible();
  await beam.getByLabel("מה מחזיק").selectOption("cable");
  await expect(beam.locator(".sim-facts")).toContainText("המתיחות בכבל");
  await shot(page, "beam");
});
