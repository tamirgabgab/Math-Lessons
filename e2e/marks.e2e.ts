import { expect, test, type Page } from "@playwright/test";
import { elementsOf, newLesson } from "./app";

type Data = { kind?: string; latex?: string; source?: string; note?: boolean; page?: object } | undefined;
const dataOf = async (page: Page, title: string) => (await elementsOf(page, title)).filter((e) => !e.isDeleted).map((e) => e.customData as Data);

async function equation(page: Page, latex: string) {
  await page.keyboard.press("Alt+=");
  await page.getByRole("textbox", { name: "קוד LaTeX" }).fill(latex);
  await page.keyboard.press("Enter");
}
/** The middle of a part, by its place in the equation. */
const part = (page: Page, id: string) =>
  page.locator(".parts-copy").evaluate((host, id) => {
    const b = host.shadowRoot!.getElementById(id)!.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2] as [number, number];
  }, id);

test("clicks colour a part, one more click takes in what is around it, and a note points at it", async ({ page }) => {
  await newLesson(page, "צבעים");
  await equation(page, "y=(3x+1)^4");
  await page.getByRole("button", { name: "צבע חלקים" }).click();
  await expect(page.getByRole("toolbar", { name: "צביעת חלקים" })).toBeVisible();
  const latex = async () => (await dataOf(page, "צבעים")).find((d) => d?.kind === "math")?.latex;

  const x = await part(page, "p0_2-0-0-0-1");
  await page.mouse.click(...x);
  await expect.poll(latex).toMatch(/3\\textcolor\{#\w+\}\{x\}/);
  await page.mouse.click(...x);
  await expect.poll(latex).toMatch(/\\textcolor\{#\w+\}\{3x\}/);

  await page.getByRole("button", { name: "חץ והסבר" }).click();
  await page.getByRole("textbox", { name: "ההסבר" }).fill("הביטוי הפנימי");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await dataOf(page, "צבעים")).filter((d) => d?.note)).toHaveLength(2);

  // the equation and its note are selected together, and it's still an equation
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "פתור בצעדים" }).or(page.getByRole("button", { name: "הצג בגרף" })).first()).toBeVisible();
  await page.getByRole("button", { name: "צבע חלקים" }).click();
  await page.getByRole("button", { name: "נקה הכול" }).click();
  await expect.poll(latex).not.toContain("textcolor");
});

test("equations go to Word and come back as equations, and the lesson is downloaded as a Word file", async ({ page }) => {
  await newLesson(page, "Word");
  // what Word puts on the clipboard
  const html = `<html><body><!--StartFragment--><p class=MsoNormal dir=RTL><span lang=HE>נתון </span><!--[if gte msEquation 12]><m:oMath><m:f><m:num><i><span><m:r>x</m:r></span></i></m:num><m:den><i><m:r>2</m:r></i></m:den></m:f></m:oMath><![endif]--><![if !msEquation]><img src="file:///C:/a.png"><![endif]></p><p class=MsoNormal><!--[if gte msEquation 12]><m:oMathPara><m:oMath><m:r>y=2x</m:r></m:oMath></m:oMathPara><![endif]--></p><!--EndFragment--></body></html>`;
  await page.evaluate((html) => {
    const data = new DataTransfer();
    data.setData("text/html", html);
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, html);
  await expect.poll(async () => (await dataOf(page, "Word")).map((d) => d?.source)).toEqual([String.raw`נתון $\frac{x}{2}$` + "\n$$y=2x$$"]);

  // Ctrl+C gives Word its own equations, and the board what it always had
  await page.evaluate(() => {
    const set = DataTransfer.prototype.setData;
    const copied: Record<string, string> = ((window as unknown as { copied: object }).copied = {});
    DataTransfer.prototype.setData = function (type, value) {
      copied[type] = value;
      return set.call(this, type, value);
    };
  });
  await page.keyboard.press("Control+c");
  const copied = () => page.evaluate(() => (window as unknown as { copied: Record<string, string> }).copied);
  await expect.poll(async () => (await copied())["text/html"] ?? "").toContain("<!--[if gte msEquation 12]><m:oMath>");
  expect(JSON.parse((await copied())["text/plain"]).type).toBe("excalidraw/clipboard");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "עוד פעולות" }).click();
  await page.getByText("הורד כקובץ Word").click();
  expect((await download).suggestedFilename()).toBe("Word.docx");
});

test("the map: what is needed before a topic, and a click opens its cards", async ({ page }) => {
  await newLesson(page, "מפה");
  await page.getByRole("button", { name: "מפה" }).click();
  const map = page.getByRole("dialog", { name: /מפת הנושאים/ });
  await map.getByRole("button", { name: /^חקירת פונקציה/ }).hover();
  await expect(map.getByRole("button", { name: /^נגזרות, חדו״א/ })).toHaveClass(/before/);
  await expect(map.getByRole("button", { name: /^בעיות קיצון/ })).toHaveClass(/after/);
  await map.getByRole("button", { name: /^לוגריתמים/ }).click();
  await expect(map).toBeHidden();
  await expect(page.getByRole("heading", { name: "לוגריתמים", exact: true })).toBeVisible();
});

test("the page: equations one under the other meet at the sign", async ({ page }) => {
  await newLesson(page, "יישור");
  await page.keyboard.press("Alt+w");
  await expect(page.getByRole("textbox", { name: "הדף" })).toBeFocused();
  await page.keyboard.press("Alt+=");
  await page.keyboard.type("2x+1=5");
  await page.keyboard.press("Enter");
  await page.keyboard.type("x=2");
  const signs = () =>
    page.locator(".writer-page math-field").evaluateAll((fields) =>
      fields.map((f) => [...f.shadowRoot!.querySelectorAll("span")].find((s) => !s.children.length && s.textContent === "=")?.getBoundingClientRect().left ?? 0),
    );
  await expect.poll(async () => Math.abs((await signs())[0] - (await signs())[1])).toBeLessThan(1.5);
  await page.getByRole("button", { name: "יישור לפי =" }).click();
  await expect.poll(async () => Math.abs((await signs())[0] - (await signs())[1])).toBeGreaterThan(5);
});
