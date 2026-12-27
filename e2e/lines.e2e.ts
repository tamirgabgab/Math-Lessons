import { addParagraph, elementsOf, expect, newLesson, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** The lines of the page from the top: the LaTeX of an equation, or the text of a paragraph. */
const lines = async (page: Page) => (await elementsOf(page, T)).sort((a, b) => a.y - b.y).map((e) => String(e.customData?.latex ?? e.customData?.source));
const tops = async (page: Page) => Object.fromEntries((await elementsOf(page, T)).map((e) => [String(e.customData?.latex ?? e.customData?.source), Math.round(e.y)]));

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill(latex);
  await page.keyboard.press("Enter");
  await expect.poll(() => lines(page)).toContain(latex);
}
async function select(page: Page, latex: string) {
  const b = await screenBox(page, (await elementsOf(page, T)).find((e) => e.customData?.latex === latex)!);
  await page.mouse.click(b.x + b.width * 0.2, b.y + b.height / 2);
}
const onPart = (page: Page, path: string) => page.locator(`.parts-copy [id="p0_${path}"]`).first();
async function clickPart(page: Page, path: string) {
  const b = (await onPart(page, path).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const items = (page: Page) => page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("one part of an equation is changed, and the next line is under it", async ({ page }) => {
  await equation(page, "2(x+3)-5=7");
  await items(page).getByRole("button", { name: "פעולה על חלק" }).click();
  const bar = page.getByRole("form", { name: "פעולה על חלק" });
  await expect(bar.getByRole("button", { name: "פשט ופתח סוגריים" })).toBeDisabled();
  await clickPart(page, "0"); // the 2: with what it multiplies
  await expect(page.locator(".part-marked")).toHaveCount(1);
  await shot(page, "part");
  await bar.getByRole("button", { name: "פשט ופתח סוגריים" }).click();
  await expect.poll(() => lines(page)).toEqual(["2(x+3)-5=7", "2x+6-5=7"]);

  // the bar went on to the new line. A drag takes several terms
  const [a, b] = [(await onPart(page, "3").boundingBox())!, (await onPart(page, "5").boundingBox())!];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(bar.getByRole("textbox")).toBeFocused();
  await page.keyboard.type("3");
  await expect(bar).toContainText("לא שווה");
  await page.keyboard.press("Enter");
  await expect(bar).toContainText("לא שווה");
  expect(await lines(page)).toHaveLength(2);
  await page.keyboard.press("Backspace");
  await page.keyboard.type("1");
  await bar.getByLabel("צבע את החלק").check();
  await expect(bar.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await lines(page)).map((x) => x.includes("\\textcolor"))).toEqual([false, true, true]);
  expect((await lines(page))[2].replace(/\\textcolor\{[^}]*\}|[{}]/g, "")).toBe("2x+1=7");
  await shot(page, "part-colour");
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toEqual(["2(x+3)-5=7", "2x+6-5=7"]);
});

test("what changed between two lines is marked, and can stay coloured", async ({ page }) => {
  await equation(page, "2x-3=7");
  await equation(page, "2x=10");
  await page.keyboard.press("Alt+2");
  const bar = page.getByRole("toolbar", { name: "מה השתנה" });
  await expect(page.locator(".part-marked")).toHaveCount(3); // −3 and 7, and 10
  await shot(page, "changes");
  // the marks are of the lines as they were
  await page.keyboard.press("Enter");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill("2x=11");
  await code.press("Enter");
  await expect.poll(() => lines(page)).toContain("2x=11");
  await expect(bar).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toContain("2x=10");
  await page.keyboard.press("Alt+2");
  await expect(page.locator(".part-marked")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await expect(page.locator(".part-marked")).toHaveCount(0);
  expect(await lines(page)).toEqual(["2x-3=7", "2x=10"]);

  await page.keyboard.press("Control+a");
  await items(page).getByRole("button", { name: "מה השתנה" }).click();
  await bar.getByRole("button", { name: "השאר צבוע" }).click();
  await expect.poll(async () => (await lines(page)).every((x) => x.includes("\\textcolor"))).toBe(true);
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toEqual(["2x-3=7", "2x=10"]);

  await page.mouse.click(1000, 600);
  await page.keyboard.press("Alt+2");
  await expect(page.locator(".toast").last()).toContainText("מסמנים שתי משוואות");
});

test("the keyboard goes from line to line, and moves a line", async ({ page }) => {
  await equation(page, "x=1");
  await addParagraph(page, "ולכן גם");
  await equation(page, "\\frac{y}{2}=2");
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Enter");
  const field = page.getByRole("textbox", { name: "קוד LaTeX" });
  await expect(field).toHaveValue("x=1");
  await field.press("Escape");
  await expect(field).toBeHidden();

  const before = await tops(page);
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect.poll(() => lines(page)).toEqual(["ולכן גם", "x=1", "\\frac{y}{2}=2"]);
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect.poll(() => lines(page)).toEqual(["ולכן גם", "\\frac{y}{2}=2", "x=1"]);
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(page.locator(".toast").last()).toContainText("האחרונה");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect.poll(() => tops(page)).toEqual(before);
});

test("a deleted line leaves no gap, and undo brings everything back", async ({ page }) => {
  for (const latex of ["a=1", "b=2", "c=3"]) await equation(page, latex);
  const before = await tops(page);
  await select(page, "b=2");
  await page.keyboard.press("Delete");
  await expect.poll(() => tops(page)).toEqual({ "a=1": before["a=1"], "c=3": before["b=2"] });
  await page.keyboard.press("Control+z");
  await expect.poll(() => tops(page)).toEqual(before);

  // a panel that has the focus: the key isn't for the board
  await select(page, "b=2");
  await page.locator(".pages-panel button").first().focus();
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(300);
  expect(await tops(page)).toEqual(before);

  await page.evaluate(() => localStorage.setItem("math-lessons:closeGaps", "false"));
  await page.keyboard.press("Escape");
  await select(page, "b=2");
  await page.keyboard.press("Delete");
  await expect.poll(() => tops(page)).toEqual({ "a=1": before["a=1"], "c=3": before["c=3"] });
});
