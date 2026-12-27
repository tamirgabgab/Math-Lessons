import { elementsOf, expect, newLesson, test } from "./app";

const TITLE = "סעיפים";
const words = (page: import("@playwright/test").Page) => page.locator(".para-input");

test("text in the wrong keyboard language is fixed, and comes back", async ({ page }) => {
  await newLesson(page, TITLE);
  await page.keyboard.press("Alt+t");
  const box = words(page);
  await box.waitFor();
  await page.waitForTimeout(100);
  await page.keyboard.type("נתון $x+a$ akuo fuko");
  await page.keyboard.press("Alt+9");
  await expect(box).toHaveValue("נתון $x+a$ שלום כולם");
  await page.keyboard.press("Alt+9");
  await expect(box).toHaveValue("נתון $x+a$ akuo fuko");
  await page.getByRole("button", { name: "תקן שפה" }).click();
  await expect(box).toHaveValue("נתון $x+a$ שלום כולם");
  await expect(box).toBeFocused();
  await page.keyboard.press("Control+z");
  await expect(box).toHaveValue("נתון $x+a$ akuo fuko");
});

test("sections go on by themselves in a paragraph", async ({ page }) => {
  await newLesson(page, TITLE);
  await page.keyboard.press("Alt+t");
  const box = words(page);
  await box.waitFor();
  await page.waitForTimeout(100);
  await page.keyboard.type("א. נתונה הפונקציה $f(x)=x^2-4$");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("מצא נקודות חיתוך");
  await page.keyboard.press("Enter");
  await page.keyboard.type("מצא קיצון");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("שרטט");
  const all = "א. נתונה הפונקציה $f(x)=x^2-4$\n\t(1) מצא נקודות חיתוך\n\t(2) מצא קיצון\nב. שרטט";
  await expect(box).toHaveValue(all);
  await page.keyboard.press("Control+z");
  await expect(box).not.toHaveValue(all);
  await page.keyboard.press("Control+y");
  await expect(box).toHaveValue(all);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+Enter");
  // the empty "ג." isn't added, and (1) of a section isn't a link to an equation
  await expect.poll(async () => (await elementsOf(page, TITLE))[0]?.customData).toMatchObject({ kind: "para", source: all });
  expect((await elementsOf(page, TITLE))[0].customData!.refs).toBeUndefined();
});

test("sections and the language on the writing page", async ({ page }) => {
  await newLesson(page, TITLE);
  await page.keyboard.press("Alt+w");
  const sheet = page.locator(".writer-page");
  await sheet.waitFor();
  await page.waitForTimeout(150);
  await page.keyboard.type("1. חשב ");
  await page.keyboard.press("Alt+=");
  await page.keyboard.type("x+1");
  await page.keyboard.press("Enter");
  await page.keyboard.type("akuo");
  await page.keyboard.press("Alt+9");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("ראשון");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.type("אחרון");
  await expect(sheet.locator(".ln")).toHaveCount(4);
  await page.keyboard.press("Control+Enter");
  await expect.poll(async () => (await elementsOf(page, TITLE))[0]?.customData?.source).toBe("1. חשב $x+1$\n2. שלום\n\t(א) ראשון\n3. אחרון");
});

test("the functions of a graph are written on the board", async ({ page }) => {
  await newLesson(page, TITLE);
  await page.keyboard.press("Alt+g");
  const frame = () => page.frames().find((f) => f.url().includes("desmos.html"));
  const write = (id: string, latex: string) => frame()!.evaluate(([id, latex]) => (window as unknown as { calculator: { setExpression(e: object): void } }).calculator.setExpression({ id, latex }), [id, latex]);
  await expect.poll(() => frame()?.evaluate(() => "calculator" in window && Boolean(window.calculator)).catch(() => false)).toBe(true);
  const toBoard = page.getByRole("button", { name: "פונקציות ללוח" });
  const latex = async () => (await elementsOf(page, TITLE)).map((e) => e.customData).filter((d) => d?.kind === "math").map((d) => d!.latex);

  await toBoard.click();
  await expect(page.locator(".toast")).toContainText("אין בגרף הזה");

  await write("1", String.raw`y=x^{2}-1`);
  await toBoard.click();
  await expect.poll(latex).toEqual(["y=x^{2}-1"]);

  await write("2", String.raw`y=a\left(x-p\right)^{2}`);
  await write("3", "a=2");
  await write("4", "p=-3");
  await write("5", String.raw`y=\sin\left(x\right)`);
  const select = async () => {
    // the buttons of what is selected may stand over the bar of the graph
    await page.mouse.click(390, 600);
    await expect(page.locator(".context-bar")).toBeHidden();
    const at = await page.locator(".excalidraw__embeddable-container").boundingBox();
    await page.mouse.click(at!.x + at!.width * 0.7, at!.y + 10);
  };
  await select();
  await toBoard.click();
  const dialog = page.getByRole("dialog", { name: "מהגרף ללוח" });
  await expect(dialog.getByRole("checkbox")).toHaveCount(3);
  await dialog.getByRole("checkbox").last().uncheck();
  await dialog.getByRole("button", { name: "הערכים עכשיו" }).click();
  await dialog.getByRole("button", { name: "הוסף 2 משוואות" }).click();
  await expect.poll(latex).toEqual(["y=x^{2}-1", "y=x^{2}-1", "y=2 (x+3)^{2}"]);
  // one Ctrl+Z takes both back
  await page.keyboard.press("Control+z");
  await expect.poll(latex).toEqual(["y=x^{2}-1"]);

  // the graph is selected again, and the choice is remembered
  await toBoard.click();
  await expect(dialog.getByRole("button", { name: "הערכים עכשיו" })).toHaveAttribute("aria-pressed", "true");
});
