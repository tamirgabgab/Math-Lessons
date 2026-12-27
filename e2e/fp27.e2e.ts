import { elementsOf, equation, expect, itemAction, lines, newLesson, pick, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const flat = (s: string) => s.replace(/\\left|\\right|\\,|\\ |\s/g, "");
/** The equations of the page, without spaces. */
const all = async (page: Page) => (await lines(page)).filter((l) => l !== "undefined").map(flat);
const bar = (page: Page) => page.locator(".context-bar");

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("integration by parts: u is typed, and the rest is completed", async ({ page }) => {
  const I = r`\int xe^x\,dx`;
  await equation(page, I);
  await itemAction(page, "בחלקים");
  const form = page.getByRole("form", { name: "אינטגרציה בחלקים" });
  await expect(form.getByRole("button", { name: "u=x", exact: true })).toBeVisible();
  await form.getByRole("textbox").fill("x");
  await shot(page, "parts-bar");
  await form.getByRole("textbox").press("Enter");
  await expect.poll(async () => (await all(page)).length).toBe(3);
  const [, given, next] = await all(page);
  expect(given).toMatch(/^u=x,\\quadv'=e\^\{?x\}?,\\quadu'=1,\\quadv=e\^\{?x\}?$/);
  expect(next).toContain(r`-\int`);
  await page.keyboard.press("Escape");
  await shot(page, "parts");
  await page.keyboard.press("Control+z");
  await expect.poll(() => all(page)).toEqual([flat(I)]);
});

test("L'Hôpital writes the next line, and says why when it doesn't fit", async ({ page }) => {
  await equation(page, r`\lim_{x\to 0}\frac{\sin x}{x}`);
  await itemAction(page, "לופיטל");
  await expect.poll(async () => (await all(page)).length).toBe(2);
  expect((await all(page))[1]).toContain(r`\frac{\cosx}{1}`);
  await shot(page, "hopital");
  await page.keyboard.press("Escape");
  await equation(page, r`\lim_{x\to 1}\frac{x+1}{x}`);
  await itemAction(page, "לופיטל");
  await expect(page.locator(".toast")).toBeVisible();
  await shot(page, "hopital-not");
  await expect.poll(async () => (await all(page)).length).toBe(3);
});

test("cells of a two-way table of counts, and a condition", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  const dialog = page.locator(".prob-dialog");
  await dialog.getByRole("tab", { name: "טבלה דו-ממדית" }).click();
  const cells = dialog.locator(".table-editor td input");
  for (const [i, v] of ["12", "8", "10", "20"].entries()) await cells.nth(i).fill(v);
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  await bar(page).getByRole("button", { name: "חישוב מהתאים" }).click();
  const tool = page.getByRole("toolbar", { name: "חישוב מהתאים" });
  const cell = (id: string) => page.locator(`.cell-pick[data-pick="${id}"]`);
  await cell("0,").click();
  await tool.getByRole("button", { name: "בתנאי" }).click();
  await cell("0,0").click();
  await shot(page, "cells");
  await tool.getByRole("button", { name: "כתוב מתחת לטבלה" }).click();
  await expect(tool).toHaveCount(0);
  await expect.poll(() => all(page)).toEqual([expect.stringMatching(/^P\(B\\midA\)=.*\\frac\{12\}\{20\}=\\frac\{3\}\{5\}$/)]);
  await page.keyboard.press("Escape");
  await shot(page, "cells-written");
  await page.keyboard.press("Control+z");
  await expect.poll(() => all(page)).toEqual([]);
});

test("the body of an area on a graph: its integral, the way and the drawing", async ({ page }) => {
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  const calc = page.frameLocator("iframe.graph-frame").locator("#calc");
  await expect(calc).toContainText("y=x^{2}");
  await bar(page).getByRole("button", { name: "שטח" }).click();
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("עד").fill("2");
  await calc.click({ position: { x: 330, y: 120 } });
  const turn = panel.getByRole("group", { name: "סיבוב סביב ציר x" });
  await turn.getByRole("button", { name: "נפח ללוח" }).click();
  await expect.poll(async () => (await all(page)).filter((l) => l.startsWith("V="))).toEqual([r`V=\pi\int_{0}^{2}(x^{2})^{2}dx`]);
  await turn.getByRole("button", { name: "נפח עם הדרך" }).click();
  await expect.poll(async () => (await all(page)).some((l) => l.endsWith(r`\frac{32\pi}{5}`))).toBe(true);
  await shot(page, "volume");
  await turn.getByRole("button", { name: "צייר את הגוף" }).click();
  await expect.poll(async () => (await elementsOf(page, T)).some((e) => e.customData?.tool === "revolve")).toBe(true);
  await shot(page, "body");
});

test("a drawing on empty axes becomes exact, and its equation is covered until a click", async ({ page }) => {
  await pick(page, "כלים", "צירים");
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף צירים" }).click();
  await page.locator(".tool-panel").getByRole("button", { name: "סגור" }).first().click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  // 12 × 10 units inside a margin of 26 of the 600
  const draw = async (f: (t: number) => [number, number]) => {
    const axes = await screenBox(page, (await elementsOf(page, T)).find((e) => e.customData?.kind === "axes")!);
    const at = (x: number, y: number): [number, number] => [axes.x + 26 + ((x + 6) * 548) / 12, axes.y + 26 + ((5 - y) * 548) / 12];
    await page.keyboard.press("p");
    await page.mouse.move(...at(...f(0)));
    await page.mouse.down();
    for (let i = 1; i <= 40; i++) { const [x, y] = at(...f(i / 40)); await page.mouse.move(x + 2 * Math.sin(i), y + 2 * Math.cos(i * 1.3)); }
    await page.mouse.up();
    await page.keyboard.press("v");
    await page.mouse.click(...at(...f(0.62)));
  };
  await draw((t) => [-1.9 + 3.9 * t, (-1.9 + 3.9 * t) ** 2 - 2.05]);
  await shot(page, "axes-drawn");
  await bar(page).getByRole("button", { name: "משוואה מהציור" }).click();
  const cover = page.getByRole("button", { name: "הצג את המשוואה" });
  await expect(cover).toBeVisible();
  await expect.poll(() => all(page)).toContain("y=x^{2}-2");
  await shot(page, "axes-covered");
  expect((await elementsOf(page, T)).filter((e) => e.type === "freedraw")).toHaveLength(0);
  // the covered answer can't be selected: only the curve is, and so its button is there
  await page.keyboard.press("Control+a");
  await expect(bar(page).getByRole("button", { name: "משוואה מהציור" })).toBeVisible();
  await page.keyboard.press("Escape");
  await cover.click();
  await expect(cover).toHaveCount(0);
  await expect.poll(async () => (await elementsOf(page, T)).find((e) => e.customData?.kind === "math")?.locked).toBe(false);
  await shot(page, "axes-equation");
  await page.waitForTimeout(1500); // the place of the page is saved too
  await draw((t) => [-4.9 + 3 * Math.cos(6.28 * t) * 0.34 + 1, 2.9 + Math.sin(6.28 * t)]);
  await shot(page, "axes-ring");
  await bar(page).getByRole("button", { name: "משוואה מהציור" }).click();
  await expect.poll(async () => (await all(page)).filter((l) => l.includes("="))).toHaveLength(2);
  expect((await all(page)).some((l) => l === "(x+4)^{2}+(y-3)^{2}=1")).toBe(true);
  await shot(page, "axes-two");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await elementsOf(page, T)).filter((e) => e.type === "freedraw").length).toBe(1);
  await expect.poll(async () => (await all(page)).filter((l) => l.includes("="))).toEqual(["y=x^{2}-2"]);
});

test("three graphs of one motion: a click uncovers one, and dragging changes the others", async ({ page }) => {
  await pick(page, "כלים", "הדמיות");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "ממקום למהירות ולתאוצה" }).first().click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const svg = page.locator(".sim-picture").first();
  await expect(svg).toContainText("לחיצה מציגה את גרף המקום");
  await expect(svg.getByRole("button")).toHaveCount(4);
  await svg.getByText("לחיצה מציגה את גרף המקום").click();
  await expect(svg.getByRole("button")).toHaveCount(8);
  await svg.getByText("לחיצה מציגה את גרף התאוצה").click();
  await expect(svg.getByRole("button")).toHaveCount(11);
  const points = page.getByLabel("נקודות של v");
  await expect(points).toHaveValue("0,0; 2,4; 6,4; 8,0");
  const box = (await svg.getByRole("button", { name: /נקודה 2 בגרף המהירות/ }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 14, { steps: 5 });
  await page.mouse.up();
  await expect(points).not.toHaveValue("0,0; 2,4; 6,4; 8,0");
  await shot(page, "motion");
  await points.fill("0,2; 4,2");
  await expect(svg.getByRole("button")).toHaveCount(5);
  await page.getByLabel("שיפוע ושטח").check();
  await points.fill("0,6; 6,-6; 9,-6");
  await page.locator(".sim-body input[type=range]").first().fill("0.8");
  await shot(page, "motion-area");
});
