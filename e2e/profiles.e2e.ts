import type { Page } from "@playwright/test";
import { elementsOf, expect, newLesson, test } from "./app";

const TITLE = "שיעור בדיקה";
async function useProfile(page: Page, name: string) {
  await page.locator(`button[title="פרופיל השיעור"]`).click();
  await page.locator(".dropdown button", { hasText: name }).first().click();
}

test("4 units: search and the tools stay inside the profile", async ({ page }) => {
  await newLesson(page);
  await useProfile(page, "בגרות 4 יחידות");
  const panel = page.locator(".library-panel");
  const search = panel.getByPlaceholder(/חיפוש/);
  await search.fill("משפט הקוסינוסים");
  await panel.getByRole("button", { name: "חפש בכל הפרופילים" }).click();
  await expect(panel).toContainText("משפט הקוסינוסים");
  await search.fill("סטיית תקן");
  await expect(panel).toContainText("סטיית תקן לפי טבלת שכיחויות");

  await page.locator('button[title*="כלים"]').first().click();
  await expect(page.locator(".dropdown")).toContainText("סטטיסטיקה לבגרות");
  await expect(page.locator(".dropdown")).not.toContainText("מרוכבים");
  await page.locator(".dropdown button", { hasText: "סטטיסטיקה לבגרות" }).first().click();
  const tool = page.locator(".tool-panel");
  await tool.getByRole("button", { name: "התפלגות נורמלית" }).click();
  await tool.getByRole("button", { name: "הוסף את הפעמון" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(3);
});
