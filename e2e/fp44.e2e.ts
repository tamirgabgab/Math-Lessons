import type { Page } from "@playwright/test";
import { addParagraph, boardReady, elementsOf, equation, expect, lines, newLesson, screenBox, setting, test } from "./app";

const T = "שיעור בדיקה";
type Drawn = { id: string; type: string; x: number; y: number; width: number; height: number; points?: [number, number][]; angle: number; strokeStyle: string; strokeColor: string; backgroundColor: string; fillStyle: string; endArrowhead?: string | null; groupIds: string[]; customData?: Record<string, unknown>; text?: string };
const drawn = async (page: Page) => (await elementsOf(page, T)) as unknown as Drawn[];
const count = (page: Page, n: number) => expect.poll(async () => (await drawn(page)).length).toBe(n);
const pen = (page: Page, name: string) => page.locator(".pen-bar").getByRole("button", { name, exact: true });
/** A line through these places, on the screen. */
async function drag(page: Page, ...places: [number, number][]) {
  await page.mouse.move(...places[0]);
  await page.mouse.down();
  for (const p of places.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await page.mouse.up();
}

test.describe("pens with a line of their own", () => {
  test("dashed: one step of undo, and the line sticks to an equation like any ink", async ({ page }) => {
    await setting(page, "penLines", ["dashed", "arrow", "solid", "solid"]);
    await newLesson(page);
    await equation(page, "x^2+5x+6=0");
    const [eq] = await drawn(page);
    const b = await screenBox(page, eq);
    await pen(page, "עט שחור").click();
    await drag(page, [b.x + 5, b.y + b.height + 2], [b.x + b.width - 5, b.y + b.height + 2]);
    await count(page, 2);
    const line = (await drawn(page))[1];
    expect([line.type, line.strokeStyle]).toEqual(["line", "dashed"]);
    expect(line.customData?.ink).toBe(true);
    await page.keyboard.press("Control+z");
    await count(page, 1);
    await page.keyboard.press("Control+Shift+Z");
    await count(page, 2);
    expect((await drawn(page))[1]).toMatchObject({ type: "line", strokeStyle: "dashed", points: line.points, groupIds: line.groupIds });
  });
  test("an arrow at the end, and resting straightens it into a straight arrow", async ({ page }) => {
    await setting(page, "penLines", ["dashed", "arrow", "solid", "solid"]);
    await newLesson(page);
    await pen(page, "עט כחול").click();
    await drag(page, [400, 250], [500, 200], [620, 260]);
    await count(page, 1);
    const [curve] = await drawn(page);
    expect([curve.type, curve.endArrowhead, curve.points!.length > 5]).toEqual(["arrow", "arrow", true]);
    await page.mouse.move(400, 350);
    await page.mouse.down();
    await page.mouse.move(600, 352, { steps: 15 });
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect.poll(async () => (await drawn(page))[1]?.points?.length).toBe(2);
    expect((await drawn(page))[1].endArrowhead).toBe("arrow");
  });
  test("the kind is chosen in the window of the pen", async ({ page }) => {
    await newLesson(page);
    await pen(page, "עט שחור").click({ button: "right" });
    await page.getByRole("radio", { name: "מקווקו" }).click();
    await page.keyboard.press("Escape");
    await drag(page, [400, 250], [600, 300]);
    await expect.poll(async () => (await drawn(page))[0]?.strokeStyle).toBe("dashed");
    await page.reload();
    await boardReady(page);
    await expect(page.locator(".pen-dot.dashed").first()).toBeVisible();
  });
});

test.describe("the wheel of tools", () => {
  test("holding the key, moving to a tool and letting go", async ({ page }) => {
    await newLesson(page);
    await page.mouse.move(600, 350);
    await page.keyboard.down("q");
    const wheel = page.getByRole("menu", { name: "כלים ליד העכבר" });
    await expect(wheel).toBeVisible();
    const b = (await wheel.getByRole("menuitem", { name: "מחק" }).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
    await page.keyboard.up("q");
    await expect(wheel).toBeHidden();
    await expect(pen(page, "מחק (E)")).toHaveAttribute("aria-pressed", "true");
  });
  test("the right button while a pen is in the hand, and the menu of the place without one", async ({ page }) => {
    await newLesson(page);
    await pen(page, "עט שחור").click();
    await page.mouse.click(600, 350, { button: "right" });
    await page.getByRole("menuitem", { name: "עט 3" }).click();
    await expect(pen(page, "עט אדום")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("v");
    await page.mouse.click(600, 350, { button: "right" });
    await expect(page.getByRole("menuitem", { name: /^משוואה/ })).toBeVisible();
  });
});

test("the wheel that the right button opened is used with the arrows, and a key that is held opens it once", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("p");
  await page.mouse.click(600, 350, { button: "right" });
  const wheel = page.locator(".tool-wheel");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(wheel).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(wheel).toHaveCount(0);
  await expect(pen(page, "עט כחול")).toHaveClass(/on/);
  await page.mouse.move(600, 350);
  await page.keyboard.down("q");
  await wheel.getByRole("menuitem").nth(4).click();
  await page.keyboard.down("q");
  await expect(wheel).toHaveCount(0);
  await page.keyboard.up("q");
});

test("temporary marks go with Esc, and nothing of them is saved", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שלום");
  await page.keyboard.press("w");
  await drag(page, [400, 300], [500, 340], [600, 300]);
  await drag(page, [400, 400], [600, 400]);
  const marks = page.locator(".temp-pen path");
  await expect(marks).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(marks).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".temp-pen")).toHaveCount(0);
  await page.waitForTimeout(900);
  await count(page, 1);
  await page.keyboard.press("w");
  await drag(page, [400, 300], [600, 300]);
  await page.keyboard.press("p");
  await expect(page.locator(".temp-pen")).toHaveCount(0);
});

test.describe("a double click on an empty place", () => {
  const box = (page: Page) => page.locator(".quick-write");
  test("Hebrew is a paragraph, and English or a digit an equation, exactly there", async ({ page }) => {
    await newLesson(page);
    await page.mouse.dblclick(700, 250);
    await page.keyboard.type("נתון ש-$x>0$");
    await page.keyboard.press("Enter");
    await expect(box(page)).toHaveCount(0);
    await expect.poll(() => lines(page)).toEqual(["נתון ש-$x>0$"]);
    await page.mouse.dblclick(500, 350);
    await page.keyboard.type("2x+1=5");
    await page.mouse.click(900, 480);
    await expect(box(page)).toHaveCount(0);
    await expect.poll(() => lines(page)).toEqual(["נתון ש-$x>0$", "2x+1=5"]);
    const [text, eq] = await drawn(page);
    const [a, b] = [await screenBox(page, text), await screenBox(page, eq)];
    expect(Math.abs(a.x + a.width - 700)).toBeLessThan(3);
    expect(Math.abs(b.x - 500)).toBeLessThan(3);
    expect(Math.abs(b.y + b.height / 2 - 350)).toBeLessThan(25);
  });
  test("Esc puts nothing and offers it back, the button switches, and the big editor gets what was written", async ({ page }) => {
    await newLesson(page);
    await page.mouse.dblclick(500, 250);
    await page.keyboard.type("x^2");
    await page.keyboard.press("Escape");
    await expect(page.locator(".toasts")).toContainText("נסגרה בלי להיכנס ללוח");
    await page.mouse.dblclick(500, 250);
    await page.keyboard.type("x=3");
    await box(page).getByRole("button", { name: "לפסקה" }).click();
    await page.keyboard.type("הוא הפתרון");
    await box(page).getByRole("button", { name: "עורך מלא" }).click();
    await expect(page.locator(".editor-dock textarea").first()).toHaveValue("$x=3$ הוא הפתרון");
    await page.keyboard.press("Control+Enter");
    await expect.poll(() => lines(page)).toEqual(["$x=3$ הוא הפתרון"]);
    // to a paragraph and back: still the same equation
    await page.mouse.dblclick(500, 450);
    await page.keyboard.type("1/2");
    await box(page).getByRole("button", { name: "לפסקה" }).click();
    await box(page).getByRole("button", { name: "למשוואה" }).click();
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await lines(page)).at(-1)).toBe("\\frac12");
    // on an item it's still its editor
    const b = await screenBox(page, (await drawn(page))[0]);
    await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
    await expect(box(page)).toHaveCount(0);
    await expect(page.locator(".editor-dock")).toBeVisible();
  });
});

test.describe("lines that are drawn to what is there", () => {
  const ends = (el: Drawn) => [el.points![0], el.points![el.points!.length - 1]].map(([x, y]) => [Math.round(el.x + x), Math.round(el.y + y)]);
  test("a corner, a middle and a right angle, on a page with squares", async ({ page }) => {
    await newLesson(page);
    await page.keyboard.press("r");
    await drag(page, [403, 207], [697, 411]);
    await count(page, 1);
    const [box] = await drawn(page);
    const at = (i: number, j: number) => [Math.round(box.x + i * box.width), Math.round(box.y + j * box.height)];
    const s = await screenBox(page, box);
    const on = (i: number, j: number): [number, number] => [s.x + i * s.width, s.y + j * s.height];
    const near = ([x, y]: [number, number]): [number, number] => [x + 7, y - 6];
    await page.keyboard.press("l");
    await page.mouse.move(...near(on(0, 1)));
    await expect(page.locator(".magnet")).toHaveText("קצה");
    await page.mouse.down();
    await page.mouse.move(...near(on(0.5, 0)), { steps: 8 });
    await expect(page.locator(".magnet")).toHaveText("אמצע");
    await page.mouse.up();
    await count(page, 2);
    expect(ends((await drawn(page))[1])).toEqual([at(0, 1), at(0.5, 0)]);
    // a right angle with the lower side, from a place above it
    await page.keyboard.press("a");
    await page.mouse.move(on(0.8, 0)[0], on(0, 0)[1] - 70);
    await page.mouse.down();
    await page.mouse.move(on(0.8, 1)[0] + 6, on(0, 1)[1] + 5, { steps: 8 });
    await expect(page.locator(".magnet")).toHaveText("מאונך");
    await page.mouse.up();
    await count(page, 3);
    const [from, to] = ends((await drawn(page))[2]);
    expect([to[0], to[1]]).toEqual([from[0], at(0, 1)[1]]);
    // and the arrow is still tied to the side that it reached
    expect((await drawn(page))[2]).toMatchObject({ endBinding: { elementId: box.id } });
    await expect(page.locator(".magnet")).toHaveCount(0);
  });
  test("Ctrl turns it off, and so does the setting", async ({ page }) => {
    await newLesson(page);
    await page.keyboard.press("r");
    await drag(page, [403, 207], [697, 411]);
    await count(page, 1);
    const s = await screenBox(page, (await drawn(page))[0]);
    await page.keyboard.press("l");
    await page.keyboard.down("Control");
    await drag(page, [s.x + 7, s.y - 6], [s.x + 150, s.y - 80]);
    await page.keyboard.up("Control");
    await count(page, 2);
    const line = (await drawn(page))[1];
    const b = await screenBox(page, { ...line, width: 0, height: 0 });
    expect(Math.round(b.x - s.x)).toBe(7);
  });
});

test.describe("reflecting and turning a drawing", () => {
  const corners = (el: Drawn) => el.points!.map(([x, y]) => [Math.round(el.x + x), Math.round(el.y + y)]);
  /** A triangle that isn't symmetric, and an upright line on its right. */
  const draw = async (page: Page) => {
    await newLesson(page);
    await page.keyboard.press("l");
    for (const [x, y] of [[400, 400], [500, 400], [400, 250], [400, 400]]) await page.mouse.click(x, y);
    await page.keyboard.press("Escape");
    await count(page, 1);
    expect((await drawn(page))[0].points![3]).toEqual([0, 0]); // the end goes to the beginning of its own line
    await page.keyboard.press("l");
    await drag(page, [600, 200], [600, 450]);
    await count(page, 2);
    await page.keyboard.press("v");
    const s = await screenBox(page, (await drawn(page))[0]);
    await page.mouse.click(s.x + 40, s.y);
    await page.getByRole("button", { name: "שיקוף וסיבוב" }).click();
    const t = await screenBox(page, (await drawn(page))[1]);
    return { corner: [s.x + 4, s.y - 3] as [number, number], mirror: [t.x + 3, t.y + 90] as [number, number] };
  };
  test("in a line of the board, with the first one too, and back in one step", async ({ page }) => {
    const { mirror } = await draw(page);
    const [was, line] = await drawn(page);
    const at = line.x;
    await page.mouse.move(...mirror);
    await expect(page.locator(".turn .ghost")).toHaveCount(1);
    await page.mouse.click(...mirror);
    await expect.poll(async () => corners((await drawn(page))[0])).toEqual(corners(was).map(([x, y]) => [Math.round(2 * at - x), y]));
    await count(page, 2);
    await page.getByRole("button", { name: "להשאיר גם את המקור" }).click();
    await page.mouse.click(...mirror);
    await count(page, 3);
    await page.keyboard.press("Escape");
    await expect(page.locator(".hand-layer")).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await count(page, 2);
    await page.keyboard.press("Control+z");
    await expect.poll(async () => corners((await drawn(page))[0])).toEqual(corners(was));
  });
  test("a quarter of a turn around a corner", async ({ page }) => {
    const { corner } = await draw(page);
    const was = corners((await drawn(page))[0]);
    await page.getByRole("button", { name: /↻/ }).click();
    await page.mouse.click(...corner);
    const [[x0, y0]] = was;
    await expect.poll(async () => corners((await drawn(page))[0])).toEqual(was.map(([x, y]) => [x0 - (y - y0), y0 + (x - x0)]));
  });
});

test.describe("filling an area", () => {
  /** Three lines that cross, with an area of their own in the middle. */
  const draw = async (page: Page) => {
    await newLesson(page);
    for (const [a, b] of [[[375, 420], [650, 420]], [[400, 460], [520, 200]], [[620, 460], [480, 200]]] as [number, number][][]) {
      await page.keyboard.press("l");
      await page.keyboard.down("Control");
      await drag(page, a, b);
      await page.keyboard.up("Control");
    }
    await count(page, 3);
  };
  const filled = async (page: Page) => (await drawn(page)).filter((el) => el.customData?.fill);
  test("between three lines: it's one group with them, another colour, none, and each in one step", async ({ page }) => {
    await draw(page);
    await page.keyboard.press("b");
    await page.mouse.click(500, 380);
    await count(page, 4);
    const all = await drawn(page);
    expect(all[0].customData?.fill).toBe(true); // under the lines
    expect(new Set(all.map((el) => el.groupIds.join())).size).toBe(1);
    expect([all[0].backgroundColor, all[0].fillStyle]).toEqual(["#a5d8ff", "solid"]);
    await page.getByRole("button", { name: "מקווקו" }).click();
    await page.getByRole("button", { name: "אדום", exact: true }).click();
    await page.mouse.click(500, 380);
    await expect.poll(async () => (await filled(page))[0].fillStyle).toBe("hachure");
    await page.mouse.click(500, 380);
    await count(page, 3);
    await page.keyboard.press("Escape");
    for (const n of [4, 4, 3]) {
      await page.keyboard.press("Control+z");
      await count(page, n);
    }
    expect((await drawn(page)).every((el) => !el.groupIds.length)).toBe(true);
  });
  test("an open place says so, and a line that is erased goes alone", async ({ page }) => {
    await draw(page);
    await page.keyboard.press("b");
    await page.mouse.click(700, 250);
    await expect(page.getByText("השטח הזה לא סגור")).toBeVisible();
    await page.mouse.click(500, 380);
    await count(page, 4);
    await page.keyboard.press("e");
    await drag(page, [385, 400], [385, 440]);
    await count(page, 3);
    expect(await filled(page)).toHaveLength(1);
    await drag(page, [398, 440], [425, 440]);
    await drag(page, [590, 440], [630, 440]);
    await count(page, 0); // and the colour goes with the last one
  });
  test("two areas side by side: one line of the first goes alone", async ({ page }) => {
    await draw(page);
    await page.keyboard.press("b");
    await page.mouse.click(500, 380);
    await count(page, 4);
    await page.keyboard.press("l");
    await page.keyboard.down("Control");
    await drag(page, [385, 440], [500, 230]);
    await page.keyboard.up("Control");
    await page.keyboard.press("b");
    await page.mouse.click(422, 405);
    await count(page, 6);
    expect(await filled(page)).toHaveLength(2);
    await page.keyboard.press("e");
    await drag(page, [560, 330], [610, 330]);
    await count(page, 5);
    expect(await filled(page)).toHaveLength(2);
  });
  test("with the part eraser an outline that is rubbed out takes its colour", async ({ page }) => {
    await setting(page, "eraserPart", true);
    await newLesson(page);
    await page.keyboard.press("l");
    for (const [x, y] of [[420, 400], [460, 400], [420, 360], [420, 400]]) await page.mouse.click(x, y);
    await page.keyboard.press("Escape");
    await count(page, 1);
    await page.keyboard.press("b");
    await page.mouse.click(430, 390);
    await count(page, 2);
    await page.keyboard.press("e");
    await drag(page, [410, 400], [470, 400], [460, 396], [420, 356], [420, 404]);
    await count(page, 0);
  });
  test("a circle that is full is still a circle: it turns with what fills it", async ({ page }) => {
    await newLesson(page);
    await page.keyboard.press("r");
    await drag(page, [400, 250], [600, 330]);
    await count(page, 1);
    await page.keyboard.press("b");
    await page.mouse.click(500, 290);
    await count(page, 2);
    await page.keyboard.press("Escape");
    await page.mouse.click(500, 290);
    await expect(page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" })).toBeVisible();
    await page.getByRole("button", { name: "שיקוף וסיבוב" }).click();
    await page.getByRole("button", { name: /↻/ }).click();
    const [, box] = await drawn(page);
    const s = await screenBox(page, box);
    await page.mouse.click(s.x + 3, s.y + 3);
    await expect.poll(async () => (await drawn(page))[1].angle).toBeCloseTo(Math.PI / 2);
    const [fill, now] = await drawn(page);
    const xs = fill.points!.map((p) => fill.x + p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(box.height, 0);
    expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(now.x + now.width / 2, 0);
  });
});

test("a term and a side light together, also after the equation is changed elsewhere, and a click outside puts them out", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("l");
  for (const [x, y] of [[420, 500], [620, 500], [420, 380], [420, 500]]) await page.mouse.click(x, y);
  await page.keyboard.press("Escape");
  await count(page, 1);
  await equation(page, "a^2+b^2=c^2");
  await count(page, 2);
  const [triangle, eq] = await drawn(page);
  const t = await screenBox(page, triangle);
  const b = await screenBox(page, eq);
  await page.getByRole("button", { name: "עוד פעולות על המשוואה" }).click();
  await page.getByRole("menuitem", { name: /קשר לציור/ }).click();
  const a: [number, number] = [b.x + 10, b.y + b.height * 0.6];
  const side: [number, number] = [t.x + 100, t.y + 3];
  await page.mouse.click(...a);
  await page.mouse.click(...side);
  await expect.poll(async () => ((await drawn(page))[1].customData!.bonds as { key: string; tex: string }[] | undefined)?.map((x) => [x.tex, x.key])).toEqual([["a", "s0"]]);
  await expect(page.locator(".bond-part")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".bond-part")).toHaveCount(0);
  for (const place of [side, a]) {
    await page.mouse.click(...place);
    await expect(page.locator(".bond-part")).toHaveCount(1);
    await expect(page.locator(".bond-marks polyline")).toHaveCount(1);
    await page.mouse.click(900, 250);
    await expect(page.locator(".bond-part")).toHaveCount(0);
  }
  // a frame draws the equation again
  await page.mouse.click(...a);
  await page.keyboard.press("Alt+b");
  await expect.poll(async () => Boolean((await drawn(page))[1].customData!.frame)).toBe(true);
  expect((await drawn(page))[1].customData!.bonds).toHaveLength(1);
});

test("a rectangle with a name and a colour is reflected whole, and its letters stay upright", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("r");
  await drag(page, [400, 260], [560, 340]);
  await count(page, 1);
  await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
  const s = await screenBox(page, (await drawn(page))[0]);
  await page.mouse.click(s.x, s.y);
  await page.locator(".label-field").fill("K");
  await page.keyboard.press("Enter");
  await count(page, 2);
  await page.keyboard.press("Escape");
  await page.keyboard.press("b");
  await page.mouse.click(s.x + 80, s.y + 30);
  await count(page, 3);
  await page.keyboard.press("Escape");
  await page.mouse.click(s.x + 80, s.y + 30);
  await page.getByRole("button", { name: "שיקוף וסיבוב" }).click();
  // a line of one's own, to the right of it
  await drag(page, [700, 200], [700, 420]);
  await expect.poll(async () => (await drawn(page)).find((el) => el.text === "K")!.x).toBeGreaterThan(300);
  const all = await drawn(page);
  const [fill, letter] = [all.find((el) => el.customData?.fill)!, all.find((el) => el.text === "K")!];
  const shape = all.find((el) => !el.customData)!;
  const middle = (el: Drawn) => { const xs = el.points!.map((p) => el.x + p[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  expect([all.length, letter.angle, shape.type]).toEqual([3, 0, "line"]);
  expect(middle(fill)).toBeCloseTo(middle(shape), 0);
  expect(letter.x).toBeGreaterThan(middle(shape) + 60); // it was on the left corner
});
