import { createHash } from "node:crypto";
import { sampleChat } from "../src/js/data/demo.js";
import { parseTelegramExport } from "../src/js/data/parser.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root = path.join(import.meta.dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const site = "https://telegram.addefan.ru/";
const editions = [
  { lang: "en", dir: "en/", doc: "README.md", music: "Add music" },
  { lang: "ru", dir: "", doc: "README.ru.md", music: "Своя музыка" },
];

test("only the two standalone apps and shared assets appear in dist", () => {
  assert.deepEqual(fs.readdirSync(path.join(root, "dist")).sort(), [
    "en",
    "favicon.png",
    "hero.png",
    "index.html",
  ]);
  assert.deepEqual(fs.readdirSync(path.join(root, "dist/en")), ["index.html"]);
});

for (const { lang, dir } of editions) {
  test(`the ${lang} app is self-contained and private`, () =>
    checkOfflineApp(lang, read("dist/" + dir + "index.html")));
}

function checkOfflineApp(lang, page) {
  assert.ok(page.includes(`<html lang="${lang}"`));
  assert.ok(page.includes('name="robots" content="noindex,nofollow"'));
  assert.ok(!/<script[^>]+ src=|<link rel="(?:canonical|alternate)"|href="https?:/.test(page));
  assert.ok(page.includes('<script id="payload" type="application/json">null</script>'));
  assert.ok(page.includes('<div id="report" class="shell" data-nosnippet hidden></div>'));
  assert.ok(page.includes("connect-src 'none'"));
  assert.ok(page.includes("frame-src 'none'"));
  assert.doesNotMatch(page, /mc\.yandex\.|116791630|metrika\.html|visit\.js|<iframe/i);
  // Lottie ships an unused XHR loader. Pin the exact vendor code and check
  // the rest of the page independently. CSP disallows all connections.
  const vendor = read("assets/vendor/lottie_light_canvas.min.js");
  assert.equal(
    createHash("sha256").update(vendor).digest("hex"),
    "0930bfecb5b5dad59dd9049a139fa957e57f70e0805fc94a311204e524e45e28",
  );
  assert.ok(page.includes(vendor));
  assert.ok(
    !/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|indexedDB)\b/.test(
      page.replace(vendor, ""),
    ),
  );
  assert.ok(page.includes(read("assets/vendor/lottie-web.LICENSE")));
  assert.ok(page.includes(read("LICENSE")));
  assert.ok(!/data:(?:audio|video)\/\w+;base64,[A-Za-z0-9+/]{20}/.test(page));
  const assets = [
    ...page.matchAll(/data:(?:image\/(?:png|webp)|font\/woff2);base64,([A-Za-z0-9+/=]{100,})/g),
  ];
  const publicAssets = [
    "art/icon-64.png",
    "art/icon-180.png",
    "art/hero.png",
    "fonts/Onest.woff2",
    "fonts/Unbounded.woff2",
  ];
  const expected = new Set(
    publicAssets.map((file) => fs.readFileSync(path.join(root, "assets", file)).toString("base64")),
  );
  assert.equal(assets.length, expected.size);
  for (const [, data] of assets) assert.ok(expected.delete(data));
}

test("each README uses the matching language for page links and controls", () => {
  for (const { lang, dir, doc, music } of editions) {
    const source = read(doc);
    const labels = JSON.parse(read("src/locales/" + lang + ".json"));
    const links = [...source.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]);
    const publicLinks = links.filter((link) => link.startsWith(site));
    const expected = ["", "?demo=1", "guide/"].map((suffix) => site + dir + suffix);
    assert.deepEqual(new Set(publicLinks), new Set(expected), doc);
    assert.ok(source.includes(`[${labels.demo}](${site}${dir}?demo=1)`), doc);
    assert.ok(source.includes(`[${labels.help}](${site}${dir}guide/)`), doc);
    assert.ok(links.includes("assets/social/recap-" + lang + ".png"), doc);
    for (const button of [
      labels.pick,
      labels.all,
      labels.watch,
      labels.save,
      labels.again,
      music,
    ]) {
      const label = lang === "ru" ? "«" + button + "»" : button;
      assert.ok(source.includes("**" + label + "**"), doc + " should mention " + button);
    }
    for (const button of ["EN", "RU", "PNG"]) assert.ok(source.includes("**" + button + "**"), doc);
    for (const { dir: offlineDir } of editions) {
      assert.ok(source.includes("dist/" + offlineDir + "index.html"), doc);
    }
    for (const file of links.filter((link) => !/^https?:/.test(link))) {
      assert.ok(fs.existsSync(path.join(root, file)), file);
    }
  }
});

test("demo uses the same parser as an imported chat", () => {
  const stats = parseTelegramExport(sampleChat());
  assert.equal(stats.names.length, 2);
  assert.equal(stats.total, stats.counts[0] + stats.counts[1]);
  assert.ok(stats.medianReply > 0 && stats.reactionTotal > 0);
  assert.ok(stats.stickers > 0 && stats.voices > 0);
  assert.ok(!("peakQuestion" in stats));
});
