import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { addPage, addParagraph, elementsOf, equation, expect, itemAction, lines, newLesson, pick, screenBox, select, test } from "./app";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
type Drawn = { type: string; x: number; y: number; width: number; groupIds: string[]; text?: string; customData?: { label?: { at: string } } };
const drawn = async (page: Page) => (await elementsOf(page, T)) as unknown as Drawn[];
const bar = (page: Page) => page.locator(".context-bar");
const paste = (page: Page, target: string, text: string) =>
  page.locator(target).first().evaluate((el, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test("lines and marks on a drawn triangle belong to it", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("p");
  await page.mouse.move(420, 480);
  await page.mouse.down();
  for (const [x, y] of [[820, 480], [540, 230], [420, 479]]) await page.mouse.move(x, y, { steps: 14 });
  await expect(page.locator(".straight-view path")).toHaveCount(1);
  await page.mouse.up();
  await expect.poll(async () => (await drawn(page)).map((e) => e.type)).toEqual(["line"]);
  await page.keyboard.press("v");
  await page.mouse.click(620, 480);
  await bar(page).getByRole("button", { name: "שמות וקווי עזר" }).click();
  const tool = page.getByRole("toolbar", { name: "שמות ומידות" });
  const dot = (key: string) => page.locator(`.label-dot[data-spot="${key}"]`);
  const keys = async () => (await drawn(page)).flatMap((e) => e.customData?.label?.at ?? []);

  await tool.getByRole("button", { name: "קווי עזר" }).click();
  await expect(page.locator(".label-dot")).toHaveCount(3);
  await dot("v0").click();
  await expect.poll(async () => (await keys()).length).toBeGreaterThan(1); // the line, its right angle and a letter
  const height = await keys();
  // a mark of a side that is divided afterwards can still be taken away
  await tool.getByRole("button", { name: "שוויון" }).click();
  await dot("s2").click();
  await expect.poll(keys).toContain("=s2");
  await tool.getByRole("button", { name: "קווי עזר" }).click();
  await tool.getByRole("button", { name: "תיכון" }).click();
  await dot("v1").click();
  await expect.poll(async () => (await keys()).length).toBeGreaterThan(height.length + 2);
  await shot(page, "lines");
  await tool.getByRole("button", { name: "שוויון" }).click();
  for (let i = 0; i < 3; i++) await dot("s2").click();
  await expect(dot("s2")).toHaveCount(0);
  await tool.getByRole("button", { name: "קווי עזר" }).click();
  await dot("v1").click(); // again, and all that it brought is gone
  await expect.poll(keys).toEqual(height);

  await tool.getByRole("button", { name: "שוויון" }).click();
  for (let i = 1; i <= 4; i++) {
    await dot("s0").click();
    await expect.poll(async () => (await keys()).includes("=s0")).toBe(i < 4);
  }
  await dot("s2").click(); // the altitude divides s1, and each of its parts has marks of its own
  await tool.getByRole("button", { name: "הקבלה" }).click();
  await dot("s0").click();
  await expect.poll(keys).toEqual(expect.arrayContaining(["=s2", "/s0"]));
  await page.keyboard.press("Escape");
  await expect(tool).toBeHidden();

  // everything moves with the triangle
  const before = await drawn(page);
  expect(new Set(before.map((e) => e.groupIds.at(-1))).size).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(keys).not.toContain("/s0");
});

test("the eraser takes a line with what is written on it, and leaves the shape", async ({ page }) => {
  await newLesson(page);
  await equation(page, "\\frac{x+1}{x-1}=2x");
  const b = await screenBox(page, (await elementsOf(page, T))[0]);
  const [left, top, right, bottom] = [b.x - 6, b.y - 5, b.x + b.width + 6, b.y + b.height + 5];
  await page.keyboard.press("r");
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(right, bottom, { steps: 8 });
  await page.mouse.up();
  await bar(page).getByRole("button", { name: "שמות וקווי עזר" }).click();
  const tool = page.getByRole("toolbar", { name: "שמות ומידות" });
  const dot = (key: string) => page.locator(`.label-dot[data-spot="${key}"]`);
  const keys = async () => (await drawn(page)).flatMap((e) => e.customData?.label?.at ?? []);
  await dot("s2").click();
  await page.locator(".label-field").fill("7");
  await tool.getByRole("button", { name: "קווי עזר" }).click();
  await tool.getByRole("button", { name: "אלכסון" }).click();
  await dot("v0").click();
  await expect.poll(async () => (await keys()).sort()).toEqual(["d0.2", "s2"]);
  await tool.getByRole("button", { name: "שמות ומידות" }).click();
  await dot("d0.2s").click();
  await page.locator(".label-field").fill("5");
  await page.locator(".label-field").press("Enter");
  await expect.poll(async () => (await keys()).sort()).toEqual(["d0.2", "d0.2s", "s2"]);
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 600);
  await expect.poll(async () => (await drawn(page)).map((e) => e.groupIds.length)).toEqual([1, 2, 2, 2, 2]); // it's on the equation now
  await page.keyboard.press("e");
  const [x, y] = [left + (right - left) * 0.45, top + (bottom - top) * 0.45];
  await page.mouse.move(x - 1, y - 1);
  await page.mouse.down();
  await page.mouse.move(x + 1, y + 1, { steps: 4 });
  await page.mouse.up();
  await expect.poll(keys).toEqual(["s2"]);
  expect((await drawn(page)).map((e) => e.type)).toEqual(["image", "rectangle", "text"]);
});

test("a table of values, and its points on the axes and on a graph", async ({ page }) => {
  await newLesson(page);
  await equation(page, "f(x)=x^2-4");
  await select(page, "f(x)=x^2-4");
  await itemAction(page, "טבלת ערכים");
  const field = page.getByRole("textbox", { name: "ערכי x, עם פסיקים ביניהם" });
  await field.fill("-1, 0, 1/2, 2");
  await page.getByRole("button", { name: "הוסף טבלה" }).click();
  const texts = async () => (await drawn(page)).filter((e) => e.type === "text").map((e) => e.text);
  await expect.poll(texts).toEqual(expect.arrayContaining(["-1", "0", "2", "-3", "-4"]));
  await shot(page, "table");

  // the points go to a graph of their own, and only once
  await expect(bar(page).getByRole("button", { name: "נקודות על הצירים" })).toHaveCount(0);
  await bar(page).getByRole("button", { name: "נקודות בגרף" }).click();
  const graph = page.frameLocator("iframe.graph-frame").first().locator("body");
  await expect(graph).toContainText("(-1,-3\\right)");
  await expect(graph).toContainText("(0.5,-3.75\\right)");
});

test("the points of a table on empty axes are in their places", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "צירים");
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף צירים" }).click();
  await page.keyboard.press("Escape");
  await equation(page, "y=2x-1");
  await select(page, "y=2x-1");
  await itemAction(page, "טבלת ערכים");
  await page.getByRole("textbox", { name: "ערכי x, עם פסיקים ביניהם" }).fill("0, 1, 2, 90");
  await page.getByRole("button", { name: "הוסף טבלה" }).click();
  const button = bar(page).getByRole("button", { name: "נקודות על הצירים" });
  await button.click();
  await expect(page.locator(".toast")).toContainText("נקודה אחת מחוץ לטווח");
  const dots = async () => (await drawn(page)).filter((e) => e.type === "ellipse");
  await expect.poll(async () => (await dots()).length).toBe(3);
  const [a, b, c] = (await dots()).sort((p, q) => p.x - q.x);
  expect(b.x - a.x).toBeCloseTo(c.x - b.x, 3);
  expect(a.y - b.y).toBeCloseTo(2 * (b.x - a.x), 3);
  await shot(page, "axes");
  await button.click();
  await page.waitForTimeout(700); // the saving
  expect(await dots()).toHaveLength(3); // they are already there
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await dots()).length).toBe(0);
});

test("a text with LaTeX is pasted with its formulas, on the board and in every editor", async ({ page }) => {
  const answer = "**שלב 1:** מציבים:\n\n\\[\nx = \\frac{1}{2}\n\\]\n\nולכן \\( x_1 = 2 \\)";
  const source = "**שלב 1:** מציבים:\n\n$$x = \\frac{1}{2}$$\n\nולכן $x_1 = 2$";
  await newLesson(page);
  await paste(page, "body", answer);
  await expect.poll(() => lines(page)).toEqual([source]);
  await paste(page, "body", "$$x^2=4$$");
  await expect.poll(() => lines(page)).toEqual([source, "x^2=4"]);
  // an ordinary text goes where Excalidraw puts it
  await page.mouse.move(1000, 600);
  await paste(page, "body", "מחיר $5");
  await expect.poll(async () => (await drawn(page)).filter((e) => e.type === "text").map((e) => e.text)).toEqual(["מחיר $5"]);

  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill("נתון ");
  await paste(page, ".canvas-column textarea", "כי \\(y=1\\)");
  await expect(field).toHaveValue("נתון כי $y=1$");
  await page.keyboard.press("Escape");

  // in the code of an equation it takes the place of what is marked there
  await page.keyboard.press("Alt+=");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await code.fill("x+1");
  await code.selectText();
  await paste(page, 'textarea[aria-label="קוד LaTeX"]', "$$\\frac{a}{b}$$");
  await expect(code).toHaveValue("\\frac{a}{b}");
});

test("copy as a picture: the selected items, or the page", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await newLesson(page);
  await equation(page, "x=1");
  await equation(page, "x^2+2x+1=0");
  await equation(page, "y=5");
  /** The size of the picture on the clipboard, and the colour of its corner. */
  const picture = () =>
    page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      if (!item?.types.includes("image/png")) return null;
      const bitmap = await createImageBitmap(await item.getType("image/png"));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0);
      return { width: bitmap.width, height: bitmap.height, corner: ctx.getImageData(2, 2, 1, 1).data[0] };
    });
  await select(page, "x=1");
  await itemAction(page, "העתק כתמונה");
  await expect(page.locator(".toast")).toContainText("הועתק כתמונה");
  const one = (await picture())!;
  const el = (await elementsOf(page, T)).find((e) => e.customData?.latex === "x=1")!;
  expect(one.width).toBe(Math.floor(2 * (el.width + 40)));
  expect(one.corner).toBeLessThan(60); // the board is dark, and so is the picture
  await page.keyboard.press("Escape");
  await page.mouse.click(500, 650);
  await pick(page, "עוד פעולות", "העתק כתמונה");
  await expect(page.locator(".toast").last()).toContainText("כל העמוד");
  const all = (await picture())!;
  expect(all.height).toBeGreaterThan(one.height * 2);
});

test("links between pages work in the PDF", async ({ page }) => {
  await newLesson(page);
  await equation(page, "a=1");
  await select(page, "a=1");
  await itemAction(page, "מספר");
  await addPage(page);
  await addParagraph(page, "לפי (1), וגם בעמוד 1");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד PDF" }).click();
  const pdf = await readFile(await (await download).path(), "latin1");
  const links = [...pdf.matchAll(/\/Subtype \/Link \/Rect \[([^\]]+)\] \/Border \[0 0 0\] \/Dest \[(\d+) 0 R \/XYZ 0 ([\d.]+) 0\]/g)];
  expect(links).toHaveLength(2);
  const first = /(\d+) 0 obj\s*<<\/Type \/Page\b/.exec(pdf)![1];
  expect(links.map((m) => m[2])).toEqual([first, first]);
  for (const [, rect] of links) for (const n of rect.trim().split(/\s+/).map(Number)) expect(n).toBeGreaterThan(0);
});
