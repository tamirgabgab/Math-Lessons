import { addParagraph, boardReady, elementsOf, expect, newLesson, pick, stored, test } from "./app";

const TITLE = "שיעור בדיקה";

test("an equation and a paragraph are saved and survive a reload", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "נתונה המשוואה $x^2=4$");
  await page.keyboard.press("m");
  await page.locator(".canvas-column textarea").last().fill("x=\\pm 2");
  await page.locator(".canvas-column .btn.primary").last().click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).map((e) => e.customData?.kind)).toEqual(["para", "math"]);

  await page.reload();
  await boardReady(page);
  expect(await elementsOf(page, TITLE)).toHaveLength(2);
});

test("the text of a paragraph isn't cut at its edges", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "הפתרון של המערכת הוא יחיד ולכן");
  await expect.poll(async () => Object.keys((await stored(page, TITLE))?.files ?? {}).length).toBe(1);
  const url = Object.values((await stored(page, TITLE))!.files)[0].dataURL;
  const { width, left, right } = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width;
    let right = -1;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 40) continue;
      const x = ((i - 3) / 4) % canvas.width;
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    return { width: canvas.width, left, right };
  }, url);
  expect(left).toBeGreaterThan(1);
  expect(right).toBeLessThan(width - 2);
});

test("every page keeps its own drawing", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "עמוד ראשון");
  await page.locator(".pages-panel").getByRole("button", { name: "עמוד", exact: true }).click();
  await expect(page.locator(".pages-panel")).toContainText("2");
  await boardReady(page);
  await addParagraph(page, "עמוד שני");
  await expect.poll(async () => (await elementsOf(page, TITLE, 1)).map((e) => e.customData?.source)).toEqual(["עמוד שני"]);
  expect((await elementsOf(page, TITLE, 0)).map((e) => e.customData?.source)).toEqual(["עמוד ראשון"]);
});

test("a tool adds to the board, and a graph loads", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "דירוג מטריצות");
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף את המטריצה" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(1);
  await page.keyboard.press("Escape");
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await page.keyboard.press("Alt+g");
  await expect(page.locator(".canvas-wrap iframe")).toHaveCount(1);
});

test("Alt+C clears the screen and brings everything back as it was", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "דירוג מטריצות");
  const tool = page.locator(".tool-panel");
  const step = tool.getByPlaceholder("R2-3R1");
  await step.fill("R2-5R1");
  await step.press("Alt+c"); // from inside a field too

  await expect(page.locator(".topbar")).toHaveCount(0);
  await expect(page.locator(".pages-panel")).toHaveCount(0);
  await expect(tool).toBeHidden();
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  await expect.poll(() => page.locator(".canvas-wrap").evaluate((e) => e.clientWidth)).toBe(1440);

  await page.keyboard.press("Alt+c");
  await expect(page.locator(".topbar")).toBeVisible();
  await expect(page.locator(".pages-panel")).toBeVisible();
  await expect(tool).toBeVisible();
  await expect(step).toHaveValue("R2-5R1");
});

test("Alt+C keeps the search of the knowledge panel, which starts closed", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Control+k");
  const panel = page.locator(".library-panel");
  await panel.locator("input").first().fill("נגזרת");
  await page.keyboard.press("Alt+c");
  await expect(panel).toBeHidden();
  await page.keyboard.press("Alt+c");
  await expect(panel.locator("input").first()).toHaveValue("נגזרת");
});

test("the button opens a full screen, and leaving it brings the bars back", async ({ page }) => {
  await newLesson(page);
  await page.getByRole("button", { name: "הצג", exact: true }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.locator(".topbar")).toBeVisible();
});
