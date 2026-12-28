import { elementsOf, equation, expect, itemAction, lines, newLesson, pick, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const bar = (page: Page) => page.getByRole("toolbar", { name: "פעולות על הפריט" });
const all = async (page: Page) => (await lines(page)).filter((l) => l !== "undefined").map((l) => l.replace(/\s/g, ""));
const groupsOf = (e: object) => (e as { groupIds: string[] }).groupIds;
const covers = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.customData?.cover).length;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("a tree is reversed beside itself, and each stage is uncovered with its calculation", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  const dialog = page.locator(".prob-dialog");
  await dialog.getByLabel(/הסתברויות שונות לכל צומת/).check();
  const nodes = dialog.locator(".node-group input");
  for (const [i, p] of ["0.3", "0.7", "0.6", "0.4", "0.2", "0.8"].entries()) await nodes.nth(i).fill(p);
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBeGreaterThan(5);
  await bar(page).getByRole("button", { name: "הפוך את העץ" }).click();
  // two and four probabilities, and four products
  await expect.poll(() => covers(page)).toBe(10);
  const figures = await elementsOf(page, T);
  const group = groupsOf(figures.find((e) => e.customData?.cover)!)[0];
  const side = (covered: boolean) => figures.filter((e) => e.customData?.stage !== undefined && !!e.customData.cover === covered).map((e) => e.x);
  expect(Math.min(...side(true))).toBeGreaterThan(Math.max(...side(false)));
  // the answers can't be read from the covered tree
  await expect(bar(page).getByRole("button", { name: /חישוב מהענפים|ערוך ציור/ })).toHaveCount(0);
  await shot(page, "tree-covered");
  const stage = page.getByRole("button", { name: "הצג את ההסתברויות של השלב" });
  await expect(stage).toHaveCount(2);
  await stage.first().click();
  await expect.poll(() => covers(page)).toBe(8);
  await expect.poll(() => all(page)).toEqual([r`P(B)=0.3\cdot0.6+0.7\cdot0.2=0.32`, expect.stringMatching(/=0\.68$/)]);
  await shot(page, "tree-first");
  await stage.first().click();
  await expect.poll(() => covers(page)).toBe(0);
  await expect.poll(async () => (await all(page)).length).toBe(6);
  expect((await all(page))[2]).toBe(r`P(A\midB)=\frac{P(A\capB)}{P(B)}=\frac{0.18}{0.32}=0.5625`);
  await shot(page, "tree-open");
  // the values are wider than the question marks, and the size that an edit starts from follows them
  const tree = (await elementsOf(page, T)).filter((e) => groupsOf(e).includes(group));
  const width = Math.max(...tree.map((e) => e.x + e.width)) - Math.min(...tree.map((e) => e.x));
  expect(tree.find((e) => e.customData?.kind === "figure")!.customData!.baseWidth).toBeCloseTo(width, 0);
  // one step back covers the stage again and takes its lines away
  await page.keyboard.press("Control+z");
  await expect.poll(() => covers(page)).toBe(8);
  expect(await all(page)).toHaveLength(2);
});

test("limits are read from a random graph, and every cell waits for a click", async ({ page }) => {
  await pick(page, "כלים", "קריאת גבולות מגרף");
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("קפיצה").uncheck();
  await panel.getByLabel("אסימפטוטה אנכית").uncheck();
  await panel.getByRole("button", { name: "2", exact: true }).click();
  await panel.getByRole("button", { name: "גרף חדש" }).click();
  await expect(panel.locator(".prob-preview svg").first()).toBeVisible();
  await shot(page, "limits-panel");
  await panel.getByRole("button", { name: "הוסף ללוח" }).click();
  // six rows for each of the two points, and the two limits at infinity
  await expect.poll(() => covers(page)).toBe(14);
  await panel.getByRole("button", { name: "סגור" }).first().click();
  // the whole of it on the screen
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift+Digit1");
  await page.waitForTimeout(600);
  await shot(page, "limits-covered");
  const cells = (await elementsOf(page, T)).filter((e) => e.customData?.cover);
  expect(cells.filter((e) => e.customData!.cover === "סליקה")).toHaveLength(2);
  const cell = cells.find((e) => e.customData!.cover === "סליקה")!;
  const button = page.getByRole("button", { name: "הצג את הערך" }).nth(cells.indexOf(cell));
  const box = (await button.boundingBox())!;
  await button.click();
  await expect.poll(() => covers(page)).toBe(13);
  expect((await elementsOf(page, T)).find((e) => e.id === cell.id)).toMatchObject({ text: "סליקה" });
  // the same graph comes back for a change
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  // its axes aren't forces
  await expect(bar(page).getByRole("button", { name: "שקול" })).toHaveCount(0);
  await bar(page).getByRole("button", { name: "ערוך ציור" }).click();
  await expect(panel.getByLabel("קפיצה")).not.toBeChecked();
  await panel.getByLabel("קפיצה").check();
  await shot(page, "limits-edit");
  await panel.getByRole("button", { name: "עדכן בלוח" }).click();
  await expect.poll(async () => (await elementsOf(page, T)).some((e) => e.customData?.cover === "קפיצה\n(מין ראשון)")).toBe(true);
});

test("rectangles inside an area of a graph, with a slider and the sum under it", async ({ page }) => {
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  const frame = page.frameLocator("iframe.graph-frame");
  const calc = frame.locator("#calc");
  await expect(calc).toContainText("y=x^{2}");
  await bar(page).getByRole("button", { name: "שטח" }).click();
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("עד").fill("2");
  await calc.click({ position: { x: 330, y: 120 } });
  await panel.getByLabel("מלבנים בתוך השטח").selectOption("קצה ימני");
  await expect(calc).toContainText("N_{s1}=6");
  const facts = frame.locator(".fact");
  await expect(facts).toHaveCount(3);
  await expect(facts.nth(0)).toHaveText(/הסכום\s*1/);
  await expect(facts.nth(1)).toHaveText(/השטח\s*\?/);
  await frame.getByRole("slider", { name: /מספר המלבנים/ }).fill("20");
  await expect(calc).toContainText("N_{s1}=20");
  // another kind keeps the number of rectangles
  await panel.getByLabel("מלבנים בתוך השטח").selectOption("סכום תחתון");
  await expect(calc).toContainText(r`\min\left(F_{s1}`);
  await expect(calc).toContainText("N_{s1}=20");
  await panel.getByRole("button", { name: "מחק" }).click();
  await expect(calc).not.toContainText("_{s1}");
  await expect(facts).toHaveCount(0);
});

test("a tree that grows to the left is reversed to the left, and a stage of three is chosen", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  const dialog = page.locator(".prob-dialog");
  await dialog.getByLabel("מספר שלבים").selectOption("3");
  const names = dialog.getByLabel(/שמות הענפים/);
  await names.nth(1).fill("A, Ā");
  const probs = dialog.locator(".stage-block .mini input");
  for (let i = 0; i < 6; i++) await probs.nth(i).fill(["0.3", "0.7", "0.4", "0.6", "0.5", "0.5"][i]);
  await dialog.getByLabel("כיוון").selectOption("rtl");
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBeGreaterThan(5);
  const right = Math.min(...(await elementsOf(page, T)).map((e) => e.x));
  await expect(bar(page).getByRole("button", { name: "הפוך: שלב 2 קודם" })).toBeVisible();
  await bar(page).getByRole("button", { name: "הפוך: C קודם" }).click();
  await expect.poll(() => covers(page)).toBe(22);
  const made = (await elementsOf(page, T)).filter((e) => e.customData?.cover);
  expect(Math.max(...made.map((e) => e.x))).toBeLessThan(right);
  await shot(page, "tree-three");
});
