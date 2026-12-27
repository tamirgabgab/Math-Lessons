import { addPage, elementsOf, equation, expect, lines, newLesson, pick, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const bar = (page: Page) => page.getByRole("toolbar", { name: "העט של התלמיד" });
const tool = (page: Page, name: string) => bar(page).getByRole("button", { name }).click();
const his = async (page: Page, i = 0) => (await elementsOf(page, T, i)).filter((e) => e.customData?.student);
const count = (page: Page, i = 0) => his(page, i).then((x) => x.length);
async function draw(page: Page, points: [number, number][]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 6 });
  await page.mouse.up();
}
const wave = (x: number, y: number): [number, number][] => [[x, y], [x + 40, y + 30], [x + 80, y], [x + 120, y + 30]];
/** The pen of the teacher. */
const pen = async (page: Page, points: [number, number][]) => {
  await page.keyboard.press("p");
  await draw(page, points);
  await page.keyboard.press("v");
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("the student writes, erases and undoes only their own writing", async ({ page }) => {
  await equation(page, "x+1=5");
  await page.keyboard.press("Escape");
  await pen(page, wave(500, 420));
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(2);
  const before = await elementsOf(page, T);

  await page.getByRole("button", { name: "עט לתלמיד" }).click();
  await expect(bar(page)).toBeVisible();
  await draw(page, wave(500, 520));
  await tool(page, "קו ישר");
  await draw(page, [[720, 520], [860, 560]]);
  await page.mouse.click(900, 300); // a click alone isn't a broken line
  await expect.poll(() => count(page)).toBe(2);
  await shot(page, "student");
  // on his own drawing, on the teacher's and on the equation
  await tool(page, "מחק");
  await draw(page, [[490, 535], [630, 535]]);
  await draw(page, [[490, 435], [630, 435]]);
  const eq = await screenBox(page, before.find((e) => e.customData?.latex)!);
  await draw(page, [[eq.x - 10, eq.y + eq.height / 2], [eq.x + eq.width + 10, eq.y + eq.height / 2]]);
  await expect.poll(() => count(page)).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(() => count(page)).toBe(2);
  // more than there is: what was there before stays
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await elementsOf(page, T)).map((e) => [e.id, e.x, e.y])).toEqual(before.map((e) => [e.id, e.x, e.y]));
  await expect(bar(page).getByRole("button", { name: /^בטל/ })).toBeDisabled();
});

test("nothing else on the board answers the student", async ({ page }) => {
  await equation(page, "x+1=5");
  await page.keyboard.press("Escape");
  const [eq] = await elementsOf(page, T);
  await page.keyboard.press("Alt+7");
  const b = await screenBox(page, eq);
  const at: [number, number] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.dblclick(...at);
  await page.mouse.click(...at, { button: "right" });
  for (const key of ["Control+a", "Delete", "v", "m", "Alt+=", "Control+k"]) await page.keyboard.press(key);
  await expect(page.locator(".eq-dock, .dropdown, .context-bar, .modal, .layer-ui__wrapper:visible")).toHaveCount(0);
  await expect(page.locator(".topbar").getByRole("button").first()).not.toBeFocused();
  await expect(page.locator(".still").first()).toHaveAttribute("inert", "");
  await page.evaluate(() => document.querySelector(".excalidraw-container")!.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: (() => { const d = new DataTransfer(); d.setData("text/plain", "hello"); return d; })() })));
  await draw(page, wave(500, 520));
  await expect.poll(() => count(page)).toBeGreaterThan(0);
  expect((await elementsOf(page, T)).filter((e) => !e.customData?.student).map((e) => [e.id, e.x])).toEqual([[eq.id, eq.x]]);
  // the same keys end it, and the teacher's tools are as they were
  await page.keyboard.press("Alt+7");
  await expect(bar(page)).toBeHidden();
  await expect(page.locator(".still").first()).not.toHaveAttribute("inert");
  const drawn = await count(page);
  await pen(page, wave(840, 520));
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1 + drawn + 1);
  expect(await count(page)).toBe(drawn);
});

test("writing on two pages and an equation, cleaned at the end and brought back", async ({ page }) => {
  await equation(page, "x+1=5");
  await page.keyboard.press("Escape");
  await addPage(page);
  await page.getByRole("button", { name: "עט לתלמיד" }).click();
  await draw(page, wave(500, 420));
  await expect.poll(() => count(page, 1)).toBe(1);
  await tool(page, "עמוד קודם");
  await expect(bar(page)).toContainText("1 מתוך 2");
  await page.waitForTimeout(400);
  await tool(page, "משוואה מוקלדת");
  await expect(page.locator(".solve-panel, .quick-solve")).toHaveCount(0);
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill("x=4");
  await shot(page, "student-equation");
  await code.press("Enter");
  await expect.poll(() => lines(page)).toEqual(["x+1=5", "x=4"]);
  await draw(page, wave(500, 520)); // the pen is still in the hand
  await expect.poll(() => count(page)).toBe(2);
  expect((await his(page)).find((e) => e.customData?.latex)!.customData).toMatchObject({ color: "#7048e8" });
  await tool(page, "סיים ונקה");
  await expect.poll(async () => [await count(page), await count(page, 1)]).toEqual([0, 0]);
  expect(await lines(page)).toEqual(["x+1=5"]);
  await page.locator(".toast").getByRole("button", { name: "החזר" }).click();
  await expect.poll(async () => [await count(page), await count(page, 1)]).toEqual([2, 1]);
});

test("cleaning is a step of undo, and what stays can be erased by the student next time", async ({ page }) => {
  const start = page.getByRole("button", { name: "עט לתלמיד" });
  await start.click();
  await draw(page, wave(500, 420));
  await expect.poll(() => count(page)).toBe(1);
  await tool(page, "סיים ושמור");
  await start.click();
  await draw(page, wave(840, 420));
  await expect.poll(() => count(page)).toBe(2);
  await tool(page, "סיים ונקה"); // only of this time
  await expect.poll(() => count(page)).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(() => count(page)).toBe(2);
  await start.click();
  await tool(page, "מחק");
  await draw(page, [[490, 435], [630, 435]]);
  await expect.poll(() => count(page)).toBe(1);
});

test("what the teacher was doing when the turn began stays the teacher's", async ({ page }) => {
  // a shape that is still selected
  await page.keyboard.press("r");
  await draw(page, [[500, 420], [620, 500]]);
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  // and an equation in the middle
  await page.keyboard.press("Alt+=");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill("y=7");
  await page.getByRole("button", { name: "עט לתלמיד" }).click();
  await expect(code).toBeHidden();
  await page.locator(".toast").getByRole("button", { name: "החזר" }).click();
  await expect(code).toBeHidden();
  await draw(page, wave(840, 520));
  await expect.poll(() => count(page)).toBe(1);
  expect((await his(page))[0].type).toBe("freedraw");
  await tool(page, "משוואה מוקלדת");
  await code.fill("x=1");
  await code.press("Escape");
  await tool(page, "סיים ונקה");
  await expect.poll(async () => (await elementsOf(page, T)).map((e) => e.type)).toEqual(["rectangle"]);
  await page.keyboard.press("Alt+=");
  await page.getByRole("button", { name: "החזר את מה שנסגר" }).click();
  await expect(code).toHaveValue("y=7");
});

test("a lesson as LaTeX: text, equations and a graph, without handwriting", async ({ page }) => {
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill("נתונה הפונקציה $f(x)=x^2$");
  await field.press("Control+Enter");
  await equation(page, r`x_1=2`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("r");
  await draw(page, [[900, 420], [1000, 480]]);
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(3);
  await page.locator(".title-input").fill("Lesson"); // the test browser doesn't tell a Hebrew name of a file
  await page.keyboard.press("Enter");
  const download = page.waitForEvent("download");
  await pick(page, "עוד פעולות", "הורד כקובץ LaTeX");
  const file = await download;
  expect(file.suggestedFilename()).toBe("Lesson.zip");
  await expect(page.locator(".toast")).toContainText("Overleaf");
  await expect(page.locator(".toast")).toContainText("ציור אחד");
  // the files aren't compressed
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  for (const x of ["main.tex", "latexmkrc", r`\title{Lesson}`, "נתונה הפונקציה $f(x)=x^2$", "x_1=2"]) expect(text).toContain(x);
  expect(text).not.toContain("figure-1.png");
});
