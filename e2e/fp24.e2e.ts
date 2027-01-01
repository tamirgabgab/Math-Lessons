import { addPage, boardReady, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, select, setting, test } from "./app";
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

test("a tangent by a click on the graph, and its equation on the board", async ({ page }) => {
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  const frame = page.frameLocator("iframe.graph-frame");
  await expect(frame.locator("#calc")).toContainText("y=x^{2}");
  const graph = page.locator(".context-bar");
  await graph.getByRole("button", { name: "משיק ונורמל" }).click();
  const panel = page.getByRole("complementary", { name: "משיק ונורמל בגרף" });
  await expect(panel.getByRole("button", { name: "מחכה ללחיצה על הגרף…" })).toBeVisible();
  const scale = await frame.locator("#calc").evaluate((e) => [e.getBoundingClientRect().width, e.clientWidth]);
  expect(scale[0]).toBeGreaterThan(0);
  // (1, 1) of the fake graph
  await frame.locator("#calc").click({ position: { x: 330, y: 120 } });
  await expect(frame.locator("#calc")).toContainText("x_{t1}=1");
  await shot(page, "tangent");
  await panel.getByRole("button", { name: "החלף לנורמל" }).click();
  await expect(frame.locator("#calc")).toContainText("=0");
  await panel.getByRole("button", { name: "החלף למשיק" }).click();
  await panel.getByRole("button", { name: "משוואה ללוח" }).click();
  await expect.poll(async () => (await lines(page)).map(plain)).toContain("y=2x-1");
  await panel.getByRole("button", { name: "מחק" }).click();
  await expect(frame.locator("#calc")).not.toContainText("t1");
  await expect(frame.locator("#calc")).toContainText("y=x^{2}");
});

const texts = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.type === "text").map((e) => (e as unknown as { text: string }).text).sort();
const arrows = async (page: Page) => (await elementsOf(page, T)).filter((e) => e.type === "arrow");
async function arrow(page: Page, [x1, y1]: number[], [x2, y2]: number[]) {
  await page.keyboard.press("a");
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
  await page.mouse.move(x2, y2, { steps: 4 });
  await page.mouse.up();
}

test("a drawn arrow gets its components, and several arrows their sum", async ({ page }) => {
  const bar = page.locator(".vector-bar");
  const components = page.locator(".context-bar").getByRole("button", { name: "רכיבים" });
  await arrow(page, [500, 400], [660, 300]);
  await components.click();
  await expect(bar.getByLabel("שם")).toHaveValue("F");
  await bar.getByLabel("גודל").press("Enter");
  await expect.poll(() => texts(page)).toEqual(["F", "F cos α", "F sin α", "α"]);
  expect(await arrows(page)).toHaveLength(3);
  await shot(page, "vector-letters");
  // the numbers come instead of the letters, and nothing is left from before
  await components.click();
  await bar.getByLabel("גודל").fill("10 N");
  await bar.getByLabel("זווית", { exact: true }).fill("30");
  await shot(page, "vector-bar");
  await bar.getByLabel("גודל").press("Enter");
  await expect.poll(() => texts(page)).toEqual(["30°", "F = 10 N", "F cos 30° = 8.66 N", "F sin 30° = 5 N"]);
  expect(await arrows(page)).toHaveLength(3);
  const [first] = await arrows(page);
  expect(Math.atan2(first.height, first.width)).toBeCloseTo(Math.PI / 6);
  await shot(page, "vector-numbers");
  await page.keyboard.press("Control+z");
  await expect.poll(() => texts(page)).toContain("F cos α");
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => texts(page)).toContain("30°");

  // a second one from the same point, and the sum of the two
  await page.keyboard.press("Escape");
  await arrow(page, [500, 400], [350, 400]);
  await components.click();
  await expect(bar.getByLabel("שם")).toHaveValue("F_1");
  await bar.getByLabel("גודל").fill("5 N");
  await bar.getByLabel("גודל").press("Enter");
  await expect.poll(() => texts(page)).toContain("F₁ = 5 N");
  await page.keyboard.press("Control+a");
  const sum = page.locator(".context-bar").getByRole("button", { name: "שקול" });
  await sum.click();
  await expect.poll(async () => (await elementsOf(page, T)).flatMap((e) => (e.customData?.latex ? [plain(String(e.customData.latex))] : []))).toEqual([r`R_x=10\cos30^\circ-5=3.66\,\textN`, r`R_y=10\sin30^\circ=5\,\textN`, r`R=\sqrtR_x^2+R_y^2=\sqrt3.66^2+5^2=6.2\,\textN`, r`\tan\theta=|\fracR_yR_x|=1.37\\Rightarrow\\theta=53.79^\circ`]);
  expect(await texts(page)).toContain("R = 6.2 N");
  await page.keyboard.press("Escape");
  await shot(page, "vector-sum");
});

test("a weight on an inclined plane is divided along it", async ({ page }) => {
  await arrow(page, [600, 250], [601, 450]);
  await page.locator(".context-bar").getByRole("button", { name: "רכיבים" }).click();
  const bar = page.locator(".vector-bar");
  await bar.getByLabel("שם").fill("mg");
  await bar.getByLabel("זווית", { exact: true }).fill("30");
  await bar.getByLabel("הטיית הצירים").fill("30");
  await expect(bar.getByLabel("הזווית עם")).toHaveValue("y");
  await bar.getByRole("button", { name: "צייר רכיבים" }).click();
  await expect.poll(() => texts(page)).toEqual(["30°", "mg", "mg cos 30°", "mg sin 30°"]);
  await shot(page, "vector-plane");
  await page.locator(".context-bar").getByRole("button", { name: "רכיבים" }).click();
  await bar.getByRole("button", { name: "הסר רכיבים" }).click();
  await expect.poll(async () => (await elementsOf(page, T)).map((e) => e.type)).toEqual(["arrow"]);
  // another page under the open bar
  await page.locator(".context-bar").getByRole("button", { name: "רכיבים" }).click();
  await addPage(page);
  await expect(bar).toHaveCount(0);
  await expect(page.locator(".canvas-wrap")).toBeVisible();
});

test("the click that is waited for isn't lost when the graph moves beside the board", async ({ page }) => {
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  await expect(page.frameLocator("iframe.graph-frame").locator("#calc")).toContainText("y=x^{2}");
  await page.locator(".context-bar").getByRole("button", { name: "משיק ונורמל" }).click();
  await page.locator(".graph-expand[title^=\"חצי מסך\"]").click();
  const calc = page.locator(".docked-graph").frameLocator("iframe").locator("#calc");
  await expect(calc).toContainText("y=x^{2}");
  await calc.click({ position: { x: 330, y: 120 } });
  await expect(calc).toContainText("x_{t1}=1");
});

test("an arrow with components is still a drawing: it sticks to its item, and tidying leaves it", async ({ page }) => {
  await equation(page, "a+b+c=d+e+f");
  await page.keyboard.press("Escape");
  const box = await screenBox(page, await item(page, "a+b+c=d+e+f"));
  await arrow(page, [box.x + box.width / 2 + 60, box.y - 60], [box.x + box.width / 2, box.y + box.height / 2]);
  await page.locator(".context-bar").getByRole("button", { name: "רכיבים" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toContain("F cos α");
  await page.mouse.click(450, 600);
  const group = async (type: string) => (await elementsOf(page, T)).filter((e) => e.type === type).map((e) => (e as unknown as { groupIds: string[] }).groupIds.at(-1));
  await expect.poll(async () => { const [own] = await group("image"); return own !== undefined && (await group("arrow")).every((g) => g === own) ? "one" : JSON.stringify([own, await group("arrow")]); }).toBe("one");
  const apart = async () => { const now = await elementsOf(page, T); const [own, tip] = [now.find((e) => e.type === "image")!, now.find((e) => e.customData?.vector)!]; return [tip.x - own.x, tip.y - own.y].map(Math.round); };
  const before = await apart();
  await page.keyboard.press("Alt+o");
  await page.waitForTimeout(800);
  expect(await apart()).toEqual(before);
});

test("a name on an arrow that has components leaves them, and taking them away leaves the name", async ({ page }) => {
  await arrow(page, [600, 400], [700, 320]);
  const bar = page.locator(".context-bar");
  await bar.getByRole("button", { name: "רכיבים" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toContain("F cos α");
  const parts = await texts(page);
  await page.keyboard.press("Escape");
  await bar.getByRole("button", { name: "שמות וקווי עזר" }).click();
  await page.locator(".label-dot").first().click();
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toEqual(expect.arrayContaining([...parts, "A"]));
  await page.keyboard.press("Escape");
  await bar.getByRole("button", { name: "רכיבים" }).click();
  await page.locator(".vector-bar").getByRole("button", { name: "הסר" }).click();
  await expect.poll(() => texts(page)).toEqual(["A"]);
});

test("forces on a photo are added while only the photo is what is selected", async ({ page }) => {
  await setting(page, "panelsStay", true); // the size of the graph is by the width of the board
  await page.reload();
  await boardReady(page);
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  await expect(page.frameLocator("iframe.graph-frame").locator("#calc")).toContainText("y=x^{2}");
  await page.locator(".graph-expand", { hasText: "צייר עליו" }).click();
  const photo = async () => (await elementsOf(page, T)).find((e) => e.customData?.kind === "photo");
  await expect.poll(photo).toBeTruthy();
  const box = await screenBox(page, (await photo())!);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  for (const to of [[x + 80, y], [x, y - 60]]) await arrow(page, [x, y], to);
  await page.mouse.click(420, 640);
  const groups = async () => (await elementsOf(page, T)).filter((e) => e.type === "arrow").map((e) => (e as unknown as { groupIds: string[] }).groupIds.length);
  await expect.poll(groups).toEqual([1, 1]);
  await page.mouse.click(x - 60, y + 60);
  await page.locator(".context-bar").getByRole("button", { name: "שקול" }).click();
  await expect.poll(() => texts(page)).toEqual(["R", "θ"]);
  const [own, ...all] = (await elementsOf(page, T)).filter((e) => e.customData?.kind === "photo" || e.type === "arrow").map((e) => (e as unknown as { groupIds: string[] }).groupIds.at(-1));
  expect(new Set([own, ...all]).size).toBe(1);
  // one of them alone, by a double click
  await page.mouse.click(420, 640);
  await page.mouse.dblclick(x + 60, y);
  await page.locator(".context-bar").getByRole("button", { name: "רכיבים" }).click();
  await expect(page.locator(".vector-bar")).toBeVisible();
});
