import type { Page } from "@playwright/test";
import { elementsOf, equation, expect, newLesson, screenBox, setting, test } from "./app";

type At = [number, number];
type Drawn = { id: string; type: string; x: number; y: number; width: number; height: number; points?: At[]; text?: string; startArrowhead?: string | null; endArrowhead?: string | null; groupIds: string[]; customData?: Record<string, unknown> & { label?: { at: string; text: string } } };
const drawn = async (page: Page) => (await elementsOf(page, "שיעור בדיקה")) as unknown as Drawn[];
const count = (page: Page, n: number) => expect.poll(async () => (await drawn(page)).length).toBe(n);
/** From the first point of a line to its last one, and its shape as whole numbers. */
const span = (el: Drawn | undefined): At | undefined => el && (el.points ? [el.points.at(-1)![0] - el.points[0][0], el.points.at(-1)![1] - el.points[0][1]] : [el.width, el.height]).map(Math.round) as At;
const spanIs = (page: Page, i: number, to: At) => expect.poll(async () => span((await drawn(page))[i])).toEqual(to);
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
/** Where a place of an element is on the screen. */
async function at(page: Page, el: Drawn, x: number, y: number): Promise<At> {
  const b = await screenBox(page, { x: el.x + x, y: el.y + y, width: 0, height: 0 });
  return [b.x, b.y];
}

test.describe("sizes while drawing", () => {
  test("they are seen, and typed in the middle of the drag", async ({ page }) => {
    await start(page);
    await page.keyboard.press("l");
    await page.mouse.move(400, 400);
    await page.mouse.down();
    await page.mouse.move(540, 400, { steps: 6 });
    await expect(page.locator(".measures")).toContainText("אורך 1.4");
    await expect(page.locator(".measures")).toContainText("זווית 0°");
    for (const key of ["2", "Tab", "3", "0"]) await page.keyboard.press(key);
    await expect(page.locator(".measures .typed")).toHaveText(["2", "30"]);
    await page.mouse.move(600, 420);
    await page.mouse.up();
    await spanIs(page, 0, [173, -100]);
    await expect(page.locator(".measures")).toHaveCount(0, { timeout: 7000 });
  });
  test("they are typed after the drag, in one step of undo", async ({ page }) => {
    await start(page);
    await draw(page, "l", [400, 300], [520, 300]);
    for (const key of ["2", ".", "5"]) await page.keyboard.press(key);
    await spanIs(page, 0, [250, 0]);
    await page.keyboard.press("Tab");
    await page.keyboard.press("-");
    await page.keyboard.press("9");
    await page.keyboard.press("0");
    await spanIs(page, 0, [0, 250]);
    await page.keyboard.press("Enter");
    await expect(page.locator(".measures")).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await spanIs(page, 0, [120, 0]);
    await page.keyboard.press("Control+Shift+Z");
    await spanIs(page, 0, [0, 250]);
  });
  test("a rectangle and a circle, and the next side of a broken line", async ({ page }) => {
    await start(page);
    await draw(page, "r", [300, 250], [400, 300]);
    for (const key of ["3", "Tab", "1"]) await page.keyboard.press(key);
    await spanIs(page, 0, [300, 100]);
    await draw(page, "o", [700, 200], [780, 260]);
    await expect(page.locator(".measures")).toContainText("רדיוס");
    await page.keyboard.press("1");
    await spanIs(page, 1, [200, 200]);
    await page.keyboard.press("l");
    await page.mouse.click(350, 450);
    await page.mouse.move(420, 470, { steps: 3 });
    for (const key of ["1", "Tab", "0"]) await page.keyboard.press(key);
    await page.mouse.click(420, 470);
    // at once, before the mouse moves
    await expect(page.locator(".measures .typed")).toHaveCount(0);
    for (const key of ["2", "Tab", "9", "0"]) await page.keyboard.press(key);
    await page.mouse.click(470, 500);
    await page.mouse.move(500, 520);
    await page.keyboard.press("Escape");
    await count(page, 3);
    expect((await drawn(page))[2].points!.map((p) => p.map(Math.round))).toEqual([[0, 0], [100, 0], [100, -200]]);
  });
  test("not when it's off, and other keys work at once", async ({ page }) => {
    await start(page);
    await draw(page, "l", [400, 300], [520, 300]);
    await page.keyboard.press("r");
    await drag(page, [600, 300], [700, 380]);
    await count(page, 2);
    expect((await drawn(page))[1].type).toBe("rectangle");
    await setting(page, "measures", false);
    await page.reload();
    await page.locator(".excalidraw canvas.interactive").waitFor();
    await page.keyboard.press("l");
    await page.mouse.move(400, 450);
    await page.mouse.down();
    await page.mouse.move(500, 450, { steps: 4 });
    await expect(page.locator(".measures")).toHaveCount(0);
    await page.mouse.up();
  });
});

test.describe("a parallel line", () => {
  test("drawn almost parallel it becomes parallel, and Ctrl leaves it", async ({ page }) => {
    await start(page);
    await draw(page, "l", [350, 250], [650, 350]);
    await page.keyboard.press("l");
    await page.mouse.move(350, 400);
    await page.mouse.down();
    await page.mouse.move(590, 480, { steps: 8 });
    await expect(page.locator(".magnet")).toHaveText("∥ מקביל");
    await page.mouse.up();
    await count(page, 2);
    const [first, second] = (await drawn(page)).map((el) => Math.atan2(el.points![1][1], el.points![1][0]));
    expect(second).toBeCloseTo(first, 6);
    await page.keyboard.press("l");
    await page.keyboard.down("Control");
    await drag(page, [350, 500], [590, 575]);
    await page.keyboard.up("Control");
    await count(page, 3);
    const third = (await drawn(page))[2].points![1];
    expect(Math.abs(Math.atan2(third[1], third[0]) - first)).toBeGreaterThan(0.005);
  });
  test("the button of a selected line gives one of the same length", async ({ page }) => {
    await start(page);
    await draw(page, "l", [400, 300], [600, 250]);
    await page.locator(".context-bar").getByRole("button", { name: "קו מקביל" }).click();
    await page.mouse.move(520, 380, { steps: 4 });
    await expect(page.locator(".turn .mirror")).toHaveCount(1);
    await page.mouse.click(520, 380);
    await count(page, 2);
    await spanIs(page, 1, span((await drawn(page))[0])!);
    await expect(bar(page, "קו מקביל")).toBeHidden();
    await page.keyboard.press("Control+z");
    await count(page, 1);
  });
});

test.describe("cutting and making longer", () => {
  test("the end over a crossing goes, Shift makes longer, and each is one step of undo", async ({ page }) => {
    await start(page);
    await draw(page, "l", [350, 300], [650, 300]);
    await draw(page, "l", [550, 200], [550, 420]);
    await page.keyboard.press("c");
    await page.mouse.move(620, 302);
    await expect(page.locator(".turn .cut")).toHaveCount(1);
    await page.mouse.click(620, 302);
    await spanIs(page, 0, [200, 0]);
    await draw(page, "l", [750, 200], [750, 420]);
    await page.keyboard.press("c");
    await page.keyboard.down("Shift");
    await page.mouse.move(535, 301);
    await page.mouse.click(535, 301);
    await page.keyboard.up("Shift");
    await expect.poll(async () => { const [line, , wall] = await drawn(page); return line.x + line.points!.at(-1)![0] - wall.x; }).toBeCloseTo(0);
    await page.keyboard.press("Control+z");
    await spanIs(page, 0, [200, 0]);
    await page.keyboard.press("Escape");
    await expect(bar(page, "קיצוץ והארכה")).toBeHidden();
  });
  test("a side of a rectangle with names, and a circle that becomes an arc", async ({ page }) => {
    await start(page);
    await draw(page, "r", [350, 200], [550, 320]);
    await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
    await page.locator('[data-spot="v0"]').click();
    await page.keyboard.press("Enter");
    await page.locator('[data-spot="v2"]').click();
    await page.keyboard.press("Enter");
    await count(page, 3);
    await page.keyboard.press("Escape");
    await page.keyboard.press("c");
    await page.mouse.click(450, 200);
    await expect.poll(async () => (await drawn(page)).find((e) => e.type === "line")?.points?.length).toBe(4);
    expect((await drawn(page)).flatMap((e) => e.customData?.label ? [`${e.customData.label.at} ${e.customData.label.text}`] : []).sort()).toEqual(["v1 B", "v3 A"]);
    await draw(page, "o", [650, 200], [850, 400]);
    await draw(page, "l", [620, 300], [880, 300]);
    await page.keyboard.press("c");
    await page.mouse.click(750, 400);
    await expect.poll(async () => (await drawn(page)).some((e) => e.type === "ellipse")).toBe(false);
    const arc = (await drawn(page)).find((e) => e.customData?.arc)!;
    expect(Math.round(arc.width)).toBe(200);
    expect(Math.abs(arc.height - 100)).toBeLessThan(25);
  });
  test("a line that is cut in the middle is two lines, and handwriting only stops it", async ({ page }) => {
    await start(page);
    await draw(page, "a", [350, 300], [750, 300]);
    await draw(page, "l", [450, 200], [450, 400]);
    await page.keyboard.press("p");
    await drag(page, [600, 200], [605, 300], [600, 400]);
    await count(page, 3);
    await page.keyboard.press("c");
    await page.mouse.click(520, 300);
    await count(page, 4);
    expect((await drawn(page)).every((e) => !e.groupIds.length)).toBe(true);
    const arrows = (await drawn(page)).filter((e) => e.type === "arrow").sort((a, b) => a.x - b.x);
    expect(arrows.map((a) => a.endArrowhead)).toEqual([null, "arrow"]);
    await page.mouse.click(601, 230);
    await expect(bar(page, "קיצוץ והארכה")).toBeVisible();
    await count(page, 4);
  });
});

test.describe("dimension lines", () => {
  test("beside a side, with its text, and it moves and goes with the shape", async ({ page }) => {
    await start(page);
    await draw(page, "r", [350, 220], [650, 340]);
    await page.keyboard.press("n");
    await page.mouse.click(500, 340);
    await page.getByRole("textbox", { name: "המידה" }).fill("5");
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await drawn(page)).find((e) => e.type === "text")?.text).toBe("5");
    const [rect, ...rest] = await drawn(page);
    expect(rest.every((e) => e.customData?.label?.at === "-s2" && e.y > rect.y + rect.height - 1 && e.groupIds[0] === rect.groupIds[0])).toBe(true);
    // on the line itself, which is beside the side
    const line = rest.find((e) => e.type === "line")!;
    await page.mouse.click(...(await at(page, line, -100, 0)));
    await page.getByRole("button", { name: "מחק את קו המידה" }).click();
    await count(page, 1);
    await page.keyboard.press("Control+z");
    await count(page, 3);
  });
  test("between two corners, in one group with the drawing", async ({ page }) => {
    await start(page);
    await draw(page, "r", [350, 220], [650, 340]);
    await page.keyboard.press("n");
    await drag(page, [353, 222], [648, 337]);
    await page.getByRole("textbox", { name: "המידה" }).fill("d");
    await page.keyboard.press("Enter");
    await count(page, 3);
    const all = await drawn(page);
    const arrow = all.find((e) => e.type === "arrow")!;
    expect([arrow.startArrowhead, arrow.endArrowhead, ...span(arrow)!]).toEqual(["arrow", "arrow", ...span(all[0])!]);
    expect(new Set(all.map((e) => e.groupIds.at(-1))).size).toBe(1);
    await page.keyboard.press("Escape");
    const before = all.map((e) => Math.round(e.x));
    const edge = await at(page, all[0], 0, 60);
    await drag(page, edge, [edge[0] + 40, edge[1]]);
    await expect.poll(async () => (await drawn(page)).map((e, i) => Math.round(e.x) - before[i])).toEqual([40, 40, 40]);
    // the dimension isn't a shape of its own, and it goes along when the drawing is made by its sizes
    const buttons = page.locator(".context-bar");
    await expect(buttons.getByRole("button", { name: "רכיבים" })).toHaveCount(0);
    await buttons.getByRole("button", { name: "שמות וקווי עזר" }).click();
    for (const side of ["s0", "s1"]) {
      await page.locator(`[data-spot="${side}"]`).click();
      await page.locator(".label-field").fill("2");
      await page.keyboard.press("Enter");
    }
    await page.getByRole("button", { name: "צייר לפי המידות" }).click();
    const shapes = async () => { const now = await drawn(page); return [now.find((e) => e.type === "rectangle")!, now.find((e) => e.type === "arrow")!].map((e) => [e.x, e.y, e.width, e.height].map(Math.round)); };
    await expect.poll(async () => { const [[, , w, h]] = await shapes(); return w === h; }).toBe(true);
    const [square, diagonal] = await shapes();
    expect(diagonal).toEqual(square);
  });
});

test.describe("from the board to the equation that is written", () => {
  test("a term of another line, a drag over several, and a size of a drawing", async ({ page }) => {
    await start(page);
    await equation(page, "3x+5=y");
    const [eq] = await drawn(page);
    await draw(page, "l", [700, 200], [850, 200]);
    await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
    await page.locator('[data-spot="s0"]').click();
    await page.keyboard.type("40");
    await page.keyboard.press("Enter");
    await count(page, 3);
    await page.keyboard.press("Escape");
    await page.mouse.click(300, 520);
    await page.keyboard.press("Alt+=");
    const code = page.getByRole("textbox", { name: "קוד LaTeX" });
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe("MATH-FIELD");
    await page.keyboard.type("z=");
    await expect(code).toHaveValue("z=");
    const first = await at(page, eq, eq.width * 0.15, eq.height / 2);
    await page.mouse.move(...first, { steps: 3 });
    await expect(page.locator(".collect")).toHaveCount(1);
    await page.mouse.move(first[0] + 1, first[1]);
    await expect(page.locator(".part-over")).toBeVisible();
    await page.mouse.click(...first);
    await expect(code).toHaveValue("z=3x");
    await page.keyboard.type("+");
    const size = (await drawn(page)).find((e) => e.type === "text")!;
    const there = await at(page, size, size.width / 2, size.height / 2);
    await page.mouse.move(...there, { steps: 3 });
    await expect(page.locator(".collect-text")).toBeVisible();
    await page.mouse.click(...there);
    await expect(code).toHaveValue("z=3x+40");
    // the equation itself didn't move and wasn't selected
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await drawn(page)).filter((e) => e.type === "image").map((e) => e.customData?.latex)).toEqual(["3x+5=y", "z=3x+40"]);
  });
  test("a term inside a circle", async ({ page }) => {
    await start(page);
    await equation(page, "a+b=c");
    const [eq] = await drawn(page);
    const b = await screenBox(page, eq);
    await draw(page, "o", [b.x - 60, b.y - 60], [b.x + b.width + 60, b.y + b.height + 60]);
    await page.keyboard.press("Escape");
    await page.mouse.click(300, 700);
    await page.keyboard.press("Alt+=");
    const code = page.getByRole("textbox", { name: "קוד LaTeX" });
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe("MATH-FIELD");
    const first = await at(page, eq, eq.width * 0.1, eq.height / 2);
    await page.mouse.move(...first, { steps: 3 });
    await expect(page.locator(".collect")).toHaveCount(1);
    await page.mouse.click(...first);
    await expect(code).toHaveValue("a");
  });
  test("into the code too, and a click on an empty place is as always", async ({ page }) => {
    await setting(page, "equationCode", true);
    await start(page);
    await equation(page, String.raw`x=\frac{a+b}{2}`);
    const [eq] = await drawn(page);
    await page.keyboard.press("Alt+=");
    const code = page.getByRole("textbox", { name: "קוד LaTeX" });
    await code.fill("y-");
    const place = await at(page, eq, eq.width * 0.9, eq.height * 0.3);
    await page.mouse.move(...place, { steps: 3 });
    await expect(page.locator(".collect")).toHaveCount(1);
    await page.mouse.click(...place);
    await expect(code).toHaveValue(String.raw`y-\frac{a+b}{2}`);
    await page.mouse.move(250, 200, { steps: 3 });
    await expect(page.locator(".collect")).toHaveCount(0);
  });
});
