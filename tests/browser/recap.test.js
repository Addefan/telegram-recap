import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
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

test("Space activates the focused story control", async (t) => {
  const page = await open(t, new URL("../../dist/en/index.html", import.meta.url));
  await page.locator("#demo").click();
  await page.locator(".hero .launch").click();
  await page.keyboard.press("Space");
  assert.equal(await page.locator("#playbtn").getAttribute("title"), "Pause");
  await page.locator("#next").press("Space");
  assert.match(await page.locator("#card").getAttribute("aria-label"), /Your busiest day/);
  await page.locator("#exit").press("Space");
  assert.equal(await page.locator("#viewer").isVisible(), false);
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

const site = "https://telegram.addefan.ru/";
const tag = "https://mc.yandex.ru/metrika/tag.js?id=116791630";

// Serve the Pages build at its canonical origin without sending real visits to Metrica.
async function publicSite(t, options = {}) {
  const context = await browser.newContext({ ...options, offline: true });
  t.after(() => context.close());
  context.setDefaultTimeout(10_000);
  const requests = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(site).origin) {
      requests.push(url.href);
      return route.abort();
    }
    const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    return route.fulfill({ path: fileURLToPath(new URL("../../pages" + file, import.meta.url)) });
  });
  return { page: await context.newPage(), requests };
}

test("the footer shares the Metrica setting across languages, reports, reloads and tabs", async (t) => {
  const { page, requests } = await publicSite(t, { viewport: { width: 320, height: 568 } });
  await page.goto(site);
  const toggle = page.locator("#allow-metrica");
  const counter = page.locator("iframe[data-public]");
  const action = page.locator("#privacy-open");
  const footer = page.locator(".site-credit");
  assert.equal(
    (await footer.innerText()).replace(/\s+/g, " "),
    "Проект от addefan · Конфиденциальность",
  );
  assert.equal(
    await footer.locator("a").getAttribute("href"),
    "https://github.com/Addefan/telegram-recap",
  );
  assert.ok(await page.locator("html").evaluate((root) => root.scrollHeight <= root.clientHeight));
  assert.deepEqual(requests, [tag]);
  await action.click();
  const colors = await page.evaluate(() => {
    const background = (selector) =>
      globalThis.getComputedStyle(globalThis.document.querySelector(selector)).backgroundColor;
    return [background("#privacy-dialog"), background("#instructions > div")];
  });
  assert.equal(colors[0], colors[1]);
  assert.ok(await toggle.isChecked());
  await toggle.uncheck();
  assert.equal(await counter.count(), 0);
  assert.equal(await page.evaluate(() => typeof globalThis.recapGoal), "undefined");
  await page.keyboard.press("Escape");
  await page.locator(".mast .language").click();
  assert.equal(await action.textContent(), "Privacy");
  await page.locator("#demo").click();
  await action.click();
  assert.ok(await page.getByRole("dialog", { name: "Privacy" }).isVisible());
  assert.equal(await toggle.isChecked(), false);
  await page.locator("#privacy-close").click();
  await page.reload();
  assert.equal(await counter.count(), 0);

  const guide = await page.context().newPage();
  await guide.goto(site + "guide/");
  await guide.goto(site + "en/guide/");
  await guide.locator("#privacy-open").click();
  const guideToggle = guide.locator("#allow-metrica");
  assert.equal(await guideToggle.isChecked(), false);
  assert.deepEqual(requests, [tag]);
  await guideToggle.check();
  await counter.waitFor({ state: "attached" });
  assert.ok(await toggle.isChecked());
  await page.locator("#demo").click();
  await page.locator("#report").waitFor();
  await checkGoals(page, ["demo_open"]);
  await guideToggle.uncheck();
  await counter.waitFor({ state: "detached" });
  assert.equal(await toggle.isChecked(), false);
});

test("blocking storage still allows opting out on the current page", async (t) => {
  const { page } = await publicSite(t);
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    });
  });
  await page.goto(site + "en/");
  await page.locator("#privacy-open").click();
  await page.locator("#allow-metrica").uncheck();
  assert.equal(await page.locator("iframe[data-public]").count(), 0);
  assert.match(await page.locator("#privacy-hint").innerText(), /until you reload/);
});

test("a failed preference write keeps the counter off when a cached page returns", async (t) => {
  const { page, requests } = await publicSite(t);
  await page.addInitScript(() => {
    globalThis.Storage.prototype.setItem = () => {
      throw new Error("Quota exceeded");
    };
  });
  await page.goto(site + "en/");
  await page.locator("#privacy-open").click();
  const toggle = page.locator("#allow-metrica");
  await toggle.uncheck();
  await page.evaluate(() => {
    globalThis.dispatchEvent(new globalThis.PageTransitionEvent("pageshow", { persisted: true }));
  });
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await page.locator("iframe[data-public]").count(), 0);
  assert.match(await page.locator("#privacy-hint").innerText(), /until you reload/);
  assert.deepEqual(requests, [tag]);
});

test("without JavaScript there is no tracking pixel that could bypass opt-out", async (t) => {
  const { page, requests } = await publicSite(t, { javaScriptEnabled: false });
  await page.goto(site);
  await page.goto(site + "guide/");
  assert.deepEqual(requests, []);
});

test("the public counter is isolated and blocking it does not break imports or offline reports", async (t) => {
  const { page, requests } = await publicSite(t);
  await page.goto(site + "?utm_source=test&utm_medium=link&private=secret#secret", {
    referer: "https://example.org/private?secret",
  });
  assert.deepEqual(requests, [tag]);
  const frame = page.frame({ url: /\/metrika\.html#/ });
  const init = await frame.evaluate(() => Array.from(globalThis.ym.a[0]));
  assert.equal(init[0], 116791630);
  assert.equal(init[1], "init");
  assert.equal(init[2].webvisor, false);
  assert.equal(init[2].url, "https://telegram.addefan.ru/?utm_source=test&utm_medium=link");
  assert.equal(init[2].referrer, "https://example.org/");

  await loadChat(page, [
    { from: "Jo", date: "2025-01-03T08:00:00", text: "PRIVATE_CHAT" },
    { from: "Sam", date: "2025-01-03T08:00:10" },
  ]);
  await page.locator("#download").waitFor();
  await assert.rejects(
    frame.evaluate(() => globalThis.parent.document.title),
    /SecurityError|Blocked a frame/,
  );
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  const report = await download;
  const file = (await report.path()) + ".html";
  await report.saveAs(file);
  const html = await readFile(file, "utf8");
  assert.ok(html.includes("frame-src 'none'"));
  assert.ok(!/PRIVATE_CHAT|mc\.yandex\.|116791630|metrika\.html|visit\.js|<iframe/i.test(html));
  assert.ok(!/allow-metrica|privacy-dialog|localStorage|id="site-footer"/.test(html));
  assert.ok(!/reachGoal|connectGoals|recap:ready/.test(html));
  const saved = await open(t, pathToFileURL(file));
  assert.equal(await saved.locator(".hero h1").textContent(), "Jo x Sam");
});

// With tag.js blocked, the standard Metrica queue records the exact arguments we send.
async function checkGoals(page, ids) {
  const frame = page.frame({ url: /\/metrika\.html#/ });
  // Hidden frames do not reliably receive animation frames.
  await frame.waitForFunction((count) => globalThis.ym.a.length >= count + 1, ids.length, {
    polling: 50,
  });
  const calls = await frame.evaluate(() =>
    globalThis.ym.a.slice(1).map((args) => Array.from(args)),
  );
  assert.deepEqual(
    calls,
    ids.map((id) => [116791630, "reachGoal", id]),
  );
}

test("the public counter receives only goal IDs, once per completed action", async (t) => {
  const { page, requests } = await publicSite(t, { reducedMotion: "reduce" });
  await page.goto(site);
  await page.locator("#help-open").click();
  await page.locator("#help-close").click();
  await page.locator("#demo").click();
  await page.locator("#report .language").click();
  await page.locator("#again").click();
  await loadChat(page, []);
  await page.locator("#uploadError").waitFor();
  await loadChat(page, [
    { from: "PRIVATE_NAME", date: "2025-01-03T08:00:00", text: "PRIVATE_CHAT" },
    { from: "Sam", date: "2025-01-03T08:00:10" },
  ]);
  const report = page.waitForEvent("download");
  await page.locator("#download").click();
  await report;
  await page.locator(".hero .launch").click();
  const goals = [
    "export_guide",
    "demo_open",
    "language_change",
    "archive_error",
    "archive_loaded",
    "recap_download",
    "stories_open",
  ];
  await page.keyboard.press("End");
  await page.keyboard.press("Home");
  await checkGoals(page, goals);

  // One second of silence, 8 kHz mono PCM.
  const header = Buffer.from(
    "UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA=",
    "base64",
  );
  await page.locator("#local-music").setInputFiles({
    name: "PRIVATE_TRACK.wav",
    mimeType: "audio/wav",
    buffer: Buffer.concat([header, Buffer.alloc(8000, 128)]),
  });
  goals.push("music_added");
  await checkGoals(page, goals);
  await page.locator("#playbtn").click();
  await page.locator("#playbtn").click();
  const slides = await page.locator("#viewer .progress u").count();
  for (let i = 1; i < slides; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  const png = page.waitForEvent("download");
  await page.locator("#save").click();
  await png;
  await checkGoals(page, [...goals, "stories_complete", "png_download"]);
  assert.deepEqual(requests, [tag]);
});

test("early goals wait for the sandbox and reject arbitrary values", async (t) => {
  const { page } = await publicSite(t);
  const { promise, resolve } = Promise.withResolvers();
  await page.route(/\/metrika\.html/, async (route) => {
    await promise;
    await route.fallback();
  });
  await page.goto(site + "?demo=1", { waitUntil: "domcontentloaded" });
  await page.locator("#report").waitFor();
  await page.evaluate(() => {
    globalThis.recapGoal("PRIVATE_CHAT");
    globalThis.recapGoal({ id: "demo_open", text: "PRIVATE_CHAT" });
  });
  resolve();
  await page.waitForLoadState();
  await checkGoals(page, ["demo_open"]);
  await page.goto(site + "en/guide/");
  await checkGoals(page, ["export_guide"]);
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

test("a saved year omits the archive's other years and can be reopened offline", async (t) => {
  const page = await open(t, new URL("../../dist/en/index.html", import.meta.url));
  await loadChat(page, [
    { from: "Jo", date: "2019-12-31T23:59:59" },
    { from: "Jo", date: "2025-01-03T08:00:00" },
    { from: "Sam", date: "2025-01-03T08:00:10" },
  ]);
  await page.locator("#year").selectOption("2025");
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  const report = await download;
  const file = (await report.path()) + ".html";
  await report.saveAs(file);
  const html = await readFile(file, "utf8");
  const payload = html.match(/<script id="payload" type="application\/json">(.*?)<\/script>/s)[1];
  assert.doesNotMatch(payload, /2019/);
  assert.equal(JSON.parse(payload).total, 2);
  assert.equal(await page.locator("#year option").count(), 3);
  const saved = await open(t, pathToFileURL(file));
  assert.equal(await saved.locator("#year").isVisible(), false);
  assert.equal(await saved.locator(".kpis strong").first().textContent(), "2");
});
