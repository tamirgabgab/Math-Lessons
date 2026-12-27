import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { boardReady, equation, expect, itemAction, lines, newLesson, select, test } from "./app";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const flat = async (page: Page) => (await lines(page)).map((x) => x.replace(/\s|\\left|\\right|\\,/g, "").replace(/\\mathrm\{([^{}]*)\}/g, "$1").replace(/\^\{(\d)\}/g, "^$1"));

test.beforeEach(({ page }) => page.setViewportSize({ width: 1366, height: 768 }));

test("the decimal value goes in the same line, and away on the second click", async ({ page }) => {
  await newLesson(page);
  await equation(page, String.raw`x=\sqrt{2},\ x=\frac{1}{2}`);
  await itemAction(page, "ערך עשרוני");
  await expect.poll(() => flat(page)).toEqual([String.raw`x=\sqrt{2}\approx1.414,\x=\frac{1}{2}=0.5`]);
  await shot(page, "decimals");
  await page.keyboard.press("Control+z");
  await expect.poll(() => flat(page)).toEqual([String.raw`x=\sqrt{2},\x=\frac{1}{2}`]);
  await itemAction(page, "ערך עשרוני");
  await itemAction(page, "הסר ערך עשרוני");
  await expect.poll(() => flat(page)).toEqual([String.raw`x=\sqrt{2},\x=\frac{1}{2}`]);
  // and the same on another line
  await itemAction(page, "ערך עשרוני");
  await equation(page, String.raw`y=\sqrt{3}`);
  await page.keyboard.press("F4");
  await expect.poll(async () => (await flat(page))[1]).toBe(String.raw`y=\sqrt{3}\approx1.732`);
});

test("solutions are checked in the first equation above them", async ({ page }) => {
  await newLesson(page);
  await equation(page, String.raw`x+1=\sqrt{x+7}`);
  await equation(page, "x^2+x-6=0");
  await equation(page, "x=2,x=-3");
  await itemAction(page, "בדוק פתרונות");
  await expect.poll(async () => (await flat(page)).length).toBe(5);
  const [, , , good, bad] = await flat(page);
  expect(good).toContain(String.raw`3=3\\checkmark`);
  expect(bad).toContain(String.raw`-2\ne2`);
  expect(bad).toContain("נפסל");
  await shot(page, "check");
  await page.keyboard.press("Control+z"); // both lines in one step
  await expect.poll(async () => (await flat(page)).length).toBe(3);
  // together with another equation, the check is in that one
  await select(page, "x=2,x=-3");
  await page.keyboard.down("Shift");
  await select(page, "x^2+x-6=0");
  await page.keyboard.up("Shift");
  await itemAction(page, "בדוק פתרונות");
  await expect.poll(async () => (await flat(page))[4]).toBe(String.raw`x=-3:\quad(-3)^2+(-3)-6=0\\checkmark`);
});

test("units are converted to the one that is offered, or typed", async ({ page }) => {
  await newLesson(page);
  await equation(page, String.raw`v=72\,\mathrm{\frac{km}{h}}`);
  await itemAction(page, "המר יחידות");
  const bar = page.getByRole("form", { name: "המרת יחידות" });
  await expect(bar.getByRole("textbox")).toHaveValue("m/s");
  await expect(bar.locator(".substitute-line")).toBeVisible();
  await shot(page, "convert");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await flat(page))[1]).toMatch(/=20\\frac\{m\}\{s\}$/);
  await expect(bar).toBeHidden();
  await select(page, String.raw`v=72\,\mathrm{\frac{km}{h}}`);
  await itemAction(page, "המר יחידות");
  await page.keyboard.type("kg"); // over what was offered
  await expect(bar.getByText("לא מודדים אותו דבר")).toBeVisible();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("cm/s");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await flat(page)).some((x) => x.endsWith(String.raw`=2000\frac{cm}{s}`))).toBe(true);
});

test("the lessons of a student in one PDF", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /תלמידים/ }).click();
  await page.getByRole("button", { name: "תלמיד חדש" }).first().click();
  await page.locator(".modal input").first().fill("נועה");
  await page.locator(".modal .btn.primary").click();
  if (!page.url().includes("student")) await page.getByText("נועה").first().click();
  for (const latex of ["a=1", "b=2", ""]) {
    await page.getByRole("button", { name: "שיעור חדש" }).click();
    await boardReady(page);
    if (latex) {
      await page.keyboard.press("Alt+=");
      await page.getByRole("textbox", { name: "קוד LaTeX" }).fill(latex);
      await page.keyboard.press("Enter");
      await expect(page.locator(".context-bar")).toBeVisible();
    }
    await page.goBack();
    await expect(page.getByRole("button", { name: "שיעור חדש" })).toBeVisible();
  }
  // names, dates and a tag, straight in the database
  await page.evaluate(async () => {
    const open = indexedDB.open("math-lessons");
    const db = await new Promise<IDBDatabase>((ok) => (open.onsuccess = () => ok(open.result)));
    const store = db.transaction("boards", "readwrite").objectStore("boards");
    const all = await new Promise<{ createdAt: number }[]>((ok) => { const q = store.getAll(); q.onsuccess = () => ok(q.result); });
    all.sort((a, b) => a.createdAt - b.createdAt);
    ["נגזרות", "אינטגרלים", "ריק"].forEach((title, i) => store.put({ ...all[i], title, subject: "חדו\"א", tags: i === 1 ? ["למבחן"] : [], createdAt: Date.UTC(2026, 9, 1 + i) }));
    await new Promise((ok) => (store.transaction.oncomplete = ok));
    db.close();
  });
  await page.reload();
  const file = async () => {
    const download = page.waitForEvent("download");
    await page.locator(".modal .btn.primary").click();
    const path = await (await download).path();
    if (SHOTS) await (await download).saveAs(`${SHOTS}/notebook-${Date.now()}.pdf`);
    const text = await readFile(path, "latin1");
    return { sheets: text.match(/\/Type\s*\/Page\b/g)?.length ?? 0, links: text.match(/\/Subtype\s*\/Link/g)?.length ?? 0, marks: text.match(/\/Title \(/g)?.length ?? 0 };
  };
  await page.getByRole("button", { name: "מחברת PDF" }).click();
  await expect(page.locator(".notebook-lessons label").first()).toContainText("נגזרות");
  await shot(page, "notebook");
  // the empty lesson is left out
  expect(await file()).toEqual({ sheets: 3, links: 2, marks: 2 });
  await expect(page.getByText("שיעור ריק אחד לא נכנס")).toBeVisible();
  await page.getByRole("button", { name: "מחברת PDF" }).click();
  await page.locator(".modal").getByRole("button", { name: "למבחן" }).click();
  await expect(page.locator(".notebook-lessons input:checked")).toHaveCount(1);
  expect((await file()).sheets).toBe(2);
});
