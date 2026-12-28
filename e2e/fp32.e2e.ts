import { expect, newLesson, pick, test } from "./app";

test("points are added, dragged and deleted on the regression simulation, and the line can be guessed", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name: "ישר הרגרסיה ונקודה חריגה" }).first().click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const svg = page.locator(".sim-picture").first();
  const points = svg.getByRole("button", { name: /^נקודה/ });
  await expect(points).toHaveCount(8);
  const box = (await svg.boundingBox())!;
  const at = (x: number, y: number) => [box.x + (x / 640) * box.width, box.y + (y / 380) * box.height] as const;

  await page.mouse.click(...at(330, 300));
  await expect(points).toHaveCount(9);
  const value = page.locator(".sim-fact", { hasText: "ישר הרגרסיה" }).locator("bdi");
  await expect(value).toHaveText("?");
  await value.click();
  const before = await value.textContent();
  const last = (await points.last().boundingBox())!;
  await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2);
  await page.mouse.down();
  await page.mouse.move(...at(330, 60), { steps: 5 });
  await page.mouse.up();
  await expect(value).not.toHaveText(before!);
  await expect(points).toHaveCount(9);

  await page.getByRole("button", { name: "מחק נקודות" }).click();
  await points.last().click();
  await expect(points).toHaveCount(8);

  await page.getByLabel("נחש את הישר").check();
  await expect(svg.getByRole("button", { name: /הישר שלך/ })).toHaveCount(2);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/regression.png` });
  await expect(page.locator(".sim-fact", { hasText: "סכום הריבועים של הישר שלך" })).toBeVisible();
});

test("the two other new simulations work on the board", async ({ page }) => {
  await newLesson(page);
  for (const [name, handle] of [["משולש אחד, שניים או אף אחד", /הצלע a/], ["אותו וקטור בשני בסיסים", /הקצה של v/]] as const) {
    await pick(page, "כלים", "הדמיות");
    await page.locator(".tool-panel").getByRole("button", { name }).first().click();
    await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
    const sim = page.locator(".sim-body").last();
    await sim.getByRole("button", { name: "חשוף הכול" }).click();
    const before = await sim.locator(".sim-facts").textContent();
    await sim.getByRole("button", { name: handle }).focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
    await expect(sim.locator(".sim-facts")).not.toHaveText(before!);
  }
});
