import { addPage, addParagraph, elementsOf, expect, newLesson, pick, test, type StoredPage } from "./app";
import type { Page } from "@playwright/test";

const TITLE = "שיעור בדיקה";
type El = StoredPage["elements"][number];
const saved = (page: Page, kind: string) => async () => (await elementsOf(page, TITLE)).filter((e) => e.customData?.kind === kind);
const latexOf = (e: El) => (e.customData as { latex?: string }).latex ?? "";
const equations = (page: Page) => async () => (await saved(page, "math")()).map(latexOf);
const numberOf = (e: El) => (e.customData as { number?: number }).number;

async function equation(page: Page, latex: string) {
  await page.keyboard.press("m");
  const raw = page.locator(".canvas-column textarea").last();
  await raw.fill(latex);
  await raw.press("Control+Enter");
  await expect(raw).toBeHidden();
}
const numberIt = (page: Page) => page.getByRole("button", { name: "מספר", exact: true }).click();

test("an operation on both sides: the mark beside the line, the next line below, and one undo", async ({ page }) => {
  await newLesson(page);
  await equation(page, "2x-3=7");
  await page.getByRole("button", { name: "פעולה על האגפים" }).click();
  const bar = page.getByRole("form", { name: "פעולה על שני האגפים" });
  await bar.getByRole("textbox").fill("+3");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await equations(page)()).length).toBe(2);
  expect(await equations(page)()).toEqual(["2x-3=7", expect.stringMatching(/^2\s?x=10$/)]);
  // the bar goes on with the new line
  await bar.getByRole("textbox").fill(":2");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await equations(page)()).at(-1)).toBe("x=5");
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await equations(page)()).length).toBe(2);
});

test("numbered equations: combined, kept when edited, and a link from another page", async ({ page }) => {
  await newLesson(page);
  await equation(page, "2x+3y=7");
  await numberIt(page);
  await equation(page, "x-y=1");
  await numberIt(page);
  await expect.poll(async () => (await saved(page, "math")()).map(numberOf)).toEqual([1, 2]);
  await page.getByRole("button", { name: "פעולה על האגפים" }).click();
  const bar = page.getByRole("form", { name: "פעולה על שני האגפים" });
  await bar.getByRole("textbox").fill("(1)-2(2)");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await equations(page)()).at(-1)).toMatch(/^5\s?y=5$/);
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();

  await addPage(page);
  await addParagraph(page, "מ-(1) ו-(2) נובע");
  const link = page.getByRole("button", { name: "משוואה (2)", exact: true });
  await link.click();
  await expect(page.getByText("משוואה (2) בעמוד 1.")).toBeVisible();
  await expect(link).toBeHidden();
  // the equation is selected, and editing it keeps its number
  await expect(page.getByRole("button", { name: "פעולה על האגפים" })).toBeVisible();
  await page.keyboard.press("Enter");
  const raw = page.locator(".canvas-column textarea").last();
  await expect(raw).toHaveValue("x-y=1");
  await raw.fill("x-y=2");
  await raw.press("Control+Enter");
  await expect.poll(async () => (await saved(page, "math")()).filter((e) => numberOf(e) === 2).map(latexOf)).toEqual(["x-y=2"]);
});

test("back from a jump to another page", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await numberIt(page);
  await expect.poll(async () => (await saved(page, "math")()).map(numberOf)).toEqual([1]);
  await addPage(page);
  await addParagraph(page, "לפי (1)");
  const link = page.getByRole("button", { name: "משוואה (1)", exact: true });
  await link.click();
  await expect(link).toBeHidden();
  await page.getByRole("button", { name: "חזור", exact: true }).click();
  await expect(link).toBeVisible();
});

test("the page is put in order, and undo brings it back", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x+1=2");
  await equation(page, "x=1");
  const places = async () => (await saved(page, "math")()).map((e) => [Math.round(e.x), Math.round(e.y)]);
  await expect.poll(async () => (await places()).length).toBe(2);
  // the second line is moved away by hand, and every step has its own undo
  const start = await places();
  await page.keyboard.press("Shift+ArrowDown");
  await expect.poll(places).not.toEqual(start);
  const before = await places();
  await page.keyboard.press("Alt+o");
  await expect.poll(places).not.toEqual(before);
  await page.keyboard.press("Control+z");
  await expect.poll(places).toEqual(before);
  await page.keyboard.press("Control+z");
  await expect.poll(places).toEqual(start);
});

test("instruments: a line along the ruler, a circle with the compass and an angle", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+r");
  const bar = page.getByRole("toolbar", { name: "מכשירי שרטוט" });
  const types = async () => (await elementsOf(page, TITLE)).map((e) => e.type);
  await bar.getByRole("button", { name: "סרגל", exact: true }).click();
  const edge = (await page.locator(".instruments .edge").boundingBox())!;
  await page.mouse.move(edge.x + 40, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + 240, edge.y + edge.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(types).toEqual(["line"]);
  const [line] = await elementsOf(page, TITLE);
  expect(Math.abs((line as unknown as { width: number }).width - 200)).toBeLessThan(12);
  await bar.getByRole("button", { name: "סרגל", exact: true }).click();
  await bar.getByRole("button", { name: "מחוגה", exact: true }).click();
  await bar.getByRole("button", { name: "מעגל שלם" }).click();
  await expect.poll(async () => (await types()).filter((t) => t === "ellipse").length).toBe(1);
  await bar.getByRole("button", { name: "מחוגה", exact: true }).click();
  await bar.getByRole("button", { name: "מד־זווית", exact: true }).click();
  await bar.getByRole("button", { name: "שרטט זווית" }).click();
  await expect.poll(async () => (await types()).filter((t) => t === "text").length).toBeGreaterThan(0);
  await bar.getByRole("button", { name: "סגור את מכשירי השרטוט" }).click();
  await expect(bar).toBeHidden();
});

test("power series: every question has a solution, and the steps go to the board", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "טורי חזקות");
  const tool = page.locator(".tool-panel");
  const question = tool.locator("select").first();
  for (const task of ["termwise", "sum", "number", "expand", "uniform", "domain"]) {
    await question.selectOption(task);
    await tool.locator(".chip-btn").first().click();
    await expect(tool.getByRole("button", { name: "הוסף את הצעד הבא" })).toBeVisible();
    await expect(tool.locator(".tool-warning")).toHaveCount(0);
  }
  await tool.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(0);
  await question.selectOption("expand");
  await tool.getByRole("button", { name: "הפונקציה והסכומים החלקיים" }).click();
  await expect.poll(async () => (await saved(page, "ggb")()).length).toBe(1);
});
