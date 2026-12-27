import type { Page } from "@playwright/test";
import { addPage, addParagraph, boardReady, elementsOf, expect, newLesson, screenBox, test } from "./app";

const T = "שיעור בדיקה";
const bar = (page: Page) => page.getByRole("toolbar", { name: "פעולות על הפריט המסומן" });
const field = (page: Page) => page.locator(".para-input");
const live = (page: Page) => page.locator(".live-para img");
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

async function addEquation(page: Page, latex: string) {
  await page.keyboard.press("m");
  const code = page.locator(".code-input");
  await code.fill(latex);
  await code.press("Enter");
  await expect(code).toBeHidden();
}
async function pull(page: Page, name: string, by: number) {
  const b = (await page.getByRole("separator", { name }).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + 5);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + 5 + by, { steps: 5 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test("a paragraph is written on the board, and lands where it was seen", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+t");
  await field(page).pressSequentially("נתונה הפונקציה $f(x)=x^2$ ויש לה");
  await expect(live(page)).toBeVisible();
  const first = (await live(page).boundingBox())!;
  await field(page).pressSequentially(" נקודת קיצון אחת");
  await expect.poll(async () => (await live(page).boundingBox())!.width).toBeGreaterThan(first.width + 20);
  await page.waitForTimeout(400); // the last letters are drawn
  const seen = (await live(page).boundingBox())!;
  // it grows to the left, and doesn't jump
  expect(Math.abs(seen.x + seen.width - first.x - first.width)).toBeLessThan(2);
  expect(Math.abs(seen.y - first.y)).toBeLessThan(2);
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(0); // it isn't an element yet
  await field(page).press("Control+Enter");
  await expect(live(page)).toHaveCount(0);
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  const landed = await screenBox(page, (await elementsOf(page, T))[0]);
  expect(Math.abs(landed.x - seen.x)).toBeLessThan(3);
  expect(Math.abs(landed.y - seen.y)).toBeLessThan(3);

  // a change is seen in the place of the old one, and Esc leaves the old one as it was
  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused(); // the caret goes to the end just then
  await field(page).fill("משהו אחר");
  await expect.poll(async () => (await live(page).boundingBox())!.width).toBeLessThan(seen.width / 2);
  const cover = await box(page, ".live-cover");
  expect(Math.abs(cover.x - landed.x) + Math.abs(cover.width - landed.width)).toBeLessThan(4);
  await field(page).press("Escape");
  await expect(live(page)).toHaveCount(0);
  await expect(bar(page)).toBeVisible();
  expect((await elementsOf(page, T))[0].customData!.source).toContain("קיצון אחת");

  // longer than the board: it stays at the end, and doesn't jump back with the next letter
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+t");
  await field(page).fill(Array.from({ length: 14 }, (_, i) => `שורה ${i}`).join("\n\n"));
  await page.waitForTimeout(400);
  const end = async () => { const b = (await live(page).boundingBox())!; return Math.round(b.y + b.height); };
  const bottom = await end();
  for (const letter of ["א", "ב", "ג"]) {
    await field(page).pressSequentially(letter);
    await page.waitForTimeout(300);
    expect(Math.abs((await end()) - bottom)).toBeLessThan(3);
  }
  await field(page).fill("");
  await field(page).press("Escape");

  // under the selected line, and above the bars also when there is no room
  for (const text of ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח"]) await addParagraph(page, text);
  await page.keyboard.press("Alt+t");
  await field(page).fill("שורה אחרונה");
  await expect(live(page)).toBeVisible();
  const low = (await live(page).boundingBox())!;
  expect(low.y + low.height).toBeLessThan((await box(page, ".pen-bar")).y);
});

test("the preview beside the text comes back in the settings, and the board stays empty until the end", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("math-lessons:liveParagraph", "false"));
  await newLesson(page);
  await page.keyboard.press("Alt+t");
  await field(page).fill("רק בסוף");
  await expect(page.locator(".para-preview img")).toBeVisible();
  await expect(live(page)).toHaveCount(0);
});

test("the editors are pulled by their upper edge, and remember it", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+t");
  const height = async (s: string) => Math.round((await box(page, s)).height);
  expect(await height(".para-input")).toBe(90);
  await pull(page, "גובה העורך", -80);
  expect(await height(".para-input")).toBe(170);
  await field(page).press("Escape");
  await page.keyboard.press("m");
  const low = await height("math-field");
  await pull(page, "גובה העורך", -60);
  expect(Math.abs((await height("math-field")) - low - 60)).toBeLessThan(3);
  await page.keyboard.press("Escape");
  await page.reload();
  await boardReady(page);
  await page.keyboard.press("Alt+t");
  expect(await height(".para-input")).toBe(170);
  // never over the whole window
  await pull(page, "גובה העורך", -600);
  expect((await box(page, ".editor-dock")).height).toBeLessThan(0.66 * 768);
  await expect(field(page)).toBeInViewport({ ratio: 1 });
  await page.getByRole("separator", { name: "גובה העורך" }).dblclick();
  expect(await height(".para-input")).toBe(90);
});

test("undo and redo are in the pen bar, also while presenting", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "שורה");
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  const pens = page.locator(".pen-bar");
  await expect(page.locator(".undo-redo-buttons")).toBeHidden();
  await pens.getByRole("button", { name: "בטל", exact: true }).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(0);
  await pens.getByRole("button", { name: "החזר", exact: true }).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(1);
  await page.keyboard.press("Alt+c");
  await expect(page.locator(".topbar")).toHaveCount(0);
  await pens.getByRole("button", { name: "בטל", exact: true }).click();
  await expect.poll(async () => (await elementsOf(page, T)).length).toBe(0);
});

test("the column of the pages folds to numbers, opens over the board, and stays folded", async ({ page }) => {
  await newLesson(page);
  await addPage(page);
  const canvas = await box(page, ".canvas-wrap");
  await page.getByRole("button", { name: "קפל את הטור למספרים" }).click();
  await page.mouse.move(600, 300);
  await expect(page.locator(".pages-whole")).toBeHidden();
  const wide = await box(page, ".canvas-wrap");
  expect(wide.width - canvas.width).toBeGreaterThan(90);
  await page.locator(".page-mark").first().click();
  await expect(page.locator(".page-mark").first()).toHaveClass(/active/);
  // open over the board, which doesn't move
  await page.locator(".pages-panel").hover();
  await expect(page.locator(".pages-whole")).toBeVisible();
  expect((await box(page, ".canvas-wrap")).width).toBe(wide.width);
  await page.mouse.move(600, 300);
  await expect(page.locator(".pages-whole")).toBeHidden();
  await page.reload();
  await boardReady(page);
  await expect(page.locator(".page-mark")).toHaveCount(2);
  await page.locator(".pages-panel").hover();
  await page.getByRole("button", { name: "השאר את הטור פתוח" }).click();
  await expect(page.locator(".page-mark")).toHaveCount(0);
});

test("an equation has one row of buttons, and the teacher chooses which", async ({ page }) => {
  await newLesson(page);
  await addEquation(page, "2x+3=11");
  await expect(bar(page).getByRole("button", { name: "פתור בצעדים" })).toBeVisible();
  expect((await bar(page).boundingBox())!.height).toBeLessThan(50);
  await expect(bar(page).getByRole("button", { name: "מסגרת" })).toHaveCount(0);
  const more = bar(page).getByRole("button", { name: "עוד פעולות על המשוואה" });
  await more.click();
  await page.getByRole("menuitem", { name: /^מסגרת/ }).click();
  await expect.poll(async () => (await elementsOf(page, T))[0]?.customData?.frame).toBe("box");
  // the keyboard is with the board again
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await elementsOf(page, T))[0]?.customData?.frame).toBeUndefined();
  await more.click();
  await page.getByRole("menuitem", { name: "בחר אילו כפתורים יהיו גלויים" }).click();
  const settings = page.locator(".settings-dialog");
  await settings.getByRole("checkbox", { name: "מסגרת" }).check();
  await settings.getByRole("checkbox", { name: "הצב", exact: true }).uncheck();
  await page.keyboard.press("Escape");
  await expect(bar(page).getByRole("button", { name: "מסגרת" })).toBeVisible();
  await expect(bar(page).getByRole("button", { name: "הצב", exact: true })).toHaveCount(0);
});

test("several selected items are lined up from the buttons at the bottom, without the side window", async ({ page }) => {
  await newLesson(page);
  await addEquation(page, "2x+3=11");
  await addEquation(page, "x=4");
  await addParagraph(page, "זו התשובה הסופית של התרגיל");
  await page.locator(".excalidraw canvas.interactive").click({ position: { x: 40, y: 560 } });
  await page.keyboard.press("Control+a");
  await expect(page.locator(".App-menu__left")).toBeHidden();
  const right = async () => (await elementsOf(page, T)).map((e) => Math.round(e.x + e.width));
  await bar(page).getByRole("button", { name: "יישר לימין" }).click();
  await expect.poll(async () => new Set(await right()).size).toBe(1);
  await bar(page).getByRole("button", { name: "יישר לשמאל" }).click();
  await expect.poll(async () => new Set((await elementsOf(page, T)).map((e) => Math.round(e.x))).size).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => new Set(await right()).size).toBe(1);
  await bar(page).getByRole("button", { name: "על שורה אחת" }).click();
  await expect.poll(async () => new Set((await elementsOf(page, T)).map((e) => Math.round(e.y + e.height / 2))).size).toBe(1);
  // with a drawing the side window is there, for its colours
  await page.keyboard.press("Escape");
  await page.keyboard.press("r");
  const c = await box(page, ".excalidraw canvas.interactive");
  await page.mouse.move(c.x + 200, c.y + 420);
  await page.mouse.down();
  await page.mouse.move(c.x + 260, c.y + 460, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press("Control+a");
  await expect(page.locator(".App-menu__left")).toBeVisible();
  await expect(bar(page).getByRole("button", { name: "יישר לימין" })).toBeVisible();
});

test("with the widest panel the pens and a tall editor are inside the board", async ({ page }) => {
  await page.addInitScript(() => { for (const k of ["knowledgeWidth", "equationHeight", "paragraphHeight"]) localStorage.setItem(`math-lessons:${k}`, k === "knowledgeWidth" ? "700" : "400"); });
  await newLesson(page);
  const board = await box(page, ".canvas-wrap");
  const inside = async (last: string) => {
    const [pens, end] = [await box(page, ".pen-bar"), await box(page, `.pen-bar button[title^="${last}"]`)];
    expect(pens.x).toBeGreaterThanOrEqual(board.x);
    expect(pens.x + pens.width).toBeLessThanOrEqual(board.x + board.width);
    expect(end.x).toBeGreaterThanOrEqual(pens.x);
  };
  await inside("החזר");
  await page.keyboard.press("Alt+7");
  await inside("מוחק את מה שנכתב");
  await page.keyboard.press("Alt+7");
  await page.keyboard.press("m");
  await expect(page.locator(".quick-solve")).toBeVisible();
  const quick = await box(page, ".quick-solve");
  expect(quick.y + quick.height).toBeLessThanOrEqual(768);
  await page.locator(".code-input").press("Escape");
  await page.keyboard.press("Alt+t");
  const words = await box(page, ".para-input");
  expect(words.y + words.height).toBeLessThanOrEqual(768);
});

test("the knowledge panel starts with cards, and the tools and the topics unfold", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".library-panel");
  const card = panel.locator(".lib-card").first();
  const top = (await card.boundingBox())!.y;
  expect(top).toBeLessThan(250);
  await panel.getByRole("button", { name: /^כלים \(/ }).click();
  await expect(panel.locator(".lib-tools button").first()).toBeVisible();
  await panel.getByRole("button", { name: /^תתי-נושאים/ }).click();
  await expect(panel.locator(".lib-tools")).toHaveCount(0);
  await panel.locator(".chips").getByRole("button", { name: "אי-שוויונות" }).click();
  await expect(panel.locator(".lib-topic")).toHaveCount(1);
  await expect(panel.locator(".lib-folds").getByRole("button", { name: "אי-שוויונות" })).toBeVisible();
  expect((await card.boundingBox())!.y).toBeLessThan(250);
});

test("the home screen opens with the last tab, and with the lessons when there are no students", async ({ page }) => {
  await newLesson(page);
  await page.goto("/#/");
  await expect(page.getByRole("tab", { name: /שיעורים/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: /תבניות/ }).click();
  await page.reload();
  await expect(page.getByRole("tab", { name: /תבניות/ })).toHaveAttribute("aria-selected", "true");
});
