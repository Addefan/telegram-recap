import { clean, token } from "./fields.js";

// Paths are not sticker identities. Independent files can have different
// export names. A ZIP reader may pass a key based on the actual file bytes.
export const stickerId = (row) =>
  token(row.sticker_key) ||
  token(row.sticker_id) ||
  token(row.file_unique_id) ||
  token(row.document_id) ||
  token(row.sticker?.file_unique_id);

export function emojiOf(s) {
  const value = clean(s);
  return value.length <= 48 &&
    /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value) &&
    !/[\p{L}/\\<>]/u.test(value)
    ? value
    : "";
}

export function countReactions(row, author, totals, ranking) {
  if (!Array.isArray(row.reactions)) return 0;
  let n = 0;
  for (const r of row.reactions) {
    if (!r || typeof r !== "object") continue;
    const recent = Array.isArray(r.recent) ? r.recent : [];
    const value = r.count == null ? recent.length : Number(r.count);
    if (!Number.isSafeInteger(value) || value <= 0) continue;
    n += value;
    const emoji = emojiOf(r.emoji) || emojiOf(r.emoticon);
    const custom = r.type === "custom_emoji" || (!emoji && r.document_id);
    const identifier = custom && (token(r.document_id) || token(r.custom_emoji_id));
    const key = identifier ? "custom:" + identifier : emoji.replace(/\ufe0f/g, "") || "unknown";
    // Some exports only contain totals. Never infer the reaction author
    // from the author of the message they reacted to.
    const seen = new Set();
    for (const actor of recent) {
      const i = author(actor);
      if (i === undefined || seen.has(i) || seen.size >= value) continue;
      seen.add(i);
      totals[i]++;
      const map = ranking[i];
      if (!map.has(key)) {
        const item = { emoji: emoji || "✨", count: 0 };
        if (identifier) item.key = identifier;
        map.set(key, item);
      }
      map.get(key).count++;
    }
  }
  return n;
}
