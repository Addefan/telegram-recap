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

function rankReactions(ranks, reactions) {
  for (const r of reactions) {
    if (!Array.isArray(r?.recent)) continue;
    const count = Number(r.count ?? r.recent.length);
    if (!Number.isSafeInteger(count) || count <= 0) continue;
    const custom = r.type === "custom_emoji" || (!r.emoji && !r.emoticon && r.document_id);
    const doc = custom ? archivePath(r.document_id) : "";
    const key = doc ? "custom:" + doc : String(r.emoji || r.emoticon || "").replace(/\ufe0f/g, "");
    const seen = new Set();
    for (const actor of r.recent) {
      const by = actor?.from_id ?? actor?.actor_id ?? actor?.from ?? actor?.actor;
      if (!by || seen.has(by) || seen.size >= count) continue;
      seen.add(by);
      if (!ranks.has(by) && ranks.size < 2) ranks.set(by, new Map());
      const rank = ranks.get(by);
      if (!rank) continue;
      if (!rank.has(key)) rank.set(key, { doc, count: 0 });
      rank.get(key).count++;
    }
  }
}

async function reactionPreviews(zip, ranks) {
  const images = Object.create(null);
  for (const rank of ranks.values()) {
    for (const { doc } of [...rank.values()].sort((a, b) => b.count - a.count).slice(0, 5)) {
      if (!doc || images[doc] || !/\.(webm|webp|png|jpe?g)$/i.test(doc)) continue;
      const entry = zip.entries.get(zip.folder + doc);
      if (!entry || entry.uncompressed > MiB / 4) continue;
      try {
        const url = preview(await unpack(zip, entry, MiB / 4), /\.webm$/i.test(doc));
        if (url) images[doc] = url;
      } catch {
        /* Missing reaction media is optional. */
      }
    }
  }
  return images;
}

export async function addPreviews(source, zip) {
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
  const ranking = new Map();
  const ranks = new Map();
  const files = zip?.entries;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    delete row.sticker_key;
    if (!files || (row.type && row.type !== "message")) continue;
    if (Array.isArray(row.reactions)) rankReactions(ranks, row.reactions);
    if (row.media_type !== "sticker") continue;
    const name = archivePath(row.file);
    if (!name) continue;
    const item = files.get(zip.folder + name);
    if (!item || !item.uncompressed || item.uncompressed > 2 * MiB) continue;
    if (!refs.has(item)) refs.set(item, []);
    refs.get(item).push(row);
  }
  if (ranks.size) {
    source.reactionPreviews = data.reactionPreviews = await reactionPreviews(zip, ranks);
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || !refs.size) return;
  // Optional media never makes an otherwise valid export unreadable.
  let budget = 96 * MiB;
  let left = 3000;
  for (const [item, messages] of refs) {
    if (item.uncompressed > budget || item.packed > 3 * MiB || left <= 0) continue;
    budget -= Math.max(item.uncompressed, item.packed);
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
    const row = messages[0];
    const thumbnail = archivePath(row.thumbnail);
    if (!ranking.has(key)) {
      ranking.set(key, { count: 0, item, thumb: thumbnail && files.get(zip.folder + thumbnail) });
    }
    ranking.get(key).count += messages.length;
  }
  const images = {};
  for (const [key, { item, thumb }] of [...ranking]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4)) {
    for (const entry of [item, thumb]) {
      if (!entry || entry.uncompressed > MiB / 2) continue;
      try {
        const url = preview(await unpack(zip, entry, MiB / 2));
        if (url) {
          images[key] = url;
          break;
        }
      } catch {
        /* Missing or invalid thumbnail. Keep the sticker's count. */
      }
    }
  }
  source.stickerPreviews = images;
  if (source !== data) data.stickerPreviews = images;
}
