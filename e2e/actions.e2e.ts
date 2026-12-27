import { readFile } from "node:fs/promises";
import type { Download, Page } from "@playwright/test";
import { addPage, addParagraph, boardReady, elementsOf, expect, newLesson, pick, screenBox, test } from "./app";

const TITLE = "שיעור בדיקה";
const editor = (page: Page) => page.locator(".canvas-column textarea").last();
const action = (page: Page, name: string) => page.locator(".context-bar").getByRole("button", { name });
const kinds = async (page: Page) => (await elementsOf(page, TITLE)).map((e) => e.customData?.kind);

async function addEquation(page: Page, latex: string) {
  await page.keyboard.press("m");
  await editor(page).fill(latex);
  await page.locator(".canvas-column .btn.primary").last().click();
  await expect(page.locator(".context-bar")).toBeVisible(); // the new item is selected
}

test("Enter and a double click open the selected item, and editing replaces it", async ({ page }) => {
  await newLesson(page);
  await addParagraph(page, "ראשון");
  await page.keyboard.press("Enter");
  await expect(editor(page)).toHaveValue("ראשון");
  await expect(editor(page)).toBeFocused();
  await page.waitForTimeout(200); // the editor puts the cursor at the end of the text
  await editor(page).fill("שני");
  await editor(page).press("Control+Enter");
  const sources = async () => (await elementsOf(page, TITLE)).map((e) => e.customData?.source);
  await expect.poll(sources).toEqual(["שני"]);

  const box = await screenBox(page, (await elementsOf(page, TITLE))[0]);
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(editor(page)).toHaveValue("שני");
});

test("the actions of an equation: next line, graph, reduction", async ({ page }) => {
  await newLesson(page);
  await addEquation(page, "y=x^2");
  await action(page, "שורה הבאה").click();
  await expect(editor(page)).toHaveValue("y=x^2");
  await editor(page).press("Escape");
  await expect(editor(page)).toBeHidden();
  await action(page, "הצג בגרף").click();
  await expect(page.frameLocator(".canvas-wrap iframe").locator("body")).toContainText("y=x^{2}");

  await addPage(page);
  await expect(page.locator(".canvas-wrap iframe")).toHaveCount(0);
  await addEquation(page, "\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}");
  await action(page, "פתח בדירוג").click();
  await expect(page.locator(".tool-panel")).toContainText("דירוג מטריצות");
});

test("the keyboard shortcuts of the board", async ({ page }) => {
  await newLesson(page);
  await page.keyboard.press("Alt+i");
  await expect(page.locator(".tool-panel")).toContainText("חקירת פונקציה");
  await page.locator(".tool-panel").getByRole("button", { name: "סגור את הכלי" }).click();
  await page.keyboard.press("u");
  await expect(page.getByRole("button", { name: "מרקר (U)" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Alt+p");
  await expect(page.locator(".modal")).toBeVisible();
  await page.keyboard.press("m"); // the board doesn't react behind a dialog
  await page.keyboard.press("Escape");
  await expect(editor(page)).toBeHidden();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("combobox", { name: "מה מחפשים" })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "קיצורי מקלדת" })).toContainText("Alt+C");
});

test("a figure opens again in its tool and is replaced in place", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "סרטוטי גאומטריה");
  await page.locator(".tool-panel .btn.primary").first().click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(2);
  const before = (await elementsOf(page, TITLE)).length;
  await action(page, "ערוך ציור").click();
  await page.locator(".tool-panel .btn.primary").first().click();
  await page.waitForTimeout(1500);
  expect((await elementsOf(page, TITLE)).length).toBe(before);
});

test("a figure of a tool that was replaced opens in the new one", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "וקטורים ומרחב בצעדים");
  await page.locator(".tool-panel").getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(5);
  const lesson = page.url();
  await page.goto("/");
  // the figure as the old tool saved it
  await page.evaluate(async () => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const table = db.transaction("contents", "readwrite").objectStore("contents");
    const q = table.getAll();
    await new Promise((ok) => (q.onsuccess = ok));
    const content = q.result[0];
    const holder = content.pages[0].elements.find((e: { customData?: { kind?: string } }) => e.customData?.kind === "figure");
    holder.customData.tool = "vectors";
    holder.customData.config = { "vec.task": "solid", "vec.typed": {}, "vec.solid.task": "cross-plane", "vec.solid": { kind: "box", letters: "", lengths: ["4", "4", "4"], angles: ["90", "90", "90"], points: [["M", "BB'", "1", "1"], ["", "", "1", "1"]], one: "AC'", two: "A'BD" } };
    const done = table.put(content);
    await new Promise((ok) => (done.onsuccess = ok));
    db.close();
  });
  await page.goto(lesson);
  await page.reload();
  await boardReady(page);
  await page.waitForTimeout(500);
  await page.locator(".canvas-wrap").click({ position: { x: 80, y: 700 } });
  await page.keyboard.press("Control+a");
  await action(page, "ערוך ציור").click();
  const panel = page.locator(".tool-panel");
  await expect(panel.getByLabel("הישר")).toHaveValue("AC'");
  await expect(panel.getByLabel("המישור")).toHaveValue("A'BD");
  await expect(panel.getByLabel("נקודות נוספות")).toHaveValue("M=BB' 1:1");
});

test("page keys work while presenting, and equations can still be added", async ({ page }) => {
  await newLesson(page);
  await addPage(page);
  await page.keyboard.press("Alt+c");
  await expect(page.locator(".page-indicator")).toHaveText("2 מתוך 2");
  await page.keyboard.press("PageUp");
  await expect(page.locator(".page-indicator")).toHaveText("1 מתוך 2");
  await page.locator(".canvas-wrap").click({ position: { x: 200, y: 600 } });
  await addEquation(page, "a=1");
  await expect.poll(() => kinds(page)).toEqual(["math"]);
});

test("the teacher window adds to the board and closes with it", async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem("math-lessons:teacherWindow", "true"));
  await newLesson(page);
  const opened = context.waitForEvent("page");
  await pick(page, "עוד פעולות", "פתח חלון מורה");
  const teacher = await opened;
  await expect(teacher.locator("body")).toContainText(TITLE);
  await expect(page.locator(".library-panel")).toHaveCount(0);
  await teacher.locator(".library-panel").getByRole("button", { name: /הוסף/ }).first().click();
  await expect.poll(() => kinds(page)).toEqual(["math"]);
  await teacher.close();
  await expect(page.locator(".library-panel")).toBeVisible();
});

test("a hypothesis test stays covered until it's asked for, and adds the marked part of the table", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "בדיקת השערות");
  const panel = page.locator(".tool-panel");
  await expect(panel.locator(".answer-hidden").first()).toBeVisible();
  await expect(panel.locator(".answer-text")).toHaveCount(0);
  await panel.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(panel).toContainText("לא דוחים את");
  await panel.getByLabel(/האוכלוסייה σ ידועה/).check(); // the same numbers, now with Z
  await expect(panel.locator(".answer-text")).toHaveCount(0);
  await panel.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(panel).not.toContainText("לא דוחים את");
  await panel.getByRole("button", { name: "הוסף קטע מהטבלה" }).click();
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBeGreaterThan(20);
});

const sheetsIn = async (download: Download) => (await readFile(await download.path(), "latin1")).match(/\/Type \/Page\b(?!s)/g)?.length;

test("a formula sheet: one row, the whole sheet, and PDF from the board and from home", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".library-panel");
  if (!(await panel.isVisible())) await page.locator('.topbar button[title^="נוסחאות, משפטים"]').click();
  await panel.getByRole("button", { name: "דפי נוסחאות" }).click();
  await panel.getByRole("button", { name: "חוקי לוגריתמים" }).click();
  await panel.getByRole("button", { name: "הוסף ללוח: מעבר בסיס" }).click();
  await panel.getByRole("button", { name: "הוסף את כל הדף" }).click();
  await expect.poll(() => kinds(page)).toEqual(["math", "para"]);

  const one = page.waitForEvent("download");
  await panel.getByRole("button", { name: "הורד PDF" }).click();
  expect(await sheetsIn(await one)).toBe(1);

  await page.goto("./");
  await page.getByRole("button", { name: "דפי נוסחאות" }).click();
  const dialog = page.getByRole("dialog", { name: "דפי נוסחאות" });
  await dialog.locator("select").selectOption("al");
  const all = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /הורד את כל/ }).click();
  expect(await sheetsIn(await all)).toBeGreaterThan(1);
});

test("an equation of the board is solved in steps, with the explanations", async ({ page }) => {
  await newLesson(page);
  await addEquation(page, "x^2-5x+6=0");
  await action(page, "פתור בצעדים").click();
  const panel = page.locator(".tool-panel");
  await expect(panel).toContainText("משוואה: הפתרון");
  await expect(panel.locator(".lin-steps li")).toHaveCount(0); // covered
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(() => kinds(page)).toEqual(["math", "para"]);
  await panel.getByLabel(/ההסבר של כל צעד/).uncheck();
  await panel.getByRole("button", { name: "הוסף הכול" }).click();
  await expect.poll(async () => (await kinds(page)).filter((k) => k === "math").length).toBeGreaterThan(2);

  await panel.getByRole("button", { name: "גבול", exact: true }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("צמוד");
  await panel.getByRole("button", { name: "דרך אחרת" }).click();
  const other = panel.getByRole("region", { name: "דרך אחרת", exact: true });
  await expect(other).toContainText("כאן לופיטל קצר יותר");
  await other.getByRole("button", { name: "הצג כאן" }).click();
  await expect(other).toContainText("גוזרים את המונה");
});

test("a matrix of the board is diagonalized, and Gram–Schmidt works on polynomials", async ({ page }) => {
  await newLesson(page);
  await addEquation(page, String.raw`\begin{pmatrix}4&1\\2&3\end{pmatrix}`);
  await pick(page, "כלים", "לכסון וז׳ורדן");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("ערכים עצמיים שונים");
  await panel.getByRole("button", { name: "צורת ז׳ורדן" }).click();
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(() => kinds(page)).toEqual(["math", "math"]);
  await pick(page, "כלים", "תהליך גרם-שמידט");
  await panel.getByRole("button", { name: "פולינומים" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("רק עכשיו מנרמלים");
});

test("calculus 2: critical points and a double integral in steps, with their simulations", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "קיצון ולגרנז'");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("אוכף");
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(() => kinds(page)).toHaveLength(1);
  await panel.getByRole("button", { name: "כופלי לגרנז'" }).click();
  await panel.getByRole("button", { name: "הדמיה: הליכה על האילוץ" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();

  await pick(page, "כלים", "אינטגרל כפול");
  await panel.getByRole("button", { name: "עיגול", exact: true }).click();
  await panel.getByRole("button", { name: "פתור בקוטביות" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("יעקוביאן");
  await panel.getByRole("button", { name: "הוסף את ציור התחום" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(3);
});

test("calculus 2: a line integral and Gauss in steps, the path and the field", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "אינטגרלים קוויים ומשטחיים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "מעגל", exact: true }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מציבים ומכפילים");
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(3);
  await panel.getByRole("button", { name: "הדמיה: עבודה לאורך מסלול" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();
  await panel.locator("select").first().selectOption("gauss");
  await panel.getByRole("button", { name: "פרבולואיד בלי מכסה" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("סוגרים אותו");
  await expect(panel).toContainText("מחסרים");
});

test("Laplace and systems: steps, the two ways and the phase plane", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "התמרת לפלס");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "השלמה לריבוע" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מתמירים כל נגזרת");
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(0);
  await panel.locator("select").first().selectOption("integral");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("קונבולוציה");

  await pick(page, "כלים", "מערכות מד״ר");
  await panel.getByRole("button", { name: "ערך כפול" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("וקטור מוכלל");
  await panel.getByRole("button", { name: "חילוץ והצבה" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("משוואה מסדר שני");
  await panel.getByRole("button", { name: "לא לינארית" }).click();
  await panel.getByRole("button", { name: "טורף ונטרף" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מטריצת יעקובי");
  await panel.getByRole("button", { name: "הדמיה: מישור הפאזות" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();
});

test("Markov chains: the stationary distribution, the classes, a random walk, the diagram and the simulation", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "שרשראות מרקוב");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "מזג אוויר" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("כותבים משוואה לכל מצב");
  await panel.getByRole("button", { name: "איזון מפורט" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("עוברים רק בין שכנים");
  await panel.getByRole("button", { name: "הוסף את דיאגרמת המעברים" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(8);
  await panel.locator("select").first().selectOption("classes");
  await panel.getByRole("button", { name: "שתי מחלקות סגורות" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מצב סופג");
  await panel.getByRole("button", { name: "הדמיה: השרשרת" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();
  await panel.locator("select").first().selectOption("walk");
  await panel.getByRole("button", { name: "על גרף" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("סכום הדרגות");
});

test("differential equations: steps, another way, the family of curves and the direction field", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "מד״ר בצעדים");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מפרידים");
  await panel.getByRole("button", { name: "לינארית, גורם אינטגרציה" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("גורם האינטגרציה");
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(() => kinds(page)).toHaveLength(1);
  await panel.getByRole("button", { name: "הדמיה: שדה כיוונים" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();

  await panel.getByRole("button", { name: "סדר שני", exact: true }).click();
  await panel.getByRole("button", { name: "תהודה", exact: true }).click();
  await panel.getByRole("button", { name: "הדמיה: קפיץ וריסון" }).click();
  await expect(page.locator(".sim-body")).toHaveCount(2);
});

test("analytic geometry and a maximum problem: the drawing, the steps and the simulation", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "גאומטריה אנליטית");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("אורך המשיק");
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(10);

  await pick(page, "כלים", "בעיות קיצון");
  await panel.getByRole("button", { name: "מלבן חסום במעגל" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("תשובה");
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  await expect(page.locator(".sim-body").first()).toBeVisible();
});

test("trigonometry, sequences, complex numbers and space: a solution on the screen and a drawing on the board", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  for (const [tool, answer, drawing] of [["משוואות וזהויות טריגונומטריות", "הפתרון", false], ["סדרות בצעדים", "הפתרון", false], ["מרוכבים בצעדים", "הפתרון", true], ["וקטורים ומרחב בצעדים", "המכפלה הסקלרית", true]] as const) {
    await pick(page, "כלים", tool);
    await panel.getByRole("button", { name: "הצג כאן" }).click();
    await expect(panel).toContainText(answer);
    await expect(panel).not.toContainText("לא אומת");
    if (!drawing) continue;
    const before = (await kinds(page)).length;
    await panel.getByRole("button", { name: "הוסף את הציור" }).click();
    await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + 5);
  }
});

test("the tools of functions, parameters, probability and plane trigonometry: a solution and a drawing", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  for (const [tool, answer, drawing] of [
    ["חקירת פונקציה", "תחום ההגדרה", "הוסף את הסקיצה"],
    ["חקירת פרמטר", "סיכום", ""],
    ["משיקים ושטחים", "משוואת המשיק", "הוסף ציור"],
    ["הסתברות בצעדים", "ההסתברות השלמה", "הוסף את העץ"],
    ["מרובעים ומשולשים צמודים", "משפט הקוסינוסים", "הוסף את הציור"],
  ] as const) {
    await pick(page, "כלים", tool);
    await panel.getByRole("button", { name: "הצג כאן" }).first().click();
    await expect(panel).toContainText(answer);
    await expect(panel).not.toContainText("לא אומת");
    if (!drawing) continue;
    const before = (await kinds(page)).length;
    await panel.getByRole("button", { name: drawing }).click();
    await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + 5);
  }
  // another shape brings its own givens
  await panel.locator("select").first().selectOption("cyclic");
  await expect(panel).toContainText("חסום במעגל");
  await panel.getByRole("button", { name: "לפי הרדיוס" }).click();
  await expect(panel).toContainText("הפתרון");
});

test("the quick side of the probability tool and of the function tool", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  await pick(page, "כלים", "הסתברות בצעדים");
  await panel.getByRole("button", { name: "טבלה", exact: true }).click();
  await panel.getByRole("button", { name: "למלא טבלה, גם עם נעלם" }).click();
  await panel.getByRole("button", { name: "הוסף טבלה מלאה" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(15);
  await panel.getByRole("button", { name: "בינומית", exact: true }).click();
  await expect(panel.getByRole("button", { name: "הוסף דיאגרמת עמודות" })).toBeVisible();
  // the table opens again with what was in it
  await expect(action(page, "ערוך ציור")).toBeVisible();
  await action(page, "ערוך ציור").click();
  await expect(panel.getByLabel("שורה 1, עמודה 1")).toHaveValue("0.2");

  await page.keyboard.press("Escape");
  await pick(page, "כלים", "חקירת פונקציה");
  await panel.getByRole("button", { name: "תשובה מהירה" }).click();
  await panel.getByRole("button", { name: "חקור את הפונקציה" }).click();
  await expect(panel).toContainText("שלבי החקירה");
  await expect(panel.getByRole("button", { name: "טבלה ריקה" })).toBeVisible();
});

test("the menu of the tools remembers the last ones and the ones with a star", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "טבלת סדרה");
  await page.keyboard.press("Alt+k"); // also from a field of the tool
  const menu = page.locator(".dropdown");
  await expect(menu.locator(".chips-row", { hasText: "אחרונים" })).toContainText("טבלת סדרה");
  await menu.locator(".menu-row", { hasText: "מעגל היחידה" }).hover();
  await menu.getByRole("button", { name: "הוסף למועדפים: מעגל היחידה" }).click();
  await expect(menu.locator(".chips-row", { hasText: "מועדפים" })).toContainText("מעגל היחידה");
  await page.reload();
  await boardReady(page);
  await page.keyboard.press("Alt+k");
  await menu.locator(".chips-row", { hasText: "מועדפים" }).getByRole("menuitem").click();
  await expect(page.locator(".tool-panel")).toContainText("מעגל היחידה");
  await page.locator(".tool-panel").getByRole("button", { name: "סגור את הכלי" }).click();
  await page.keyboard.press("Alt+h");
  await expect(page.locator(".tool-panel")).toContainText("הסתברות בצעדים");
});

test("proofs, the graph of the derivative, bodies of revolution and growth", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const adds = async (name: string, more = 5) => {
    const before = (await kinds(page)).length;
    await panel.getByRole("button", { name, exact: true }).click();
    await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + more);
  };
  await pick(page, "כלים", "הוכחות וחישובים בגאומטריה");
  await panel.getByRole("button", { name: "השורה הבאה" }).click();
  await expect(panel.locator(".proof-rows tr").first()).toBeVisible();
  await adds("הוסף את הציור");
  await adds("הוסף את הטבלה", 0);

  await pick(page, "כלים", "גרף הנגזרת והקשר ל-f");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).not.toContainText("לא אומת");
  await adds("הוסף את שני הגרפים");

  await pick(page, "כלים", "גופי סיבוב");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).not.toContainText("לא אומת");
  await adds("הוסף את הגוף");

  await pick(page, "כלים", "גדילה ודעיכה");
  for (const topic of ["two", "change", "measure"]) {
    await panel.locator("select").first().selectOption(topic);
    await panel.getByRole("button", { name: "הצג כאן" }).first().click();
    await expect(panel).toContainText(/כותבים נוסחה לכל כמות|כופלים בשני המקדמים|מחלקים את המשוואה השנייה/);
    await expect(panel).not.toContainText("לא אומת");
    await adds("הוסף את הסקיצה");
  }
});

test("letters in areas, sequences, extremum problems and space", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const solved = async (answer: string) => {
    await panel.getByRole("button", { name: "הצג כאן" }).first().click();
    await expect(panel).toContainText(answer);
    await expect(panel).not.toContainText("לא אומת");
  };
  await pick(page, "כלים", "משיקים ושטחים");
  await panel.locator("select").first().selectOption("areaSplit");
  await solved("מחצית מהשטח");
  const before = (await kinds(page)).length;
  await panel.getByRole("button", { name: "הוסף ציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + 5);

  await pick(page, "כלים", "סדרות בצעדים");
  await panel.locator("select").first().selectOption("letters");
  await solved("האיבר הכללי");

  await pick(page, "כלים", "בעיות קיצון");
  await panel.getByRole("button", { name: "עם פרמטרים", exact: true }).click();
  await solved("הנגזרת");

  await pick(page, "כלים", "וקטורים ומרחב בצעדים");
  await panel.locator("select").first().selectOption("letters");
  await panel.getByRole("button", { name: "ישרים נחתכים" }).click();
  await solved("בנקודת החיתוך");
});

test("another way appears beside the solution, covered, and only where there is one", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const other = panel.getByRole("region", { name: "דרך אחרת", exact: true });
  for (const [tool, text] of [["סדרות בצעדים", "לפי האיבר האמצעי"], ["הסתברות בצעדים", "בעזרת טבלה"], ["מרובעים ומשולשים צמודים", "עם מערכת צירים"], ["פותר משולשים", "משפט הקוסינוסים"]] as const) {
    await pick(page, "כלים", tool);
    await panel.getByRole("button", { name: "דרך אחרת" }).click();
    await expect(other).toContainText(text);
    await expect(other.locator(".lin-steps li")).toHaveCount(0);
    await other.getByRole("button", { name: "הצג כאן" }).click();
    await expect(other.locator(".lin-steps li").first()).toBeVisible();
  }
  await pick(page, "כלים", "סדרות בצעדים");
  await panel.getByRole("button", { name: "הנדסית אינסופית" }).click();
  await expect(panel.getByRole("button", { name: "דרך אחרת" })).toHaveCount(0);
});

test("letters in a function and in analytic geometry", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  await pick(page, "כלים", "חקירת פונקציה");
  await panel.getByRole("button", { name: "שני פרמטרים", exact: true }).click();
  await expect(panel).toContainText("יש בפונקציה פרמטרים");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).not.toContainText("לא אומת");

  await pick(page, "כלים", "גאומטריה אנליטית");
  await panel.locator("select").first().selectOption("letters");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).toContainText("הפתרון");
  const before = (await kinds(page)).length;
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + 5);
});

test("an equation on the board opens in the tool for its subject", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  await addEquation(page, "z^2+2z+5=0");
  await action(page, "פתור בצעדים").click();
  await expect(panel).toContainText("מרוכבים בצעדים");
  await expect(panel.locator("select").first()).toHaveValue("equation");
  await expect(panel).not.toContainText("לא הצלחתי");
});

test("a motion problem and an induction: the table and the proof go to the board", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "בעיות מילוליות");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "הוסף את הצעד הבא" }).click();
  await expect.poll(() => kinds(page)).toHaveLength(1);

  await pick(page, "כלים", "אינדוקציה");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("סיכום");
  await panel.getByRole("button", { name: "הוסף הכול" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(5);
});

test("vectors, complex numbers and triangles in steps", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "וקטורים ומרחב בצעדים");
  const panel = page.locator(".tool-panel");
  await panel.getByLabel("הנושא").selectOption("solid");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("הגובה");
  await panel.getByLabel("הנושא").selectOption("basis");
  await panel.getByRole("button", { name: "חיתוך תיכונים" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("היחס על");
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(8);

  await pick(page, "כלים", "מרוכבים בצעדים");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("בצמוד של המכנה");
  await panel.locator("select").first().selectOption("locus");
  await panel.getByRole("button", { name: "אפולוניוס" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("מעגל");

  await pick(page, "כלים", "פותר משולשים");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("המשולש השני");
});

test("Fourier series and numerical methods: the solution, the drawing and the simulation", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  await pick(page, "כלים", "טורי פורייה");
  await panel.getByRole("button", { name: "גל ריבועי" }).click();
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("הפתרון");
  await expect(panel).not.toContainText("לא אומת");
  await panel.getByLabel("מה מוצאים").selectOption("parseval");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("פרסבל");
  await expect(panel).not.toContainText("לא אומת");
  await panel.getByRole("button", { name: "הדמיה: הסכום מתקרב לפונקציה" }).click();
  await expect.poll(() => kinds(page)).toEqual(["sim"]);

  await pick(page, "כלים", "שיטות נומריות");
  await panel.getByLabel("השיטה").selectOption("newton");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("התשובה");
  await expect(panel).not.toContainText("לא אומת");
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBe(2);
  await panel.getByRole("button", { name: "אינטגרל בקירוב" }).click();
  await panel.getByLabel("השיטה").selectOption("simpson");
  await panel.getByRole("button", { name: "הצג כאן" }).click();
  await expect(panel).toContainText("פרבולה");
  await expect(panel).not.toContainText("לא אומת");
  await panel.getByRole("button", { name: "הוסף הדמיה, צעד אחרי צעד" }).click();
  await expect.poll(async () => (await kinds(page)).filter((k) => k === "sim").length).toBe(2);
});

test("a body in space turns with the mouse", async ({ page }) => {
  await newLesson(page);
  await pick(page, "כלים", "הדמיות");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "גוף במרחב" }).first().click();
  await panel.getByRole("button", { name: "הוסף את ההדמיה" }).click();
  const svg = page.locator(".sim-picture").first();
  await expect(svg).toBeVisible();
  const before = await svg.innerHTML();
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.45, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => svg.innerHTML()).not.toBe(before);
});

test("curves, implicit derivatives and triple integrals: the solution and the simulation", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const solve = async (name: string) => {
    await pick(page, "כלים", name);
    await panel.getByRole("button", { name: "הצג כאן" }).click();
    await expect(panel).toContainText("הפתרון");
    await expect(panel).not.toContainText("לא אומת");
  };
  await solve("עקומות פרמטריות וקוטביות");
  await solve("גזירה סתומה וקצבים קשורים");
  await solve("אינטגרל משולש");
  await panel.getByRole("button", { name: "הוסף את הציור" }).click();
  await panel.getByRole("button", { name: "הוסף הדמיה של הגוף" }).click();
  await expect.poll(async () => (await kinds(page)).filter((k) => k === "sim").length).toBe(1);
});

test("eigenvalue questions, quadratic forms and the SVD", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const answers = async () => {
    await panel.getByRole("button", { name: "הצג כאן" }).click();
    await expect(panel.locator(".lin-steps li").first()).toBeVisible();
    await expect(panel.locator(".tool-error, [role=alert]")).toHaveCount(0);
  };
  await pick(page, "כלים", "שאלות על ערכים עצמיים");
  for (const mode of ["related", "vector", "value", "onvector", "cayley", "minimal", "similar", "build", "trace", "power"]) {
    await panel.getByLabel("השאלה").selectOption(mode);
    await answers();
  }
  await panel.getByRole("button", { name: "הוסף הדמיה: כפל חוזר ב-A" }).click();
  await expect.poll(() => kinds(page)).toEqual(["sim"]);

  await pick(page, "כלים", "תבניות ריבועיות");
  await expect(panel.getByRole("button", { name: "השלמה לריבועים" })).toBeVisible(); // the tool before it has the same button
  await answers();
  await panel.getByRole("button", { name: "השלמה לריבועים" }).click();
  await answers();
  await panel.getByRole("button", { name: "צירים ראשיים" }).click();
  await answers();
  await panel.getByRole("button", { name: "הוסף הדמיה: קווי הגובה" }).click();

  await pick(page, "כלים", "ריבועים פחותים ו-SVD");
  for (const mode of ["low", "pseudo", "least", "fit", "svd"]) {
    await panel.getByLabel("השאלה").selectOption(mode);
    await answers();
  }
  await panel.getByRole("button", { name: "הוסף הדמיה: מעיגול לאליפסה" }).click();
  await expect.poll(async () => (await kinds(page)).filter((k) => k === "sim").length).toBe(3);
});

test("a function by cases: from the board, the letters, and the whole investigation", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  await addEquation(page, "f(x)=\\begin{cases}x^2&x<1\\\\2x-1&x\\ge 1\\end{cases}");
  await action(page, "פתור בצעדים").click();
  await expect(panel).toContainText("פונקציה מפוצלת");
  await expect(panel.locator(".piece-row input").first()).toHaveValue("x<1");
  await panel.getByRole("button", { name: "הצג כאן" }).first().click();
  await expect(panel).toContainText("רציפה");

  await panel.getByRole("button", { name: "a ו-b", exact: true }).click();
  await expect(panel).not.toContainText("לא אומת");
  await panel.getByRole("button", { name: "חקור את הפונקציה שהתקבלה" }).click();
  await expect(panel.getByRole("combobox", { name: "השאלה" })).toHaveValue("investigate");
  await expect(panel).not.toContainText("לא אומת");
  const before = (await kinds(page)).length;
  await panel.getByRole("button", { name: "הוסף את הסקיצה" }).click();
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before + 5);
});

test("the tools of this round: properties, a region, two variables, and the new questions in steps", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const example = (name: string) => panel.getByRole("button", { name, exact: true }).click();
  const solved = async (text: string) => {
    const show = panel.getByRole("button", { name: "הצג כאן" }).first();
    if (await show.isVisible()) await show.click();
    await expect(panel.locator(".lin-steps").first()).toContainText(text);
    await expect(panel).not.toContainText("לא אומת");
    await expect(panel.locator("[role=alert]")).toHaveCount(0);
  };
  const sims = async () => (await kinds(page)).filter((k) => k === "sim").length;

  await pick(page, "כלים", "תכונות של פונקציה");
  await example("הפוכה של שבר");
  await solved("חד־חד־ערכית");
  await example("הרכבה");
  await panel.getByRole("button", { name: "הוסף הדמיה: עוקבים אחרי x" }).click();
  await expect.poll(sims).toBe(1);

  await pick(page, "כלים", "תחום במישור");
  await example("מקסימום בפינה");
  await solved("הישר");
  await panel.getByRole("button", { name: "הוסף הדמיה: הישר זז מעל התחום" }).click();
  await expect.poll(sims).toBe(2);

  await addEquation(page, "\\lim_{(x,y)\\to(0,0)}\\frac{x^2y}{x^4+y^2}");
  await action(page, "פתור בצעדים").click();
  await expect(panel).toContainText("גבול ורציפות בשני משתנים");
  await solved("אין גבול");
  await example("דיפרנציאבילית");
  await expect(panel.getByRole("combobox", { name: "השאלה" })).toHaveValue("differentiable");
  await solved("הנגזרות החלקיות");
  await panel.getByRole("button", { name: "הדמיה: מסלולים אל הנקודה" }).click();
  await expect.poll(sims).toBe(3);

  await pick(page, "כלים", "משוואות, גבולות ונגזרות");
  for (const name of ["משוואה עם עצרת", "גבול עם אותיות", "חילוק פולינומים", "ערך מדויק", "סכום של arctan"]) {
    await example(name);
    await solved("");
  }
});

test("binomial, any change of variables and Taylor in two variables", async ({ page }) => {
  await newLesson(page);
  const panel = page.locator(".tool-panel");
  const press = (name: string | RegExp) => panel.getByRole("button", { name }).first().click();
  const solved = async () => {
    const show = panel.getByRole("button", { name: "הצג כאן" }).first();
    if (await show.isVisible()) await show.click();
    await expect(panel.locator(".lin-steps").first()).toBeVisible();
    await expect(panel).not.toContainText("לא אומת");
    await expect(panel.locator("[role=alert]")).toHaveCount(0);
  };
  await pick(page, "כלים", "משוואות, גבולות ונגזרות");
  await press("הבינום של ניוטון");
  await solved();
  await press("איבר חופשי");
  await expect(panel).toContainText("החזקה של x");
  await solved();

  await pick(page, "כלים", "אינטגרל כפול");
  await press(/החלפה כללית/);
  for (const name of ["משולש", "בין היפרבולות", "אליפסה"]) { await press(name); await solved(); }
  const before = (await kinds(page)).length;
  await press("הוסף את ציור התחומים");
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(before);

  await pick(page, "כלים", "קיצון ולגרנז");
  await press("קירוב וטיילור");
  await solved();
  await press("לוגריתם");
  await solved();
});
