import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTelegramExport as parse, formatDate } from "../src/js/data/parser.js";

const m = (from, date, data = {}) => ({ type: "message", from, date, ...data });
const entry = (who, time, data) => m(who, "2026-03-04T" + time, data);
const dialog = (...messages) => ({ messages, type: "personal_chat" });
const sameSecond = dialog(entry("A", "21:00:00"), entry("B", "21:00:00"));
const total = (pairs) => pairs.reduce((n, [a, b]) => n + a + b, 0);
test("invalid exports and groups", () => {
  for (const data of [null, {}, { messages: "foo" }, { messages: {} }]) {
    assert.throws(() => parse(data), /result.json/);
  }
  assert.throws(() => parse({ chats: { list: [] } }), /аккаунта/);
  for (const type of ["private_group", "public_supergroup", "channel", "saved_messages"]) {
    assert.throws(() => parse({ ...sameSecond, type }), /Группы/);
  }
  assert.throws(
    () => parse(dialog(entry("A", "21:00:00"), entry("B", "21:00:02"), entry("C", "21:00:03"))),
    /двух человек/,
  );
  assert.throws(
    () => parse(dialog(entry("A", "21:00:00"), entry("A", "21:00:02"))),
    /одного участника/,
  );
  assert.throws(
    () => parse(dialog({ type: "service" }, m("A", "2026-02-29"), m("B", "2025-02-30"))),
    /нет обычных/,
  );
  assert.throws(() => parse(sameSecond, "1900"), /выбранном году/);
});

test("same-second switches and empty samples", () => {
  const d = parse(sameSecond);
  assert.equal(d.simultaneous, 1);
  assert.equal(d.medianReply, 0);
  assert.deepEqual(d.replySamples, [[], [0]]);
  assert.deepEqual(d.medians, [null, 0]);
  assert.deepEqual(d.replyByAuthor, { A: null, B: 0 });
  assert.equal(parse(dialog(m("A", "2026-05-01"), m("B", "2026-05-02"))).medianReply, null);
  const tie = parse(dialog(...sameSecond.messages, entry("A", "21:00:00")));
  assert.equal(tie.simultaneous, 1);
  assert.equal(tie.replies.length, 2);
});

test("sender IDs survive renames and duplicate names", () => {
  const d = parse(
    dialog(
      entry("Old", "01:00:00", { from_id: "user1" }),
      entry("Now", "01:00:02", { from_id: 1 }),
      entry("Now", "01:00:07", { from_id: "user2" }),
    ),
  );
  assert.equal(new Set(d.names).size, 2);
  assert.deepEqual(d.counts, [2, 1]);
  assert.deepEqual(d.medians, [null, 5]);
  assert.deepEqual(
    parse(
      dialog(
        entry("A", "00:00:00"),
        entry("A", "00:00:01", { from_id: "user1" }),
        entry("B", "00:00:02"),
      ),
    ).counts,
    [2, 1],
  );
  const strange = parse(dialog(entry("__proto__", "00:00:00"), entry("constructor", "00:00:01")));
  assert.equal(strange.replyByAuthor["constructor"], 1);
  assert.equal(strange.replyByAuthor["__proto__"], null);
});

test("stable author order across years, including one-sided years", () => {
  const source = dialog(
    m("A", "2025-01-03T08:01:00"),
    m("B", "2024-01-03T23:59:59"),
    m("A", "2025-01-03T08:00:00"),
    m("A", "2026-01-03T02:08:15"),
    m("B", "2026-01-03T02:08:35"),
    { type: "service", date: "2020-01-01", from: "C" },
  );
  const all = parse(source);
  assert.equal(all.year, "2024–2026");
  assert.deepEqual(all.years, ["2026", "2025", "2024"]);
  assert.deepEqual(all.months[0], [3, 2]);
  assert.equal(all.monthLabels.length, 12);
  assert.equal(all.monthLabels[0], "янв");
  assert.equal(all.monthLabels[11], "дек");
  const short = parse(source, 2024);
  assert.deepEqual(short.names, all.names);
  assert.deepEqual(short.years, all.years);
  assert.deepEqual(short.counts, [0, 1]);
  assert.equal(short.year, "2024");
  assert.equal(parse(source, "2026").medianReply, 20);
  assert.equal(parse(source, "all").total, 5);
});

test("UTC wall-clock for display and Unix time for durations", () => {
  const d = parse(
    dialog(
      m("A", "2025-12-31T23:59:55", { date_unixtime: "1770000000" }),
      m("B", "2026-01-01T01:00:05", { date_unixtime: "1770000010" }),
    ),
  );
  assert.equal(d.medianReply, 10);
  assert.equal(formatDate(d.startDate), "31 декабря 2025");
  assert.equal(formatDate(d.endDate), "1 января 2026");
  assert.equal(d.nightMessages, 1);
  assert.deepEqual(d.hours[23], [1, 0]);
  assert.deepEqual(d.week[2], [1, 0]);
  assert.deepEqual(d.week[3], [0, 1]);
  assert.deepEqual(d.firstByDay, [1, 1]);
  assert.deepEqual(d.firstStarts, [1, 0]);
  assert.equal(d.longestStreak.length, 2);
  const fallback = parse(
    dialog(m("A", undefined, { date_unixtime: "0" }), m("B", undefined, { date_unixtime: "3" })),
  );
  assert.equal(fallback.medianReply, 3);
  assert.equal(fallback.year, "1970");
});

test("fractional timestamps keep real gaps, including the six-hour cutoff", () => {
  for (const zone of ["", "Z", "+03:00"]) {
    const data = parse(
      dialog(
        entry("A", "00:00:00.500" + zone),
        entry("B", "00:00:11.000" + zone),
        entry("A", "00:00:11.250" + zone),
        entry("B", "06:00:11.251" + zone),
      ),
    );
    assert.deepEqual(data.replies, [10.5, 0.25]);
    assert.equal(data.simultaneous, 0);
    assert.equal(data.medianReply, 5);
    assert.deepEqual(data.medians, [0, 11]);
    assert.deepEqual(data.firstStarts, [1, 1]);
  }
});

test("a clock change can reverse calendar dates but not the displayed date range", () => {
  const stats = parse(dialog(m("A", "2026-01-01T00:15:00+02:00"), m("B", "2025-12-31T23:30:00Z")));
  assert.equal(formatDate(stats.startDate), "31 декабря 2025");
  assert.equal(formatDate(stats.endDate), "1 января 2026");
  assert.deepEqual(stats.replySamples, [[], [4500]]);
  assert.deepEqual(stats.firstStarts, [1, 0]);
});

test("Unix values outside the four-digit calendar do not break a valid chat", () => {
  const stats = parse(
    dialog(
      ...sameSecond.messages,
      m("C", undefined, { date_unixtime: "999999999999" }),
      m("A", undefined, { date_unixtime: "-999999999999" }),
    ),
  );
  assert.equal(stats.total, 2);
  assert.deepEqual(stats.years, ["2026"]);
});

test("bursts use the last message, exactly six hours is still a reply", () => {
  const s = parse(
    dialog(
      entry("A", "00:00:00"),
      entry("A", "00:00:03"),
      entry("B", "00:00:08"),
      entry("A", "06:00:08"),
      entry("B", "12:00:09"),
      entry("A", "12:00:20"),
    ),
  );
  assert.deepEqual(s.replies, [5, 21600, 11]);
  assert.equal(s.medianReply, 11);
  assert.deepEqual(s.firstStarts, [1, 1]);
  assert.equal(s.medians[0], 10806);
  assert.equal(s.medians[1], 5);
  assert.equal(parse(dialog(entry("A", "00:00:00"), entry("B", "06:00:01"))).medianReply, null);
});

test("malformed optional numbers cannot discard the chat or create zero-height voice bars", () => {
  const data = parse(
    dialog(
      entry("A", "09:00:00", {
        media_type: "voice_message",
        duration_seconds: { toString: null },
        reactions: [{ count: { toString: null } }, { count: true }, { count: "2" }],
      }),
      entry("B", "09:01:00", { media_type: "voice_message", duration_seconds: 0.1 }),
    ),
  );
  assert.equal(data.reactionTotal, 2);
  assert.equal(data.voices, 2);
  assert.deepEqual(data.voiceDurations, []);
});

test("only voice recordings contribute voice duration", () => {
  const source = dialog(
    ...[
      "voice_message",
      "video_message",
      "video_file",
      "voice_message",
      "audio_file",
      "animation",
      "sticker",
      "photo",
      "voice_message",
    ].map((type, i) =>
      entry(i % 2 ? "B" : "A", "00:00:0" + i, {
        media_type: type,
        duration_seconds: i === 8 ? -1 : i + 1,
      }),
    ),
  );
  const d = parse(source);
  assert.deepEqual(d.media, [
    [0, 1],
    [1, 0],
    [2, 1],
    [1, 0],
    [0, 1],
    [0, 1],
  ]);
  assert.deepEqual(d.voiceDurations, [1, 4]);
  assert.deepEqual(d.voiceSecondsBy, [1, 4]);
  assert.equal(d.voiceSeconds, 5);
  assert.equal(d.longestVoice, 4);
  assert.equal(d.voices, 3);
  assert.equal(d.audios, 1);
});

test("reactions are credited to the reacting account, missing authors remain unattributed", () => {
  const d = parse(
    dialog(
      entry("A", "00:00:00", {
        from_id: "user10",
        reactions: [
          {
            type: "emoji",
            emoji: "🔥",
            count: 2,
            recent: [{ from: "changed", from_id: "user20" }],
          },
          { type: "custom_emoji", document_id: "first", count: 1, recent: [{ from_id: "user20" }] },
          {
            type: "custom_emoji",
            document_id: "second",
            count: 1,
            recent: [{ from_id: "user20" }],
          },
        ],
      }),
      entry("B", "00:00:01", {
        from_id: "user20",
        reactions: [
          { emoji: "🤝", recent: [{ from: "A" }] },
          { emoji: "🔥", recent: [{ from_id: "user20" }] },
        ],
      }),
    ),
  );
  assert.equal(d.reactionTotal, 6);
  assert.deepEqual(d.reactionCounts, [1, 4]);
  assert.deepEqual(d.ranks[0], [{ emoji: "🤝", count: 1 }]);
  assert.equal(d.ranks[1].length, 3);
  assert.equal(d.ranks[1][0].count, 2);
  assert.deepEqual(
    d.ranks[1].slice(1).map((it) => it.key),
    ["first", "second"],
  );
});

test("plain JSON: rank sticker emoji only", () => {
  const d = parse(
    dialog(
      entry("A", "00:00:00", {
        media_type: "sticker",
        sticker_emoji: "🐥",
        file: "private-a.webp",
      }),
      entry("B", "00:00:01", {
        media_type: "sticker",
        sticker_emoji: "🐥",
        file: "private-b.webp",
      }),
      entry("A", "00:00:02", { media_type: "sticker", file: "private-c.webp" }),
    ),
  );
  assert.equal(d.stickerMode, "emoji");
  assert.equal(d.topStickers[0].label, "🐥");
  assert.equal(d.topStickers[0].count, 2);
  assert.deepEqual(d.topStickers[0].counts, [1, 1]);
  assert.equal(d.unrankedStickers, 1);
  assert.equal(d.stickers, 3);
  assert.ok(!JSON.stringify(d).includes("private-"));
});

test("archive and reliable IDs: preserve distinct files with the same emoji", () => {
  const mk = (name, time, key) =>
    entry(name, time, { media_type: "sticker", sticker_emoji: "😅", sticker_key: key });
  const source = dialog(
    mk("A", "00:00:00", "h1"),
    mk("A", "00:00:01", "h2"),
    mk("B", "00:00:02", "h1"),
    mk("B", "00:00:03"),
  );
  const d = parse(source);
  assert.equal(d.stickerMode, "file");
  assert.equal(d.uniqueStickers, 2);
  assert.equal(d.unrankedStickers, 1);
  assert.equal(d.topStickers[0].key, "h1");
  assert.deepEqual(d.topStickers[0].counts, [1, 1]);
  source.messages.forEach((r) => {
    r.sticker_id = r.sticker_key;
    delete r.sticker_key;
  });
  assert.equal(parse(source).stickerMode, "file");
});

test("the recap never copies message bodies into the summary", () => {
  const d = parse(
    dialog(
      entry("A", "00:00:00", { text: ["Do ", { type: "bold", text: "not copy" }] }),
      entry("B", "00:00:01", { text: "Secret message" }),
    ),
  );
  assert.doesNotMatch(JSON.stringify(d), /not copy|Secret message/);
  assert(!("peakQuestion" in d));
});

test("long streaks, leap dates and tables", () => {
  const messages = Array.from({ length: 4000 }, (_, i) =>
    m(i % 2 ? "A" : "B", new Date(Date.UTC(2018, 0, 1 + i, 6)).toISOString()),
  );
  const d = parse(messages);
  assert.equal(d.activeDays, 4000);
  assert.equal(d.longestStreak.length, 4000);
  assert.equal(d.longestStreak.total, 4000);
  for (const series of [d.hours, d.months, d.week]) assert.equal(total(series), 4000);
  assert.equal(d.medianReply, null);
});
