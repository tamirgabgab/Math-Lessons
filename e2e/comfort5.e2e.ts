import type { Page } from "@playwright/test";
import { FAKE_DESMOS, boardReady, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, select, stored, test } from "./app";

const T = "שיעור בדיקה";
type Spot = [number, number];
const types = async (page: Page) => (await elementsOf(page, T)).map((x) => x.type);
const latexes = (page: Page) => expect.poll(() => lines(page));
const pin = (page: Page) => page.getByRole("region", { name: "שאלה נעוצה" });

async function stroke(page: Page, points: Spot[], hold = 0) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  if (hold) await expect(page.locator(".straight-view path")).toHaveCount(1);
  await page.mouse.up();
}
/** A box around the middle of the board selects everything. */
async function selectAll(page: Page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+a");
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test("clearing the handwriting leaves the equations, and only the selected item when there is one", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x+1=5");
  await equation(page, "y=2");
  const place = async (latex: string) => screenBox(page, (await elementsOf(page, T)).find((e) => e.customData?.latex === latex)!);
  await page.keyboard.press("p");
  for (const latex of ["x+1=5", "y=2"]) {
    const b = await place(latex);
    await stroke(page, [[b.x + 5, b.y + b.height - 3], [b.x + b.width - 5, b.y + b.height - 5]]);
  }
  await stroke(page, [[600, 550], [750, 560]]);
  await expect.poll(async () => (await types(page)).sort()).toEqual(["freedraw", "freedraw", "freedraw", "image", "image"]);
  await page.keyboard.press("v");
  await select(page, "x+1=5");
  await page.keyboard.press("Alt+6");
  await expect(page.locator(".toast")).toContainText("רק ממה שמסומן");
  await expect.poll(async () => (await types(page)).filter((x) => x === "freedraw").length).toBe(2);
  await page.mouse.click(500, 640);
  await page.keyboard.press("Alt+6");
  await expect.poll(async () => types(page)).toEqual(["image", "image"]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await types(page)).filter((x) => x === "freedraw").length).toBe(2);
  // choosing another item is a step of its own in Excalidraw
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await types(page)).filter((x) => x === "freedraw").length).toBe(3);
});

test("lines become a system and come back as lines, each with one undo", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x+y=3");
  await equation(page, "x-y=1");
  await selectAll(page);
  await page.locator(".context-bar").getByRole("button", { name: "חבר למערכת" }).click();
  await latexes(page).toEqual([String.raw`\begin{cases}x+y=3\\x-y=1\end{cases}`]);
  await page.keyboard.press("Control+z");
  await latexes(page).toEqual(["x+y=3", "x-y=1"]);
  await page.keyboard.press("Control+Shift+z");
  await latexes(page).toHaveLength(1);
  await itemAction(page, "פרק לשורות");
  await latexes(page).toEqual(["x+y=3", "x-y=1"]);
  const [a, b] = (await elementsOf(page, T)).sort((p, q) => p.y - q.y);
  expect(b.y).toBeGreaterThan(a.y + a.height);
  expect(b.x).toBeCloseTo(a.x);
});

test("a long equation goes to two rows and back, and stays one equation", async ({ page }) => {
  const long = String.raw`y=x^4-3x^3+2x^2-5x+7+\frac{1}{x}-\frac{3}{x+2}+\sqrt{x^2+1}-\sin(2x+1)+\cos(3x-4)`;
  await newLesson(page);
  await equation(page, "x=1");
  await select(page, "x=1");
  await expect(page.locator(".context-bar")).toBeVisible();
  await expect(page.locator(".context-bar").getByRole("button", { name: "שבור שורה" })).toHaveCount(0);
  await equation(page, long);
  const one = (await elementsOf(page, T)).find((e) => e.customData?.latex === long)!;
  await select(page, long);
  await itemAction(page, "שבור שורה");
  const now = async () => (await elementsOf(page, T)).find((e) => e.customData?.latex === long)!;
  await expect.poll(async () => (await now()).customData!.broken).toBe(true);
  const two = await now();
  expect(two.id).toBe(one.id);
  expect(two.width).toBeLessThan(one.width * 0.8);
  expect(two.y).toBeCloseTo(one.y);
  await itemAction(page, "חבר לשורה אחת");
  await expect.poll(async () => Math.round((await now()).width)).toBe(Math.round(one.width));
});

test("names and sizes on a drawn triangle go with it", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("p");
  await stroke(page, [[400, 420], [640, 420], [400, 230], [400, 418]], 1);
  await expect.poll(async () => types(page)).toEqual(["line"]);
  await page.keyboard.press("v");
  await page.mouse.click(520, 420);
  await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
  const field = page.locator(".label-field");
  await expect(page.locator(".label-dot")).toHaveCount(9);
  for (const [name, text] of [["קודקוד 1", null], ["קודקוד 2", null], ["קודקוד 3", "K"], ["צלע 1", "x+2"], ["זווית 1", "90"], ["זווית 2", "40"]] as const) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(field).toBeFocused();
    if (text) await field.fill(text);
    await field.press("Enter");
    await expect(field).toHaveCount(0);
  }
  const texts = async () => (await elementsOf(page, T)).filter((e) => e.type === "text").map((e) => (e as unknown as { text: string }).text);
  await expect.poll(texts).toEqual(expect.arrayContaining(["A", "B", "K", "x+2", "40°"]));
  expect(await texts()).toHaveLength(5);
  // one group, so all of it moves together
  const before = await elementsOf(page, T);
  expect(new Set(before.map((e) => JSON.stringify((e as unknown as { groupIds: string[] }).groupIds))).size).toBe(1);
  // Esc leaves what was there, and an empty field takes it away
  await page.getByRole("button", { name: "צלע 1: x+2" }).click();
  await field.fill("77");
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  await page.getByRole("button", { name: "קודקוד 2: B" }).click();
  await field.fill("");
  await field.press("Enter");
  await expect.poll(async () => (await texts()).sort()).toEqual(["40°", "A", "K", "x+2"]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".label-dot")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect.poll(texts).toContain("B");
  // it opens again on a shape that has names
  await page.keyboard.press("Escape");
  await page.mouse.click(520, 420);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await elementsOf(page, T)).every((e, i) => Math.abs(e.x - before[i].x) > 0.5)).toBe(true);
  await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
  await expect(page.locator(".label-dot")).toHaveCount(9);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+6");
  await expect.poll(async () => types(page)).toEqual([]);
});

test("a pinned graph stays pinned while it's drawn on, also after undo", async ({ page, context }) => {
  const dot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await context.route("https://www.desmos.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE_DESMOS.replace("f(null)", `f("${dot}")`) }));
  await newLesson(page);
  await page.keyboard.press("Alt+g");
  await expect.poll(async () => types(page)).toEqual(["embeddable"]);
  const id = (await elementsOf(page, T))[0].id;
  const b = await screenBox(page, (await elementsOf(page, T))[0]);
  await page.mouse.click(b.x + b.width / 2, b.y + 8);
  await page.keyboard.press("Alt+4");
  await expect(pin(page)).toBeVisible();
  const draw = page.getByRole("button", { name: "צייר עליו" });
  await expect(async () => {
    await draw.dispatchEvent("click", undefined, { timeout: 1000 }); // the pinned window is over it
    await expect(draw).toBeHidden({ timeout: 1500 });
  }).toPass();
  await expect.poll(async () => types(page)).toEqual(["image"]);
  await expect(pin(page)).toBeVisible();
  const saved = await stored(page, T);
  expect(saved!.pages[0].elements.map((e) => e.id)).toEqual([id]);
  expect(saved!.pages[0].pin).toBe(id);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => types(page)).toEqual(["embeddable"]);
  await expect(page.locator(".excalidraw__embeddable-container iframe")).toHaveCount(1);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(async () => types(page)).toEqual(["image"]);
  await expect(pin(page)).toBeVisible();
  await page.reload();
  await boardReady(page);
  await expect(pin(page)).toBeVisible();
});

const line = async (page: Page, latex: string) => (await elementsOf(page, T)).find((e) => e.customData?.latex === latex)!;
const texts = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.type === "text").map((e) => (e as unknown as { text: string }).text);
const spot = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** A rectangle, by the tool of the shapes. */
async function rectangle(page: Page, from: Spot, to: Spot) {
  await page.mouse.move(700, 660);
  await page.keyboard.press("r");
  await stroke(page, [from, to]);
}

test("what was typed on a shape is kept however the tool is closed, and letters aren't repeated", async ({ page }) => {
  await newLesson(page);
  await rectangle(page, [600, 250], [800, 400]);
  const labels = page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" });
  await labels.click();
  const field = page.locator(".label-field");
  await spot(page, "קודקוד 1").click();
  await field.fill("B");
  await spot(page, "קודקוד 2").click();
  await expect.poll(async () => (await texts(page)).sort()).toEqual(["A", "B"]);
  await spot(page, "צלע 1").click();
  await field.fill("77");
  await page.getByRole("button", { name: "סיום (Esc)" }).click();
  await expect.poll(async () => (await texts(page)).sort()).toEqual(["77", "A", "B"]);
  await labels.click();
  await spot(page, "צלע 2").click();
  await field.fill("55");
  await page.mouse.click(500, 550);
  await expect(field).toHaveCount(0);
  await expect.poll(async () => (await texts(page)).sort()).toEqual(["55", "77", "A", "B"]);
  await expect(page.locator(".context-bar")).toHaveCount(0); // the click on an empty place still means that nothing is selected
});

test("a named shape on an equation stays whole when the equation becomes a part of a system, and the eraser takes it with its names", async ({ page }) => {
  await newLesson(page);
  await equation(page, "x=1");
  await equation(page, "[x+1]^2=4");
  const b = await screenBox(page, await line(page, "[x+1]^2=4"));
  await rectangle(page, [b.x - 6, b.y - 5], [b.x + b.width + 6, b.y + b.height + 5]);
  await page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" }).click();
  await spot(page, "צלע 2").click();
  await page.locator(".label-field").fill("5");
  await page.locator(".label-field").press("Enter");
  await expect.poll(async () => texts(page)).toEqual(["5"]);
  await page.mouse.click(700, 600);
  const groups = async () => (await elementsOf(page, T)).filter((e) => e.type !== "image").map((e) => (e as unknown as { groupIds: string[] }).groupIds);
  await expect.poll(async () => (await groups()).every((g) => g.length === 2)).toBe(true); // it's on the equation now
  await selectAll(page);
  await page.locator(".context-bar").getByRole("button", { name: "חבר למערכת" }).click();
  await latexes(page).toContain(String.raw`\begin{cases}x=1\\{}[x+1]^2=4\end{cases}`);
  const [shape, text] = await groups();
  expect(shape).toHaveLength(1);
  expect(text).toEqual(shape);
  await page.keyboard.press("Control+z");
  await latexes(page).toContain("[x+1]^2=4");
  await page.mouse.click(700, 600);
  await page.keyboard.press("e");
  await stroke(page, [[b.x + b.width + 6, b.y - 25], [b.x + b.width + 6, b.y + 4]]);
  await expect.poll(async () => types(page)).toEqual(["image", "image"]);
});

test("a system of equations side by side moves down what is under it, and an arrow that was cleared doesn't hold its line", async ({ page }) => {
  await newLesson(page);
  for (const latex of ["a=1", "b=2", "c=3", "d=4"]) await equation(page, latex);
  const b = await screenBox(page, await line(page, "b=2"));
  await page.mouse.move(700, 660);
  await page.keyboard.press("a");
  await stroke(page, [[b.x + b.width + 160, b.y + b.height / 2], [b.x + b.width + 4, b.y + b.height / 2]]);
  await expect.poll(async () => types(page)).toContain("arrow");
  await page.mouse.click(900, 600);
  await page.keyboard.press("Alt+6");
  await expect.poll(async () => types(page)).not.toContain("arrow");
  const c = (await line(page, "c=3")).y;
  await select(page, "b=2");
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await line(page, "c=3")).y).toBeLessThan(c - 5);
  // beside the first line
  const from = await screenBox(page, await line(page, "c=3"));
  const a = await screenBox(page, await line(page, "a=1"));
  await page.mouse.click(900, 600);
  await stroke(page, [[from.x + 15, from.y + from.height / 2], [a.x + a.width + 115, a.y + a.height / 2]]);
  await expect.poll(async () => (await line(page, "c=3")).x).toBeGreaterThan((await line(page, "a=1")).x + 50);
  await page.mouse.click(900, 600);
  await select(page, "a=1");
  await page.keyboard.down("Shift");
  await select(page, "c=3");
  await page.keyboard.up("Shift");
  await page.locator(".context-bar").getByRole("button", { name: "חבר למערכת" }).click();
  await latexes(page).toHaveLength(2);
  const [system, d] = [(await elementsOf(page, T)).find((e) => String(e.customData?.latex).includes("cases"))!, await line(page, "d=4")];
  expect(d.y).toBeGreaterThanOrEqual(system.y + system.height);
});

test("a ready figure has no places for names", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+p");
  await page.getByRole("dialog").locator(".btn.primary").last().click();
  await expect.poll(async () => types(page)).toContain("text");
  await expect(page.locator(".context-bar").getByRole("button", { name: "ערוך ציור" })).toBeVisible();
  await expect(page.locator(".context-bar").getByRole("button", { name: "שמות וקווי עזר" })).toHaveCount(0);
});
