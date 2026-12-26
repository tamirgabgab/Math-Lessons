import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { addPage, addParagraph, elementsOf, expect, newLesson, pick, stored, test } from "./app";

const TITLE = "שיעור בדיקה";

async function equation(page: Page, latex: string) {
  await page.keyboard.press("m");
  const code = page.locator(".eq-dock textarea").first();
  await code.fill(latex);
  await page.locator(".eq-dock .btn.primary").click();
  await expect(code).toBeHidden();
}
/** The equations of the first page as they were saved, from the top. */
const saved = async (page: Page) => (await elementsOf(page, TITLE)).filter((e) => e.customData?.kind === "math").sort((a, b) => a.y - b.y);
const latexOf = async (page: Page) => (await saved(page)).map((e) => e.customData!.latex);
const zoom = async (page: Page) => parseInt(await page.locator(".reset-zoom-button").innerText(), 10);
/** A slider that React hears. */
const slide = (page: Page, name: string, value: number) => page.getByRole("slider", { name, exact: true }).fill(String(value));

test("settings: new items follow them, and the open lesson only when asked", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await addParagraph(page, "שלום");
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(2);
  const [before] = await saved(page);

  await pick(page, "עוד פעולות", "הגדרות");
  await page.getByRole("tab", { name: "כתיבה ועטים" }).click();
  await slide(page, "גודל משוואה", 40);
  await page.keyboard.press("Escape");
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await equation(page, "x=2");
  await expect.poll(async () => (await saved(page)).map((e) => e.customData!.fontSize).sort()).toEqual([28, 40]);

  await pick(page, "עוד פעולות", "הגדרות");
  await page.getByRole("button", { name: "החל על השיעור הזה" }).click();
  await page.getByRole("dialog", { name: /החל/ }).last().getByRole("button", { name: "החל על השיעור", exact: true }).click();
  await expect.poll(async () => (await saved(page)).map((e) => e.customData!.fontSize)).toEqual([40, 40]);
  expect((await saved(page))[0].height).toBeGreaterThan(before.height * 1.3);

  // back to the default, for new items
  await page.keyboard.press("Escape");
  await pick(page, "עוד פעולות", "הגדרות");
  await page.getByRole("tab", { name: "כתיבה ועטים" }).click();
  await page.getByRole("button", { name: /החזר את "כתיבה ועטים"/ }).click();
  await expect(page.getByRole("slider", { name: "גודל משוואה", exact: true })).toHaveValue("28");
});

test("a shortcut gets other keys, and the board listens to them", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: "הגדרות" }).click();
  await page.getByRole("tab", { name: "קיצורי מקלדת" }).click();
  await page.locator(".key-row", { hasText: "פסקה עם נוסחאות" }).locator(".key-btn").click();
  await page.keyboard.press("Alt+g"); // belongs to the graph
  await expect(page.locator(".key-capture")).toContainText("גרף");
  await page.keyboard.press("Alt+y");
  await expect(page.locator(".key-row", { hasText: "פסקה עם נוסחאות" })).toContainText("Alt+Y");
  await newLesson(page);
  await page.keyboard.press("Alt+t");
  await page.waitForTimeout(300);
  await expect(page.locator(".canvas-column textarea")).toHaveCount(0);
  await page.keyboard.press("Alt+y");
  await expect(page.locator(".canvas-column textarea").last()).toBeVisible();
});

test("space in the middle of a page moves everything under the line, in one step", async ({ page }) => {
  await newLesson(page);
  for (const latex of ["a=1", "b=2", "c=3"]) await equation(page, latex);
  await expect.poll(async () => (await saved(page)).length).toBe(3);
  const before = await saved(page);
  const box = (await page.locator(".canvas-wrap").boundingBox())!;
  const between = (await page.locator(".context-bar").boundingBox())!;
  await page.keyboard.press("Alt+j");
  const tool = page.locator(".space-tool");
  await expect(tool).toBeVisible();
  // the bar is right under the last equation, so its top tells where the scene is on the screen
  const last = before[2];
  const y = between.y - 10 - (last.y + last.height) + (before[1].y + before[1].height + last.y) / 2;
  await page.mouse.move(box.x + 120, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, y + 100, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await expect(tool).toHaveCount(0);
  await expect.poll(async () => (await saved(page)).map((e, i) => Math.round(e.y - before[i].y))).toEqual([0, 0, 100]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await saved(page)).map((e, i) => Math.round(e.y - before[i].y))).toEqual([0, 0, 0]);
});

test("a frame around the answer, and back", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=2");
  await expect.poll(async () => (await saved(page)).length).toBe(1);
  const [plain] = await saved(page);
  await page.locator(".context-bar button", { hasText: "מסגרת" }).click();
  await expect.poll(async () => (await saved(page))[0].customData!.frame).toBe("box");
  const [framed] = await saved(page);
  expect(framed.width).toBeGreaterThan(plain.width);
  // the equation itself stays where it was
  expect(Math.abs(framed.x + framed.width / 2 - plain.x - plain.width / 2)).toBeLessThan(1);
  await page.keyboard.press("Alt+b");
  await expect.poll(async () => { const [e] = await saved(page); return [e.customData!.frame ?? null, Math.round(e.width - plain.width), Math.round(e.x - plain.x)]; }).toEqual([null, 0, 0]);
  // the next line starts under the equation, and not under the frame
  await page.keyboard.press("Alt+b");
  await equation(page, "x=3");
  await expect.poll(async () => (await saved(page)).map((e) => Math.round(e.x - plain.x))).toEqual([Math.round(framed.x - plain.x), 0]);
});

test("one item fills the board, and Escape brings the same view back", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=2");
  const was = await zoom(page);
  await page.keyboard.press("Alt+z");
  await expect.poll(() => zoom(page)).toBeGreaterThan(was * 1.5);
  await expect(page.locator(".close-up")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => zoom(page)).toBe(was);
  await expect(page.locator(".close-up")).toHaveCount(0);
});

test("each page has its own background, and a new one is like the page before it", async ({ page }) => {
  await newLesson(page);
  await pick(page, "רקע העמוד", "שורות");
  await expect(page.locator(".page-backdrop")).toBeVisible();
  await addPage(page);
  await expect(page.locator(".page-backdrop")).toBeVisible();
  await pick(page, "רקע העמוד", "משבצות");
  await expect(page.locator(".page-backdrop")).toHaveCount(0);
  await expect.poll(async () => ((await stored(page, TITLE))?.pages as { background?: string }[]).map((p) => p.background ?? "squares")).toEqual(["lines", "squares"]);
});

test("another letter in the whole page, with a warning when it's already there", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x+t=1");
  await addParagraph(page, "נתון $x^2$ וגם x");
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await page.keyboard.press("Alt+x");
  const dialog = page.locator(".letter-dialog");
  await dialog.locator(".letter-list button").first().click();
  await dialog.locator("input").fill("t");
  await expect(dialog.locator(".letter-warning")).toBeVisible();
  await dialog.locator("input").fill("u");
  await expect(dialog.locator(".letter-warning")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect.poll(() => latexOf(page)).toEqual(["u+t=1"]);
  await expect.poll(async () => (await elementsOf(page, TITLE)).find((e) => e.customData?.kind === "para")?.customData?.source).toBe("נתון $u^{2}$ וגם x");
  await page.keyboard.press("Control+z");
  await expect.poll(() => latexOf(page)).toEqual(["x+t=1"]);
});

test("the search window does things: in a lesson and on the home screen", async ({ page }) => {
  await newLesson(page);
  const search = async (text: string) => {
    await page.keyboard.press("Control+k");
    const field = page.getByRole("dialog").locator("input").first();
    await field.fill(text);
    await expect(page.getByRole("dialog")).toContainText("פעולות");
    await page.waitForTimeout(250);
    await field.press("Enter");
    await expect(field).toHaveCount(0);
  };
  await search("עמוד חדש");
  await expect.poll(async () => (await stored(page, TITLE))?.pages.length).toBe(2);
  await addParagraph(page, "שלום");
  const download = page.waitForEvent("download");
  await search("הורד PDF");
  expect((await readFile(await (await download).path())).subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "חזרה" }).click();
  await page.locator("h1").waitFor();
  await search("קיצורי מקלדת");
  await expect(page.locator(".key-search")).toBeVisible();
});
