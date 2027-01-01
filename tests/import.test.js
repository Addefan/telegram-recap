import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync, crc32 } from "node:zlib";
import { readRecapExport } from "../src/js/data/import.js";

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
    case "missing":
      files.set("other.txt", "hello");
      break;
    case "many":
      files.set("a/result.json", "{}");
      files.set("b/result.json", "{}");
      break;
    case "reactions": {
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
        reaction("poster.png"),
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
    // Falls through to also include the chat JSON.
    default:
      files.set(base + "result.json", "\ufeff" + JSON.stringify(source));
  }
  const stored = kind === "stored";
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
  const reactions = (await read(fixture("reactions"))).reactionPreviews;
  assert.deepEqual(Object.keys(reactions), [
    "poster.png",
    ...Array.from({ length: 5 }, (_, i) => "preview" + (i + 1) + ".png"),
  ]);
  assert.ok(Object.values(reactions).every((url) => url.startsWith("data:image/png;base64,")));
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
  const { messages: r, stickerPreviews: imgs } = await read(sample);
  assert.equal(r[0].sticker_key, r[1].sticker_key);
  assert.equal(r[1].sticker_key, r[2].sticker_key);
  assert.match(r[1].sticker_key, /^sha256:[0-9a-f]{64}$/);
  assert.match(imgs[r[0].sticker_key], /^data:image\/png/);
  assert.match(imgs[r[3].sticker_key], /^data:image\/jpeg/);
  assert.equal(Object.keys(imgs).length, 2);
  assert.equal(r[5].sticker_key, undefined);
  const prev = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
    assert.equal((await read(sample)).messages[0].sticker_key, undefined);
  } finally {
    Object.defineProperty(globalThis, "crypto", prev);
  }
});
