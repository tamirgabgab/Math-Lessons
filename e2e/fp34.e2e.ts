import { expect, newLesson, pick, test } from "./app";

test("the cone and the river work on the board", async ({ page }) => {
  await newLesson(page);
  for (const [name, handle] of [["חתכי חרוט", /הקצה של המישור/], ["סירה בנהר", /החרטום/]] as const) {
    await pick(page, "כלים", "הדמיות");
    await page.locator(".tool-panel").getByRole("button", { name }).first().click();
    await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
    const sim = page.locator(".sim-body").last();
    await sim.getByRole("button", { name: "חשוף הכול" }).click();
    const before = await sim.locator(".sim-facts").textContent();
    await sim.getByRole("button", { name: handle }).focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
    await expect(sim.locator(".sim-facts")).not.toHaveText(before!);
  }
});

test("the orthogonal complement is solved in steps, for vectors and for polynomials", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הטלה ומשלים מאונך");
  const panel = page.locator(".tool-panel");
  await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toBeVisible();
  await expect(panel.getByText("מטריצת ההטלה")).toBeVisible();
  await panel.getByRole("button", { name: "משוואות", exact: true }).click();
  await panel.getByLabel("המשוואות של U").fill("x+y=1");
  await expect(panel.getByText(/האיבר החופשי/)).toBeVisible();
  await panel.getByRole("button", { name: "פולינומים" }).click();
  await panel.getByLabel("מעלה עד").fill("3");
  await expect(panel.getByRole("heading", { name: "הפתרון בצעדים" })).toBeVisible();
  await expect(panel.getByText("מטריצת ההטלה")).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/complement.png` });
  await panel.getByRole("button", { name: "הוסף את הנתונים ללוח" }).click();
  await expect(page.locator(".thumb, .page-thumb").first()).toBeVisible();
});

test("conditioning: a random sum, two stages and the first step", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "מעבדה דו-ממדית");
  const panel = page.locator(".tool-panel");
  await expect(panel.getByText("פירוק השונות של Y")).toBeVisible();
  await panel.getByLabel("מה נתון").selectOption("sum");
  await expect(panel.getByText("השונות של הסכום")).toBeVisible();
  await panel.getByLabel("מה נתון").selectOption("stages");
  await panel.getByLabel("השלב הראשון, X").selectOption("normal");
  await expect(panel.getByText(/הערכים של X הם מספרים שלמים/)).toBeVisible();
  await panel.getByLabel("השלב השני, Y כשידוע X").selectOption("normal");
  await expect(panel.getByText("השונות של Y")).toBeVisible();
  await panel.getByLabel("מה נתון").selectOption("first");
  await panel.getByRole("button", { name: "101", exact: true }).click();
  await expect(panel.getByText("תוחלת מספר הניסיונות")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/first-step.png` });
  await panel.getByRole("button", { name: "אפשרויות שמחזירות להתחלה" }).click();
  await panel.getByLabel("הסתברות 1").fill("1/2");
  await expect(panel.getByText(/סכום ההסתברויות הוא 7\/6/)).toBeVisible();
});
