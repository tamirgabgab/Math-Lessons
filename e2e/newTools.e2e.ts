import { addParagraph, boardReady, elementsOf, expect, newLesson, pick, stored, test, type StoredPage } from "./app";
import type { Page } from "@playwright/test";

const TITLE = "שיעור בדיקה";
type El = StoredPage["elements"][number];
const latexOf = (e: El) => (e.customData as { latex?: string }).latex ?? "";
const saved = (page: Page, kind: string) => async () => (await elementsOf(page, TITLE)).filter((e) => e.customData?.kind === kind);
const equations = (page: Page) => async () => (await saved(page, "math")()).map(latexOf);

/** An equation on the board, through the editor. */
async function equation(page: Page, latex: string) {
  await page.keyboard.press("m");
  const raw = page.locator(".canvas-column textarea").last();
  await raw.fill(latex);
  await raw.press("Control+Enter");
  await expect(raw).toBeHidden();
}

test("a number is put in an equation, and the calculation is written below", async ({ page }) => {
  await newLesson(page);
  await equation(page, "f(x)=x^2-3x+1");
  await page.getByRole("button", { name: "הצב", exact: true }).click();
  const bar = page.getByRole("form", { name: "הצבה" });
  await bar.getByRole("textbox").fill("4");
  await page.keyboard.press("Enter");
  await expect(bar).toBeHidden();
  await expect.poll(async () => (await equations(page)()).length).toBe(2);
  const line = (await equations(page)()).find((l) => l !== "f(x)=x^2-3x+1")!;
  expect(line).toContain("f(4)");
  expect(line).toMatch(/=5$/);
});

test("the calculator stays open over the board, and its line goes to the board", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+m");
  const calc = page.getByRole("dialog", { name: "מחשבון" }).or(page.getByLabel("מחשבון", { exact: true })).first();
  await expect(calc).toBeVisible();
  await page.keyboard.type("1/2+1/3");
  await page.keyboard.press("Enter");
  await expect(calc.getByRole("list", { name: "חישובים קודמים" }).getByRole("listitem")).toHaveCount(1);
  await calc.getByRole("button", { name: "הוסף ללוח", exact: true }).click();
  await expect.poll(equations(page)).toEqual([expect.stringMatching(/frac\{?5\}?\{?6\}?/)]);
  // a key puts the cursor inside the brackets
  await calc.getByRole("textbox").fill("");
  await calc.getByRole("button", { name: /^sin/ }).first().click();
  await page.keyboard.type("90");
  await expect(calc.getByRole("textbox")).toHaveValue(/^sin\(90\)?$/);
  await expect(calc).toBeVisible();
});

test("ranges on a number line: the answer is hidden until it is clicked", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "ציר מספרים");
  const tool = page.locator(".tool-panel");
  await tool.locator(".chip-btn").nth(1).click();
  await tool.getByRole("button", { name: "הוסף ציר" }).click();
  await expect.poll(async () => (await saved(page, "sim")()).map((e) => e.customData!.sim)).toEqual(["numberline"]);
  const fact = page.locator(".canvas-wrap .sim-fact").first();
  await expect(fact).toHaveAttribute("aria-pressed", "false");
  await fact.click();
  await expect(fact).toHaveAttribute("aria-pressed", "true");
});

test("blank axes: the exact graph comes only on a click, and what was drawn by hand stays", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "צירים");
  const tool = page.locator(".tool-panel");
  await tool.locator("math-field").first().evaluate((f: HTMLElement & { value: string }) => {
    f.value = "x^2-1";
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await tool.getByRole("button", { name: "הוסף צירים" }).click();
  const bar = page.getByRole("toolbar", { name: "מערכת צירים" });
  const show = bar.getByRole("button", { name: "הצג את הגרף" });
  await expect(show).toHaveAttribute("aria-pressed", "false");
  const count = async () => (await elementsOf(page, TITLE)).length;
  await expect.poll(count).toBeGreaterThan(0);
  const before = await count();
  await show.click();
  await expect(bar.getByRole("button", { name: "הסתר את הגרף" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(count).toBeGreaterThan(before - 1);
  await bar.getByRole("button", { name: "הסתר את הגרף" }).click();
  await expect(show).toBeVisible();
});

test("two pictures side by side move with one slider", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "השוואה זה מול זה");
  const tool = page.locator(".tool-panel");
  await tool.getByRole("button", { name: "עם החזרה לעומת בלי החזרה" }).click();
  await tool.getByRole("button", { name: "הוסף את ההשוואה" }).click();
  const sim = page.locator(".canvas-wrap .sim-fact").first();
  await expect(sim).toHaveAttribute("aria-pressed", "false");
  const slider = page.locator(".sim-body input[type=range]").first();
  const before = await slider.inputValue();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).not.toHaveValue(before);
  await expect.poll(async () => (await saved(page, "sim")()).length).toBe(1);
});

test("one search: a tool, a card and an earlier lesson, from a lesson and from home", async ({ page, context }) => {
  await newLesson(page, "שיעור קודם");
  await addParagraph(page, "משפט ויאטה והקיפודים");
  await expect.poll(async () => (await elementsOf(page, "שיעור קודם")).length).toBe(1);
  await newLesson(page);
  const box = page.getByRole("combobox", { name: "מה מחפשים" });

  await page.keyboard.press("Control+k");
  await box.fill("מחשבון מדעי");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "תרגיל לחישוב" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.press("Control+k");
  await box.fill("נגזרת מכפלה");
  await page.getByRole("dialog").getByRole("option").first().click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(0);

  await page.keyboard.press("Control+k");
  await box.fill("קיפודים");
  await expect(page.getByRole("option", { name: /שיעור קודם/ })).toBeVisible();
  const [other] = await Promise.all([context.waitForEvent("page"), page.keyboard.press("Enter")]);
  await boardReady(other);
  expect(other.url()).toContain((await stored(page, "שיעור קודם"))!.id);
  await other.close();

  await page.goto("./");
  await expect(page.getByRole("button", { name: "שיעור חדש" }).first()).toBeVisible();
  await page.keyboard.press("Control+k");
  await box.fill("קיפודים");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/board\//);
});

test("a similar exercise has other numbers, and its own solution goes to the board", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".library-panel");
  if (!(await panel.isVisible())) await page.locator('.topbar button[title^="נוסחאות, משפטים"]').click();
  await panel.getByRole("button", { name: "תרגילים", exact: true }).first().click();
  const card = panel.locator(".exercise-card").first();
  const question = card.locator(".exercise-text");
  const first = await question.innerHTML();
  await card.getByRole("button", { name: "פתרון", exact: true }).click();
  await card.getByRole("button", { name: "תרגיל דומה" }).click();
  await expect(card.locator(".exercise-solution")).toBeHidden();
  const second = await question.innerHTML();
  expect(second).not.toBe(first);
  await card.getByRole("button", { name: "פתרון", exact: true }).click();
  await card.getByRole("button", { name: "הוסף את הפתרון ללוח" }).click();
  await expect.poll(async () => (await saved(page, "para")()).length).toBe(1);
  await card.getByRole("button", { name: "תרגיל דומה" }).click();
  expect(await question.innerHTML()).not.toBe(second);
  await card.getByRole("button", { name: "התרגיל המקורי" }).click();
  expect(await question.innerHTML()).toBe(first);
});
