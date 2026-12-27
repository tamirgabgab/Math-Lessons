import { boardReady, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, select, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const plain = (s: string) => s.replace(/\\left|\\right|[\s{}]/g, "");
const all = async (page: Page) => (await lines(page)).map(plain);
const item = async (page: Page, latex: string) => (await elementsOf(page, T)).find((e) => plain(String(e.customData?.latex)) === plain(latex))!;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

async function drop(page: Page, what: string, on: string, key?: "Alt") {
  const [a, b] = [await screenBox(page, await item(page, what)), await screenBox(page, await item(page, on))];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  if (key) await page.keyboard.down(key);
  else await expect(page.locator(".join-target")).toHaveCount(1);
  await shot(page, "join");
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}

test("an equation that is dropped on another is put in it, and goes back to its place", async ({ page }) => {
  await equation(page, "x^2+y^2=10");
  await equation(page, "y=2x+1");
  await equation(page, "a=3");
  await page.keyboard.press("Escape");
  const before = await item(page, "y=2x+1");
  await drop(page, "y=2x+1", "x^2+y^2=10");
  await expect.poll(() => all(page)).toEqual(["x^2+y^2=10", "x^2+(2x+1)^2=10", "y=2x+1", "a=3"]);
  expect((await item(page, "y=2x+1")).x).toBeCloseTo(before.x);
  await expect(page.locator(".join-target")).toHaveCount(0);
  await shot(page, "joined");
  await page.keyboard.press("Control+z");
  await expect.poll(() => all(page)).toEqual(["x^2+y^2=10", "y=2x+1", "a=3"]);
  expect((await item(page, "y=2x+1")).y).toBeCloseTo(before.y);

  // nothing to put: a normal move
  const [a, b] = [await screenBox(page, await item(page, "a=3")), await screenBox(page, await item(page, "x^2+y^2=10"))];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await expect(page.locator(".join-target")).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(async () => (await item(page, "a=3")).y < before.y).toBe(true);
  expect(await lines(page)).toHaveLength(3);
});

test("the setting adds the simplified line, in the same step of undo", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("math-lessons:joinSimplify", "true"));
  await page.reload();
  await boardReady(page);
  await equation(page, "x^2+y^2=10");
  await equation(page, "y=2x+1");
  await page.keyboard.press("Escape");
  await drop(page, "y=2x+1", "x^2+y^2=10");
  await expect.poll(() => all(page)).toEqual(["x^2+y^2=10", "x^2+(2x+1)^2=10", "5x^2+4x-9=0", "y=2x+1"]);
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toHaveLength(2);
});

test("an equation in cases, side by side, and one line with the answers", async ({ page }) => {
  await equation(page, "|x-1|=2x");
  await itemAction(page, "פצל למקרים");
  await expect.poll(async () => (await all(page)).sort()).toEqual(["-(x-1)=2x", "x-1=2x", "x<1:", r`x\ge1:`, "|x-1|=2x"].sort());
  const [one, two] = [await item(page, "x-1=2x"), await item(page, "-(x-1)=2x")];
  expect(two.x).toBeGreaterThan(one.x + one.width);
  expect(Math.abs(two.y - one.y)).toBeLessThan(5);
  await shot(page, "cases");

  // a case without an answer is named
  await equation(page, "x=-1");
  await itemAction(page, "אחד את המקרים");
  await expect(page.getByText("במקרה 2 (משמאל) עוד אין תשובה")).toBeVisible();
  await select(page, two.customData!.latex as string);
  await equation(page, r`x=\frac{1}{3}`);
  await itemAction(page, "אחד את המקרים");
  await expect(page.getByText("לא נכנס לתשובה")).toContainText("x=-1");
  await expect.poll(async () => (await all(page)).filter((x) => x === r`x=\frac13`)).toHaveLength(2);
  await shot(page, "cases-joined");
  // changed and joined again: the same line
  await select(page, "x=-1");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill("x=4");
  await page.keyboard.press("Enter");
  await expect.poll(() => lines(page)).toContain("x=4");
  await itemAction(page, "אחד את המקרים");
  await expect.poll(() => lines(page)).toContain(r`x=4\text{ או }x=\frac{1}{3}`);
  expect(await lines(page)).toHaveLength(8);
});

test("a sign table under a derivative, full or empty", async ({ page }) => {
  await equation(page, "f'(x)=(x-1)(x+2)");
  await itemAction(page, "טבלת סימנים");
  await expect.poll(async () => (await lines(page)).some((x) => x.includes(r`\searrow`) && x.includes(r`\max`))).toBe(true);
  await shot(page, "signs");
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toHaveLength(1);
  await select(page, "f'(x)=(x-1)(x+2)");
  await itemAction(page, "טבלה ריקה");
  await expect.poll(() => lines(page)).toHaveLength(2);
  expect((await lines(page)).join()).not.toContain(r`\searrow`);
  await shot(page, "signs-empty");
});
