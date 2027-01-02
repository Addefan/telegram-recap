import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
const root = join(import.meta.dirname, "..");
const dir = join(root, "pages");
const read = (file) => fs.readFileSync(join(dir, file), "utf8");
const site = "https://telegram.addefan.ru/";
const verificationFiles = [
  "google0ab8fe0200bd9d89.html",
  "yandex_c27c0c45880b7f08.html",
  "BingSiteAuth.xml",
];
const pages = ["", "guide/", "en/", "en/guide/"].map((path) => [path + "index.html", site + path]);
const home = read("index.html");

test("only public assets ship to Pages and each HTML or script is smaller than 2 MB", () => {
  const files = fs.readdirSync(dir, { recursive: true }).map((path) => path.replaceAll("\\", "/"));
  const proof = files.find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
  assert.ok(proof);
  assert.equal(read(proof).trim() + ".txt", proof);
  assert.deepEqual(
    files.sort(),
    [
      proof,
      ...verificationFiles,
      "emoji-1.js",
      "emoji-2.js",
      "guide",
      "guide/index.html",
      "en",
      "en/index.html",
      "en/guide",
      "en/guide/index.html",
      "favicon.png",
      "hero.png",
      "index.html",
      "llms.txt",
      "metrika.html",
      "recap-ru.png",
      "recap-en.png",
      "robots.txt",
      "sitemap.xml",
    ].sort(),
  );
  for (const file of files) assert.ok(fs.statSync(join(dir, file)).size < 2_000_000, file);
  assert.ok(home.includes('<script id="payload" type="application/json">null</script>'));
  assert.ok(home.includes("connect-src 'none'"));
  assert.deepEqual(
    [...home.matchAll(/<script [^>]*src="([^"]+)"/g)].map((m) => m[1]),
    ["emoji-1.js", "emoji-2.js"],
  );
  const en = read("en/index.html");
  assert.deepEqual(
    [...en.matchAll(/<script [^>]*src="([^"]+)"/g)].map((m) => new URL(m[1], site + "en/").href),
    [site + "emoji-1.js", site + "emoji-2.js"],
  );
  const offline = fs.readFileSync(join(root, "dist/index.html"), "utf8");
  const bank = JSON.parse(
    offline.match(/<script id="emoji-bank" type="application\/json">(.*?)<\/script>/)[1],
  );
  const packs = {};
  for (const file of ["emoji-1.js", "emoji-2.js"]) {
    const json = read(file).match(
      /^Object\.assign\(window\.recapPacks \?\?= \{\}, (\{.*\})\);\n$/,
    )[1];
    Object.assign(packs, JSON.parse(json));
  }
  assert.deepEqual(packs, bank);
});

test("static HTML has coherent canonical URLs, social cards and schema.org data", () => {
  const icon = fs.readFileSync(join(dir, "favicon.png")).toString("base64");
  assert.ok(home.includes('href="/favicon.png" data-offline="data:image/png;base64,' + icon + '"'));
  assert.ok(home.includes("img-src data: blob: 'self'"));
  assert.ok(read("guide/index.html").includes('href="../favicon.png"'));
  assert.ok(
    fs
      .readFileSync(join(root, "dist/index.html"), "utf8")
      .includes('href="data:image/png;base64,' + icon + '"'),
  );
  for (const lang of ["ru", "en"]) {
    const name = "recap-" + lang + ".png";
    const png = fs.readFileSync(join(dir, name));
    assert.ok(png.equals(fs.readFileSync(join(root, "assets/social", name))));
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
  }
  for (const [file, url] of pages) {
    const lang = file.startsWith("en/") ? "en" : "ru";
    const guide = file.includes("guide/") ? "guide/" : "";
    const image = site + "recap-" + lang + ".png";
    const home = lang === "en" ? site + "en/" : site;
    const head = read(file).split("</head>")[0];
    assert.ok(head.includes('<html lang="' + lang + '"'));
    const iconPath = head.match(/<link rel="icon"[^>]+href="([^"]+)"/)[1];
    assert.equal(new URL(iconPath, url).href, site + "favicon.png");
    for (const [other, path] of [
      ["ru", ""],
      ["en", "en/"],
      ["x-default", ""],
    ]) {
      assert.ok(
        head.includes(
          '<link rel="alternate" hreflang="' + other + '" href="' + site + path + guide + '">',
        ),
      );
    }
    assert.ok(head.slice(0, 512).includes('<meta charset="UTF-8">'));
    assert.ok(head.includes('<link rel="canonical" href="' + url + '">'));
    const title = head.match(/<title>(.+?)<\/title>/)[1];
    const tags = Object.fromEntries(
      [...head.slice(0, 5000).matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g)].map(
        (m) => m.slice(1),
      ),
    );
    assert.equal(tags.robots, "index,follow,max-image-preview:large");
    assert.equal(tags["og:url"], url);
    assert.equal(tags["og:locale"], lang === "en" ? "en_US" : "ru_RU");
    assert.equal(tags["og:image:type"], "image/png");
    assert.equal(tags["og:image:width"], "1200");
    assert.equal(tags["og:image:height"], "630");
    assert.equal(tags["twitter:card"], "summary_large_image");
    for (const prefix of ["og:", "twitter:"]) {
      assert.equal(tags[prefix + "title"], title);
      assert.equal(tags[prefix + "image"], image);
      assert.ok(tags[prefix + "image:alt"]);
      assert.equal(tags[prefix + "description"], tags.description);
    }
    const graph = JSON.parse(head.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])[
      "@graph"
    ];
    assert.equal(graph.find((d) => d["@type"] === "WebPage").url, url);
    assert.equal(graph.find((d) => d["@type"] === "WebApplication").url, home);
    assert.equal(graph.find((d) => d["@type"] === "WebSite").name, "Telegram Recap");
    assert.ok(head.includes(tags.description));
  }
});

test("the Pages root serves the original search engine verification files byte for byte", () => {
  for (const file of verificationFiles) {
    const original = fs.readFileSync(join(root, "assets/verification", file));
    assert.deepEqual(fs.readFileSync(join(dir, file)), original, file);
  }
});

test("public pages offer privacy settings without a tracking fallback that bypasses opt-out", () => {
  for (const [file] of pages) {
    const html = read(file);
    const scripts = [...html.matchAll(/<script data-public>(.*?)<\/script>/gs)];
    assert.equal(scripts.length, 1);
    if (file.includes("guide/")) {
      const digest = createHash("sha256").update(scripts[0][1]).digest("base64");
      assert.ok(html.includes("script-src 'sha256-" + digest + "'"));
    }
    const footer = html.match(/<footer class="site-credit">([\s\S]+?)<\/footer>/)[1];
    assert.ok(footer.includes('href="https://github.com/Addefan/telegram-recap"'));
    assert.ok(footer.includes(">addefan</a>"));
    assert.ok(footer.includes(file.startsWith("en/") ? "Privacy" : "Конфиденциальность"));
    assert.ok(!footer.includes("#"));
    assert.ok(!html.includes("<iframe"));
    assert.ok(html.includes("frame-src 'self'"));
    assert.ok(!html.includes("mc.yandex."));
  }
  const frame = read("metrika.html");
  assert.ok(frame.includes('name="robots" content="noindex,nofollow"'));
  assert.ok(!frame.includes("<noscript"));
});

test("search discovery and navigation expose only the four public pages", () => {
  assert.ok(read("robots.txt").includes("Sitemap: " + site + "sitemap.xml"));
  assert.deepEqual(
    [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]),
    pages.map((p) => p[1]),
  );
  for (const [, url] of pages) assert.ok(read("llms.txt").includes("(" + url + ")"));
  assert.equal(home.match(/<a class="brand" href="\.\/"/g).length, 2);
  assert.ok(home.includes('id="help-open" href="guide/"'));
  const guide = read("guide/index.html");
  assert.ok(guide.includes('<a class="brand" href="../"'));
  assert.ok(guide.includes("Как считается время ответа?"));
  assert.ok(!/<script(?! type="application\/ld\+json"| data-public>)/.test(guide));
  assert.ok(!guide.includes('id="payload"'));
});

test("home and guide switch to their exact counterparts and have localized static copy", () => {
  for (const [file, url] of pages) {
    const en = file.startsWith("en/");
    const guide = file.includes("guide/");
    const body = read(file).split("<body>")[1].split('<script id="payload"')[0];
    const other = body.match(/<a class="language" [^>]*href="([^"]+)"/)[1];
    assert.equal(new URL(other, url).href, site + (en ? "" : "en/") + (guide ? "guide/" : ""));
    assert.equal(
      new URL(body.match(/<a class="brand" href="([^"]+)"/)[1], url).href,
      site + (en ? "en/" : ""),
    );
    assert.ok(!body.includes("@@") && !body.includes("{{"));
    if (en) assert.doesNotMatch(body.replaceAll("Русский", ""), /[А-Яа-яЁё]/u);
    assert.ok(body.includes(en ? "Machine-readable JSON" : "Машиночитаемый JSON"));
    assert.ok(body.includes(en ? "Download recap" : "Скачать итоги"));
    if (guide) {
      assert.ok(body.includes('href="../?demo=1"'));
      assert.ok(
        body.includes(en ? "How is reply time calculated?" : "Как считается время ответа?"),
      );
    } else {
      assert.ok(body.includes(en ? "Open export" : "Загрузить экспорт"));
      assert.ok(body.includes(en ? "Watch stories" : "Смотреть сторис"));
      assert.ok(body.includes('id="help-open" href="guide/"'));
    }
  }
});

test("switching in place has both static home pages’ metadata without fetching another page", () => {
  for (const dir of ["", "en/"]) {
    const data = JSON.parse(
      read(dir + "index.html").match(
        /<script id="page-data" type="application\/json">(.*?)<\/script>/,
      )[1],
    );
    for (const [lang, path] of [
      ["ru", ""],
      ["en", "en/"],
    ]) {
      const head = read(path + "index.html").split("</head>")[0];
      const { title, url, tags, schema } = data[lang];
      assert.equal(title, head.match(/<title>(.+?)<\/title>/)[1]);
      assert.equal(url, head.match(/<link rel="canonical" href="([^"]+)"/)[1]);
      assert.deepEqual(
        schema,
        JSON.parse(head.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]),
      );
      for (const [name, value] of Object.entries(tags)) {
        assert.ok(head.includes('"' + name + '" content="' + value + '"'), name);
      }
    }
    const offline = fs.readFileSync(join(root, "dist", dir, "index.html"), "utf8");
    assert.ok(!offline.includes('<script id="page-data"'));
  }
});

test("both offline dictionaries cover the app and preserve interpolation fields", () => {
  const extracted = (page) =>
    JSON.parse(page.match(/<script id="translations" type="application\/json">(.*?)<\/script>/)[1]);
  const dictionaries = extracted(home);
  const scripts = join(root, "src/js");
  const code = fs
    .readdirSync(scripts, { recursive: true })
    .filter((path) => path.endsWith(".js"))
    .map((path) => fs.readFileSync(join(scripts, path), "utf8"))
    .join("\n");
  const keys = new Set([...code.matchAll(/\bwords\.(\w+)/g)].map((m) => m[1]));
  const app = fs.readFileSync(join(root, "dist/index.html"), "utf8");
  for (const [, key] of app.matchAll(/ data-(?:i18n|title|label)="(\w+)"/g)) keys.add(key);
  for (const [lang, dir] of [
    ["en", "en/"],
    ["ru", ""],
  ]) {
    const offline = fs.readFileSync(join(root, "dist", dir, "index.html"), "utf8");
    assert.deepEqual(extracted(offline), dictionaries);
    for (const key of keys) assert.ok(dictionaries[lang][key], lang + " missing " + key);
    const labels = dictionaries[lang];
    for (const [key, label] of Object.entries(labels)) {
      if (key.endsWith("Count")) assert.equal(label.length, lang === "ru" ? 3 : 2, key);
      const fields = (value) =>
        String(value)
          .match(/\{\w+\}/g)
          ?.sort() || [];
      assert.deepEqual(fields(label), fields(dictionaries.ru[key]), key);
    }
  }
});
