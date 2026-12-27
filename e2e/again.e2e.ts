import { elementsOf, expect, newLesson, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
type Data = { kind?: string; latex?: string; frame?: string; mark?: string; source?: string } | undefined;
const maths = async (page: Page) => (await elementsOf(page, T)).map((e) => e.customData as Data).filter((d) => d?.kind === "math");
const drawn = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.type === "freedraw") as unknown as { strokeColor: string; strokeWidth: number; x: number; y: number; width: number }[];

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill(latex);
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await maths(page)).some((d) => d!.latex === latex)).toBe(true);
}
async function select(page: Page, latex: string) {
  const el = (await elementsOf(page, T)).find((e) => e.customData?.latex === latex)!;
  const b = await screenBox(page, el);
  await page.mouse.click(b.x + b.width * 0.2, b.y + b.height / 2); // the handle that turns the next line is over the middle
}
async function line(page: Page, ...points: [number, number][]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("F4 does the last action again on another item", async ({ page }) => {
  await page.keyboard.press("F4");
  await expect(page.locator(".toast")).toContainText("עוד אין פעולה");
  await equation(page, "x-3=5");
  await equation(page, "y-7=2");
  const bar = page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" });
  await bar.getByRole("button", { name: "מסגרת" }).click();
  const frames = async () => (await maths(page)).map((d) => Boolean(d!.frame));
  await expect.poll(frames).toEqual([false, true]);
  await select(page, "x-3=5");
  await page.keyboard.press("F4");
  await expect.poll(frames).toEqual([true, true]);
  await page.keyboard.press("Control+z");
  await expect.poll(frames).toEqual([false, true]);

  // what was typed is done on the other equation
  await select(page, "x-3=5");
  await bar.getByRole("button", { name: "פעולה על האגפים" }).click();
  await page.keyboard.type("+3");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await maths(page)).map((d) => d!.latex)).toContain("x=8");
  await page.keyboard.press("Escape");
  await select(page, "y-7=2");
  await page.keyboard.press("F4");
  await expect.poll(async () => (await maths(page)).map((d) => d!.latex)).toContain("y-4=5");
});

test("F4 on several equations is one step of undo, and skips what doesn't fit", async ({ page }) => {
  for (const latex of ["x+1=5", "y-7=2", "2x=6"]) await equation(page, latex);
  await select(page, "x+1=5");
  const bar = page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" });
  await bar.getByRole("button", { name: "הצב" }).click();
  await page.getByRole("form", { name: "הצבה" }).getByRole("textbox").fill("x=3");
  await page.keyboard.press("Enter");
  const count = async () => (await maths(page)).length;
  await expect.poll(count).toBe(4);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+a");
  await page.keyboard.press("F4");
  await expect(page.locator(".toast").last()).toContainText(/נעשה ב-\d מתוך 4/);
  await expect.poll(count).toBeGreaterThan(5);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toBe(4);
});

test("a stamp that was only held isn't an action, and one that was put is", async ({ page }) => {
  await equation(page, "x=1");
  await page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" }).getByRole("button", { name: "מסגרת" }).click();
  await expect.poll(async () => Boolean((await maths(page))[0]!.frame)).toBe(true);
  await page.keyboard.press("Escape");
  await page.mouse.click(500, 550);
  await page.keyboard.press("Alt+v");
  await page.locator(".dropdown button", { hasText: "שימו לב" }).first().click();
  await page.keyboard.press("Escape");
  await equation(page, "y=2");
  await page.keyboard.press("F4");
  await expect.poll(async () => (await maths(page)).map((d) => Boolean(d!.frame))).toEqual([true, true]);
});

test("a pen has its own width, and remembers it", async ({ page }) => {
  const pen = page.getByRole("button", { name: "עט אדום" });
  await pen.click({ button: "right" });
  const edit = page.getByRole("dialog", { name: "עט 3" });
  await edit.getByRole("slider").fill("6");
  await page.keyboard.press("Escape");
  await expect(edit).toBeHidden();
  await line(page, [500, 250], [700, 260]);
  await page.getByRole("button", { name: "עט כחול" }).click();
  await line(page, [500, 330], [700, 340]);
  await pen.click();
  await line(page, [500, 400], [700, 410]);
  await expect.poll(async () => (await drawn(page)).map((e) => [e.strokeColor, e.strokeWidth])).toEqual([["#e03131", 6], ["#1971c2", 2], ["#e03131", 6]]);
  // another click on the chosen pen opens the window too
  await pen.click();
  await expect(edit).toBeVisible();
});

test("the eraser takes only the part that it passes over, in one step of undo", async ({ page }) => {
  await page.getByRole("button", { name: "עט שחור" }).click();
  await line(page, [450, 300], [850, 300]);
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
  await page.locator('button[title="איך המחק מוחק"]').click();
  await page.getByRole("menuitem", { name: /רק מה שעוברים עליו/ }).or(page.getByRole("menuitemradio", { name: /רק מה שעוברים עליו/ })).first().click();
  await line(page, [600, 250], [600, 350]);
  await expect.poll(async () => (await drawn(page)).length).toBe(2);
  const widths = (await drawn(page)).map((e) => Math.round(e.width)).sort((a, b) => a - b);
  expect(widths[0]).toBeGreaterThan(110);
  expect(widths[1]).toBeGreaterThan(200);
  expect(widths[0] + widths[1]).toBeLessThan(390);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await drawn(page)).map((e) => Math.round(e.width / 10))).toEqual([40]);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(async () => (await drawn(page)).length).toBe(2);
});

test("a brace stays beside both pieces of a line that was cut, and an equation isn't erased", async ({ page }) => {
  await equation(page, "x=1");
  await page.mouse.click(500, 600);
  await page.getByRole("button", { name: "עט שחור" }).click();
  await line(page, [450, 420], [650, 420]);
  await line(page, [450, 500], [650, 500]);
  await expect.poll(async () => (await drawn(page)).length).toBe(2);
  await page.keyboard.press("v");
  await line(page, [420, 390], [700, 530]);
  await page.keyboard.press("Alt+n");
  await page.keyboard.type("קו");
  await page.keyboard.press("Enter");
  const brace = async () => (await elementsOf(page, T)).find((e) => (e.customData as Data)?.kind === "brace") as unknown as { height: number; customData: { of: string[] } } | undefined;
  await expect.poll(async () => Math.round((await brace())?.height ?? 0)).toBeGreaterThan(70);
  const height = (await brace())!.height;
  await page.locator('button[title="איך המחק מוחק"]').click();
  await page.locator(".dropdown").getByText("רק מה שעוברים עליו").click();
  await line(page, [550, 470], [550, 530]);
  await expect.poll(async () => (await drawn(page)).length).toBe(3);
  await expect.poll(async () => [(await brace())!.customData.of.length, Math.round((await brace())!.height - height)]).toEqual([3, 0]);
  const b = await screenBox(page, (await elementsOf(page, T)).find((x) => (x.customData as Data)?.latex === "x=1")!);
  await line(page, [b.x - 10, b.y + b.height / 2], [b.x + b.width + 10, b.y + b.height / 2]);
  await page.waitForTimeout(800);
  expect(await maths(page)).toHaveLength(1);
});

test("the points of a graph are covered until a click, which puts them on the graph", async ({ page }) => {
  await page.keyboard.press("Alt+g");
  const frame = () => page.frames().find((f) => f.url().includes("desmos.html"));
  await expect.poll(() => frame()?.evaluate(() => "calculator" in window && Boolean(window.calculator)).catch(() => false)).toBe(true);
  type Calculator = { setExpression(e: object): void; getState(): { expressions: { list: { id: string; latex: string }[] } } };
  const ids = () => frame()!.evaluate(() => (window as unknown as { calculator: Calculator }).calculator.getState().expressions.list.map((e) => e.id));
  await frame()!.evaluate(() => (window as unknown as { calculator: Calculator }).calculator.setExpression({ id: "1", latex: "y=x^{2}-4" }));
  await page.getByRole("button", { name: "נקודות חשובות" }).click();
  const panel = page.getByRole("complementary", { name: "נקודות חשובות" });
  const min = panel.getByRole("button", { name: /מינימום/ });
  await expect(min).toContainText("מכוסה");
  await min.click();
  await expect(min).not.toContainText("מכוסה");
  await expect.poll(ids).toEqual(["1", "point:0,-4"]);
  await panel.getByRole("button", { name: "הצג הכול" }).click();
  await expect.poll(ids).toHaveLength(4);
  await min.click();
  await expect.poll(ids).not.toContain("point:0,-4");
  await panel.getByRole("button", { name: "חשב שוב" }).click();
  await expect.poll(ids).toEqual(["1"]);
  // a row that we can't even draw as a formula doesn't take the lesson down
  await frame()!.evaluate(() => (window as unknown as { calculator: Calculator }).calculator.setExpression({ id: "2", latex: "y=x^{2}'" }));
  await panel.getByRole("button", { name: "חשב שוב" }).click();
  await expect(panel.locator("code")).toContainText("x^{2}'");
});

test("a formula of the panel goes into the line where its name is typed", async ({ page }) => {
  await page.keyboard.press("Alt+t");
  await expect(page.getByRole("textbox", { name: "טקסט הפסקה" })).toBeFocused();
  await page.keyboard.type("לפי /נוסחת השורשים");
  await expect(page.locator(".slash-menu")).toContainText("נוסחאות מהפאנל");
  await page.keyboard.press("Enter");
  await page.keyboard.type(" נקבל");
  await page.keyboard.press("Control+Enter");
  await expect.poll(async () => (await elementsOf(page, T))[0]?.customData?.source).toMatch(/^לפי \$.*\\sqrt.*\$ נקבל$/);

  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+w");
  const sheet = page.getByRole("textbox", { name: "הדף" });
  await expect(sheet).toBeFocused();
  await page.keyboard.type("לפי /");
  // Playwright types Hebrew without key events, and the search of the menu needs them
  for (const key of "נוסחת השורשים") await sheet.evaluate((el, key) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })), key);
  await expect(page.locator(".writer-menu")).toContainText("נוסחת השורשים");
  await page.keyboard.press("Enter");
  await expect(sheet.locator("math-field")).toHaveCount(1);
  await page.keyboard.press("Control+Enter");
  await expect.poll(async () => (await elementsOf(page, T))[1]?.customData?.source).toMatch(/^לפי \$.*\\sqrt.*\$$/);
});
