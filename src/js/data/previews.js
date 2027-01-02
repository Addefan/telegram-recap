import { archivePath, MiB, unpack } from "./zip.js";

function shortWebM(bytes) {
  // Restrict video previews to small WebM stickers with a known duration.
  const header = String.fromCharCode(...bytes.subarray(0, 4096));
  if (
    !header.startsWith("\x1a\x45\xdf\xa3") ||
    !header.includes("\x42\x82\x84webm") ||
    !/V_VP[89]/.test(header) ||
    /A_(?:OPUS|VORBIS)/.test(header)
  ) {
    return false;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const scale = header.search(/\x2a\xd7\xb1[\x81-\x84]/);
  let nanoseconds = 1000000;
  if (scale >= 0) {
    nanoseconds = 0;
    for (let i = 0; i < (bytes[scale + 3] & 127); i++) {
      nanoseconds = nanoseconds * 256 + bytes[scale + 4 + i];
    }
  }
  const duration = header.search(/\x44\x89[\x84\x88]/);
  if (duration < 0) return false;
  const ticks =
    bytes[duration + 2] === 0x88 ? view.getFloat64(duration + 3) : view.getFloat32(duration + 3);
  return ticks * nanoseconds > 0 && ticks * nanoseconds <= 5000000000;
}

function preview(bytes, video = false) {
  const matches = (i, ...values) => values.every((n) => n === bytes[i++]);
  const mime = matches(0, 0xff, 0xd8, 0xff)
    ? "image/jpeg"
    : matches(0, 137, 80, 78, 71, 13, 10, 26, 10)
      ? "image/png"
      : matches(0, 82, 73, 70, 70) && matches(8, 87, 69, 66, 80)
        ? "image/webp"
        : video && shortWebM(bytes)
          ? "video/webm"
          : "";
  if (!mime) return "";
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return "data:" + mime + ";base64," + btoa(binary);
}

// Keep archive handles outside serializable chat data. A year change can select entirely
// different media, but it does not need to compute sticker identities again.
const archives = new WeakMap();

export async function indexMedia(source, zip) {
  const data = source?.result && !source.messages ? source.result : source;
  const rows = Array.isArray(data) ? data : data?.messages;
  // Never use URLs supplied by a JSON file as preview media.
  for (const item of [source, data]) {
    if (!item || typeof item !== "object") continue;
    delete item.stickerPreviews;
    delete item.reactionPreviews;
  }
  if (!Array.isArray(rows)) return;
  const refs = new Map();
  const stickers = new Map();
  const files = zip?.entries;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    delete row.sticker_key;
    if (!files || (row.type && row.type !== "message")) continue;
    if (row.media_type !== "sticker") continue;
    const name = archivePath(row.file);
    if (!name) continue;
    const item = files.get(zip.folder + name);
    if (!item || !item.uncompressed || item.uncompressed > 2 * MiB) continue;
    if (!refs.has(item)) refs.set(item, []);
    refs.get(item).push(row);
  }
  if (!zip) return;
  archives.set(source, { zip, stickers });
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || !refs.size) return;
  // Optional media never makes an otherwise valid export unreadable.
  let budget = 96 * MiB;
  let left = 3000;
  for (const [item, messages] of refs) {
    const cost = Math.max(item.uncompressed, item.packed);
    if (cost > budget || item.packed > 3 * MiB || left <= 0) continue;
    budget -= cost;
    left--;
    let digest;
    try {
      digest = await subtle.digest("SHA-256", await unpack(zip, item, 2 * MiB));
    } catch {
      continue;
    }
    const key =
      "sha256:" +
      Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    for (const message of messages) message.sticker_key = key;
    if (!stickers.has(key)) stickers.set(key, { item });
    const sticker = stickers.get(key);
    for (const row of messages) {
      if (sticker.thumb) break;
      const thumbnail = archivePath(row.thumbnail);
      if (thumbnail) sticker.thumb = files.get(zip.folder + thumbnail);
    }
  }
}

async function readPreview(zip, entry, limit, video = false) {
  if (!entry || entry.uncompressed > limit) return;
  try {
    return preview(await unpack(zip, entry, limit), video) || undefined;
  } catch {
    // A missing or unreadable preview must not prevent the report from opening.
  }
}

// Only decode the four stickers and up to five reactions per person that will be shown.
export async function loadPreviews(source, stats) {
  const archive = archives.get(source);
  if (!archive) return;
  const { zip, stickers } = archive;
  for (const sticker of stats.topStickers) {
    const entry = stickers.get(sticker.key);
    if (!entry) continue;
    sticker.preview =
      (await readPreview(zip, entry.item, MiB / 2)) ||
      (await readPreview(zip, entry.thumb, MiB / 2));
  }
  const images = new Map();
  for (const reaction of stats.ranks.flat()) {
    const doc = archivePath(reaction.key);
    if (!/\.(webm|webp|png|jpe?g)$/i.test(doc)) continue;
    if (!images.has(doc)) {
      const entry = zip.entries.get(zip.folder + doc);
      images.set(doc, await readPreview(zip, entry, MiB / 4, /\.webm$/i.test(doc)));
    }
    reaction.preview = images.get(doc);
  }
}
