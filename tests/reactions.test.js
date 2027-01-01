import { sampleChat } from "../src/js/data/demo.js";
import { parseTelegramExport } from "../src/js/data/parser.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { initialize, create, has } from "../src/js/reactions.js";

const read = (file) => readFileSync(join(import.meta.dirname, "..", file), "utf8");
const embedded = read("dist/index.html").match(
  /<script id="emoji-bank" type="application\/json">(.*?)<\/script>/,
)[1];
const bank = JSON.parse(embedded);
// The independent list guards against accidentally shipping only the demo symbols.
// https://core.telegram.org/bots/api#reactiontypeemoji
const standard = [
  "❤ 👍 👎 🔥 🥰 👏 😁 🤔 🤯 😱 🤬 😢 🎉 🤩 🤮 💩 🙏",
  "👌 🕊 🤡 🥱 🥴 😍 🐳 ❤‍🔥 🌚 🌭 💯 🤣 ⚡ 🍌 🏆 💔 🤨",
  "😐 🍓 🍾 💋 🖕 😈 😴 😭 🤓 👻 👨‍💻 👀 🎃 🙈 😇 😨 🤝",
  "✍ 🤗 🫡 🎅 🎄 ☃ 💅 🤪 🗿 🆒 💘 🙉 🦄 😘 💊 🙊 😎",
  "👾 🤷‍♂ 🤷 🤷‍♀ 😡",
]
  .join(" ")
  .split(" ");

test("every standard reaction maps to a distinct original TGS in the offline bundle", () => {
  const sources = read("assets/reactions/README.md");
  assert.deepEqual(Object.keys(bank).sort(), standard.slice().sort());
  const hashes = new Set();
  for (const emoji of standard) {
    const file = [...emoji].map((c) => c.codePointAt(0).toString(16)).join("-") + ".tgs";
    const bytes = Buffer.from(bank[emoji], "base64");
    const hash = createHash("sha256").update(bytes).digest("hex");
    assert.ok(
      sources.includes("| " + emoji + " | [" + file + "](" + file + ") | `" + hash + "` |"),
      emoji,
    );
    hashes.add(hash);
    const data = JSON.parse(gunzipSync(bytes));
    assert.ok(data.op > data.ip && data.fr > 0 && data.layers.length > 0);
    assert.ok(data.assets.every((a) => Array.isArray(a.layers) && !a.p && !a.u));
    assert.ok(!data.segments && !data.fonts);
  }
  assert.equal(hashes.size, standard.length);
});

function renderer(context) {
  const window = {
    lottie: {
      loadAnimation({ animationData, renderer, autoplay }) {
        assert.equal(renderer, "canvas");
        assert.equal(autoplay, false);
        window.data = animationData;
        return {
          goToAndStop(frame) {
            window.frame = frame + animationData.ip;
          },
          destroy() {
            window.destroyed = true;
          },
        };
      },
    },
  };
  const document = {
    getElementById: () => ({ textContent: embedded }),
    querySelectorAll: () => [],
    createElement: () => ({ getContext: () => ({}) }),
    addEventListener() {},
  };
  globalThis.window = window;
  globalThis.document = document;
  context.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  initialize();
  return window;
}

test("demo and imports use the same lookup, including variant selectors and joiners", (context) => {
  renderer(context);
  const parse = parseTelegramExport;
  const demo = parse(sampleChat()).ranks.flat();
  assert.ok(demo.some((r) => r.emoji === "🔥") && demo.some((r) => r.emoji === "👍"));
  assert.ok(demo.every((r) => has(r.emoji)));
  for (const emoji of [...standard, "❤️", "❤️‍🔥", "🤷‍♀️", "✍️", "☃️"]) {
    const stats = parse({
      messages: [
        {
          from: "A",
          date: "2026-01-03T01:00:00",
          reactions: [{ emoji, count: 1, recent: [{ from: "B" }] }],
        },
        { from: "B", date: "2026-01-03T01:00:25" },
      ],
    });
    assert.ok(has(stats.ranks.flat()[0].emoji), emoji);
  }
  assert.equal(has("🧪"), false);
  assert.equal(has("constructor"), false);
});

test("the shine on 🆒 keeps its transparent edges in the canvas player", async (context) => {
  const w = renderer(context);
  const clip = await create("🆒", 144);
  const layer = w.data.layers.find((l) => l.nm === "COOL");
  const shine = layer.shapes[0].it[0].it.find((s) => s.nm === "blik");
  const { p, k } = shine.it.find((s) => s.ty === "gf").g;
  assert.equal(k.k.length, 6 * p);
  for (let i = 0; i < p; i++) assert.equal(k.k[4 * i], k.k[4 * p + 2 * i]);
  assert.equal(k.k[4 * p + 1], 0);
  assert.equal(k.k.at(-1), 0);
  clip.destroy();
});

test("each animation follows its own frame rate, loop length and in-point", async (context) => {
  const w = renderer(context);
  for (const emoji of standard) {
    const { ip, op, fr } = JSON.parse(gunzipSync(Buffer.from(bank[emoji], "base64")));
    const clip = await create(emoji, 144);
    assert.equal(w.frame, ip, emoji);
    assert.equal(clip.frame(0), false);
    clip.frame(((op - ip - 0.5) * 1000) / fr);
    assert.equal(w.frame, op - 1, emoji);
    clip.frame(((op - ip + 0.5) * 1000) / fr);
    assert.equal(w.frame, ip, emoji);
    if (emoji === "🔥" || emoji === "👍") {
      clip.frame(2000);
      assert.equal(w.frame, emoji === "🔥" ? 120 : 4);
    }
    clip.destroy();
    assert.equal(w.destroyed, true);
    w.destroyed = false;
  }
});
