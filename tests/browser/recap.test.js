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

async function open(t, file) {
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    const url = request.url();
    if (url !== file.href && !/^(data|blob):/.test(url)) errors.push(url);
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

test("a downloaded report works in a fresh offline browser context without chat text", async (t) => {
  const page = await open(t, new URL("../../dist/en/index.html", import.meta.url));
  const name = "Sam </script><b>&";
  const messages = [
    { from: "Jo", date: "2025-01-03T08:00:00", text: "PRIVATE_MESSAGE_BODY" },
    { from: name, date: "2025-01-03T08:00:10" },
    { from: "Jo", date: "2025-01-03T08:00:40" },
  ];
  await page.locator("#file").setInputFiles({
    name: "result.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ messages })),
  });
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
