import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { addParagraph, elementsOf, expect, newLesson, pick, test } from "./app";

const TITLE = "שיעור בדיקה";

async function pdf(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד PDF" }).click();
  const file = await (await download).path();
  if (process.env.KEEP_PDF) await (await download).saveAs(`${process.env.KEEP_PDF}/${test.info().title.replace(/\W+/g, "-")}.pdf`);
  const text = await readFile(file, "latin1");
  return { sheets: text.match(/\/Type\s*\/Page\b/g)?.length ?? 0, wide: /\/MediaBox \[0 0 841\.\d+ 595\.\d+\]/.test(text) };
}

test("a short lesson is one sheet", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "נתונה המשוואה $x^2=4$");
  expect((await pdf(page)).sheets).toBe(1);
});

test("a long page is divided into upright sheets", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "דירוג מטריצות");
  const button = (name: string) => page.locator(".tool-panel").getByRole("button", { name, exact: true });
  for (let i = 0; i < 4; i++) {
    await button("אינסוף פתרונות").click();
    await button("הוסף הכול").click();
    await expect.poll(async () => (await elementsOf(page, TITLE)).length, { timeout: 10_000 }).toBeGreaterThanOrEqual(5 * (i + 1));
    await button("פתרון יחיד").click();
  }
  const { sheets, wide } = await pdf(page);
  expect(sheets).toBeGreaterThan(1);
  expect(sheets).toBeLessThan(5);
  expect(wide).toBe(false);
});

test("an empty lesson says there is nothing to export", async ({ page }) => {
  await newLesson(page);
  await page.getByRole("button", { name: "הורד PDF" }).click();
  await expect(page.locator(".toast.error")).toContainText("ריק");
});
