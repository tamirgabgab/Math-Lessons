import { addPage, boardReady, elementsOf, equation, expect, itemAction, lines, newLesson, select, setting, test } from "./app";
import type { Page } from "@playwright/test";

const T = "שיעור בדיקה";
const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const r = String.raw;
const flat = (s: string) => s.replace(/\\left|\\right|\\,|\\ |\s/g, "");
/** The equations of the page, without spaces. */
const all = async (page: Page) => (await lines(page)).filter((l) => l !== "undefined").map(flat);
const bar = (page: Page) => page.locator(".context-bar");

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page, T);
});

async function arrow(page: Page, from: [number, number], to: [number, number]) {
  const count = async () => (await elementsOf(page, T)).filter((e) => e.type === "arrow" && !e.customData?.note).length;
  const before = await count();
  await page.keyboard.press("a");
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
  await expect.poll(count).toBe(before + 1);
}

test("the equations of forces that were drawn, with an acceleration on one axis", async ({ page }) => {
  const force = async (to: [number, number], name: string, angle?: string) => {
    await arrow(page, [600, 350], to);
    await bar(page).getByRole("button", { name: "רכיבים" }).click();
    const form = page.locator(".vector-bar");
    await form.getByLabel("שם").fill(name);
    if (angle) await form.getByLabel("זווית", { exact: true }).fill(angle);
    await form.getByLabel("שם").press("Enter");
    await expect(form).toHaveCount(0);
    await page.keyboard.press("Escape");
  };
  await force([720, 270], "F", "30");
  await force([480, 350], "T");
  await page.keyboard.press("Control+a");
  await bar(page).getByRole("button", { name: "משוואות כוחות" }).click();
  const form = page.getByRole("form", { name: "משוואות כוחות" });
  await form.getByLabel("ציר x").selectOption("1");
  await shot(page, "forces-bar");
  await form.getByRole("button", { name: "כתוב מתחת" }).click();
  await expect.poll(() => all(page)).toEqual([r`\SigmaF_{x}=F\cos30^{\circ}-T=ma`, r`\SigmaF_{y}=F\sin30^{\circ}=0`]);
  await page.keyboard.press("Escape");
  await shot(page, "forces");
  await page.keyboard.press("Control+z");
  await expect.poll(() => all(page)).toEqual([]);
});

test("operations on the rows of a matrix go on beside it, and then under it", async ({ page }) => {
  await setting(page, "panelsStay", true); // a board without room for three
  await page.setViewportSize({ width: 1270, height: 768 });
  await page.reload();
  await boardReady(page);
  const A = r`\begin{pmatrix}1&2&3\\2&5&7\\3&1&4\end{pmatrix}`;
  await equation(page, A);
  await itemAction(page, "פעולת שורה");
  const form = page.getByRole("form", { name: "פעולת שורה" });
  await form.getByLabel("הפעולה על השורות").fill("R9");
  await expect(form.getByRole("button", { name: "הוסף מטריצה" })).toBeDisabled();
  await form.getByLabel("הפעולה על השורות").fill("R2-2R1");
  await shot(page, "rows-bar");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await all(page)).length).toBe(2);
  const items = async () => (await elementsOf(page, T)).sort((a, b) => a.y - b.y || a.x - b.x);
  const holds = async (latex: string) => (await items()).find((e) => flat(String(e.customData!.latex)).replace(/\\+(?=\d)/g, "|").includes(latex));
  const [a, b] = [(await holds("1&2&3|2&5&7"))!, (await holds("1&2&3|0&1&1|3&1&4"))!];
  expect(b.x).toBeGreaterThan(a.x + a.width);
  expect(b.y + b.height / 2).toBeCloseTo(a.y + a.height / 2);
  // there is no room for the third one: it's under the first
  for (const op of ["R3-3R1", "R3+5R2"]) {
    await form.getByLabel("הפעולה על השורות").fill(op);
    await page.keyboard.press("Enter");
    await expect(form.getByLabel("הפעולה על השורות")).toHaveValue("");
  }
  await expect.poll(async () => (await all(page)).length).toBe(4);
  const [c, d] = [(await holds("0&1&1|0&-5&-5"))!, (await holds("0&1&1|0&0&0"))!];
  expect(c.x).toBeCloseTo(a.x);
  expect(c.y).toBeGreaterThan(a.y + a.height);
  expect(d.y).toBeGreaterThan(c.y + c.height);
  expect(d.x).toBeCloseTo(a.x);
  await page.keyboard.press("Escape");
  await shot(page, "rows");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await all(page)).length).toBe(3);
});

test("a substitution in an integral writes du and the new integral", async ({ page }) => {
  const I = r`\int_{0}^{1}2x(x^2+1)^3\,dx`;
  await equation(page, I);
  await equation(page, "a=1");
  await page.keyboard.press("Escape");
  await select(page, I);
  await itemAction(page, "הצבה באינטגרל");
  const field = page.getByRole("form", { name: "הצבה באינטגרל" }).getByLabel("ההצבה");
  await field.fill("u=x");
  await field.fill("u=x^2+1");
  await shot(page, "change-bar");
  await field.press("Enter");
  await expect.poll(() => all(page)).toEqual([flat(I), r`u=x^{2}+1,\quaddu=2xdx,\quadx=0\Rightarrowu=1,\quadx=1\Rightarrowu=2`, r`\int_{1}^{2}u^{3}du`, "a=1"]);
  await page.keyboard.press("Escape");
  await shot(page, "change");
  await page.keyboard.press("Control+z");
  await expect.poll(() => all(page)).toEqual([flat(I), "a=1"]);
});

test("a probability from the branches of a tree, and with a condition", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  const dialog = page.locator(".prob-dialog");
  await dialog.getByRole("button", { name: "הוסף ללוח" }).click();
  const branches = async () => (await elementsOf(page, T)).filter((e) => e.customData?.branch);
  await expect.poll(async () => (await branches()).length).toBe(6);
  await bar(page).getByRole("button", { name: "חישוב מהענפים" }).click();
  const tool = page.getByRole("toolbar", { name: "חישוב מהענפים" });
  const dot = (path: string) => page.locator(`.label-dot[data-pick="${path}"]`);
  await expect(dot("0.0")).toBeVisible();
  await dot("0.0").click();
  await dot("1.0").click();
  await shot(page, "tree-sum");
  await tool.getByRole("button", { name: "בתנאי" }).click();
  await dot("0.0").click();
  await shot(page, "tree-given");
  await tool.getByRole("button", { name: "כתוב מתחת לעץ" }).click();
  await expect(tool).toHaveCount(0);
  await expect.poll(async () => (await all(page)).filter((l) => l.startsWith("P(")).length).toBe(1);
  expect((await all(page)).at(-1)).toContain(r`\mid`);
  const colours = async () => (await branches()).map((e) => (e as unknown as { strokeColor: string }).strokeColor).filter((c) => c !== "#1e1e1e").length;
  expect(await colours()).toBe(4);
  await page.keyboard.press("Escape");
  await shot(page, "tree");
  await page.keyboard.press("Control+z");
  await expect.poll(colours).toBe(0);
  await expect.poll(async () => (await all(page)).filter((l) => l.startsWith("P(")).length).toBe(0);
});

test("the tree tool goes away with Esc, and with another page", async ({ page }) => {
  await page.keyboard.press("Alt+p");
  await page.locator(".prob-dialog").getByRole("button", { name: "הוסף ללוח" }).click();
  const open = bar(page).getByRole("button", { name: "חישוב מהענפים" });
  await open.click();
  await expect(page.locator(".label-dot").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".label-dot")).toHaveCount(0);
  await open.click();
  await expect(page.locator(".label-dot").first()).toBeVisible();
  await addPage(page);
  await expect(page.locator(".label-dot")).toHaveCount(0);
});

test("an area by a click on the graph, with its integral on the board", async ({ page }) => {
  await equation(page, "y=x^2");
  await itemAction(page, "הצג בגרף");
  const calc = page.frameLocator("iframe.graph-frame").locator("#calc");
  await expect(calc).toContainText("y=x^{2}");
  await bar(page).getByRole("button", { name: "שטח" }).click();
  const panel = page.locator(".tool-panel");
  // open on the right: the panel says what is missing
  await calc.click({ position: { x: 330, y: 120 } });
  await expect(page.locator(".toast", { hasText: "מימין" })).toBeVisible();
  await panel.getByLabel("עד").fill("2");
  await panel.getByRole("button", { name: "הוסף שטח" }).click();
  await calc.click({ position: { x: 330, y: 120 } });
  await expect(calc).toContainText(r`\left\{0\le x\le 2\right\}`);
  const area = panel.getByRole("region", { name: "שטח 1" });
  await expect(area.getByRole("button", { name: "הצג תשובה" })).toBeVisible();
  await shot(page, "area");
  await area.getByRole("button", { name: "אינטגרל ללוח" }).click();
  await expect.poll(() => all(page)).toContain(r`S=\int_{0}^{2}x^{2}dx`);
  await area.getByRole("button", { name: "עם הדרך", exact: true }).click();
  await expect.poll(async () => (await all(page)).some((l) => l.endsWith(r`=\frac{8}{3}`))).toBe(true);
  await shot(page, "area-way");
  await area.getByRole("button", { name: "מחק" }).click();
  await expect(calc).not.toContainText("le x");
});
