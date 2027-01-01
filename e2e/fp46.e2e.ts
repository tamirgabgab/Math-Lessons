import type { Page } from "@playwright/test";
import { clickPart, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, select, setting, test } from "./app";

type At = [number, number];
type Drawn = { id: string; type: string; x: number; y: number; width: number; height: number; points?: At[]; text?: string; strokeStyle: string; groupIds: string[]; customData?: Record<string, unknown> & { label?: { at?: string; text?: string } } };
const drawn = async (page: Page) => (await elementsOf(page, "שיעור בדיקה")) as unknown as Drawn[];
const count = (page: Page, n: number) => expect.poll(async () => (await drawn(page)).length).toBe(n);
const texts = (page: Page) => expect.poll(async () => (await drawn(page)).flatMap((el) => el.text ?? []));
async function drag(page: Page, ...places: At[]) {
  await page.mouse.move(...places[0]);
  await page.mouse.down();
  for (const p of places.slice(1)) await page.mouse.move(...p, { steps: 8 });
  await page.mouse.up();
}
async function draw(page: Page, key: string, ...places: At[]) {
  const before = (await drawn(page)).length;
  await page.keyboard.press(key);
  await drag(page, ...places);
  await count(page, before + 1);
}
/** A lesson with the whole board free. */
async function start(page: Page) {
  await setting(page, "panelOpen", false);
  await newLesson(page);
}
const bar = (page: Page, name: string) => page.getByRole("toolbar", { name, exact: true });

test.describe("the angle between two lines", () => {
  test("a click draws it with the next letter, and a number is typed over it", async ({ page }) => {
    await start(page);
    await draw(page, "l", [300, 400], [700, 400]);
    await draw(page, "l", [420, 250], [560, 550]);
    await page.keyboard.press("z");
    await expect(bar(page, "זווית בין שני קווים")).toBeVisible();
    await page.mouse.move(530, 380);
    await expect(page.locator(".hand-layer path.side")).toHaveCount(1);
    await page.mouse.click(530, 380);
    await count(page, 4);
    await texts(page).toEqual(["α"]);
    await page.keyboard.press("Enter");
    await page.mouse.click(450, 380);
    await count(page, 6);
    await texts(page).toEqual(["α", "β"]);
    await page.getByRole("textbox", { name: "הזווית" }).fill("115");
    await page.mouse.click(530, 380);
    await texts(page).toEqual(["α", "115°"]);
    await expect(page.getByRole("textbox", { name: "הזווית" })).toHaveValue("α");
    // an empty field takes it away
    await page.getByRole("textbox", { name: "הזווית" }).fill("");
    await page.keyboard.press("Enter");
    await count(page, 4);
    await page.keyboard.press("Escape");
    await expect(bar(page, "זווית בין שני קווים")).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await texts(page).toEqual(["α", "115°"]);
  });
  test("lines that don't touch, and 90 is a square", async ({ page }) => {
    await start(page);
    await draw(page, "l", [430, 400], [650, 400]);
    await draw(page, "l", [400, 370], [400, 200]);
    await page.keyboard.press("z");
    await page.mouse.click(430, 375);
    await count(page, 6);
    await page.getByRole("textbox", { name: "הזווית" }).fill("90");
    await page.keyboard.press("Enter");
    await count(page, 5);
    const made = (await drawn(page)).slice(2);
    expect(made.map((el) => [el.points!.length, el.strokeStyle])).toEqual([[3, "solid"], [2, "dashed"], [2, "dashed"]]);
    await page.mouse.click(430, 375);
    await expect(page.getByRole("textbox", { name: "הזווית" })).toHaveValue("90°");
  });
  test("in a corner of a shape it is one of its labels", async ({ page }) => {
    await start(page);
    await draw(page, "r", [300, 250], [500, 400]);
    await page.keyboard.press("z");
    await page.mouse.click(325, 275);
    await count(page, 3);
    expect((await drawn(page)).map((el) => el.customData?.label)).toEqual([undefined, { at: "a0", text: "α" }, { at: "a0", text: "α" }]);
  });
});

test.describe("circles", () => {
  test("around a triangle and inside it, with the centre and the radii", async ({ page }) => {
    await start(page);
    await draw(page, "d", [300, 250], [500, 450]);
    await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
    const tools = bar(page, "שמות ומידות");
    await tools.getByRole("button", { name: "קווי עזר" }).click();
    await expect(tools.getByRole("button", { name: "רדיוסים" })).toHaveCount(0);
    await tools.getByRole("button", { name: "מעגל חוסם" }).click();
    await count(page, 4); // the circle, its centre and the name
    const round = (await drawn(page)).filter((el) => el.type === "ellipse");
    expect([round[0].width, round[0].x].map(Math.round)).toEqual([200, Math.round((await drawn(page))[0].x)]);
    await tools.getByRole("button", { name: "רדיוסים" }).click();
    await count(page, 8);
    await tools.getByRole("button", { name: "מעגל חוסם" }).click();
    await count(page, 1);
    await tools.getByRole("button", { name: "מעגל חסום" }).click();
    await count(page, 4);
  });
  test("through three points", async ({ page }) => {
    await start(page);
    await draw(page, "r", [300, 250], [500, 400]);
    await page.getByRole("button", { name: "צורות", exact: true }).click();
    await page.getByRole("menuitem", { name: /מעגל דרך שלוש נקודות/ }).click();
    for (const p of [[303, 252], [498, 251], [501, 402]] as At[]) await page.mouse.click(...p);
    await count(page, 2);
    const [rect, circle] = await drawn(page);
    expect(circle.type).toBe("ellipse");
    expect(circle.width).toBeCloseTo(Math.hypot(rect.width, rect.height));
  });
});

test("a line that is drawn to a circle touches it, and the radius is added with a button", async ({ page }) => {
  await start(page);
  await draw(page, "o", [500, 250], [700, 450]);
  await page.keyboard.press("l");
  await page.mouse.move(300, 450);
  await page.mouse.down();
  // from the left the lower tangent touches near (600, 450): it's horizontal
  await page.mouse.move(596, 455, { steps: 8 });
  await expect(page.locator(".magnet.tangent")).toHaveText("משיק");
  await page.mouse.up();
  await count(page, 2);
  const [circle, line] = await drawn(page);
  const end = [line.x + line.points!.at(-1)![0] - circle.x - 100, line.y + line.points!.at(-1)![1] - circle.y - 100];
  expect(Math.hypot(...end)).toBeCloseTo(100, 0);
  await page.getByRole("button", { name: "הוסף רדיוס" }).click();
  await count(page, 4);
  await expect(page.getByRole("button", { name: "הוסף רדיוס" })).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await count(page, 2);
});

test.describe("another value in a part of a line", () => {
  test("with Alt and a click, and no new line", async ({ page }) => {
    await start(page);
    await equation(page, "2x+35=7");
    await page.keyboard.press("Escape");
    // the 35 is in the middle of the picture
    const b = await screenBox(page, (await drawn(page))[0]);
    await page.keyboard.down("Alt");
    await page.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2);
    await page.keyboard.up("Alt");
    const field = page.locator(".fix-field math-field");
    await expect(field).toBeVisible();
    await expect.poll(() => field.evaluate((mf) => (mf as unknown as { value: string }).value)).toBe("35");
    await page.keyboard.type("4");
    await page.keyboard.press("Enter");
    await expect.poll(() => lines(page)).toEqual(["2x+4=7"]);
    await expect(field).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await expect.poll(() => lines(page)).toEqual(["2x+35=7"]);
  });
  test("with the button, and a click outside saves", async ({ page }) => {
    await start(page);
    await equation(page, "x^{2}-9=0");
    await select(page, "x^{2}-9=0");
    await itemAction(page, "תקן חלק");
    await expect(bar(page, "תיקון חלק")).toBeVisible();
    await clickPart(page, "1");
    await page.keyboard.type("+");
    await page.mouse.click(300, 600);
    await expect.poll(() => lines(page)).toEqual(["x^{2}+9=0"]);
    await expect(page.locator(".fix-part")).toHaveCount(0);
  });
});

test("a line with the numbers of a slider follows it, until it's disconnected", async ({ page }) => {
  await start(page);
  await equation(page, "y=ax^{2}+1");
  await select(page, "y=ax^{2}+1");
  await itemAction(page, "הצג בגרף");
  const frame = page.frameLocator("iframe.graph-frame");
  await expect(frame.locator("#calc")).toContainText("a=1");
  const slide = (v: number) => frame.locator("#calc").evaluate((_, v) => {
    const calc = (window as unknown as { calculator: { getState: () => { expressions: { list: { id: string; latex: string }[] } }; setExpression: (e: object) => void } }).calculator;
    calc.setExpression({ id: calc.getState().expressions.list.find((e) => e.latex.startsWith("a="))!.id, latex: `a=${v}` });
  }, v);
  const numbers = async () => (await lines(page)).filter((l) => l !== "undefined").map((l) => l.replace(/\\textcolor\{[^}]*\}\{([^}]*)\}/g, "$1")).sort();
  await slide(2);
  // the place of the board is saved together with the graph
  await expect.poll(async () => JSON.stringify((await drawn(page)).find((el) => el.customData?.kind === "ggb") ?? "")).toContain("a=2");
  await select(page, "y=ax^{2}+1");
  await page.waitForTimeout(800); await page.screenshot({ path: "/tmp/claude-0/s/793953736244/scratchpad/f3.png" });
  await itemAction(page, "חבר למחוון");
  await expect.poll(numbers).toEqual(["y=2x^{2}+1", "y=ax^{2}+1"]);
  await slide(3);
  await expect(page.locator(".follow-line")).toBeVisible();
  await slide(-2.5);
  await expect.poll(numbers).toEqual(["y=-2.5x^{2}+1", "y=ax^{2}+1"]);
  await expect(page.locator(".follow-line")).toHaveCount(0);
  await select(page, (await lines(page)).find((l) => l.includes("2.5"))!);
  await itemAction(page, "נתק מהמחוון");
  await expect.poll(async () => (await drawn(page)).some((el) => el.customData?.graph)).toBe(false);
  await slide(7);
  await page.waitForTimeout(800);
  expect(await numbers()).toEqual(["y=-2.5x^{2}+1", "y=ax^{2}+1"]);
});

test("two dice: cells by a condition and by clicks, and a conditional probability", async ({ page }) => {
  await start(page);
  await page.keyboard.press("Alt+p");
  const dialog = page.getByRole("dialog", { name: "כלי הסתברות" });
  await dialog.getByRole("tab", { name: "שני ניסויים" }).click();
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  await expect.poll(async () => (await drawn(page)).filter((el) => el.customData?.outcome).length).toBe(36);
  await page.locator(".context-bar").getByRole("button", { name: "חישוב מהלוח" }).click();
  const tools = bar(page, "חישוב מהלוח");
  await tools.getByRole("textbox", { name: "תנאי" }).fill("הסכום 7");
  await expect(page.locator(".cell-pick.on")).toHaveCount(6);
  await tools.getByRole("button", { name: "בתנאי" }).click();
  await expect(page.locator(".cell-pick")).toHaveCount(6);
  await tools.getByRole("textbox", { name: "תנאי" }).fill("המקסימום 4");
  await expect(page.locator(".cell-pick.on")).toHaveCount(2);
  await tools.getByRole("button", { name: "ניחוש" }).click();
  await tools.getByRole("textbox", { name: "תנאי" }).fill("המקסימום 4 ");
  await expect(page.locator(".cell-pick.on")).toHaveCount(0);
  await tools.getByRole("button", { name: "הצג את המשבצות" }).click();
  await expect(page.locator(".cell-pick.on")).toHaveCount(2);
  await tools.getByRole("button", { name: "כתוב מתחת ללוח" }).click();
  await expect.poll(async () => (await lines(page)).some((l) => l.endsWith("=\\frac{2}{6}=\\frac{1}{3}"))).toBe(true);
  const colours = (await elementsOf(page, "שיעור בדיקה")).flatMap((el) => (el.customData?.outcome ? [(el as unknown as { backgroundColor: string }).backgroundColor] : []));
  expect(["#ffd8d8", "#d0ebff", "transparent"].map((c) => colours.filter((x) => x === c).length)).toEqual([2, 4, 30]);
});
