import type { Page } from "@playwright/test";
import { elementsOf, equation, expect, newLesson, pick, setting, test } from "./app";

const field = (page: Page) => page.locator(".eq-dock math-field");
const valueOf = (page: Page) => field(page).evaluate((mf) => (mf as unknown as { value: string }).value.replace(/\\placeholder\{\}/g, "□").replace(/\s/g, ""));
async function openEditor(page: Page) {
  await page.locator(".topbar button", { hasText: "משוואה" }).first().click();
  await expect(field(page)).toBeFocused();
}
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await (key.length > 1 ? page.keyboard.press(key) : page.keyboard.type(key));
};

test("a matrix is filled with Tab, and grows from its last cell", async ({ page }) => {
  await newLesson(page);
  await openEditor(page);
  await expect(page.locator(".cell-tools")).toHaveCount(0);
  await page.getByRole("tab", { name: "וקטורים ומטריצות" }).click();
  await page.getByLabel("מספר השורות").selectOption("2");
  await page.getByLabel("מספר העמודות").selectOption("2");
  await page.getByRole("button", { name: "הוסף מטריצה" }).click();
  await press(page, "1", "Tab", "2", "Tab", "3", "Tab", "4", "Tab");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&2\\\\3&4\\\\□&□\\end{pmatrix}");
  await press(page, "5", "Tab", "6", "Shift+Tab", "Shift+Tab", "0");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&2\\\\3&40\\\\5&6\\end{pmatrix}");
  // the buttons work on the row and the column of the caret
  const button = (name: string) => page.locator(".cell-tools").getByRole("button", { name, exact: true });
  await button("− עמודה").click();
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1\\\\3\\\\5\\end{pmatrix}");
  await expect(button("− עמודה")).toBeDisabled();
  await button("+ עמודה").click();
  await press(page, "7");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\3&7\\\\5&\\end{pmatrix}");
  await button("− שורה").click();
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\5&\\end{pmatrix}");
  // one undo brings back the row, with what was typed last
  await page.keyboard.press("Control+z");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\3&7\\\\5&\\end{pmatrix}");
  await page.keyboard.press("Control+y");
  // Tab still completes a command
  await press(page, "\\", "a", "l", "p", "Tab", "Space");
  expect(await valueOf(page)).toContain("\\alpha");
  await press(page, "Backspace");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\5&\\end{pmatrix}");
  // a row that was left empty goes away, and the caret leaves the matrix
  await press(page, "Tab", "Tab", "Tab");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\5&\\\\□&□\\end{pmatrix}");
  await press(page, "Tab", "Tab", "=", "A");
  expect(await valueOf(page)).toBe("\\begin{pmatrix}1&\\\\5&\\end{pmatrix}=A");
  await expect(page.locator(".cell-tools")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveCount(0);
});

test("a column of an augmented matrix keeps its line, and Tab stops at an empty place", async ({ page }) => {
  await newLesson(page);
  await openEditor(page);
  const code = page.getByLabel("קוד LaTeX");
  if (!(await code.isVisible())) await page.getByRole("button", { name: "קוד LaTeX" }).click();
  const caret = async (position: number) => {
    await field(page).focus();
    await expect(field(page)).toBeFocused();
    await page.waitForTimeout(100); // MathLive puts the caret in its place when it gets the focus
    await field(page).evaluate((mf, position) => void Object.assign(mf, { position }), position);
  };
  await code.fill("\\begin{array}{cc|c}1&2&3\\\\4&5&6\\end{array}");
  await caret(4);
  await page.locator(".cell-tools").getByRole("button", { name: "+ עמודה" }).click();
  await expect.poll(() => valueOf(page)).toBe("\\begin{array}{ccc|c}1&2&&3\\\\4&5&&6\\end{array}");
  await page.locator(".cell-tools").getByRole("button", { name: "− עמודה" }).click();
  await expect.poll(() => valueOf(page)).toBe("\\begin{array}{cc|c}1&2&3\\\\4&5&6\\end{array}");
  await code.fill("\\begin{cases}\\frac{\\placeholder{}}{\\placeholder{}}\\\\y\\end{cases}");
  await caret(3);
  await press(page, "1", "Tab", "2", "Tab", "3");
  expect(await valueOf(page)).toBe("\\begin{cases}\\frac12\\\\y3\\end{cases}");
});

test("a tool in a window: the board keeps its width, and the next tool opens there too", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "משוואות, גבולות ונגזרות");
  const panel = page.locator(".tool-panel");
  const board = page.locator(".canvas-wrap");
  const width = async () => (await board.boundingBox())!.width;
  const beside = await width();
  await panel.locator("math-field").first().click();
  await page.keyboard.type("+7");
  await panel.getByRole("button", { name: "פתח בחלון צף" }).click();
  expect(await width()).toBeGreaterThan(beside + 300);
  // what was typed is still there
  expect(await panel.locator("math-field").first().evaluate((mf) => (mf as unknown as { value: string }).value)).toContain("+7");
  const head = (await panel.locator(".tool-head").boundingBox())!;
  await page.mouse.move(head.x + 200, head.y + 20);
  await page.mouse.down();
  await page.mouse.move(head.x + 600, head.y + 80, { steps: 4 });
  await page.mouse.up();
  const corner = (await panel.locator(".pinned-corner").boundingBox())!;
  await page.mouse.move(corner.x + 5, corner.y + 5);
  await page.mouse.down();
  await page.mouse.move(corner.x + 65, corner.y - 95, { steps: 4 });
  await page.mouse.up();
  const dragged = (await panel.boundingBox())!;
  expect(dragged.x).toBeCloseTo(head.x + 399, -1);
  expect(dragged.width).toBeCloseTo(460, -1);
  // on a low screen the corner follows the mouse from the size that is seen
  await page.setViewportSize({ width: 1440, height: 480 });
  const low = (await panel.boundingBox())!;
  const pull = (await panel.locator(".pinned-corner").boundingBox())!;
  await page.mouse.move(pull.x + 5, pull.y + 5);
  await page.mouse.down();
  await page.mouse.move(pull.x + 5, pull.y - 25, { steps: 3 });
  expect((await panel.boundingBox())!.height).toBeCloseTo(low.height - 30, -1);
  await page.mouse.up();
  await page.setViewportSize({ width: 1440, height: 900 });
  const place = (await panel.boundingBox())!;
  await panel.getByRole("button", { name: "סגור את הכלי" }).click();
  await pick(page, "כלים", "חקירת פונקציה");
  expect(await panel.boundingBox()).toEqual(place);
  await panel.getByRole("button", { name: "החזר לצד הלוח" }).click();
  expect(await width()).toBe(beside);
});

/** Where everything is: the graphs and the simulations by their width, and an equation by its LaTeX. */
const layout = async (page: Page) =>
  Object.fromEntries((await elementsOf(page, "שיעור בדיקה")).map((e) => [e.type === "embeddable" ? "embed" : String(e.customData?.latex), { x: Math.round(e.x), y: Math.round(e.y), width: Math.round(e.width), bottom: Math.round(e.y + e.height) }]));
const resize = (page: Page, name: string) => page.locator(".embed-sizes").getByRole("button", { name }).click();

test("the size of a graph in one click moves what is under it, and brings it back", async ({ page }) => {
  await setting(page, "panelsStay", true); // the sizes are by the width of the board
  await newLesson(page);
  await page.keyboard.press("Alt+g");
  await resize(page, "קטן");
  await expect.poll(async () => (await layout(page)).embed?.width).toBeLessThan(480);
  await equation(page, "x=1");
  await equation(page, "y=2");
  const before = await layout(page);
  expect(before["y=2"].y).toBeGreaterThan(before["x=1"].bottom);
  await resize(page, "רחב");
  await expect.poll(async () => (await layout(page)).embed.width).toBeGreaterThan(800);
  const wide = await layout(page);
  expect(wide.embed.y).toBe(before.embed.y);
  expect(wide["x=1"].y).toBeGreaterThan(wide.embed.bottom);
  expect(wide["y=2"].y - wide["x=1"].y).toBeCloseTo(before["y=2"].y - before["x=1"].y, -1);
  await resize(page, "קטן");
  await expect.poll(() => layout(page)).toEqual(before);
  await resize(page, "רחב");
  await expect.poll(() => layout(page)).toEqual(wide);
  await page.locator(".pen-bar").getByRole("button", { name: "בטל" }).click();
  await expect.poll(() => layout(page)).toEqual(before);
});

test("an undo of the size keeps what was typed in the graph since", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+g");
  await resize(page, "קטן");
  const calc = page.frameLocator("iframe.graph-frame").locator("#calc");
  await expect(calc).toBeAttached();
  await page.evaluate(() => {
    const { calculator } = (document.querySelector("iframe.graph-frame") as HTMLIFrameElement).contentWindow as unknown as { calculator: { setExpression: (e: object) => void } };
    calculator.setExpression({ id: "mine", latex: "y=x^5" });
  });
  const state = async () => String((await elementsOf(page, "שיעור בדיקה"))[0]?.customData?.state);
  await expect.poll(state).toContain("x^5");
  const width = async () => (await layout(page)).embed.width;
  const small = await width();
  await page.locator(".pen-bar").getByRole("button", { name: "בטל" }).click();
  await expect.poll(width).toBeGreaterThan(small + 50);
  await expect.poll(state).toContain("x^5");
  await expect(page.locator(".save-indicator")).toHaveText("נשמר");
  expect(await state()).toContain("x^5");
  // big letters don't push the buttons out of a small graph
  await resize(page, "קטן");
  const graph = page.locator(".graph-embed");
  for (let i = 0; i < 4; i++) await graph.locator("button", { hasText: "A+" }).click();
  const [all, last] = [(await graph.boundingBox())!, (await graph.locator(".graph-expand").last().boundingBox())!];
  expect(last.x).toBeGreaterThanOrEqual(all.x);
  expect(last.x + last.width).toBeLessThanOrEqual(all.x + all.width);
  await graph.screenshot({ path: test.info().outputPath("big.png") });
});

test("a simulation gets the same sizes, with room for its controls", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name: "צפיפות והתפלגות מצטברת" }).click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  await page.locator(".tool-panel").getByRole("button", { name: "סגור את הכלי" }).click();
  const all = (await page.locator(".canvas-wrap").boundingBox())!.width - 40;
  for (const [name, width] of [["רחב", all], ["חצי", all / 2], ["קטן", 420]] as const) {
    await resize(page, name);
    await expect.poll(async () => Math.abs(((await layout(page)).embed?.width ?? 0) - width)).toBeLessThan(3);
    expect((await page.locator(".sim-picture").boundingBox())!.height).toBeGreaterThan(120);
  }
});

test("an undo of a move keeps what was done in a simulation since", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הדמיות");
  await page.locator(".tool-panel").getByRole("button", { name: "צפיפות והתפלגות מצטברת" }).click();
  await page.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  await page.locator(".tool-panel").getByRole("button", { name: "סגור את הכלי" }).click();
  await resize(page, "חצי");
  await page.locator(".sim-body").last().getByLabel("מה גוררים").selectOption("interval");
  const state = async () => JSON.stringify((await elementsOf(page, "שיעור בדיקה"))[0]?.customData?.state);
  await expect.poll(state).toContain("interval");
  const wide = (await layout(page)).embed.width;
  await page.locator(".pen-bar").getByRole("button", { name: "בטל" }).click();
  await expect.poll(async () => (await layout(page)).embed.width).not.toBe(wide);
  await expect.poll(state).toContain("interval");
});

test("letting go over the floating window adds nothing", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הדמיות");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "צפיפות והתפלגות מצטברת" }).click();
  await panel.getByRole("button", { name: "פתח בחלון צף" }).click();
  await panel.locator(".sim-preview").scrollIntoViewIfNeeded();
  const preview = (await panel.locator(".sim-preview").boundingBox())!;
  const drag = async (x: number, y: number) => {
    await page.mouse.move(preview.x + 60, preview.y + 40);
    await page.mouse.down();
    await page.mouse.move(preview.x + 80, preview.y + 60, { steps: 3 });
    await page.mouse.move(x, y, { steps: 3 });
    await page.mouse.up();
  };
  await drag(preview.x + 100, preview.y + 70);
  await expect(page.locator(".sim-embed")).toHaveCount(0);
  await expect(page.locator(".drag-layer")).toHaveCount(0); // it goes a moment after the hand
  await drag(preview.x + 700, preview.y + 70);
  await expect(page.locator(".sim-embed")).toHaveCount(1);
});

test("two graphs get one window that contains both", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+g");
  await resize(page, "קטן");
  await page.keyboard.press("Alt+g");
  await expect(page.locator(".graph-embed")).toHaveCount(2);
  const frames = page.locator("iframe.graph-frame");
  await expect(frames).toHaveCount(2);
  await expect(page.frameLocator("iframe.graph-frame").nth(1).locator("#calc")).toBeAttached();
  type Desmos = { getState: () => { graph: { viewport: unknown } }; setMathBounds: (b: object) => void };
  const calc = <T,>(run: (all: Desmos[]) => T) =>
    page.evaluate(`(${run.toString()})([...document.querySelectorAll("iframe.graph-frame")].map((f) => f.contentWindow.calculator))`) as Promise<T>;
  await expect.poll(() => calc((all) => all.every(Boolean))).toBe(true);
  await calc((all) => all[1].setMathBounds({ left: 0, right: 40, bottom: 0, top: 20 }));
  await page.locator(".excalidraw canvas.interactive").focus();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+a");
  await page.locator(".context-bar").getByRole("button", { name: "אותו חלון" }).click();
  const all = { xmin: -10, xmax: 40, ymin: -5, ymax: 20 };
  expect(await calc((all) => all.map((c) => c.getState().graph.viewport))).toEqual([all, all]);
  await expect(page.locator(".toasts")).toContainText("בגרפים רואים עכשיו");
});
