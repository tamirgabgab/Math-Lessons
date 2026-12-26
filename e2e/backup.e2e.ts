import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { addParagraph, elementsOf, expect, newLesson, pick, test } from "./app";

const TITLE = "שיעור בדיקה";

async function backup(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד גיבוי" }).click();
  return readFile(await (await download).path(), "utf8");
}
const choose = (page: Page, text: string) =>
  page.locator('.settings-dialog input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
const openBackup = async (page: Page) => {
  await pick(page, "עוד פעולות", "הגדרות");
  await page.getByRole("tab", { name: "שמירה וגיבוי" }).click();
};
const dialog = (page: Page) => page.getByRole("dialog", { name: "שחזור מגיבוי" });

test("restoring inside a lesson asks first, and replaces the open lesson only when told to", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "לפני הגיבוי");
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(1);
  await openBackup(page);
  const text = await backup(page);
  await page.keyboard.press("Escape");
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await addParagraph(page, "אחרי הגיבוי");
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(2);

  await openBackup(page);
  await choose(page, text);
  await expect(dialog(page)).toContainText("יישארו כמו שהם 1");
  await expect(dialog(page).getByRole("button", { name: "שחזר" })).toBeDisabled();

  await dialog(page).getByRole("checkbox").check();
  await dialog(page).getByRole("button", { name: "שחזר והחלף 1" }).click();
  await expect(page.locator(".settings-dialog")).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("שוחזר שיעור אחד");
  // the lesson on the screen must not write itself over the restored one
  await page.waitForTimeout(2500);
  expect((await elementsOf(page, TITLE)).map((e) => e.customData?.source)).toEqual(["לפני הגיבוי"]);
});

test("a file that isn't a backup changes nothing", async ({ page }) => {
  await newLesson(page);
  await openBackup(page);
  await choose(page, "not a backup");
  await expect(page.locator(".toast.error")).toContainText("אי אפשר לשחזר");
  await expect(dialog(page)).toHaveCount(0);
});
