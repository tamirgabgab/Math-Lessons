import { clickPart, elementsOf, equation, expect, itemAction, lines, newLesson, screenBox, select, test } from "./app";
import type { Page } from "@playwright/test";
import { zip } from "../src/word/zip";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
async function draw(page: Page, points: [number, number][]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

test("a click on a part offers the identities that fit it, and writes the next line", async ({ page }) => {
  await equation(page, r`\sin2x=\cos x`);
  await page.keyboard.press("Escape");
  await select(page, r`\sin2x=\cos x`);
  await itemAction(page, "פעולה על חלק");
  await clickPart(page, "0");
  const list = page.getByRole("group", { name: "זהויות שמתאימות לחלק" });
  await expect(list.getByRole("button")).toHaveCount(1);
  await expect(list).toContainText("סינוס של זווית כפולה");
  await shot(page, "identity");
  await list.getByRole("button").click();
  await expect.poll(() => lines(page)).toEqual([r`\sin2x=\cos x`, r`2\sin x\cos x=\cos x`]);
  // the bar went on to the new line
  await expect(page.getByRole("form", { name: "פעולה על חלק" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toHaveLength(1);
});

test("a family of functions: together, with a slider, and both", async ({ page }) => {
  await equation(page, "f(x)=x^2-2ax+4");
  await page.keyboard.press("Escape");
  await select(page, "f(x)=x^2-2ax+4");
  await itemAction(page, "משפחת פונקציות");
  await page.getByRole("button", { name: "הוסף גרף" }).click();
  const graph = page.frameLocator('iframe[src*="desmos.html"]');
  await expect(graph.locator("#calc")).toContainText(r`y=x^{2}-2 \left(-2\right) x+4`);
  const now = () => page.frames().find((f) => f.url().includes("desmos.html"))!.evaluate(() => {
    const list = (window as unknown as { calculator: { getExpressions(): { id: string; latex: string; hidden?: boolean; lineOpacity?: number }[] } }).calculator.getExpressions();
    return { shown: list.filter((e) => !e.hidden).map((e) => e.id).sort().join(), pale: list.filter((e) => e.lineOpacity === 0.3).map((e) => e.id).sort().join(), a: list.find((e) => e.id === "param")!.latex };
  });
  const members = "family0,family1,family2,family:0,family:1,family:2";
  await expect.poll(now).toEqual({ shown: members, pale: "", a: "a=1" });
  await expect(graph.locator(".slider")).toHaveCount(0);

  await graph.getByRole("button", { name: "מחוון" }).click();
  await expect.poll(now).toEqual({ shown: "moving,param", pale: "", a: "a=1" });
  await expect(graph.locator(".slider")).toContainText("הפרמטר (a)");
  // the special values are covered, and a click goes there
  const stops = graph.locator(".stops button");
  await expect(stops).toHaveText(["ערך מיוחד: ?", "ערך מיוחד: ?"]);
  await shot(page, "family");
  await stops.first().click();
  await expect(stops).toHaveText(["a = -2", "ערך מיוחד: ?"]);
  await expect.poll(async () => (await now()).a).toBe("a=-2");

  await graph.getByRole("button", { name: "שניהם" }).click();
  await expect.poll(now).toEqual({ shown: `${members},moving,param`, pale: "family0,family1,family2", a: "a=-2" });
  // another value in the panel: the graph follows, and stays as it was chosen
  await page.locator(".tool-panel").getByRole("button", { name: "ax²" }).click();
  await expect(graph.locator("#calc")).toContainText("y=-2 x^{2}");
  await expect(graph.getByRole("button", { name: "שניהם" })).toHaveAttribute("aria-pressed", "true");
  await expect(stops).toHaveText(["ערך מיוחד: ?"]);
  // a slider that was moved stays, also when there are other values
  const values = page.locator(".tool-panel math-field").nth(1);
  const write = (latex: string) => values.evaluate((f, v) => { (f as unknown as { value: string }).value = v; f.dispatchEvent(new InputEvent("input", { bubbles: true })); }, latex);
  await graph.locator(".slider").getByRole("button", { name: "צעד קדימה" }).click();
  const moved = (await now()).a;
  await write("1,2");
  await expect.poll(async () => (await now()).shown).toBe("family0,family1,family:0,family:1,moving,param");
  expect((await now()).a).toBe(moved);
  // without values only the graph of the slider is left, whatever was hidden before
  await graph.getByRole("button", { name: "יחד" }).click();
  await write("");
  await expect.poll(now).toEqual({ shown: "moving,param", pale: "", a: moved });
  await write("1,2");
  await graph.getByRole("button", { name: "שניהם" }).click();
  // and after the lesson is opened again
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(graph.getByRole("button", { name: "שניהם" })).toHaveAttribute("aria-pressed", "true");
});

test("a line drawn around items selects them, and only them", async ({ page }) => {
  await equation(page, "x+1=5");
  await equation(page, "x=4");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const [top, bottom] = await Promise.all((await elementsOf(page, T)).sort((a, b) => a.y - b.y).map((e) => screenBox(page, e)));
  const picked = () => page.locator(".context-bar").count();
  const around = (b: typeof top): [number, number][] => [[b.x - 25, b.y - 12], [b.x + b.width + 25, b.y - 8], [b.x + b.width + 20, b.y + b.height + 6], [b.x - 20, b.y + b.height + 4]];
  await page.mouse.click(500, 620);
  await page.locator('button[title="איך בוחרים כמה פריטים"]').click();
  await page.getByRole("menuitem", { name: /חופשית/ }).or(page.getByRole("menuitemradio", { name: /חופשית/ })).first().click();

  await page.mouse.move(...around(top)[0]);
  await page.mouse.down();
  for (const p of around(top).slice(1)) await page.mouse.move(...p, { steps: 6 });
  await expect(page.locator(".lasso")).toBeVisible();
  await shot(page, "lasso");
  await page.mouse.up();
  await expect(page.locator(".lasso")).toHaveCount(0);
  await expect.poll(picked).toBe(1);
  await page.keyboard.press("Delete");
  await expect.poll(() => lines(page)).toEqual(["x=4"]);
  await page.keyboard.press("Control+z");
  await expect.poll(() => lines(page)).toHaveLength(2);

  // both of them move together
  await page.mouse.click(500, 620);
  await expect.poll(picked).toBe(0);
  await draw(page, [[top.x - 25, top.y - 12], [top.x + top.width + 40, top.y - 12], [top.x + top.width + 40, bottom.y + bottom.height + 12], [top.x - 25, bottom.y + bottom.height + 12]]);
  await expect.poll(picked).toBe(1);
  const before = await elementsOf(page, T);
  await draw(page, [[top.x + 12, top.y + top.height / 2], [top.x + 112, top.y + top.height / 2]]);
  await expect.poll(async () => (await elementsOf(page, T)).map((e, i) => Math.round((e.x - before[i].x) / 20))).toEqual([5, 5]);
  // a click on an empty place lets go
  await page.mouse.click(500, 620);
  await expect.poll(picked).toBe(0);
});

const WORD = zip([
  { name: "word/document.xml", text: `<w:document><w:body><w:p><w:pPr><w:pStyle w:val="H1"/></w:pPr><w:r><w:t>נגזרות</w:t></w:r></w:p>
    <w:p><w:r><w:t xml:space="preserve">תהי הפונקציה </w:t></w:r><m:oMath><m:r><m:t>f(x)=</m:t></m:r><m:sSup><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:oMath></w:p>
    <w:p><m:oMathPara><m:oMath><m:r><m:t>y=5</m:t></m:r></m:oMath></m:oMathPara></w:p><w:p><w:r><w:object/></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="H1"/></w:pPr><w:r><w:t>אינטגרלים</w:t></w:r></w:p><w:p><w:r><w:t>סוף</w:t></w:r></w:p></w:body></w:document>` },
  { name: "word/styles.xml", text: '<w:styles><w:style w:type="paragraph" w:styleId="H1"><w:name w:val="heading 1"/></w:style></w:styles>' },
]);
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><circle cx="50" cy="50" r="40" fill="red"/></svg>';
const PROJECT = zip([
  { name: "main.tex", text: r`\documentclass{article}\newcommand{\R}{\mathbb{R}}\begin{document}
שאלה עם $x\in\R$:
\begin{align} x+1&=5 \\ x&=4 \label{a}\end{align}
לפי \eqref{a} וגם \includegraphics[width=5cm]{pic}
$$\left( a$$ $\wrong$
\end{document}` },
  { name: "pic.svg", text: PICTURE },
]);

test("a Word file becomes a new lesson, and a project of Overleaf becomes pages in it", async ({ page }) => {
  await page.getByRole("button", { name: "חזרה" }).click();
  const choose = async (click: () => Promise<void>, name: string, data: Uint8Array) => {
    const waiting = page.waitForEvent("filechooser");
    await click();
    await (await waiting).setFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(data) });
  };
  await choose(() => page.getByRole("button", { name: "פתח קובץ" }).click(), "דף עבודה.docx", WORD);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("משוואות MathType");
  await dialog.getByRole("button", { name: "פתח שיעור" }).click();
  await expect(page.getByLabel("שם השיעור")).toHaveValue("דף עבודה");
  const data = (i: number) => elementsOf(page, "דף עבודה", i).then((x) => x.map((e) => e.customData?.source ?? e.customData?.latex ?? e.customData?.kind));
  await expect.poll(() => data(0)).toEqual(["# נגזרות", "תהי הפונקציה $f(x)=x^{2}$", "y=5"]);
  expect(await data(1)).toEqual(["# אינטגרלים", "סוף"]);
  await shot(page, "word");

  await page.locator('button[title*="עוד פעולות"], button[aria-label="עוד פעולות"]').first().click();
  await choose(() => page.getByRole("menuitem", { name: /הוסף עמודים מקובץ/ }).click(), "p.zip", PROJECT);
  await expect(dialog).toContainText("נוסחאות שלא הצלחתי לקרוא");
  await expect(dialog).toContainText("מסומנות באדום");
  await dialog.getByRole("button", { name: "הוסף עמודים" }).click();
  // after the page that was on the screen, and it is shown
  await expect.poll(() => data(1)).toEqual([r`שאלה עם $x\in\mathbb{R}$:`, "x+1=5", "x=4", "לפי (2) וגם", "photo", r`\$\left( a\$`, r`\wrong`]);
  expect(await data(2)).toEqual(["# אינטגרלים", "סוף"]);
  const made = await elementsOf(page, "דף עבודה", 1);
  expect(Math.round(made[4].width)).toBe(189);
  expect(made[2].customData!.number).toBe(2);
  // nothing is on something else
  made.slice(1).forEach((e, i) => expect(e.y).toBeGreaterThan(made[i].y + made[i].height));
  await expect(page.locator(".excalidraw canvas.interactive")).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, "project");
});
