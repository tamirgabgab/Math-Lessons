import type { Page } from "@playwright/test";
import { boardReady, elementsOf, expect, itemAction, lines, newLesson, pick, stored, test } from "./app";

const T = "שיעור בדיקה";
type Spot = [number, number];
type El = Awaited<ReturnType<typeof elementsOf>>[number] & { groupIds: string[]; points: Spot[]; angle: number; text?: string };
const all = async (page: Page) => (await elementsOf(page, T)) as El[];
const texts = async (page: Page) => (await all(page)).flatMap((el) => (el.text ? [el.text] : [])).sort();
const forces = async (page: Page) => (await all(page)).filter((el) => el.customData?.force).map((el) => ({ el, name: (el.customData!.force as { name: string }).name, v: el.points.at(-1)! }));
/** The direction of a force as it's seen: 90 is up. */
const angle = ([x, y]: Spot) => Math.round((Math.atan2(-y, x) * 180) / Math.PI) + 0;

async function stroke(page: Page, points: Spot[]) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 12 });
  await page.mouse.up();
}
/** A slope of 30 degrees with a block on it. Returns a place on the block: along the slope from its middle, and up from it. */
async function slope(page: Page) {
  await page.keyboard.press("p");
  await stroke(page, [[250, 620], [700, 360]]);
  const at = (a: number, b: number): Spot => [455 + a * 0.866 - b * 0.5, 498 - a * 0.5 - b * 0.866];
  await stroke(page, [at(-45, 3), at(45, 3), at(45, 60), at(-45, 60), at(-45, 3)]);
  await expect.poll(async () => (await all(page)).length).toBe(2);
  return at;
}
const forceBar = (page: Page) => page.getByRole("toolbar", { name: "כוחות" });
const wireBar = (page: Page) => page.getByRole("toolbar", { name: "מעגל חשמלי" });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
  await page.getByRole("button", { name: "ידע", exact: true }).click(); // the panel closes, and there's room
  await page.locator(".excalidraw canvas.interactive").click({ position: { x: 900, y: 600 } });
});

test("forces on a block on a slope: directions, components, equations, and they move with the block", async ({ page }) => {
  const at = await slope(page);
  await pick(page, "כלים", "כוחות על ציור");
  const bar = forceBar(page);
  await page.mouse.click(...at(0, 30));
  await bar.getByRole("button", { name: "רכיבים" }).click();
  await expect.poll(() => texts(page)).toEqual(["mg", "mg·cosα", "mg·sinα", "α"]);
  await bar.getByRole("button", { name: "N נורמל" }).click();
  await page.mouse.click(...at(0, 30));
  await bar.getByRole("button", { name: "f חיכוך" }).click();
  await page.mouse.click(...at(-40, 12));
  await expect.poll(async () => (await forces(page)).map((f) => [f.name, angle(f.v)])).toEqual([["mg", -90], ["N", 120], ["f", 30]]);
  // the name and the angle
  await page.locator('.label-dot[data-force="mg"]').click();
  await bar.getByLabel("שם הזווית").fill("30");
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toContain("mg·sin30°");
  await bar.getByLabel("שם הזווית").fill("");
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toContain("mg·sinα");
  // the equations of all three
  await bar.getByRole("button", { name: "משוואות הכוחות" }).click();
  await expect(bar).toContainText("3 כוחות על הגוף");
  await bar.getByRole("combobox").selectOption({ label: "מאיץ במורד" });
  await bar.getByRole("button", { name: "כתוב ללוח" }).click();
  await expect(bar).toBeHidden();
  await expect.poll(async () => (await lines(page)).filter((x) => x.includes("="))).toEqual(["mg\\sin\\alpha-f=ma", "N-mg\\cos\\alpha=0"]);
  // the block and its forces are one group
  const before = await forces(page);
  const [cx, cy] = at(-44, 40);
  await page.mouse.click(1000, 650);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy - 40, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await forces(page)).map((f, i) => Math.round((f.el.x - before[i].el.x) / 10))).toEqual([6, 6, 6]);
  // the components of an arrow that was drawn by hand are another tool
  await expect(page.locator(".context-bar")).toBeVisible();
  await expect(page.locator(".context-bar").getByRole("button", { name: /^(רכיבים|שקול)/ })).toHaveCount(0);
  await itemAction(page, "ערוך כוחות");
  await expect(page.locator(".label-dot")).toHaveCount(3);
});

test("the head of a force is dragged, a force is deleted, and each is one step of undo", async ({ page }) => {
  await pick(page, "כלים", "כוחות על ציור");
  const bar = forceBar(page);
  await bar.getByRole("button", { name: "T מתיחות" }).click();
  // pulled out of the point, to a round angle
  await stroke(page, [[500, 450], [600, 352]]);
  await expect.poll(async () => (await forces(page)).map((f) => angle(f.v))).toEqual([45]);
  const dot = page.locator(".label-dot");
  const b = (await dot.boundingBox())!;
  await stroke(page, [[b.x + 9, b.y + 9], [640, 452]]);
  await expect.poll(async () => (await forces(page)).map((f) => angle(f.v))).toEqual([0]);
  // on an axis there is nothing to divide
  await bar.getByRole("button", { name: "רכיבים" }).click();
  await expect(page.locator(".toast")).toContainText("אין לו רכיבים");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await forces(page)).map((f) => angle(f.v))).toEqual([45]);
  await bar.getByRole("button", { name: "רכיבים" }).click();
  await expect.poll(() => texts(page)).toEqual(["T", "T·cosθ", "T·sinθ", "θ"]);
  await bar.getByLabel("שם הכוח").fill("T1"); // the click on the next button is enough
  await bar.getByRole("button", { name: "משוואות הכוחות" }).click();
  await expect.poll(() => texts(page)).toEqual(["T₁", "T₁·cosθ", "T₁·sinθ", "θ"]);
  await bar.getByRole("button", { name: "מחק את הכוח" }).click();
  await expect.poll(async () => (await all(page)).length).toBe(0);
  await page.keyboard.press("Control+z");
  await expect.poll(() => texts(page)).toContain("T₁");
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  // the eraser takes the arrow with its name and its components
  await page.keyboard.press("e");
  await stroke(page, [[540, 380], [560, 420]]);
  await expect.poll(async () => (await all(page)).length).toBe(0);
});

test("on a photo the surface is marked, and the forces follow it", async ({ page }) => {
  await pick(page, "כלים", "כוחות על ציור");
  const bar = forceBar(page);
  await bar.getByRole("button", { name: "סמן משטח" }).click();
  await stroke(page, [[400, 600], [660, 450]]);
  await expect(bar.getByRole("button", { name: "משטח של 30°, בטל" })).toBeVisible();
  await bar.getByRole("button", { name: "N נורמל" }).click();
  await page.mouse.click(520, 500);
  await expect.poll(async () => (await forces(page)).map((f) => angle(f.v))).toEqual([120]);
  await bar.getByRole("button", { name: "משטח של 30°, בטל" }).click();
  await page.mouse.click(700, 500);
  await expect.poll(async () => (await forces(page)).map((f) => angle(f.v))).toEqual([120, 90]);
});

/** From point to point of the grid, and then the value. */
async function wire(page: Page, kind: string, a: Spot, b: Spot, value?: string) {
  await wireBar(page).getByRole("button", { name: kind, exact: true }).click();
  const at = ([x, y]: Spot): Spot => [320 + x * 40, 292 + y * 40];
  await stroke(page, [at(a), at(b)]);
  if (!value) return;
  await expect(wireBar(page).getByLabel("ערך")).toBeFocused();
  await page.keyboard.type(value);
  await page.keyboard.press("Enter");
}
/** 12 V, and 4 Ω in series with 6 Ω and a lamp of 3 Ω in parallel. */
async function circuit(page: Page) {
  await pick(page, "כלים", "ציור מעגל חשמלי");
  await wire(page, "סוללה", [0, 0], [0, 5], "12");
  await wire(page, "נגד", [0, 0], [4, 0], "4");
  await wire(page, "נגד", [4, 0], [4, 5], "6");
  await wire(page, "חוט", [4, 0], [8, 0]);
  await wire(page, "נורה", [8, 0], [8, 5], "3");
  await wire(page, "חוט", [8, 5], [0, 5]);
}
const kept = async (page: Page) => (await all(page)).find((el) => el.customData?.tool === "wires")?.customData?.config as { circuit: { parts: { kind: string; name: string }[]; seen: number[] } } | undefined;

test("a circuit is drawn on the board and solved on the drawing, and a switch changes it", async ({ page }) => {
  await circuit(page);
  const bar = wireBar(page);
  await expect.poll(() => texts(page)).toEqual(["B₁ = 3 Ω", "R₁ = 4 Ω", "R₂ = 6 Ω", "ε₁ = 12 V"]);
  await bar.getByRole("button", { name: "פתור", exact: true }).click();
  const asks = page.locator(".circuit-ask");
  await expect(asks).toHaveCount(4);
  await page.getByRole("button", { name: "גלה את התשובה של R1" }).click();
  await expect.poll(() => texts(page)).toEqual(["2 A", "8 V", "B₁ = 3 Ω", "R₁ = 4 Ω", "R₂ = 6 Ω", "ε₁ = 12 V"]);
  await bar.getByRole("button", { name: "גלה הכול" }).click();
  await expect(asks).toHaveCount(0);
  await expect.poll(() => texts(page)).toContain("5.333 W");
  // a switch goes into the wire. Open, the lamp is out
  await bar.getByRole("button", { name: "מפסק", exact: true }).click();
  await page.mouse.click(320 + 240, 292);
  await expect.poll(() => texts(page)).toContain("S₁");
  await bar.getByRole("button", { name: "פתח את המפסק" }).click();
  await expect.poll(async () => (await texts(page)).filter((x) => x.endsWith(" A")).sort()).toEqual(["0 A", "1.2 A", "1.2 A", "1.2 A"]);
  await page.keyboard.press("Control+z");
  await expect.poll(() => texts(page)).toContain("5.333 W");
  // a part goes away, and undo brings it back
  await bar.getByRole("button", { name: "בחירה" }).click();
  await page.mouse.click(320 + 160, 292 + 60);
  await expect(bar.getByLabel("שם", { exact: true })).toHaveValue("R2");
  await page.keyboard.press("Escape");
  await page.mouse.click(320 + 160, 292 + 60);
  await bar.getByRole("button", { name: "מחק את הרכיב" }).click();
  await expect.poll(() => texts(page)).not.toContain("R₂ = 6 Ω");
  await page.keyboard.press("Control+z");
  await expect.poll(() => texts(page)).toContain("R₂ = 6 Ω");
  // and the same circuit in steps
  await bar.getByRole("button", { name: "פתור בצעדים" }).click();
  await expect(bar).toBeHidden();
  await expect(page.locator(".tool-panel").getByLabel("החיבור (Ω)")).toHaveValue("4+(6||3)");
});

test("a circuit that was rotated is opened straight, in its size", async ({ page }) => {
  await circuit(page);
  await wireBar(page).getByRole("button", { name: "סיום (Esc)" }).click();
  /** The longest line, and the angle. */
  const size = async () => { const list = (await all(page)).filter((el) => el.type === "line"); return [Math.max(...list.flatMap((el) => el.points.map((p) => Math.round(Math.hypot(...p))))), Math.round(list[0].angle * 10)]; };
  await expect.poll(async () => (await kept(page))?.circuit.parts.length).toBe(6);
  const before = await size();
  // the handle that rotates is above the middle of the drawing
  const els = await all(page);
  const xs = els.flatMap((el) => (el.points ? el.points.map((p) => el.x + p[0]) : [el.x, el.x + el.width]));
  const first = els.find((el) => el.customData?.tool === "wires")!;
  const x = 320 + (Math.min(...xs) + Math.max(...xs)) / 2 - first.x;
  const y = 292 + Math.min(...els.map((el) => el.y)) - first.y;
  const cursor = () => page.locator(".excalidraw canvas.interactive").evaluate((el: HTMLElement) => el.style.cursor);
  let up = 10;
  for (; up < 60 && (await cursor()) !== "grab"; up += 3) await page.mouse.move(x, y - up);
  await page.mouse.down();
  await page.mouse.move(x + 250, 392, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => (await size())[1]).not.toBe(0);
  await itemAction(page, "ערוך ציור");
  await expect.poll(size).toEqual(before);
});

test("a circuit that was moved is opened again in its place", async ({ page }) => {
  await circuit(page);
  await wireBar(page).getByRole("button", { name: "סיום (Esc)" }).click();
  await expect.poll(async () => (await kept(page))?.circuit.parts.length).toBe(6);
  const first = async () => { const el = (await all(page)).find((x) => x.customData?.tool === "wires")!; return [el.x, el.y].map(Math.round); };
  const start = await first();
  // it's one drawing on the board
  await page.mouse.move(320 + 80, 292);
  await page.mouse.down();
  await page.mouse.move(320 + 80 + 55, 292 + 33, { steps: 8 });
  await page.mouse.up();
  await expect.poll(first).not.toEqual(start); // it's saved
  await page.reload();
  await boardReady(page);
  await page.waitForTimeout(300);
  const place = await first();
  await page.locator(".excalidraw canvas.interactive").click({ position: { x: 320 + 20 + 55, y: 292 + 33 - 52 } });
  await itemAction(page, "ערוך ציור");
  const bar = wireBar(page);
  await page.mouse.click(320 + 80 + 55, 292 + 33);
  await expect(bar.getByLabel("ערך")).toHaveValue("4");
  await bar.getByLabel("ערך").fill("");
  await page.keyboard.press("Enter");
  await expect.poll(() => texts(page)).toContain("R₁");
  expect(await first()).toEqual(place);
  await bar.getByRole("button", { name: "פתור", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("חסר ערך ל-R₁");
  // dragged to another place, the wires go after it
  await bar.getByRole("button", { name: "בחירה" }).click();
  await stroke(page, [[320 + 80 + 55, 292 + 33], [320 + 80 + 55, 292 + 33 - 40]]);
  await expect.poll(async () => (await kept(page))!.circuit.parts.length).toBe(8);
  // a part that is only clicked is ready for Delete, and a number that is typed is its value, also without Enter
  await page.keyboard.press("Escape");
  await page.mouse.click(320 + 80 + 55, 292 + 33 - 40);
  await page.keyboard.type("5");
  await expect(bar.getByLabel("ערך")).toHaveValue("5");
  await bar.getByRole("button", { name: "פתור", exact: true }).click();
  await expect(page.locator(".circuit-ask")).toHaveCount(4);
  await expect.poll(() => texts(page)).toContain("R₁ = 5 Ω");
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await kept(page))!.circuit.parts.some((p) => p.name === "R1")).toBe(false);
  expect((await stored(page, T))!.pages).toHaveLength(1);
});
