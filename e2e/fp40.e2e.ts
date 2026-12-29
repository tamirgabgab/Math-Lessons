import { elementsOf, equation, expect, itemAction, lines, newLesson, pick, screenBox, test } from "./app";
import type { Page } from "@playwright/test";

const SHOTS = process.env.SHOTS; // a folder for pictures, only when someone wants to look
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const LESSON = "שיעור בדיקה";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newLesson(page);
});

test("both sides: separation of variables, the integral, y alone in the line, and an integral with ends", async ({ page }) => {
  const bar = page.getByRole("form", { name: "פעולה על שני האגפים" });
  const lastOf = async () => (await lines(page)).at(-1);
  await equation(page, "\\frac{dy}{dx}=2xy");
  await page.keyboard.press("Escape");
  await itemAction(page, "פעולה על האגפים");
  await bar.getByRole("button", { name: "הפרדת משתנים" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await lines(page)).length).toBe(2);
  await shot(page, "separate");
  await bar.getByRole("textbox").fill("∫");
  await page.keyboard.press("Enter");
  await expect.poll(lastOf).toContain("\\ln");
  await bar.getByRole("button", { name: "בידוד" }).click();
  await page.keyboard.press("Enter");
  await expect.poll(lastOf).toMatch(/^y=C/);
  await shot(page, "alone");
});

test("a marker on words: in the editor, and on the board by a click and by dragging", async ({ page }) => {
  await page.keyboard.press("Alt+t");
  const field = page.locator(".canvas-column textarea").last();
  await field.fill("מכונית נוסעת במהירות של $v=5$ מטרים לשנייה. מה המרחק שעברה?");
  await field.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(3, 3));
  await page.locator(".editor-dock .tints").getByRole("button", { name: "חשוב" }).click();
  await expect(field).toHaveValue(/^!!מכונית!! נוסעת/);
  await page.locator(".editor-dock .tints").getByRole("button", { name: "חשוב" }).click();
  await expect(field).toHaveValue(/^מכונית נוסעת/);
  await page.keyboard.press("Control+Enter");
  await expect(field).toBeHidden();

  await page.keyboard.press("Alt+8");
  const hand = page.locator(".hand-bar");
  await expect(hand).toBeVisible();
  await expect.poll(async () => (await lines(page)).length).toBe(1);
  const box = await screenBox(page, (await elementsOf(page, LESSON))[0]);
  const y = box.y + box.height / 2;
  // the text is from the right: a click near its start is on the first word
  await page.mouse.click(box.x + box.width - 15, y);
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^==מכונית== נוסעת/);
  await hand.getByRole("button", { name: "מבקשים" }).click();
  await page.mouse.move(box.x + 15, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, y, { steps: 5 });
  await shot(page, "words-drag");
  await page.mouse.up();
  await expect.poll(async () => (await lines(page))[0]).toMatch(/\?\?.*שעברה\?\?/);
  await shot(page, "words");
  await hand.getByRole("button", { name: "בלי צבע" }).click();
  await page.mouse.click(box.x + box.width - 15, y);
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^מכונית נוסעת/);
  await page.keyboard.press("Escape");
  await expect(hand).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await lines(page))[0]).toMatch(/^==מכונית== נוסעת/);
});

test("a marker in the writing page covers text and an equation", async ({ page }) => {
  const keys = page.keyboard;
  await keys.press("Alt+w");
  const paper = page.getByRole("textbox", { name: "הדף" });
  await expect(paper).toBeFocused();
  await keys.type("נתון ");
  await keys.press("Alt+=");
  await keys.type("v=5");
  await keys.press("Alt+=");
  await keys.type(" מטרים");
  await keys.press("Control+a");
  await page.locator(".tints").getByRole("button", { name: "נתון" }).click();
  await expect.poll(() => paper.textContent()).toContain("==נתון");
  await expect(paper.locator(".pf")).toHaveCSS("background-color", "rgb(165, 216, 255)");
  await shot(page, "words-page");
  await keys.press("Control+Enter");
  await expect.poll(async () => (await lines(page))[0]).toBe("==נתון $v=5$ מטרים==");
});

/** The state of a simulation, as it is kept. */
const simOf = async (page: Page, sim: string) => (await elementsOf(page, LESSON)).map((e) => e.customData as { sim?: string; state?: Record<string, unknown> } | undefined).find((d) => d?.sim === sim)?.state;

test("a drawing of the board becomes circles, and so does one that is drawn in the simulation", async ({ page }) => {
  await page.keyboard.press("r");
  await page.mouse.move(420, 260);
  await page.mouse.down();
  await page.mouse.move(560, 360, { steps: 4 });
  await page.mouse.up();
  await page.locator(".context-bar").getByRole("button", { name: "פרק לעיגולים" }).click();
  const body = page.locator(".sim-body");
  await expect(body).toBeVisible();
  await expect.poll(async () => (await simOf(page, "circles"))?.lines).toMatch(/^0,\d+ 999,\d+ 999,\d+ 0,\d+ 0,\d+$/);
  await expect(body.locator(".sim-picture")).toContainText("N = 4");
  await body.getByRole("slider", { name: /N/ }).fill("30");
  await expect(body.locator(".sim-picture")).toContainText("N = 30");
  await body.getByRole("button", { name: "חשוף הכול" }).click();
  await expect(body.locator(".sim-facts")).toContainText("99.9%");
  await shot(page, "circles-board");

  await body.getByRole("button", { name: "ציור חדש" }).click();
  await expect(body.locator(".sim-hint")).toContainText("מציירים");
  const box = (await body.locator(".sim-picture").boundingBox())!;
  const at = (x: number, y: number) => [box.x + (box.width * x) / 640, box.y + (box.height * y) / 380] as const;
  await page.mouse.move(...at(80, 90));
  await page.mouse.down();
  for (const [x, y] of [[300, 90], [190, 300], [82, 94]]) await page.mouse.move(...at(x, y), { steps: 12 });
  await page.mouse.up();
  await body.getByRole("button", { name: "סיימתי לצייר" }).click();
  await expect.poll(async () => String((await simOf(page, "circles"))?.lines).split(" ").length).toBeGreaterThan(20);
  await expect(body.locator(".sim-picture")).toContainText("N = 30");
  await shot(page, "circles-drawn");
});

test("a picture becomes circles: a file in the simulation, and a picture on the board", async ({ page }) => {
  // a black star on white
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [300, 240];
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, 300, 240);
    g.fillStyle = "#111"; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 100; g.lineTo(150 + r * Math.sin((i * Math.PI) / 5), 120 - r * Math.cos((i * Math.PI) / 5)); }
    g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(150, 120, 15, 0, 7); g.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
  const file = { name: "star.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") };
  await page.mouse.move(500, 300); // a picture is pasted where the mouse is
  await page.evaluate(async (data) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const items = new DataTransfer();
    items.items.add(new File([blob], "star.png", { type: "image/png" }));
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: items, bubbles: true }));
  }, png);
  await expect.poll(async () => (await elementsOf(page, LESSON)).some((e) => e.customData?.kind === "photo")).toBe(true);
  await page.locator(".context-bar").getByRole("button", { name: "פרק לעיגולים" }).click();
  const body = page.locator(".sim-body");
  await expect(body).toBeVisible();
  await expect.poll(async () => String((await simOf(page, "circles"))?.photo)).toMatch(/^120x96:/);
  await expect(body.locator(".tool-warning")).toHaveCount(0);
  await body.getByRole("slider", { name: /N/ }).fill("60");
  await body.getByRole("checkbox", { name: /כל הקווים/ }).check();
  await shot(page, "circles-photo");

  await body.getByRole("button", { name: "ציור חדש" }).click();
  await expect.poll(async () => (await simOf(page, "circles"))?.photo).toBe("");
  await body.locator("input[type=file]").setInputFiles(file);
  await expect.poll(async () => String((await simOf(page, "circles"))?.photo)).toMatch(/^120x96:/);
  await body.locator("input[type=file]").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(body.locator(".tool-warning")).toContainText("לא הצליח לקרוא");
});

test("Gram–Schmidt: the tool opens the vectors of the exercise in space", async ({ page }) => {
  await pick(page, "כלים", "תהליך גרם-שמידט");
  await page.locator(".tool-panel textarea").fill("2, 0, 0\n1, 2, 0");
  await page.getByRole("button", { name: /הוסף הדמיה/ }).click();
  await expect.poll(async () => (await simOf(page, "gram"))?.vs).toBe("2, 0, 0; 1, 2, 0");
  await shot(page, "gram");
  await page.locator(".tool-panel textarea").fill("1, 0, 0, 0\n1, 2, 0, 0");
  await expect(page.getByRole("button", { name: /הוסף הדמיה/ })).toHaveCount(0);
});
