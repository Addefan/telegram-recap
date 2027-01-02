import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync, crc32 } from "node:zlib";
import { readRecapExport } from "../src/js/data/import.js";
import { summarize } from "../src/js/data/summary.js";

const read = (bytes, name = "экспорт.zip") => readRecapExport(new File([bytes], name));
const json = {
  messages: [{ type: "message", media_type: "sticker", file: "x.png", text: "тест" }],
};

function fixture(kind) {
  const source = structuredClone(json);
  const files = new Map();
  const base = "Папка чата/Inbox/";
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  switch (kind) {
    case "maxClassic":
      for (let i = 0; i < 65534; i++) files.set(i + "/", "");
      files.set("result.json", JSON.stringify(source));
      break;
    case "periods":
      source.messages = [];
      for (let i = 1; i <= 6; i++) {
        const file = "media/" + i + ".png";
        files.set(base + file, Buffer.concat([png, Buffer.of(i)]));
        source.messages.push({
          from: i % 2 ? "A" : "B",
          date: i === 6 ? "2026-01-01" : "2025-01-01",
          media_type: "sticker",
          file,
          reactions: [{ type: "custom_emoji", document_id: file, recent: [{ from: "A" }] }],
        });
      }
      files.set(base + "result.json", JSON.stringify(source));
      break;
    case "missing":
      files.set("other.txt", "hello");
      break;
    case "many":
      files.set("a/result.json", "{}");
      files.set("b/result.json", "{}");
      break;
    case "reactions": {
      Object.assign(source.messages[0], { from: "someone", date: "2026-01-01" });
      source.messages.push({ from: "another", date: "2026-01-01" });
      const webm = Buffer.from(
        "1a45dfa39f4282847765626d2ad7b1830f42404489880000000000000000565f565039",
        "hex",
      );
      webm.writeDoubleBE(9000, 22);
      files.set(base + "long.webm", webm);
      files.set(base + "invalid.webm", "<html>invalid</html>");
      files.set(base + "poster.png", png);
      source.reactionPreviews = { bad: "https://invalid.invalid/side-channel" };
      const reaction = (doc, from = "someone") => ({
        type: "custom_emoji",
        document_id: doc,
        recent: [{ from }],
      });
      source.messages[0].reactions = [
        reaction("long.webm"),
        reaction("invalid.webm"),
        reaction("./poster.png"),
      ];
      for (let i = 1; i <= 6; i++) {
        files.set(base + "preview" + i + ".png", png);
        source.messages[0].reactions.push(reaction("preview" + i + ".png", "another"));
      }
      files.set(base + "result.json", JSON.stringify(source));
      break;
    }
    case "media":
      files.set(base + "x.png", png);
      files.set(base + "x (1).png", png);
      files.set(base + "movie.webm", "video");
      files.set(base + "thumb.jpg", Buffer.from("ffd8ffe0", "hex"));
      files.set(base + "bad.webp", '<svg onload="bad"></svg>');
      files.set("wrong.png", png);
      for (const [file, thumbnail] of [
        ["x (1).png"],
        ["x.png"],
        ["movie.webm", "thumb.jpg"],
        ["bad.webp"],
        ["../../wrong.png"],
      ]) {
        source.messages.push({ type: "message", media_type: "sticker", file, thumbnail });
      }
      source.messages.forEach((row, i) => {
        row.date = "2026-01-01";
        row.from = i % 2 ? "A" : "B";
      });
    // Falls through to also include the chat JSON.
    default:
      files.set(base + "result.json", "\ufeff" + JSON.stringify(source));
  }
  const stored = kind === "stored" || kind === "maxClassic";
  const large = kind === "z64";
  const local = [];
  const dir = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name);
    const raw = Buffer.from(data);
    const compressed = stored ? raw : deflateRawSync(raw);
    const a = Buffer.alloc(30);
    const b = Buffer.alloc(46);
    const extra = Buffer.alloc(large ? 28 : 0);
    a.writeUInt32LE(0x04034b50, 0);
    a.writeUInt16LE(20, 4);
    a.writeUInt16LE(2048, 6);
    a.writeUInt16LE(stored ? 0 : 8, 8);
    a.writeUInt32LE(crc32(raw), 14);
    a.writeUInt32LE(compressed.length, 18);
    a.writeUInt32LE(raw.length, 22);
    a.writeUInt16LE(n.length, 26);
    b.writeUInt32LE(0x02014b50, 0);
    a.copy(b, 6, 4);
    b.writeUInt32LE(at, 42);
    if (large) {
      b.writeUInt16LE(28, 30);
      b.fill(255, 20, 28);
      b.fill(255, 42, 46);
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(24, 2);
      extra.writeUInt32LE(raw.length, 4);
      extra.writeUInt32LE(compressed.length, 12);
      extra.writeUInt32LE(at, 20);
    }
    local.push(a, n, compressed);
    dir.push(b, n, extra);
    at += a.length + n.length + compressed.length;
  }
  const directory = Buffer.concat(dir);
  const end = Buffer.alloc(22);
  const comment = Buffer.from("Comment PK\x05\x06 and more text to verify comment handling");
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  end.writeUInt16LE(comment.length, 20);
  const sections = [...local, directory];
  if (large) {
    const extra = Buffer.alloc(56);
    const locator = Buffer.alloc(20);
    extra.writeUInt32LE(0x06064b50, 0);
    extra.writeUInt32LE(44, 4);
    extra.writeUInt32LE(files.size, 24);
    extra.writeUInt32LE(files.size, 32);
    extra.writeUInt32LE(directory.length, 40);
    extra.writeUInt32LE(at, 48);
    locator.writeUInt32LE(0x07064b50, 0);
    locator.writeUInt32LE(at + directory.length, 8);
    locator.writeUInt32LE(1, 16);
    end.fill(255, 8, 20);
    sections.push(extra, locator);
  }
  return Buffer.concat([...sections, end, comment]);
}

test("a classic ZIP can have exactly 65,535 entries without a ZIP64 locator", async () => {
  assert.deepEqual(await read(fixture("maxClassic")), json);
});

test("ZIP previews follow the selected year's rankings, even outside the all-time top", async () => {
  const source = await read(fixture("periods"));
  const all = await summarize(source, "all");
  assert.equal(all.topStickers.length, 4);
  assert.equal(all.ranks[0].length, 5);
  const year = await summarize(source, "2026");
  const image = year.topStickers[0].preview;
  assert.match(image, /^data:image\/png/);
  assert.equal(year.ranks[0][0].preview, image);
  assert.ok(!JSON.stringify(all).includes(image));
  assert.ok(!JSON.stringify(year).includes("media/"));
  assert.equal(Buffer.from(image.split(",")[1], "base64").at(-1), 6);
});

test("read JSON, ZIP, ZIP64 and previews with size and file checks", async () => {
  assert.deepEqual(await read("\ufeff" + JSON.stringify(json), "result.JSON"), json);
  assert.deepEqual(
    await read(
      JSON.stringify({
        messages: [{ sticker_key: "evil" }],
        stickerPreviews: { url: "remote" },
        reactionPreviews: { url: "remote" },
      }),
      "x.json",
    ),
    { messages: [{}] },
  );
  const reactions = await summarize(await read(fixture("reactions")));
  const urls = reactions.ranks.flat().map((entry) => entry.preview);
  assert.deepEqual(urls.slice(0, 2), [undefined, undefined]);
  assert.equal(urls.length, 8);
  assert.ok(urls.slice(2).every((url) => url.startsWith("data:image/png;base64,")));
  assert.doesNotMatch(JSON.stringify(reactions), /invalid\.invalid|\.webm|\.png/);
  await assert.rejects(read("abc", "bad.json"), /JSON/);
  await assert.rejects(read("", "chat.json"), /пуст/);
  await assert.rejects(read("hello", "messages.html"), /result.json/);
  await assert.rejects(readRecapExport({ name: "x.json", size: 64 * 1024 * 1024 + 1 }), /64 МБ/);
  await assert.rejects(read("invalid zip"), /ZIP/);
  await assert.rejects(read(fixture("missing")), /нет result/);
  await assert.rejects(read(fixture("many")), /несколько/);
  for (const kind of ["stored", "deflate", "z64"]) {
    assert.deepEqual(await read(fixture(kind)), json);
  }
  const split = fixture("z64");
  split.writeUInt32LE(0, split.indexOf(Buffer.from([0x50, 0x4b, 6, 6])) + 24);
  await assert.rejects(read(split), /цельный ZIP/);
  const patched = (off, value, size = 4) => {
    const raw = fixture("deflate");
    const at = raw.indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
    raw.writeUIntLE(value, at + off, size);
    return raw;
  };
  await assert.rejects(read(patched(24, 640 * 1024 * 1024)), /64 МБ/);
  await assert.rejects(read(patched(24, 4)), /ZIP/);
  await assert.rejects(read(patched(16, 1234)), /ZIP/);
  await assert.rejects(read(patched(8, 1, 2)), /паролем/);
  await assert.rejects(read(patched(10, 12, 2)), /сжатие ZIP/);
  const sample = fixture("media");
  const source = await read(sample);
  const r = source.messages;
  const { topStickers } = await summarize(source);
  assert.equal(r[0].sticker_key, r[1].sticker_key);
  assert.equal(r[1].sticker_key, r[2].sticker_key);
  assert.match(r[1].sticker_key, /^sha256:[0-9a-f]{64}$/);
  assert.match(topStickers[0].preview, /^data:image\/png/);
  assert.match(topStickers[1].preview, /^data:image\/jpeg/);
  assert.equal(topStickers.filter((s) => s.preview).length, 2);
  assert.equal(r[5].sticker_key, undefined);
  const prev = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
    assert.equal((await read(sample)).messages[0].sticker_key, undefined);
  } finally {
    Object.defineProperty(globalThis, "crypto", prev);
  }
});
