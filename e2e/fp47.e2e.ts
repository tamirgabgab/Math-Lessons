import type { Page } from "@playwright/test";
import { elementsOf, expect, lines, newLesson, pick, setting, test } from "./app";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
type At = [number, number];
type Drawn = { id: string; type: string; x: number; y: number; width: number; height: number; text?: string; strokeColor: string; customData?: Record<string, unknown> };
const drawn = async (page: Page) => (await elementsOf(page, "שיעור בדיקה")) as unknown as Drawn[];
const count = (page: Page, n: number) => expect.poll(async () => (await drawn(page)).length).toBe(n);
const texts = (page: Page) => expect.poll(async () => (await drawn(page)).flatMap((el) => el.text ?? []).sort());
async function drag(page: Page, a: At, b: At) {
  await page.mouse.move(...a);
  await page.mouse.down();
  await page.mouse.move(...b, { steps: 8 });
  await page.mouse.up();
}
async function draw(page: Page, key: string, a: At, b: At) {
  const before = (await drawn(page)).length;
  await page.keyboard.press(key);
  await drag(page, a, b);
  await count(page, before + 1);
}
const bar = (page: Page, name: string) => page.getByRole("toolbar", { name, exact: true });

test.describe("a drawing", () => {
  test.beforeEach(async ({ page }) => {
    // the whole board is free
    await setting(page, "panelOpen", false);
    await newLesson(page);
  });

  test("a point that divides a side by a ratio, with the parts written beside it", async ({ page }) => {
    await draw(page, "r", [300, 250], [600, 400]);
    await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
    const tool = bar(page, "שמות ומידות");
    await tool.getByRole("button", { name: "חלוקה ביחס" }).click();
    const sides = page.locator(".label-dot");
    await expect(sides).toHaveCount(4);
    await sides.first().click();
    const field = page.getByRole("textbox", { name: "היחס" });
    await field.fill("abc");
    await field.press("Enter");
    await expect(page.locator(".toast", { hasText: "יחס" })).toBeVisible();
    await field.fill("2:1");
    await field.press("Enter");
    await count(page, 5); // the point, its letter and the two parts
    await texts(page).toEqual(["2x", "E", "x"]);
    const point = (await drawn(page)).find((el) => el.type === "ellipse")!;
    const box = (await drawn(page)).find((el) => el.type === "rectangle" || el.type === "line")!;
    expect(point.x + point.width / 2 - box.x).toBeCloseTo(box.width * (2 / 3), 0);
    await shot(page, "ratio");
    await page.getByRole("button", { name: /מחיקת נקודה/ }).click();
    await count(page, 1);
  });

  test("a sector: two clicks, a typed angle, the segment, and the formulas", async ({ page }) => {
    await page.keyboard.press("o");
    await page.keyboard.down("Shift");
    await drag(page, [400, 200], [600, 400]);
    await page.keyboard.up("Shift");
    await count(page, 1);
    await page.getByRole("button", { name: "צורות", exact: true }).click();
    await page.getByRole("menuitem", { name: /גזרה במעגל/ }).click();
    const tool = bar(page, "גזרה במעגל");
    await page.mouse.click(600, 292);
    await page.mouse.move(520, 195);
    await shot(page, "sector-between");
    await page.mouse.click(500, 192); // the circle begins on the grid
    await texts(page).toEqual(["r"]);
    await shot(page, "sector");
    await tool.getByLabel("זווית").fill("60");
    await tool.getByLabel("זווית").press("Enter");
    await texts(page).toEqual(["60°", "r"]);
    await tool.getByRole("button", { name: "רדיאנים" }).click();
    await texts(page).toEqual(["r", "π/3"]);
    await tool.getByRole("button", { name: "מקטע" }).click();
    await expect.poll(async () => (await drawn(page)).some((el) => (el.customData?.sector as { segment?: boolean } | undefined)?.segment || JSON.stringify(el.customData ?? {}).includes('"segment":true'))).toBe(true);
    await shot(page, "segment");
    // closed, and opened again by a click inside it
    await page.mouse.click(700, 500);
    await expect(tool.getByLabel("זווית")).toHaveCount(0);
    await page.mouse.click(546, 212);
    await expect(tool.getByLabel("זווית")).toHaveValue("π/3");
    // the fill tool takes its colour and not what it is
    await page.keyboard.press("b");
    await page.mouse.click(546, 212);
    await expect.poll(async () => (await drawn(page)).filter((el) => el.customData?.sector).map((el) => (el as { backgroundColor?: string }).backgroundColor)).toEqual(["transparent"]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "צורות", exact: true }).click();
    await page.getByRole("menuitem", { name: /גזרה במעגל/ }).click();
    await page.mouse.click(546, 212);
    await expect(tool.getByLabel("זווית")).toHaveValue("π/3");
    await tool.getByRole("button", { name: "כתוב אורך קשת ושטח" }).click();
    await expect(tool).toHaveCount(0);
    await expect.poll(async () => (await lines(page)).filter((l) => l.includes("\\pi")).length).toBe(2);
    await shot(page, "sector-lines");
  });
});

const simOf = async (page: Page, sim: string) => (await drawn(page)).map((e) => e.customData as { sim?: string; state?: Record<string, unknown> } | undefined).find((d) => d?.sim === sim)?.state;
async function openSim(page: Page, title: string) {
  await pick(page, "כלים", "הדמיות");
  const panel = page.getByRole("complementary", { name: "הדמיות" });
  await panel.getByRole("button", { name: title, exact: true }).click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const body = page.locator(".sim-body");
  await expect(body).toBeVisible();
  return body;
}
/** A place in the picture, in its own units. */
async function inPicture(page: Page, x: number, y: number): Promise<At> {
  return page.locator(".sim-body svg.sim-picture").evaluate((svg, [px, py]) => {
    const p = new DOMPoint(px, py).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    return [p.x, p.y] as [number, number];
  }, [x, y]);
}

test.describe("simulations and the chain rule", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await newLesson(page);
  });

  test("a function as arrows: an arrow is dragged and another one is deleted", async ({ page }) => {
    const body = await openSim(page, "פונקציה כחיצים בין שתי קבוצות");
    const field = body.getByLabel("חיצים", { exact: true });
    await body.getByLabel("A", { exact: true }).fill("1, 2");
    await body.getByLabel("A", { exact: true }).press("Enter");
    await body.getByLabel("B", { exact: true }).fill("a, b");
    await body.getByLabel("B", { exact: true }).press("Enter");
    await field.fill("1:a");
    await field.press("Enter");
    await expect.poll(async () => (await simOf(page, "mapping"))?.arrows).toBe("1:a");
    const place = async (name: RegExp) => (await body.locator("svg.sim-picture text").filter({ hasText: name }).first().boundingBox())!;
    const [two, b] = [await place(/2/), await place(/b/)];
    await drag(page, [two.x + two.width + 16, two.y + two.height / 2], [b.x - 16, b.y + b.height / 2]);
    await expect.poll(async () => (await simOf(page, "mapping"))?.arrows).toBe("1:a, 2:b");
    await shot(page, "mapping");
    await page.mouse.click((two.x + b.x) / 2, two.y + two.height / 2);
    await expect.poll(async () => (await simOf(page, "mapping"))?.arrows).toBe("1:a");
    await body.getByRole("button", { name: "פונקציה?" }).first().click();
    await expect(body.locator(".sim-facts")).toContainText("לא יוצא חץ מ-");
    await shot(page, "mapping-broken");
  });

  test("paths in a grid: a click on a node, and the number of paths is covered", async ({ page }) => {
    const body = await openSim(page, "מסלולים ברשת");
    await expect(body.locator(".sim-facts")).not.toContainText("35");
    await page.mouse.click(...(await inPicture(page, 320, 236)));
    await expect.poll(async () => { const s = await simOf(page, "grid-paths"); return [s?.x, s?.y]; }).toEqual([2, 1]);
    await expect(body.locator(".sim-picture")).toContainText("3 = 2 + 1");
    await body.getByRole("button", { name: /מסלולים מ-A ל-B/ }).click();
    await expect(body.locator(".sim-facts")).toContainText("35");
    await shot(page, "grid");
  });

  test("the tree of the chain rule: a path, all the paths, and the formula under it", async ({ page }) => {
    await pick(page, "כלים", "כלל השרשרת");
    const panel = page.getByRole("complementary", { name: "כלל השרשרת" });
    await shot(page, "chain-panel");
    await panel.getByRole("button", { name: "הוסף את העץ ללוח" }).click();
    const branches = async () => (await drawn(page)).filter((e) => e.customData?.chain);
    await expect.poll(async () => (await branches()).length).toBe(4);
    await page.locator(".context-bar").getByRole("button", { name: "מסלולים בעץ" }).click();
    const tool = bar(page, "מסלולים בעץ");
    const dots = page.locator(".label-dot[data-pick]");
    await expect(dots).toHaveCount(2);
    await expect(tool.getByRole("button", { name: "בתנאי" })).toHaveCount(0);
    await dots.first().click();
    await shot(page, "chain-one");
    await dots.nth(1).click();
    await shot(page, "chain-all");
    await tool.getByRole("button", { name: "כתוב מתחת לעץ" }).click();
    await expect.poll(async () => (await lines(page)).find((l) => l.startsWith("\\frac{dz}{dt}="))).toContain("2 x y\\cdot \\left(-\\sin t\\right)");
    expect((await branches()).every((b) => b.strokeColor !== "#1e1e1e")).toBe(true);
    await page.keyboard.press("Escape");
    await shot(page, "chain-board");
  });
});
