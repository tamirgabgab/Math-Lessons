import type { Page } from "@playwright/test";
import { addPage, addParagraph, expect, newLesson, stored, test } from "./app";

const TITLE = "שיעור בדיקה";

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill(latex);
  await code.press("Enter");
  await expect(code).toBeHidden();
}
async function physics(page: Page) {
  await page.locator('button[title="פרופיל השיעור"]').click();
  await page.locator(".dropdown button", { hasText: "מכניקה" }).first().click();
}
const saved = async (page: Page) => (await stored(page, TITLE))!.pages as { id: string; name?: string; background?: string; elements: { isDeleted: boolean; customData?: { latex?: string; goto?: { page: string; item?: string } } }[] }[];
const latexIn = async (page: Page) => (await saved(page)).map((p) => p.elements.filter((e) => !e.isDeleted).map((e) => e.customData?.latex).join());

test("a link from an equation to an item in another page, and back", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await equation(page, "x=2");
  await addPage(page);
  await equation(page, "y=3");
  await page.locator(".context-bar").getByRole("button", { name: "קישור" }).click();
  const dialog = page.locator(".link-dialog");
  await dialog.getByRole("button", { name: "עמוד 1", exact: true }).click();
  const items = dialog.locator(".link-target button");
  await expect(items).toHaveCount(2);
  await items.last().click();
  await expect(dialog).toBeHidden();

  const mark = page.getByRole("button", { name: "קישור: עמוד 1" });
  await mark.click();
  await expect(page.locator(".goto-flash")).toBeVisible();
  await expect(mark).toBeHidden();
  const back = page.getByRole("button", { name: "חזור לעמוד 2" });
  await back.click();
  await expect(mark).toBeVisible();
  await expect(back).toBeHidden();

  // the link belongs to the page and not to its number, and editing the equation keeps it
  await page.locator(".page-thumb").first().click();
  await expect(mark).toBeHidden();
  await page.getByRole("button", { name: "הזז את העמוד למטה" }).click();
  await page.locator(".page-thumb").first().click();
  await expect(page.getByRole("button", { name: "קישור: עמוד 2" })).toBeVisible();
  // and it can be taken away
  await page.keyboard.press("Control+a");
  await page.locator(".context-bar").getByRole("button", { name: "ערוך קישור" }).click();
  await dialog.getByRole("button", { name: "הסר את הקישור" }).click();
  await expect(page.locator(".goto-mark")).toHaveCount(0);
  await expect.poll(async () => (await saved(page))[0].elements.map((e) => e.customData?.goto)).toEqual([undefined]);
});

test("a page that is written in a paragraph is a link", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await addPage(page);
  await addParagraph(page, "ראינו בעמוד 1, ובעמוד 7 בספר");
  await expect(page.locator(".ref-link")).toHaveCount(1);
  await page.getByRole("button", { name: "עמוד 1", exact: true }).and(page.locator(".ref-link")).click();
  await expect(page.locator(".page-thumb.active")).toHaveAttribute("title", "עמוד 1");
  await page.getByRole("button", { name: "חזור לעמוד 2" }).click();
  await expect(page.locator(".page-thumb.active")).toHaveAttribute("title", "עמוד 2");
});

test("all the pages: order, name, copies, background and delete", async ({ page }) => {
  await newLesson(page);
  await equation(page, "a=1");
  await addPage(page);
  await equation(page, "b=2");
  await addPage(page);
  await equation(page, "c=3");
  await page.keyboard.press("Alt+0");
  const all = page.locator(".overview");
  const cards = all.locator(".overview-page");
  await expect(cards).toHaveCount(3);

  // the last page goes before the first
  await cards.nth(2).locator(".overview-picture").dragTo(cards.nth(0).locator(".overview-picture"), { targetPosition: { x: 200, y: 40 } });
  await expect.poll(() => latexIn(page)).toEqual(["c=3", "a=1", "b=2"]);

  const name = all.getByRole("textbox", { name: "שם לעמוד 2" });
  await name.fill("שאלה 3, סעיף ב");
  await name.press("Enter");
  await expect.poll(async () => (await saved(page)).map((p) => p.name)).toEqual([undefined, "שאלה 3, סעיף ב", undefined]);

  await all.getByRole("checkbox", { name: "סמן את עמוד 2" }).click();
  await all.getByRole("checkbox", { name: "סמן את עמוד 3" }).click({ modifiers: ["Shift"] });
  await expect(all.getByRole("status")).toHaveText("2 עמודים מסומנים");
  await all.getByRole("button", { name: "רקע לעמודים המסומנים" }).click();
  await page.locator(".dropdown button", { hasText: "שורות" }).click();
  await expect.poll(async () => (await saved(page)).map((p) => p.background)).toEqual([undefined, "lines", "lines"]);

  await all.getByRole("button", { name: "שכפל" }).click();
  await expect.poll(() => latexIn(page)).toEqual(["c=3", "a=1", "b=2", "a=1", "b=2"]);
  // the copies are chosen now
  await all.getByRole("button", { name: "מחק" }).click();
  await expect.poll(() => latexIn(page)).toEqual(["c=3", "a=1", "b=2"]);
  await page.locator(".toast").getByRole("button", { name: "בטל" }).click();
  await expect.poll(() => latexIn(page)).toEqual(["c=3", "a=1", "b=2", "a=1", "b=2"]);

  // a click opens the page, and its name is in the list
  await all.getByRole("button", { name: "פתח את עמוד 2: שאלה 3, סעיף ב" }).click();
  await expect(all).toBeHidden();
  await expect(page.locator(".page-thumb.active")).toHaveAttribute("title", "עמוד 2: שאלה 3, סעיף ב");
});

test("a card says where its formula comes from, and what a letter is", async ({ page }) => {
  await newLesson(page);
  await physics(page);
  const chip = page.locator(".lib-card button", { hasText: "מאיפה זה בא" }).first();
  await chip.click();
  const origin = page.locator(".origin");
  await expect(origin.locator(".origin-line")).toHaveCount(0);
  await origin.getByRole("button", { name: /השורה הראשונה/ }).click();
  await expect(origin.locator(".origin-line")).toHaveCount(1);
  await page.locator(".lib-card", { has: origin }).locator("[data-letter]").first().hover();
  await expect(page.locator(".letter-tip")).toBeVisible();
  await origin.getByRole("button", { name: "הכול ללוח" }).click();
  await expect.poll(async () => JSON.stringify(await saved(page))).toContain("מאיפה זה בא");
});

test("the units of an equation on the board", async ({ page }) => {
  await newLesson(page);
  await physics(page);
  await equation(page, String.raw`T=2\pi\sqrt{\frac{k}{m}}`);
  await page.locator(".context-bar").getByRole("button", { name: "בדוק יחידות" }).click();
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: /האם היחידות מתאימות/ }).click();
  await expect(panel.locator(".unit-verdict")).toHaveClass(/wrong/);
});
