import { expect, test, type Page } from "@playwright/test";
import { elementsOf, newLesson } from "./app";

const paper = (page: Page) => page.getByRole("textbox", { name: "הדף" });
const pageOf = async (page: Page, title: string) =>
  (await elementsOf(page, title)).map((e) => e.customData as { kind?: string; source?: string; page?: object } | undefined).filter((d) => d?.page);

test("the page: text and equations in lines, the shortcuts of Word, one item on the board that opens again", async ({ page }) => {
  await newLesson(page, "דף");
  const keys = page.keyboard;
  await page.getByRole("button", { name: "דף", exact: true }).click();
  await expect(paper(page)).toBeFocused();

  await keys.type("נתון ");
  await keys.press("Alt+=");
  await keys.type("f(x)=x^2+1/2 ");
  await keys.press("Alt+=");
  await keys.type(" בקטע");
  await keys.press("Enter");
  await keys.press("Alt+=");
  await keys.type("\\dint 0");
  await keys.press("Tab");
  await keys.type("1");
  await keys.press("Tab");
  await keys.type("x");
  // the next line is an equation too, and "/" after "=" opens the menu
  await keys.press("Enter");
  await keys.type("A=/");
  await expect(page.getByRole("listbox", { name: "סמלים" })).toBeVisible();
  await keys.type("2x3");
  await keys.press("Enter");
  await keys.type("7");
  await expect(page.getByRole("listbox", { name: "סמלים" })).toBeHidden();
  await keys.press("Control+Enter");

  await expect(paper(page)).toBeHidden();
  await expect.poll(() => pageOf(page, "דף")).toHaveLength(1);
  const [{ source }] = (await pageOf(page, "דף")) as [{ source: string }];
  const [first, second, third] = source.split("\n");
  expect(first).toBe(String.raw`נתון $f\left(x\right)=x^2+\frac12$ בקטע`);
  expect(second).toBe(String.raw`$$\int_0^1x\,dx$$`);
  expect(third).toMatch(/^\$\$A=\\begin\{pmatrix\}7/);

  // Enter opens it again, with everything in it
  await keys.press("Enter");
  await expect(paper(page).locator("math-field")).toHaveCount(3);
  await paper(page).getByText("בקטע").click();
  await keys.press("End");
  await keys.type(" הנתון");
  await page.getByRole("button", { name: /עדכן בלוח/ }).click();
  await expect.poll(async () => (await pageOf(page, "דף")).map((d) => d!.source!.split("\n")[0].endsWith("בקטע הנתון"))).toEqual([true]);
});

test("the page: the legend, a shortcut of the teacher's own, undo, and a page that wasn't finished", async ({ page }) => {
  await newLesson(page, "מקרא");
  const keys = page.keyboard;
  await page.keyboard.press("Alt+w");
  await expect(paper(page)).toBeFocused();
  const legend = page.getByRole("region", { name: "מקרא הקיצורים" });
  await legend.getByRole("searchbox").fill("אינטגרל כפול");
  await expect(legend.getByText("\\iint", { exact: true })).toBeVisible();
  await legend.getByRole("button", { name: "שנה את הקיצור של אינטגרל כפול" }).click();
  await legend.getByRole("textbox", { name: "קיצור לאינטגרל כפול" }).fill("sum");
  await keys.press("Enter");
  await expect(legend.getByRole("alert")).toContainText("סכום");
  await legend.getByRole("textbox", { name: "קיצור לאינטגרל כפול" }).fill("dd");
  await keys.press("Enter");

  // a click in the legend inserts where the writing is
  await legend.getByRole("searchbox").fill("");
  await legend.getByRole("button", { name: "∞ אינסוף" }).click();
  await expect(paper(page).locator("math-field")).toHaveCount(1);
  await keys.type("+\\dd ");
  const written = () => page.evaluate(() => JSON.parse(localStorage.getItem("math-lessons:pageDraft")!).source as string);
  await expect.poll(written).toContain(String.raw`\infty+\iint`);
  await keys.press("Control+z");
  await expect.poll(written).not.toContain("iint");
  await keys.press("Control+y");
  await expect.poll(written).toContain("iint");

  // the page waits when the lesson is closed in the middle
  await page.reload();
  await page.getByRole("button", { name: "דף", exact: true }).click();
  await expect(page.getByText("הדף נשמר מהפעם הקודמת")).toBeVisible();
  await expect(paper(page).locator("math-field")).toHaveCount(1);
  await page.getByRole("button", { name: "התחל דף ריק" }).click();
  await expect(paper(page).locator("math-field")).toHaveCount(0);
  await keys.press("Escape");
  await expect(paper(page)).toBeHidden();
});
