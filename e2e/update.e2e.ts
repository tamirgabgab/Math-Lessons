import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { addParagraph, boardReady, elementsOf, expect, test } from "./app";

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const TITLE = "שיעור פתוח";

/** A site of its own, so that a new version can come out in the middle of a test. */
let folder: string;
let server: Server;
let url: string;
test.beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "math-lessons-"));
  await cp("dist", folder, { recursive: true });
  server = createServer(async (request, response) => {
    const path = new URL(request.url!, "http://x").pathname;
    try {
      const body = await readFile(join(folder, path === "/" ? "index.html" : path));
      response.writeHead(200, { "content-type": TYPES[extname(path === "/" ? "a.html" : path)] ?? "application/octet-stream", "cache-control": "no-store" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, "localhost", ok));
  url = `http://localhost:${(server.address() as AddressInfo).port}/`;
});
test.afterEach(async () => {
  server.closeAllConnections();
  server.close();
  await rm(folder, { recursive: true, force: true });
});

const change = async (file: string, from: RegExp, to: string) => {
  const text = await readFile(join(folder, file), "utf8");
  expect(text).toMatch(from);
  await writeFile(join(folder, file), text.replace(from, to));
};

test("a new version waits for the lesson that is open, and starts when it's asked to", async ({ page, context }) => {
  await page.goto(url);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20_000 }).toBe(true);
  await page.getByRole("button", { name: "שיעור חדש" }).first().click();
  await page.locator(".modal input").first().fill(TITLE);
  await page.locator(".modal .btn.primary").click();
  await boardReady(page);
  await addParagraph(page, "לפני העדכון");
  await page.evaluate(() => ((window as { sameVisit?: boolean }).sameVisit = true));

  await change("index.html", /<title>.*<\/title>/, "<title>גרסה חדשה</title>");
  await change("sw.js", /(url:"index\.html",revision:")\w+/, "$1new");
  await page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state), { timeout: 20_000 }).toBe("installed");

  // the lesson goes on as if nothing happened
  await addParagraph(page, "אחרי שהגרסה ירדה");
  await expect.poll(async () => (await elementsOf(page, TITLE)).length).toBe(2);
  expect(await page.evaluate(() => (window as { sameVisit?: boolean }).sameVisit)).toBe(true);

  // from another tab the update is refused while the lesson is open
  const other = await context.newPage();
  await other.goto(url);
  await other.getByRole("button", { name: "עדכן עכשיו" }).click();
  await expect(other.locator(".banner", { hasText: "יש שיעור פתוח בלשונית אחרת" })).toBeVisible();
  await other.close();

  await page.goBack();
  await page.getByRole("button", { name: "עדכן עכשיו" }).click();
  await expect(page).toHaveTitle("גרסה חדשה");
  await expect(page.getByRole("button", { name: "עדכן עכשיו" })).toBeHidden();
  expect(await elementsOf(page, TITLE)).toHaveLength(2);
});
