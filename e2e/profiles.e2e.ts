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

test("exercises: by topic and level, a step, the solution, and to the board", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".library-panel");
  await panel.getByRole("button", { name: "תרגילים", exact: true }).first().click();
  const cards = panel.locator(".exercise-card");
  await expect(cards.first()).toBeVisible();
  await panel.getByLabel("נושא התרגילים").selectOption({ label: "אינדוקציה" });
  await panel.getByLabel("רמת התרגילים").getByRole("button", { name: "קשה" }).click();
  await expect(cards.filter({ hasText: "קשה" })).toHaveCount(await cards.count());
  const card = cards.first();
  await expect(card).not.toContainText("מסקנה");
  await card.getByRole("button", { name: "צעד" }).click();
  await expect(card).toContainText("בסיס");
  await expect(card).not.toContainText("מסקנה");
  await card.getByRole("button", { name: "פתרון", exact: true }).click();
  await expect(card).toContainText("מסקנה");
  await card.getByRole("button", { name: "הוסף ללוח" }).click();
  await card.getByRole("button", { name: "הוסף את הפתרון ללוח" }).click();
  const paragraphs = async () => (await elementsOf(page, TITLE)).filter((e) => e.customData?.kind === "para").length;
  await expect.poll(paragraphs).toBe(2);

  // 4 units has no induction, and the search finds an exercise by what is written in it
  await useProfile(page, "בגרות 4 יחידות");
  await panel.getByPlaceholder(/חיפוש/).fill("תרגיל אינדוקציה");
  await expect(cards).toHaveCount(0);
  await panel.getByPlaceholder(/חיפוש/).fill("תרגיל רגרסיה קל");
  await expect(cards.first()).toContainText("קל");
});

test("physics: mechanics and circuits, from the question to the board", async ({ page }) => {
  await newLesson(page);
  const tool = page.locator(".tool-panel");
  const count = async () => (await elementsOf(page, TITLE)).length;
  for (const [profile, name, ask] of [["מכניקה", "מכניקה בצעדים", null], ["חשמל ומגנטיות", "מעגלי חשמל בצעדים", "נגדים בטור ובמקביל"]] as const) {
    await useProfile(page, profile);
    await page.locator('button[title*="כלים"]').first().click();
    await page.locator(".dropdown button", { hasText: name }).first().click();
    if (ask) await expect(tool).toContainText(ask);
    const before = await count();
    await tool.getByRole("button", { name: "הוסף את השאלה" }).click();
    await tool.getByRole("button", { name: "הוסף הכול" }).click();
    await expect.poll(count).toBeGreaterThan(before + 2);
    await tool.getByRole("button", { name: "סגור" }).click();
  }
});

test("the font of the text is chosen in the settings, and is written inside the picture", async ({ page }) => {
  // the pictures of paragraphs on the board
  const fonts = () => page.evaluate(() => new Promise<string[]>((done) => {
    const open = indexedDB.open("math-lessons");
    open.onsuccess = () => {
      const all = open.result.transaction("contents").objectStore("contents").getAll();
      all.onsuccess = () => {
        open.result.close();
        const urls = all.result.flatMap((c: { files: Record<string, { dataURL: string }> }) => Object.values(c.files ?? {}).map((f) => f.dataURL));
        done(urls.map((u: string) => atob(u.slice(u.indexOf(",") + 1))).map((svg: string) => (svg.includes('font-family:"ML David"') ? "david" : svg.includes('font-family:"ML Paper"') ? "paper" : "none")));
      };
    };
  }));
  await page.goto("./");
  await page.getByRole("button", { name: "הגדרות" }).or(page.getByRole("button", { name: "עוד פעולות" })).first().click();
  const direct = page.locator(".settings-dialog");
  if (!(await direct.isVisible())) await page.locator(".dropdown button", { hasText: "הגדרות" }).click();
  await direct.getByRole("radio", { name: /דוד/ }).click();
  await expect(direct.getByRole("radio", { name: /דוד/ })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await newLesson(page);
  await useProfile(page, "חשמל ומגנטיות");
  await page.locator('button[title*="כלים"]').first().click();
  await page.locator(".dropdown button", { hasText: "מעגלי חשמל בצעדים" }).first().click();
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף את השאלה" }).click();
  await expect.poll(fonts).toContain("david");
  expect(await fonts()).not.toContain("paper");
});
