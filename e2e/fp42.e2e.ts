import type { Page } from "@playwright/test";
import { addParagraph, elementsOf, expect, newLesson, screenBox, test } from "./app";

const T = "שיעור בדיקה";
type Drawn = { id: string; type: string; strokeColor: string; opacity: number; x: number; y: number; width: number; height: number };
const drawn = async (page: Page) => (await elementsOf(page, T)) as unknown as Drawn[];
const pens = (page: Page) => page.locator(".pen-bar");
const on = (page: Page, name: string | RegExp) => expect(pens(page).getByRole("button", { name }).first()).toHaveAttribute("aria-pressed", "true");

/** A letter, drawn as a slanted line of 16 × 26. */
async function letter(page: Page, x: number, y: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8, y + 13, { steps: 2 });
  await page.mouse.move(x + 16, y + 26, { steps: 2 });
  await page.mouse.up();
}
/** Two words in one row, and a word under them. */
async function write(page: Page) {
  await page.keyboard.press("p");
  for (const [x, y] of [[400, 300], [424, 300], [448, 300], [520, 300], [544, 300], [400, 360], [424, 360]]) await letter(page, x, y);
  await page.keyboard.press("v");
  await expect.poll(async () => (await drawn(page)).length).toBe(7);
}
/** Which strokes moved after the selection was dragged. */
async function moved(page: Page, x: number, y: number) {
  const before = await drawn(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 100, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await drawn(page)).some((el, i) => el.y !== before[i].y)).toBe(true);
  return (await drawn(page)).filter((el, i) => el.y !== before[i].y).length;
}

test("a double click on handwriting takes the word, and one more click takes the row", async ({ page }) => {
  await newLesson(page);
  await write(page);
  await page.mouse.dblclick(432, 313);
  // the word can't be scattered by the buttons that line items up
  await expect(page.locator(".context-bar").getByRole("button", { name: "רווחים שווים" })).toHaveCount(0);
  await expect(page.locator(".excalidraw textarea")).toHaveCount(0);
  const places = async () => (await drawn(page)).map((el) => el.y).join();
  const before = await places();
  expect(await moved(page, 432, 313)).toBe(3);
  await page.keyboard.press("Control+z");
  await expect.poll(places).toBe(before);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600); // the next click isn't a part of the one before
  await page.mouse.click(432, 313, { clickCount: 3 });
  expect(await moved(page, 432, 313)).toBe(5);
});

test("a word that is dragged right after the double click stays a word", async ({ page }) => {
  await newLesson(page);
  await write(page);
  await page.mouse.dblclick(432, 313);
  await page.mouse.down({ clickCount: 3 });
  await page.mouse.move(440, 440, { steps: 4 });
  await page.mouse.up({ clickCount: 3 });
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await drawn(page)).length).toBe(4);
});

test("a word that was selected is deleted as one step", async ({ page }) => {
  await newLesson(page);
  await write(page);
  await page.mouse.dblclick(432, 373);
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await drawn(page)).length).toBe(5);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await drawn(page)).length).toBe(7);
});

test("a tool whose key is held goes back to the one before it", async ({ page }) => {
  await newLesson(page);
  await pens(page).getByRole("button", { name: "עט אדום" }).click();
  await letter(page, 400, 300);
  await letter(page, 500, 300);
  const hold = async (key: string, during: () => Promise<void>) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(350);
    await page.keyboard.down(key); // the keyboard repeats a key that is held
    await during();
    await page.keyboard.up(key);
  };
  await hold("e", async () => {
    await on(page, /^מחק/);
    await page.mouse.move(390, 313);
    await page.mouse.down();
    await page.mouse.move(430, 313, { steps: 5 });
    await page.mouse.up();
  });
  await on(page, "עט אדום");
  await expect.poll(async () => (await drawn(page)).length).toBe(1);

  await hold("u", () => on(page, /^מרקר/));
  await on(page, "עט אדום");
  await letter(page, 600, 300);
  await expect.poll(async () => (await drawn(page)).map((el) => [el.strokeColor, el.opacity])).toEqual([["#e03131", 100], ["#e03131", 100]]);
  await hold("k", () => on(page, /^מצביע לייזר/));
  await on(page, "עט אדום");
  await hold("v", () => on(page, /^בחירה והזזה/));
  await on(page, "עט אדום");

  // the marker comes back as a marker
  await pens(page).getByRole("button", { name: /^מרקר/ }).click();
  await hold("e", () => on(page, /^מחק/));
  await on(page, /^מרקר/);
  // a short press stays, and holding the key of a tool that is on already doesn't put it away
  await page.keyboard.press("e");
  await on(page, /^מחק/);
  await hold("e", () => on(page, /^מחק/));
  await on(page, /^מחק/);
  await page.keyboard.press("k");
  await hold("k", () => on(page, /^מצביע לייזר/));
  await on(page, /^מצביע לייזר/);
  await page.keyboard.press("k");
  await on(page, /^בחירה והזזה/);
});

test("a key that is still down doesn't write in the editor that it opened", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שלום לכולם");
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  const [item] = await elementsOf(page, T);
  await page.keyboard.press("p");
  await on(page, /^עט/);
  const box = await screenBox(page, item);
  await page.keyboard.down("v");
  await page.waitForTimeout(350);
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  const field = page.locator(".canvas-column textarea").last();
  await expect(field).toBeFocused();
  await page.keyboard.down("v");
  await page.keyboard.down("v");
  await page.keyboard.up("v");
  await expect(field).toHaveValue("שלום לכולם");
});

test("a key that is let go in the middle of erasing waits for the end of the gesture", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("p");
  await letter(page, 400, 300);
  await letter(page, 500, 300);
  await expect.poll(async () => (await drawn(page)).length).toBe(2);
  const [first] = await drawn(page);
  const box = await screenBox(page, first);
  await page.keyboard.down("e");
  await page.waitForTimeout(350);
  await page.mouse.move(box.x - 10, box.y + 13);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, box.y + 13, { steps: 4 });
  await page.keyboard.up("e");
  await on(page, /^מחק/);
  await page.mouse.move(530, 313, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await drawn(page)).length).toBe(0);
  await on(page, /^עט/);
});
