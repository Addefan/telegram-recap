import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTelegramExport as parse, formatDate, shortMonths } from "../src/js/data/parser.js";
import { readRecapExport } from "../src/js/data/import.js";
import { sampleChat } from "../src/js/data/demo.js";

test("switching languages changes labels and dates without touching real names or counts", () => {
  const source = [
    {
      from_id: "user1",
      from: "Маша",
      date: "2026-03-08T23:59:50",
      media_type: "sticker",
      sticker_id: 1,
    },
    { from_id: "user2", date: "2026-03-09T00:00:10" },
  ];
  const en = parse(source, "all", "en");
  assert.deepEqual(en.names, ["Маша", "Participant 2"]);
  assert.deepEqual(en.unnamed, [false, true]);
  assert.equal(en.topSticker, "Sticker");
  assert.equal(formatDate(en.startDate, true, "en"), "March 8, 2026");
  assert.equal(formatDate(en.startDate, false, "en"), "March 8");
  assert.deepEqual(en.monthLabels, "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "));
  const ru = parse(source);
  assert.deepEqual(ru.names, ["Маша", "Участник 2"]);
  assert.equal(ru.topSticker, "Стикер");
  assert.equal(formatDate(en.startDate, false), "8 марта");
  assert.equal(shortMonths()[2], "мар");
  assert.deepEqual(ru.counts, en.counts);
  assert.equal(ru.medianReply, en.medianReply);
  assert.equal(shortMonths("en")[2], "Mar");
});

test("the demo has localized names and identical activity in both languages", () => {
  const en = parse(sampleChat("en"), "all", "en");
  const ru = parse(sampleChat());
  assert.deepEqual(en.names, ["Anna", "Mike"]);
  assert.deepEqual(ru.names, ["Аня", "Миша"]);
  for (const field of ["counts", "firstStarts", "medians", "ranks", "media"]) {
    assert.deepEqual(en[field], ru[field]);
  }
});

test("parser and import errors are localized when thrown and tagged for display", async () => {
  const read = (text, name, lang = "en") => readRecapExport(new File([text], name), lang);
  const parseEnglish = (source) => parse(source, "all", "en");
  assert.throws(() => parseEnglish({ chats: {} }), { recap: true, message: /full account/ });
  assert.throws(() => parseEnglish({ type: "group" }), { recap: true, message: /Groups/ });
  assert.throws(() => parseEnglish([{ from: "A", date: "2025-01-01" }]), {
    recap: true,
    message: /Only one person/,
  });
  await assert.rejects(read("abc", "bad.zip"), { recap: true, message: /read this ZIP/ });
  await assert.rejects(read("", "empty.json"), { recap: true, message: /empty/ });
  await assert.rejects(read("?", "result.json"), { recap: true, message: /read the JSON/ });
  assert.throws(() => parse({ chats: {} }), { recap: true, message: /аккаунта/ });
  await assert.rejects(read("abc", "bad.zip", "ru"), { recap: true, message: /прочитать ZIP/ });
});
