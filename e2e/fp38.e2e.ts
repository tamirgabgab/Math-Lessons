import type { Page } from "@playwright/test";
import { equation, expect, itemAction, newLesson, pick, select, test } from "./app";

const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

test("complex numbers: a given root, sum and product of roots, and sequences", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "מרוכבים בצעדים");
  const panel = page.locator(".tool-panel");
  for (const kind of ["given", "sum", "sequence"]) {
    await panel.getByRole("combobox", { name: "השאלה", exact: true }).selectOption(kind);
    await expect(panel.getByRole("heading", { name: "הפתרון" }).first()).toBeVisible();
    await expect(panel.locator(".tool-warning")).toHaveCount(0);
  }
  await panel.getByRole("button", { name: "חשבונית", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "הפתרון" }).first()).toBeVisible();
  await shot(page, "complex-sequence");
});

test("a linear map by conditions, and by its kernel and image", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "העתקות לינאריות");
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("מה למצוא").selectOption("conditions");
  await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toBeVisible();
  await shot(page, "map-conditions");
  await panel.getByLabel("מהמרחב").selectOption("poly");
  await panel.getByLabel("הווקטורים, אחד בכל שורה").fill("1\nx\nx^2");
  await expect(panel.getByLabel("המעלה עד").first()).toBeVisible();
  await panel.getByLabel("מה למצוא").selectOption("build");
  await expect(panel.getByLabel(/שפורשים את הגרעין/)).toBeVisible();
  await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toBeVisible();
});

test("a Poisson process: the kinds of questions, and the simulation", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "תהליך פואסון");
  const panel = page.locator(".tool-panel");
  for (const kind of ["count", "wait", "two", "split", "merge", "given"]) {
    await panel.getByRole("combobox", { name: "השאלה", exact: true }).selectOption(kind);
    await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toBeVisible();
  }
  await panel.getByLabel("הקצב λ").fill("-1");
  await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toHaveCount(0);
  await shot(page, "poisson");
  await panel.getByRole("button", { name: "הוסף הדמיה" }).click();
  await expect(page.locator(".sim-body")).toBeVisible();
});

test("a differential equation by a power series: a letter, another point and conditions", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "מד״ר בצעדים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "טור חזקות" }).click();
  await panel.getByRole("button", { name: "הרמיט" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel.getByText("מתי הפתרון הוא פולינום?")).toBeVisible();
  await shot(page, "series-ode");
  await panel.getByRole("button", { name: "איירי" }).click();
  await panel.getByLabel("סביב הנקודה x₀").fill("1");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel.getByText("כלל הנסיגה")).toBeVisible();
  // the conditions say what the point is
  await panel.getByRole("button", { name: "סביב 1" }).click();
  await expect(panel.getByLabel("סביב הנקודה x₀")).toHaveCount(0);
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel.getByText("הפתרון שמקיים את התנאים")).toBeVisible();
  await panel.getByRole("button", { name: "סדר שני" }).click();
  await panel.getByRole("button", { name: "אוילר" }).click();
  await expect(panel.getByRole("button", { name: "גרף: משפחת הפתרונות" })).toBeVisible();
});

test("an ordinary equation of the board opens as before, also after a power series", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "מד״ר בצעדים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "טור חזקות" }).click();
  await panel.getByRole("button", { name: "סגור" }).first().click();
  await equation(page, "y'=xy");
  await select(page, "y'=xy");
  await itemAction(page, "פתור בצעדים");
  await expect(panel.getByRole("button", { name: "סדר ראשון" })).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("heading", { name: "הפתרון" })).toBeVisible();
});

test("heat and waves by separation of variables, with a simulation of each", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הפרדת משתנים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "מוט מבודד" }).click();
  await expect(panel.getByRole("heading", { name: "הפתרון" })).toBeVisible();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel.getByText("אחרי זמן רב")).toBeVisible();
  await shot(page, "heat");
  await panel.getByRole("button", { name: "הדמיה: המוט לאורך הזמן" }).click();
  await panel.getByRole("button", { name: "גלים", exact: true }).click();
  await panel.getByRole("button", { name: "מיתר פרוט" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel.getByText("גל עומד")).toBeVisible();
  await panel.getByRole("button", { name: "הדמיה: המיתר רוטט" }).click();
  await expect(page.locator(".sim-body")).toHaveCount(2);
  const sim = page.locator(".sim-body").last();
  await sim.getByRole("button", { name: "חשוף הכול" }).click();
  const before = await sim.locator(".sim-facts").textContent();
  await sim.getByRole("button", { name: "הנקודה על המיתר" }).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect(sim.locator(".sim-facts")).not.toHaveText(before!);
  await shot(page, "string");
});
