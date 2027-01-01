import type { Page } from "@playwright/test";
import { addParagraph, elementsOf, expect, newLesson, pick, setting, stored, test } from "./app";

const TITLE = "שיעור בדיקה";

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill(latex);
  await code.press("Enter");
  await expect(code).toBeHidden();
}
type Item = Awaited<ReturnType<typeof elementsOf>>[number];
const all = (page: Page) => elementsOf(page, TITLE);
const kinds = async (page: Page, kind: string) => (await all(page)).filter((e) => e.customData?.kind === kind).sort((a, b) => a.y - b.y);
/** The place of an item on the screen, when the board wasn't moved. */
async function middle(page: Page, item: Item) {
  const canvas = (await page.locator(".excalidraw canvas.interactive").boundingBox())!;
  return { x: canvas.x + item.x + item.width / 2, y: canvas.y + item.y + item.height / 2 };
}
// a folded panel moves the board
test.beforeEach(({ page }) => setting(page, "panelsStay", true));

const click = async (page: Page, item: Item) => {
  const at = await middle(page, item);
  await page.mouse.click(at.x, at.y);
};
/** The brace starts beside the widest item, and is as high as all of them. */
function fits(brace: Item, items: Item[]) {
  const top = Math.min(...items.map((e) => e.y));
  const bottom = Math.max(...items.map((e) => e.y + e.height));
  const right = Math.max(...items.map((e) => e.x + e.width));
  return Math.abs(brace.y - top) < 1 && Math.abs(brace.y + brace.height - bottom) < 1 && brace.x > right && brace.x < right + 30;
}

test("a brace beside equations, that follows them", async ({ page }) => {
  await newLesson(page);
  for (const latex of ["x+y=5", "2x-y=1", String.raw`3x=\frac{7}{2}`]) await equation(page, latex);
  await page.keyboard.press("Control+a");
  await expect(page.locator(".context-bar").getByRole("button", { name: "סוגר עם הסבר" })).toBeVisible();
  await page.keyboard.press("Alt+n");
  await expect(page.getByRole("textbox", { name: "ההסבר" })).toBeFocused();
  await page.keyboard.type("מערכת עם $x,y$");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await kinds(page, "brace")).map((e) => e.customData!.source)).toEqual(["מערכת עם $x,y$"]);
  let [brace] = await kinds(page, "brace");
  let equations = await kinds(page, "math");
  expect(fits(brace, equations)).toBe(true);

  // to the other side, and back with one step of undo right after the click
  await page.getByRole("button", { name: "העבר לצד השני" }).click();
  await expect.poll(async () => (await kinds(page, "brace"))[0].x).toBeLessThan(equations[0].x);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await kinds(page, "brace"))[0].x).toBe(brace.x);

  // the last equation moves down
  const at = await middle(page, equations[2]);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 80, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await kinds(page, "brace"))[0].height).toBeGreaterThan(brace.height + 60);
  [brace] = await kinds(page, "brace");
  equations = await kinds(page, "math");
  expect(fits(brace, equations)).toBe(true);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await kinds(page, "brace"))[0].height).toBeLessThan(brace.height - 60);
  expect(fits((await kinds(page, "brace"))[0], await kinds(page, "math"))).toBe(true);

  // an equation gets longer
  const width = Math.max(...(await kinds(page, "math")).map((e) => e.width));
  await click(page, (await kinds(page, "math"))[0]);
  await page.keyboard.press("Enter");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill("x+y+z+a+b+c+d=5");
  await code.press("Enter");
  await expect.poll(async () => Math.max(...(await kinds(page, "math")).map((e) => e.width))).toBeGreaterThan(width + 40);
  await expect.poll(async () => fits((await kinds(page, "brace"))[0], await kinds(page, "math"))).toBe(true);

  // a double click changes the text
  const canvas = (await page.locator(".excalidraw canvas.interactive").boundingBox())!;
  await page.mouse.click(canvas.x + 80, canvas.y + 600); // nothing is there
  await expect(page.locator(".context-bar")).toBeHidden();
  const words = (await middle(page, (await kinds(page, "brace"))[0]));
  await page.mouse.dblclick(words.x, words.y);
  const field = page.getByRole("textbox", { name: "ההסבר" });
  await expect(field).toHaveValue("מערכת עם $x,y$");
  await field.fill("");
  await field.press("Enter");
  await expect.poll(async () => (await kinds(page, "brace"))[0].customData!.source).toBe("");
  expect((await kinds(page, "brace"))[0].width).toBeLessThan(40);
});

test("stamps: beside the selected line, and by clicks until Escape", async ({ page }) => {
  await newLesson(page);
  // one of the teacher's own
  await pick(page, "עוד פעולות", "הגדרות");
  await page.getByRole("tab", { name: "כתיבה ועטים" }).click();
  await page.getByRole("button", { name: "הוסף חותמת" }).click();
  await page.keyboard.type("כל הכבוד");
  await page.keyboard.press("Escape");
  await expect(page.locator(".modal")).toBeHidden();

  await equation(page, "x=2");
  await expect.poll(async () => (await kinds(page, "math")).length).toBe(1);
  const choose = async (name: string) => {
    await page.keyboard.press("Alt+v");
    await page.locator(".dropdown button", { hasText: name }).first().click();
  };
  const stamps = async () => (await kinds(page, "stamp")).map((e) => e.customData!.stamp);
  await choose("שימו לב");
  await expect.poll(stamps).toEqual(["note"]);
  const [line] = await kinds(page, "math");
  const [stamp] = await kinds(page, "stamp");
  expect(stamp.x).toBeGreaterThan(line.x + line.width);
  // the equation is still an equation: its buttons are here, and the same stamp again takes it away
  await expect(page.locator(".context-bar").getByRole("button", { name: "ערוך" })).toBeVisible();
  await choose("שימו לב");
  await expect.poll(stamps).toEqual([]);

  // free clicks
  await choose("הנח בלחיצות");
  const layer = page.locator(".hand-layer");
  await layer.click({ position: { x: 120, y: 500 } });
  await page.locator(".hand-bar").getByRole("button", { name: "כל הכבוד" }).click();
  await layer.click({ position: { x: 300, y: 500 } });
  await layer.click({ position: { x: 300, y: 600 } });
  await expect.poll(async () => (await stamps()).sort()).toEqual(["check", "own:כל הכבוד", "own:כל הכבוד"]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await stamps()).length).toBe(2);
  await page.keyboard.press("Escape");
  await expect(layer).toBeHidden();
  // a double click on a stamp doesn't start to crop it
  const box = await middle(page, (await kinds(page, "stamp"))[0]);
  await page.mouse.dblclick(box.x, box.y);
  await expect(page.locator(".eq-dock")).toBeHidden();
  // a stamp isn't a word of the lesson
  expect((await stored(page, TITLE))!.pages).toHaveLength(1);
});

test("a style goes from one equation to others, by clicks and by dragging", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שלום");
  await equation(page, "x=1");
  await equation(page, "x=2");
  await equation(page, "x=3");
  await page.keyboard.press("Alt+b");
  await expect.poll(async () => (await kinds(page, "math"))[2]?.customData?.frame).toBe("box");
  await page.keyboard.press("Alt+u");
  await expect(page.locator(".hand-bar")).toContainText("גודל 28, מסגרת");
  await click(page, (await kinds(page, "math"))[0]);
  await expect.poll(async () => (await kinds(page, "math")).map((e) => e.customData!.frame ?? null)).toEqual(["box", null, "box"]);
  await click(page, (await kinds(page, "para"))[0]);
  await expect.poll(async () => (await kinds(page, "para"))[0].customData!.fontSize).toBe(28);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await kinds(page, "para"))[0].customData!.fontSize).toBe(22);
  // all of them together
  const layer = (await page.locator(".hand-layer").boundingBox())!;
  await page.mouse.move(layer.x + 60, layer.y + 120);
  await page.mouse.down();
  await page.mouse.move(layer.x + layer.width - 60, layer.y + 560, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await kinds(page, "math")).map((e) => e.customData!.frame ?? null)).toEqual(["box", "box", "box"]);
  expect((await kinds(page, "para"))[0].customData!.fontSize).toBe(28);
  // another tool puts the brush down
  await page.keyboard.press("p");
  await expect(page.locator(".hand-layer")).toBeHidden();
});
