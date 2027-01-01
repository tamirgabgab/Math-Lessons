import { addPage, boardReady, elementsOf, equation, expect, itemAction, lines, newLesson, select, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const bar = (page: Page) => page.getByRole("toolbar", { name: "פעולות על הפריט" });
const texts = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.type === "text").map((e) => (e as unknown as { text: string }).text);
const written = async (page: Page) => (await lines(page)).filter((l) => l.startsWith("P(")).map((l) => l.replace(/\s/g, ""));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("a limit on the board becomes a proof with a drawing, and a wrong one is refuted", async ({ page }) => {
  const latex = r`\lim_{x\to 2}x^2=4`;
  await equation(page, latex);
  await page.keyboard.press("Escape");
  await select(page, latex);
  await itemAction(page, "לפי ההגדרה");
  const panel = page.locator(".tool-panel");
  await expect(panel).toContainText("גבול לפי ההגדרה");
  await expect(panel.getByAltText(/הרצועה של ε/)).toBeVisible();
  await expect(panel).toContainText("ההוכחה");
  await panel.getByLabel("ε לשרטוט").fill("1");
  await shot(page, "limit-panel");
  await panel.getByRole("button", { name: "הוסף את השרטוט" }).click();
  const sim = async () => (await elementsOf(page, T)).map((e) => e.customData as { sim?: string; state?: Record<string, unknown> }).find((d) => d?.sim === "limit")?.state;
  await expect.poll(sim).toMatchObject({ claim: latex, eps: 1 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".canvas-wrap .sim-handle")).not.toHaveCount(0);
  await shot(page, "limit-sim");
  // changing it goes back to the same tool
  await expect(panel).toHaveCount(0);
  await bar(page).getByRole("button", { name: "החלף פונקציה" }).click();
  await expect(panel).toContainText("גבול לפי ההגדרה");
  await expect(panel.getByLabel("ε לשרטוט")).toHaveValue("1");
  await panel.getByRole("button", { name: "גבול לא נכון" }).click();
  await expect(panel).toContainText("ההפרכה");
  await shot(page, "limit-refuted");
  await panel.getByRole("button", { name: "עדכן את השרטוט" }).click();
  await expect.poll(async () => (await sim())?.claim).toBe(r`\lim_{x\to 2}x^2=5`);
});

test("the table of a limit has covered values, and a click shows one", async ({ page }) => {
  const latex = r`\lim_{x\to 2}\frac{x^2-4}{x-2}`;
  await equation(page, latex);
  await page.keyboard.press("Escape");
  await select(page, latex);
  await itemAction(page, "טבלה לגבול");
  const form = page.getByRole("form", { name: "טבלת ערכים לגבול" });
  const field = form.getByRole("textbox");
  await expect(field).toHaveValue("1.9, 1.99, 1.999, 2.001, 2.01, 2.1");
  await field.fill("1.9, 1.99, 2.01, 2.1");
  await shot(page, "approach");
  // another page doesn't have the equation, and the bar goes away
  await addPage(page);
  await expect(form).toHaveCount(0);
  await page.locator(".page-thumb").first().click();
  await boardReady(page);
  await page.waitForTimeout(300); // the page takes its place by the width of the board
  await select(page, latex);
  await itemAction(page, "טבלה לגבול");
  await field.fill("1.9, 1.99, 2.01, 2.1");
  await form.getByRole("button", { name: "הוסף טבלה" }).click();
  await expect.poll(() => texts(page)).toEqual(["x", "1.9", "1.99", "→ 2 ←", "2.01", "2.1", "f(x)", "?", "?", "?", "?", "?"]);
  await page.keyboard.press("Escape");
  const covers = page.getByRole("button", { name: "הצג את הערך" });
  await expect(covers).toHaveCount(5);
  await covers.nth(1).click();
  await covers.nth(1).click();
  await expect.poll(() => texts(page)).toEqual(["x", "1.9", "1.99", "→ 2 ←", "2.01", "2.1", "f(x)", "?", "3.99", "4", "?", "?"]);
  await shot(page, "approach-table");
});

test("regions of a Venn diagram: clicks, a typed event, a condition and a guess", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  const dialog = page.locator(".prob-dialog");
  await dialog.getByRole("tab", { name: "דיאגרמת ון" }).click();
  for (const [name, v] of [["רק A", "0.3"], ["A∩B", "0.2"], ["רק B", "0.2"], ["מחוץ לכל הקבוצות", "0.3"]]) await dialog.getByLabel(name, { exact: true }).fill(v);
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  await bar(page).getByRole("button", { name: "חישוב מהאזורים" }).click();
  const tool = page.getByRole("toolbar", { name: "חישוב מהאזורים" });
  const region = (id: number) => page.locator(`.region-picks [data-pick="${id}"]`);
  await expect(region(3)).toHaveAttribute("aria-label", "A, B: 0.2");
  for (const id of [1, 2, 3]) await region(id).press("Enter");
  await expect(region(1)).toHaveAttribute("aria-pressed", "true");
  await shot(page, "venn");
  await tool.getByRole("button", { name: "כתוב מתחת לדיאגרמה" }).click();
  await expect.poll(() => written(page)).toEqual([r`P(A\cupB)=P(A)+P(B)-P(A\capB)=0.5+0.4-0.2=0.7`]);
  const fills = async () => (await elementsOf(page, T)).filter((e) => (e.customData as { region?: boolean })?.region).length;
  await expect.poll(fills).toBe(3);
  await shot(page, "venn-written");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => [(await written(page)).length, await fills()]).toEqual([0, 0]);

  // a click on the middle of the diagram is on the common region
  const box = (await elementsOf(page, T)).filter((e) => e.type === "ellipse");
  expect(box).toHaveLength(2);
  await page.keyboard.press("Control+a");
  await bar(page).getByRole("button", { name: "חישוב מהאזורים" }).click();
  await region(3).click();
  await expect(region(3)).toHaveAttribute("aria-pressed", "true");
  await tool.getByRole("button", { name: "נקה" }).click();
  // typed, with the signs on the buttons
  const field = tool.getByRole("textbox", { name: "ביטוי" });
  await field.fill("B");
  await expect(region(2)).toHaveAttribute("aria-pressed", "true");
  await tool.getByRole("button", { name: "בתנאי" }).click();
  await field.fill("A");
  await expect(region(3)).toHaveAttribute("aria-pressed", "true");
  await expect(region(1)).toHaveCount(0);
  await tool.getByRole("button", { name: "בתנאי" }).click();
  await field.fill("(A");
  await tool.getByRole("button", { name: "∪", exact: true }).click();
  await page.keyboard.type("B)");
  await tool.getByRole("button", { name: "'", exact: true }).click();
  await expect(field).toHaveValue("(A∪B)'");
  await expect(region(0)).toHaveAttribute("aria-pressed", "true");
  // a guess: only the event is written until it's asked for
  await tool.getByRole("button", { name: "ניחוש" }).click();
  await expect(region(0)).toHaveCount(0);
  await expect(page.locator(".tree-paths path")).toHaveCount(0);
  await expect(tool.getByRole("button", { name: "כתוב מתחת לדיאגרמה" })).toBeDisabled();
  await expect(tool.getByRole("button", { name: "בתנאי" })).toBeDisabled();
  await shot(page, "venn-guess");
  await tool.getByRole("button", { name: "הצג את האזור" }).click();
  await expect(page.locator(".tree-paths path")).toHaveCount(1);
  await shot(page, "venn-shown");
  await tool.getByRole("button", { name: "כתוב מתחת לדיאגרמה" }).click();
  await expect.poll(() => written(page)).toEqual([r`P(\overline{A\cupB})=1-P(A\cupB)=1-0.7=0.3`]);
  // the colour is over the frame, and under every number
  const order = (await elementsOf(page, T)).filter((e) => !e.customData?.latex).map((e) => ((e.customData as { region?: boolean })?.region ? "region" : e.type));
  expect(order.slice(0, 3)).toEqual(["rectangle", "region", "text"]);
  await shot(page, "venn-outside");
});
