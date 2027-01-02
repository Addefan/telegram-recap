import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import test, { after, before } from "node:test";
import { chromium } from "playwright-core";

let browser;
before(async () => {
  const chrome = process.env.CHROME_PATH;
  browser = await chromium.launch({
    ...(chrome ? { executablePath: chrome } : { channel: "chrome" }),
    chromiumSandbox: true,
  });
});
after(async () => browser?.close());

async function open(t, file, assets = []) {
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    const url = request.url();
    if (url !== file.href && !assets.includes(url) && !/^(data|blob):/.test(url)) errors.push(url);
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(file.href);
  return page;
}

test("the local demo keeps the active tab across languages and renders stories", async (t) => {
  const page = await open(t, new URL("../../dist/index.html", import.meta.url));
  await page.locator("#demo").click();
  const reactions = page.locator(".rx-glyph canvas");
  await reactions.nth(9).waitFor();
  assert.equal(await reactions.count(), 10);
  await page.locator("#roletabs button").first().click();
  assert.equal(await page.locator("#roleTitle").textContent(), "Кто начинал разговор?");
  const total = await page.locator("#dnum").textContent();
  await page.locator("#report .language").click();
  assert.equal(await page.locator("#roleTitle").textContent(), "Who started conversations?");
  assert.equal(await page.locator("#dnum").textContent(), total);
  await page.locator(".hero .launch").click();
  await page.locator("#next").click();
  assert.match(await page.locator("#card").getAttribute("aria-label"), /Your busiest day/);
  const download = page.waitForEvent("download");
  await page.locator("#save").click();
  const image = await download;
  const png = await readFile(await image.path());
  assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
  await page.keyboard.press("Escape");
  await page.locator("#report .brand").click();
  assert.equal(await page.locator(".welcome h1").textContent(), "Your year in chat");
});

test("the mobile cover keeps the story button label in both languages", async (t) => {
  const page = await open(t, new URL("../../dist/index.html", import.meta.url));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#demo").click();
  const hero = page.locator(".hero");
  await hero.waitFor();
  const watch = (name) => hero.getByRole("button", { name, exact: true });
  const counter = hero.locator(".action > span");
  assert.ok(await watch("Смотреть сторис").isVisible());
  assert.equal(await counter.isVisible(), false);
  await page.locator("#report .language").click();
  assert.ok(await watch("Watch stories").isVisible());
  await page.setViewportSize({ width: 768, height: 1024 });
  assert.ok(await counter.isVisible());
});

async function loadChat(page, messages) {
  await page.locator("#file").setInputFiles({
    name: "result.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ messages })),
  });
}

test("the report header fits one row and keeps the reset button accessible", async (t) => {
  const page = await open(t, new URL("../../dist/index.html", import.meta.url));
  const header = page.locator("#report header");
  const reset = (name) => header.getByRole("button", { name, exact: true });

  async function checkRow(width) {
    await page.setViewportSize({ width, height: 844 });
    await header.evaluate((el) => el.ownerDocument.fonts.ready);
    const brand = await header.locator(".brand").boundingBox();
    const tools = await header.locator("nav").boundingBox();
    assert.ok(brand.x + brand.width <= tools.x, "header wraps at " + width);
    assert.ok(tools.x + tools.width <= width);
  }

  await page.locator("#demo").click();
  await checkRow(393);
  assert.ok(await reset("Другой чат").locator("svg").isVisible());
  assert.ok(await header.locator("#again span").isHidden());
  await header.locator(".language").click();
  for (const width of [320, 360, 393, 412, 651]) await checkRow(width);
  assert.ok(await reset("Another chat").locator("svg").isVisible());
  await checkRow(1024);
  assert.ok(await header.locator("#again span").isVisible());

  await page.setViewportSize({ width: 360, height: 844 });
  await reset("Another chat").click();
  await loadChat(page, [
    { from: "Jo", date: "2025-12-31T12:00:00" },
    { from: "Sam", date: "2026-01-01T12:00:00" },
  ]);
  await header.locator("#year").waitFor();
  await checkRow(360);
  assert.ok(await header.locator("#download").isVisible());
});

test("the guide uses a centered SVG arrow in the link to the app", async (t) => {
  const guide = new URL("../../pages/guide/index.html", import.meta.url);
  const page = await open(t, guide, [new URL("../favicon.png", guide).href]);
  await page.setViewportSize({ width: 393, height: 844 });
  const link = page.getByRole("link", { name: "Открыть Telegram Recap", exact: true });
  const button = await link.boundingBox();
  const icon = await link.locator('svg[aria-hidden="true"]').boundingBox();
  assert.ok(Math.abs(icon.y + icon.height / 2 - (button.y + button.height / 2)) < 1);
});

test("long names wrap within the mobile voice message card", async (t) => {
  const page = await open(t, new URL("../../dist/index.html", import.meta.url));
  await page.setViewportSize({ width: 390, height: 844 });
  const name = "W".repeat(32);
  await loadChat(page, [
    { from: name, date: "2025-01-03T08:00:00", media_type: "voice_message", duration_seconds: 7 },
    { from: "Ada", date: "2025-01-03T08:00:10" },
  ]);
  const breakdown = page.locator(".voice p:not(.note)");
  await breakdown.waitFor();
  assert.ok((await breakdown.textContent()).includes(name));
  assert.ok(await breakdown.evaluate((p) => p.scrollWidth <= p.clientWidth));
  assert.ok(await page.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth));
});

test("a downloaded report works in a fresh offline browser context without chat text", async (t) => {
  const page = await open(t, new URL("../../dist/en/index.html", import.meta.url));
  const name = "Sam </script><b>&";
  await loadChat(page, [
    { from: "Jo", date: "2025-01-03T08:00:00", text: "PRIVATE_MESSAGE_BODY" },
    { from: name, date: "2025-01-03T08:00:10" },
    { from: "Jo", date: "2025-01-03T08:00:40" },
  ]);
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  const report = await download;
  const file = (await report.path()) + ".html";
  await report.saveAs(file);
  const html = await readFile(file, "utf8");
  assert.ok(!html.includes("PRIVATE_MESSAGE_BODY"));
  assert.ok(!html.includes(name));
  const saved = await open(t, pathToFileURL(file));
  assert.equal(await saved.locator(".hero h1").textContent(), "Jo x " + name);
  assert.equal(await saved.locator(".kpis strong").nth(2).textContent(), "20 sec");
  await saved.locator("#report .language").click();
  assert.equal(await saved.locator(".kpis strong").nth(2).textContent(), "20 сек");
  await saved.locator(".hero .launch").click();
  await saved.keyboard.press("ArrowRight");
  assert.match(await saved.locator("#card").getAttribute("aria-label"), /Медианное время ответа/);
});
