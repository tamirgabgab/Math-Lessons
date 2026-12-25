import { addParagraph, elementsOf, expect, newLesson, pick, test } from "./app";

const TITLE = "שיעור בדיקה";

test("the home screen shows before the code of the board is loaded", async ({ page }) => {
  await page.route(/assets\/BoardScreen-/, () => {}); // never answered
  await page.goto("/");
  await expect(page.getByRole("button", { name: "שיעור חדש" }).first()).toBeVisible();
});

test("after one visit everything works without the internet", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const { active, installing, waiting } = await navigator.serviceWorker.ready;
    const worker = active ?? waiting ?? installing;
    if (worker?.state !== "activated") await new Promise<void>((ok) => worker?.addEventListener("statechange", () => worker.state === "activated" && ok()));
  });
  await context.setOffline(true);
  await newLesson(page);
  await addParagraph(page, "בלי רשת: $\\frac{1}{2}$");
  await pick(page, "כלים", "דירוג מטריצות");
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף את המטריצה" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד PDF" }).click();
  expect(await (await download).failure()).toBeNull();
});

test("a tab from before an update of the site loads itself again, once", async ({ page }) => {
  let loads = 0;
  page.on("load", () => loads++);
  await page.addInitScript(() => delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker);
  await page.route(/assets\/StudentPage-/, (r) => r.fulfill({ status: 404 }));
  await page.goto("/#/student/none");
  await expect.poll(() => loads).toBe(2);
  await expect(page.getByRole("button", { name: "נסה שוב" })).toBeVisible();
  expect(loads).toBe(2);
});
