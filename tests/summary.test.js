import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize } from "../src/js/data/summary.js";

test("the saved summary keeps totals and previews without keys, sender IDs or message text", () => {
  const source = {
    messages: [
      {
        from_id: "user900101",
        from: "Anna",
        date: "2026-03-01T10:00:00",
        text: "private message",
        media_type: "sticker",
        sticker_key: "private sticker key",
        reactions: [
          {
            type: "custom_emoji",
            document_id: "private reaction key",
            recent: [{ from_id: "user900102" }],
          },
        ],
      },
      {
        from_id: "user900102",
        from: "Mike",
        date: "2026-03-01T10:01:00",
        media_type: "voice_message",
        duration_seconds: 24,
        file: "private audio.ogg",
      },
      { from: "Anna", from_id: "user900101", date: "2026-03-01T10:06:00" },
    ],
    stickerPreviews: { "private sticker key": "sticker preview" },
    reactionPreviews: { "private reaction key": "reaction preview" },
  };
  const stats = summarize(source, "all", "en");
  assert.deepEqual(stats.replyCounts, [1, 1]);
  assert.deepEqual(stats.speed, [
    [0, 1],
    [1, 1],
    [1, 1],
  ]);
  assert.deepEqual(stats.voiceBars, [24]);
  assert.equal(stats.topStickers[0].preview, "sticker preview");
  assert.equal(stats.ranks[1][0].preview, "reaction preview");
  assert.doesNotMatch(JSON.stringify(stats), /private|user90010/);
  for (const field of [
    "replySamples",
    "replies",
    "replyByAuthor",
    "topReactions",
    "voiceDurations",
    "days",
  ]) {
    assert.ok(!(field in stats), field);
  }
});
