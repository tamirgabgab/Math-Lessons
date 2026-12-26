import { boardReady, elementsOf, expect, pick, test } from "./app";

const TITLE = "שיעור דוגמה: חקירת פונקציה רציונלית";

test("a demo lesson: opens ready, stays out of the lists, starts over, and can be kept as a template", async ({ page }) => {
  await page.goto("/");
  const open = async () => {
    await page.getByRole("button", { name: "שיעורי דוגמה" }).click();
    await expect(page.locator(".demo-open")).toHaveCount(9);
  };
  await open();
  await page.locator(".demo-open").first().click();
  await boardReady(page);
  await expect(page.locator(".page-thumb")).toHaveCount(3);
  await expect(page.locator(".template-badge")).toHaveText("דוגמה");
  await expect(page.frameLocator("iframe").first().locator("body")).toContainText("frac");
  // the content is on the screen, and not only in the database
  const box = (await page.locator(".excalidraw__embeddable-container").first().boundingBox())!;
  expect(box.x).toBeGreaterThan(0);
  const first = await elementsOf(page, TITLE);
  expect(first.map((e) => e.customData?.kind)).toEqual(expect.arrayContaining(["para", "math", "ggb"]));

  await pick(page, "עוד פעולות", "שמור כתבנית");
  await page.locator(".modal .btn.primary").click();
  await expect(page.getByText(/התבנית .* נשמרה/)).toBeVisible();
  await page.goto("/#/");
  await expect(page.getByRole("tab", { name: /שיעורים/ })).toContainText("0");
  await expect(page.getByRole("tab", { name: /תבניות/ })).toContainText("1");

  await open();
  await page.getByRole("button", { name: "התחל מחדש" }).click();
  await page.locator(".modal .btn.danger, .modal .danger").last().click();
  await boardReady(page);
  await expect(page.locator(".page-thumb")).toHaveCount(3);
});
