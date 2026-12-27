import { clickPart, elementsOf, equation, expect, itemAction, lines, newLesson, onPart, screenBox, select, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** The solvers write a space between a number and a letter. */
const tight = async (page: Page) => (await lines(page)).map((x) => x.replace(/ (?=[a-z])/g, ""));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("an expression gets a letter, and the letter goes back", async ({ page }) => {
  await equation(page, "x^4-5x^2+6=0");
  await itemAction(page, "פעולה על חלק");
  const bar = page.getByRole("form", { name: "פעולה על חלק" });
  await clickPart(page, "3-0-0"); // the x of 5x²: x² itself, and then 5x²
  await page.keyboard.type("t");
  await expect(bar.locator(".substitute-line")).toBeVisible();
  await shot(page, "name");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await lines(page))[1]).toBe(String.raw`t^{2}-5t+6=0,\ t=x^{2}`);
  await page.keyboard.press("Escape");
  await equation(page, "t=2");
  await itemAction(page, "החזר את x");
  await expect.poll(async () => (await lines(page))[3]).toBe("x^{2}=2");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await lines(page)).length).toBe(3);
});

test("a term is dragged over the equals sign", async ({ page }) => {
  await equation(page, "2x+3=7");
  await itemAction(page, "פעולה על חלק");
  const bar = page.getByRole("form", { name: "פעולה על חלק" });
  const drag = async (from: string, to: string, drop = true) => {
    const [a, b] = [(await onPart(page, from).boundingBox())!, (await onPart(page, to).boundingBox())!];
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width + 40, b.y - 10, { steps: 8 }); // also outside the equation
    await expect(page.locator(".part-carried")).toBeVisible();
    if (drop) return page.mouse.up();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 8 });
    await expect(page.locator(".part-carried")).toBeHidden();
    await page.mouse.up();
  };
  // a drag that begins in the field of the bar, after a click on a part, moves nothing
  await clickPart(page, "3");
  const input = (await bar.getByRole("textbox").boundingBox())!;
  const seven = (await onPart(page, "5").boundingBox())!;
  await page.mouse.move(input.x + 20, input.y + 10);
  await page.mouse.down();
  await page.mouse.move(seven.x + seven.width / 2, seven.y + seven.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await lines(page)).toEqual(["2x+3=7"]);
  await drag("3", "5", false); // back to its own side
  expect(await lines(page)).toEqual(["2x+3=7"]);
  await drag("3", "5");
  await expect.poll(() => tight(page)).toEqual(["2x+3=7", "2x=4"]);
  await shot(page, "across");
  await drag("0", "3"); // the bar went on to the new line, where the 2 is a factor
  await expect.poll(async () => (await tight(page))[2]).toBe("x=2");
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await select(page, "2 x=4");
  await itemAction(page, "פעולה על חלק");
  await clickPart(page, "3");
  await bar.getByRole("button", { name: "העבר לאגף השני" }).click();
  await expect.poll(async () => (await tight(page)).includes("2x-4=0")).toBe(true);
});

test("the next term of the line above is offered, and Tab writes it", async ({ page }) => {
  await equation(page, "2x+3=7");
  await page.keyboard.press("Alt+=");
  const ghost = page.locator(".eq-dock .ghost-term");
  const code = page.getByRole("textbox", { name: "קוד LaTeX" });
  await expect(ghost).toHaveAttribute("alt", "2x");
  await page.keyboard.press("Tab");
  await expect(ghost).toHaveAttribute("alt", "+3");
  await shot(page, "ghost");
  await page.keyboard.type("=");
  await expect(ghost).toHaveAttribute("alt", "7");
  await page.keyboard.type("4");
  await expect(ghost).toBeHidden();
  await expect(code).toHaveValue("2x=4");
  await page.keyboard.press("Enter");
  await expect.poll(() => lines(page)).toEqual(["2x+3=7", "2x=4"]);

  // in the writing page it's the equation before
  await page.keyboard.press("Alt+w");
  await expect(page.getByRole("textbox", { name: "הדף" })).toBeFocused();
  const inPage = page.locator(".writer-panel .ghost-term");
  await page.keyboard.press("Alt+=");
  await expect(inPage).toBeHidden();
  await page.keyboard.type("x^2-5x=0");
  await page.keyboard.press("Enter");
  await expect(inPage).toHaveAttribute("alt", "x^{2}");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await shot(page, "ghost-page");
  await expect(inPage).toHaveAttribute("alt", "=0");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Control+Enter");
  await expect.poll(async () => (await lines(page))[2]).toMatch(/^\$\$x\^2-5x=0\$\$\n\$\$x\^\{?2\}?-5x=0\$\$$/);
});

test("a small graph while Alt is held over a function", async ({ page }) => {
  await equation(page, "x^2-4");
  const graph = page.locator(".small-graph");
  const centre = async (latex: string) => {
    const b = await screenBox(page, (await elementsOf(page, "שיעור בדיקה")).find((e) => e.customData?.latex === latex)!);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const at = await centre("x^2-4");
  await page.mouse.move(at.x, at.y);
  await page.keyboard.down("Alt");
  await expect(graph).toBeVisible();
  await shot(page, "small-graph");
  await page.mouse.move(at.x, at.y + 150, { steps: 3 });
  await expect(graph).toBeHidden();
  await page.mouse.move(at.x, at.y);
  await expect(graph).toBeVisible();
  await page.keyboard.up("Alt");
  await expect(graph).toBeHidden();

  // an equation has no graph, and neither has a shortcut
  await equation(page, "x^2=4");
  const other = await centre("x^2=4");
  await page.mouse.move(other.x, other.y);
  await page.keyboard.down("Alt");
  await page.waitForTimeout(400);
  await expect(graph).toBeHidden();
  await page.keyboard.up("Alt");
});

test("the page and an equation are copied as text, and a drawing is left out", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const copied = async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/[\u200e\u2066-\u2069]/g, "");
  await equation(page, "x^2-5x+6=0");
  await equation(page, "x=2");
  await select(page, "x^2-5x+6=0");
  await itemAction(page, "העתק ל-WhatsApp");
  await expect(page.getByText("הועתק, ועם Ctrl+V מדביקים ב-WhatsApp")).toBeVisible();
  expect(await copied()).toBe("x² - 5x + 6 = 0");

  // straight from the bar, with several items
  await page.keyboard.press("Control+a");
  await page.locator(".context-bar").getByRole("button", { name: "העתק ל-WhatsApp" }).click();
  await expect.poll(copied).toBe("x² - 5x + 6 = 0\nx = 2");
  await page.evaluate(() => navigator.clipboard.writeText(""));

  await page.keyboard.press("Escape");
  await page.keyboard.press("r");
  await page.mouse.move(600, 160);
  await page.mouse.down();
  await page.mouse.move(680, 220, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await page.mouse.click(1000, 170, { button: "right" });
  await page.getByText("העתק את העמוד ל-WhatsApp").click();
  await shot(page, "whatsapp");
  await expect(page.getByText("ציור אחד לא נכנס")).toBeVisible();
  expect(await copied()).toBe("x² - 5x + 6 = 0\nx = 2");
});

test("tags: typed, picked again, shown and filtered together with the subject", async ({ page }) => {
  await page.getByRole("button", { name: "חזרה", exact: true }).click();
  await page.getByRole("tab", { name: /שיעורים/ }).click();
  const add = async (title: string, subject: string, tags: string[], picked: string[] = []) => {
    await page.getByRole("button", { name: "שיעור חדש" }).click();
    const form = page.locator(".modal");
    await form.getByLabel("שם", { exact: true }).fill(title);
    await form.getByLabel("נושא").fill(subject);
    for (const t of picked) await form.getByRole("button", { name: `+ ${t}` }).click();
    for (const [i, t] of tags.entries()) {
      await form.getByLabel("תגיות", { exact: true }).fill(t);
      if (i < tags.length - 1) await page.keyboard.press("Enter"); // the last one is added by the button itself
    }
    await form.getByRole("button", { name: "פתח שיעור" }).click();
    await page.getByRole("button", { name: "חזרה", exact: true }).click();
  };
  await add("ראשון", "סדרות", ["חזרה למבחן", "דחוף"]); // the first ones that there are
  await add("שני", "הסתברות", [], ["חזרה למבחן"]);
  const card = (name: string) => page.locator(".board-card", { hasText: name });
  await expect(card("ראשון").locator(".chip")).toHaveText(["חזרה למבחן", "דחוף"]);
  await shot(page, "tags");

  const filter = page.getByRole("group", { name: "סינון לפי תגיות" });
  await filter.getByRole("button", { name: "חזרה למבחן" }).click();
  await expect(page.locator(".board-card")).toHaveCount(2);
  await filter.getByRole("button", { name: "דחוף" }).click();
  await expect(page.locator(".board-card h3")).toHaveText(["ראשון"]);
  await filter.getByRole("button", { name: "דחוף" }).click();
  await page.getByLabel("סינון לפי נושא").selectOption("הסתברות");
  await expect(page.locator(".board-card h3")).toHaveText(["שני"]);

  await card("שני").getByRole("button", { name: "ערוך פרטים" }).click();
  await shot(page, "tags-form");
  await page.getByRole("button", { name: "הסר את התגית חזרה למבחן" }).click();
  await page.getByRole("button", { name: "שמור", exact: true }).click();
  await expect(page.getByText("לא נמצאו תוצאות לסינון הזה.")).toBeVisible();
});
