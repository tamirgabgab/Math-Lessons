import type { Page } from "@playwright/test";
import { boardReady, elementsOf, expect, newLesson, pick, test } from "./app";

const T = "שיעור בדיקה";
type Spot = [number, number];
type El = Awaited<ReturnType<typeof elementsOf>>[number] & { groupIds: string[]; points: Spot[]; text?: string };
const all = async (page: Page) => (await elementsOf(page, T)) as El[];
async function stroke(page: Page, points: Spot[]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => { await newLesson(page, T); await boardReady(page); });

test("a switch is closed on the circuit of the board, and a capacitor fills in time", async ({ page }) => {
  await pick(page, "כלים", "ציור מעגל חשמלי");
  const bar = page.getByRole("toolbar", { name: "מעגל חשמלי" });
  const at = ([x, y]: Spot): Spot => [520 + x * 40, 292 + y * 40];
  for (const [kind, a, b, value] of [["סוללה", [0, 0], [0, 4], "12"], ["מפסק", [0, 0], [3, 0]], ["נגד", [3, 0], [6, 0], "2k"], ["קבל", [6, 0], [6, 4], "1u"], ["חוט", [6, 4], [0, 4]]] as [string, Spot, Spot, string?][]) {
    await bar.getByRole("button", { name: kind, exact: true }).click();
    await stroke(page, [at(a), at(b)]);
    if (value) { await page.keyboard.type(value); await page.keyboard.press("Enter"); }
  }
  const window = page.getByRole("region", { name: "המעגל בזמן" });
  await bar.getByRole("button", { name: "בזמן" }).click();
  await expect(window.getByRole("heading")).toHaveText("S₁ נסגר ברגע t = 0");
  // it starts from the open switch: no voltage on the capacitor, and all the current at once
  await expect(page.locator(".circuit-now").filter({ hasText: "6 mA" })).not.toHaveCount(0);
  await window.getByRole("slider").fill("100");
  await expect(window).toContainText("2 ms");
  await expect(page.locator(".circuit-now").filter({ hasText: "7.585 V" })).toHaveCount(1);
  // the formula is covered
  await expect(window.getByRole("img", { name: /V_\{C/ })).toHaveCount(0);
  await window.getByRole("button", { name: "גלה את τ" }).click();
  await expect(window.getByRole("img", { name: /tau=R/ })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/time.png` });
  // with a voltage from the start there is less to go
  await window.getByLabel(/מתח התחלתי/).fill("12");
  await window.getByLabel(/מתח התחלתי/).press("Enter");
  await expect(window.getByRole("alert")).toContainText("נשארים כמו שהיו");
  await window.getByLabel(/מתח התחלתי/).fill("6");
  await window.getByLabel(/מתח התחלתי/).press("Enter");
  await window.getByRole("button", { name: "הפעל" }).click();
  await expect.poll(async () => Number(await window.getByRole("slider").inputValue())).toBeGreaterThan(20);
  await window.getByRole("button", { name: "עצור" }).click();
  // the graph and the way go to the board, and the circuit stays there
  const parts = (await all(page)).length;
  await window.getByRole("button", { name: "הגרף ללוח" }).click();
  await expect.poll(async () => (await all(page)).length).toBeGreaterThan(parts + 5);
  await window.getByRole("button", { name: "הדרך ללוח" }).click();
  await expect.poll(async () => (await all(page)).filter((x) => x.customData?.kind === "para" || x.customData?.kind === "math").length).toBeGreaterThan(2);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/time2.png` });
  // the switch is opened by a click on it: there the current stops, and the voltage stays
  await window.getByRole("button", { name: "פתח את המפסק" }).click();
  await expect(window.getByRole("alert")).toContainText("נשארים כמו שהיו");
  await window.getByRole("button", { name: "סגור את החלון" }).click();
  await expect(page.locator(".circuit-now")).toHaveCount(0);
});

async function closePanel(page: Page) {
  await page.getByRole("button", { name: "ידע", exact: true }).click();
  await page.locator(".excalidraw canvas.interactive").click({ position: { x: 900, y: 600 } });
}
const HOUSE: Spot[] = [[700, 250], [560, 520], [900, 520], [700, 250]];
const doc = async (page: Page) => JSON.parse(String(((await all(page)).find((x) => x.customData?.kind === "sim")?.customData as { state?: { doc?: string } } | undefined)?.state?.doc ?? "[]")) as { id: string; k: string; n?: string; x?: number; y?: number }[];

test("a triangle that was drawn by hand, with a letter and a height, opens as one that can be dragged", async ({ page }) => {
  await closePanel(page);
  await page.keyboard.press("p");
  await page.mouse.move(...HOUSE[0]);
  await page.mouse.down();
  for (const p of HOUSE.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await expect(page.locator(".straight-view path")).toHaveCount(1);
  await page.mouse.up();
  await expect.poll(async () => (await all(page)).map((x) => x.type)).toEqual(["line"]);
  await page.keyboard.press("v");
  await page.mouse.click(630, 385);
  const bar = page.locator(".context-bar");
  await bar.getByRole("button", { name: "שמות וקווי עזר" }).click();
  const names = page.getByRole("toolbar", { name: "שמות ומידות" });
  await page.locator('[data-spot="v0"]').click();
  await page.keyboard.type("K");
  await page.keyboard.press("Enter");
  await names.getByRole("button", { name: "קווי עזר" }).click();
  await names.getByRole("button", { name: "גובה" }).click();
  await page.getByRole("button", { name: /קודקוד 1/ }).click();
  await names.getByRole("button", { name: "סיום" }).click();
  await bar.getByRole("button", { name: "פתח כדינמי" }).click();
  await expect.poll(async () => (await doc(page)).filter((o) => o.k === "foot" || o.k === "right").length).toBe(2);
  expect((await doc(page)).filter((o) => o.k === "free").map((o) => o.n)).toEqual(["K", "A", "B"]);
  const point = page.getByRole("button", { name: /^הנקודה K/ });
  await expect(point).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/geo.png` });
  const before = (await doc(page)).find((o) => o.n === "K")!;
  const box = (await point.boundingBox())!;
  await stroke(page, [[box.x + box.width / 2, box.y + box.height / 2], [box.x + box.width / 2 + 60, box.y + box.height / 2 + 10]]);
  await expect.poll(async () => (await doc(page)).find((o) => o.n === "K")!.x!).toBeGreaterThan(before.x! + 20);
});

test("two drawings that are selected together become one construction", async ({ page }) => {
  await closePanel(page);
  for (const points of [HOUSE, [[702, 256], [730, 515]] as Spot[]]) {
    await page.keyboard.press("p");
    await page.mouse.move(...points[0]);
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
    await expect(page.locator(".straight-view path")).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator(".straight-view path")).toHaveCount(0);
  }
  await expect.poll(async () => (await all(page)).map((x) => x.type)).toEqual(["line", "line"]);
  await page.keyboard.press("v");
  await page.keyboard.press("Control+a");
  await page.locator(".context-bar").getByRole("button", { name: "פתח כדינמי" }).click();
  await expect.poll(async () => (await doc(page)).map((o) => o.k)).toEqual(["free", "free", "free", "seg", "seg", "seg", "on", "seg"]);
});

test("lines, a height and an angle inside a pyramid, and their values by the sizes", async ({ page }) => {
  await closePanel(page);
  await pick(page, "כלים", "גופים במרחב");
  const panel = page.locator(".tool-panel");
  await panel.getByRole("button", { name: "פירמידה מרובעת" }).or(panel.getByRole("radio", { name: "פירמידה מרובעת" })).first().click();
  await panel.getByRole("button", { name: "הוסף את הסרטוט" }).click();
  await page.locator(".context-bar").getByRole("button", { name: "קווים וזוויות בגוף" }).click();
  const bar = page.getByRole("toolbar", { name: "קווים וזוויות בגוף" });
  const dot = (name: string) => page.locator(".inside-dot").and(page.getByRole("button", { name, exact: true }));
  const texts = async () => (await all(page)).flatMap((x) => (x.type === "text" ? [x.text] : []));
  const place = async () => { const e = (await all(page)).find((x) => x.customData?.kind === "figure")!; return [e.x, e.y]; };
  await expect.poll(async () => (await all(page)).length).toBeGreaterThan(8);
  const before = await place();
  await dot("O").click();
  await dot("אמצע BC").click();
  await expect.poll(texts).toContain("M");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/body1.png` });
  await bar.getByRole("button", { name: "גובה" }).click();
  await dot("O").click();
  await dot("הפאה BCS").click();
  await expect.poll(texts).toContain("H");
  await bar.getByRole("button", { name: "זווית" }).click();
  await dot("הפאה ABCD").click();
  await dot("הפאה BCS").click();
  await expect.poll(texts).toContain("α");
  await bar.getByRole("button", { name: "ערכים" }).click();
  await expect(page.locator(".inside-dot")).toHaveCount(0);
  for (const [name, v] of [["AB", "6"], ["BC", "8"], ["גובה", "4"]]) {
    await bar.getByLabel(`המידה ${name}`).fill(v);
    await bar.getByLabel(`המידה ${name}`).press("Enter");
  }
  await dot("הקו CS").click();
  await dot("הזווית α").click();
  await expect.poll(texts).toEqual(expect.arrayContaining(["√41", "53.13°"]));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/body2.png` });
  // the body itself didn't move
  (await place()).forEach((v, i) => expect(v).toBeCloseTo(before[i], 1));
  // every click is one step of undo
  await page.keyboard.press("Control+z");
  await expect.poll(texts).not.toContain("53.13°");
  await bar.getByRole("button", { name: "אותיות" }).click();
  await dot("M").click();
  await page.keyboard.type("E");
  // straight to the next point, without Enter
  await dot("H").click();
  await expect.poll(texts).toContain("E");
  await page.keyboard.press("Escape");
  // undo takes the last size away, also from its field
  await bar.getByRole("button", { name: "ערכים" }).click();
  await bar.getByLabel("המידה גובה").fill("5");
  await bar.getByLabel("המידה גובה").press("Enter");
  await page.keyboard.press("Control+z");
  await expect(bar.getByLabel("המידה גובה")).toHaveValue("4");
  // the lines stay when the body is changed in its tool
  await bar.getByRole("button", { name: "סיום" }).click();
  await page.locator(".context-bar").getByRole("button", { name: "ערוך ציור" }).click();
  await page.locator(".tool-panel").getByRole("button", { name: "עדכן את הסרטוט" }).click();
  await expect.poll(texts).toEqual(expect.arrayContaining(["E", "H", "√41"]));
  // the panel holds the body as it is now, so it closes when the lines are changed on the board
  await page.locator(".context-bar").getByRole("button", { name: "ערוך ציור" }).click();
  await expect(page.locator(".tool-panel")).toBeVisible();
  await page.locator(".context-bar").getByRole("button", { name: "קווים וזוויות בגוף" }).click();
  await expect(page.locator(".tool-panel")).toHaveCount(0);
});
