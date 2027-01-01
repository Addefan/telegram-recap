import { date, sum } from "../format.js";
import { isEnglish } from "../locale.js";
import {
  createCanvasTools,
  faceTransform,
  paintFace,
  pink,
  lime,
  cream,
  ink,
  lilac,
  orange,
} from "./canvas.js";
import { phrase, num, plural, messages, days, times, time, period, clock } from "./format.js";

const colors = [pink, lime];

// Empty sections are skipped. No message text is read, even for the closing slide.
export function deck(summary) {
  const pages = ["cover"];
  if (summary.activeDays > 1) pages.push("peak");
  if (summary.medianReply != null) pages.push("reply");
  pages.push(summary.simultaneous ? "sync" : "first");
  if (summary.voices) pages.push("voice");
  else if (summary.photos) pages.push("photo");
  if (summary.stickers) pages.push("sticker");
  pages.push(
    summary.reactionTotal && summary.ranks?.some((rank) => rank.length) ? "reaction" : "split",
  );
  if (summary.longestStreak?.length > 1) pages.push("streak");
  if (summary.hours?.some(sum)) pages.push(summary.nightMessages ? "night" : "hour");
  pages.push("final");
  return pages;
}

const backgrounds = {
  cover: pink,
  peak: lime,
  reply: lilac,
  sync: orange,
  first: orange,
  photo: lime,
  voice: lime,
  sticker: pink,
  split: lilac,
  reaction: lilac,
  streak: cream,
  night: "#b7acff",
  hour: orange,
  final: pink,
};

export function paint(canvas, page, { summary, art, sticker }, faces) {
  const tools = createCanvasTools(canvas, backgrounds[page], summary.names, art);
  const initials = summary.names.map((name) => {
    const chars = Array.from(name);
    return chars.length > 15 ? chars.slice(0, 14).join("") + "…" : name;
  });
  tools.caption(initials.join(" x ") + "   ·   " + summary.year, 180, 36, "name", 666);

  const footer = slides[page](tools, summary, { sticker, faces, page });
  tools.caption(footer ?? period(summary.startDate, summary.endDate), 1207, 30, "label", 699);
  canvas.setAttribute("aria-label", tools.text.join(". "));
}

const slides = {
  cover({ friends, big, caption }, summary) {
    friends(496, 728);
    big(num(summary.total), 933, 232);
    caption(
      messages(summary.total) +
        phrase(" за ", " over ") +
        num(summary.activeDays) +
        " " +
        days(summary.activeDays) +
        phrase(" общения", ""),
      1030,
      40,
    );
  },

  peak({ icon, label, caption, spread, pill }, summary) {
    icon("chat", 407, 0.89);
    label(phrase("Самый разговорчивый день", "Your busiest day"), 619);
    caption(date(summary.peakDay), 770, 121, "title", 705);
    spread(summary.peakCounts, 925);
    pill(
      num(summary.peakTotal) + " " + messages(summary.peakTotal) + phrase(" за день", " that day"),
      1045,
    );
    return date(summary.peakDay, true);
  },

  reply({ icon, label, big, spread }, summary) {
    icon("clock", 449, 0.94);
    label(phrase("Медианное время ответа", "Median reply time"), 674);
    big(time(summary.medianReply), 865, 181);
    spread(summary.medians, 1032, time);
    return phrase("Паузы дольше 6 часов не учитывались", "Gaps over 6 hours don’t count");
  },

  sync({ icon, label, big, caption }, summary) {
    icon("flash");
    label(phrase("С точностью до секунды", "Perfect timing"), 638);
    big(num(summary.simultaneous), 847, 214);
    caption(
      times(summary.simultaneous) + phrase(" вы отправили сообщения", " you both hit send"),
      944,
    );
    caption(phrase("в одну и ту же секунду", "in the same second"), 997);
  },

  first({ icon, label, big, caption, spread }, summary) {
    icon("chat");
    label(phrase("Кто писал первым?", "Who texted first?"), 633);
    big(num(sum(summary.firstStarts)), 829, 192);
    caption(
      plural(sum(summary.firstStarts), ["разговор", "разговора", "разговоров"], "conversation"),
      913,
    );
    spread(summary.firstStarts, 1062);
    return phrase(
      "Новый разговор после 6 часов тишины",
      "Gaps over 6 hours start a new conversation",
    );
  },

  voice({ icon, label, big, caption, spread }, summary) {
    icon("mic");
    label(phrase("Голосовые сообщения", "Voice messages"), 631);
    big(summary.voiceSeconds ? time(summary.voiceSeconds) : num(summary.voices), 827, 171);
    caption(
      summary.voiceSeconds
        ? phrase("в ", "in ") +
            num(summary.knownVoice) +
            " " +
            plural(summary.knownVoice, ["записи", "записях", "записях"], "recording")
        : plural(summary.voices, ["запись", "записи", "записей"], "recording") +
            phrase(" в чате", " in your chat"),
      909,
    );
    spread(summary.media[2], 1052);
    if (summary.longestVoice) {
      return (
        phrase("Самая длинная запись — ", "Longest voice message · ") + time(summary.longestVoice)
      );
    }
  },

  photo({ icon, label, big, spread }, summary) {
    icon("photo");
    label(phrase("Фото в переписке", "Photos you shared"), 638);
    big(num(summary.photos), 861, 219);
    spread(summary.media[0], 1038);
  },

  sticker({ ctx, icon, label, caption, spread, star }, summary, { sticker }) {
    const top = summary.topStickers?.[0];
    const byEmoji = summary.stickerMode === "emoji";
    label(
      !top
        ? phrase("Стикеры", "Stickers")
        : byEmoji
          ? phrase("Самый частый эмодзи на стикерах", "Most common sticker emoji")
          : phrase("Любимый стикер", "Favorite sticker"),
    );
    if (sticker?.naturalWidth && top?.preview) {
      const scale = 363 / Math.max(sticker.naturalWidth, sticker.naturalHeight);
      const w = sticker.naturalWidth * scale;
      const h = sticker.naturalHeight * scale;
      ctx.drawImage(sticker, 400 - w / 2, 565 - h / 2, w, h);
    } else if (top?.label && !["Стикер", "Sticker"].includes(top.label)) {
      caption(top.label, 665, 263, "emoji", 430);
    } else {
      icon("chat", 555, 1.25);
    }
    star(138, 432, 42, cream);
    star(674, 692, 29);
    const count = top?.count || summary.stickers;
    caption(
      num(count) +
        " " +
        (isEnglish() ? "sent" : plural(count, ["отправка", "отправки", "отправок"])),
      890,
      96,
      "title",
    );
    spread(top?.counts || summary.media[1], 1048);
    return phrase("Всего стикеров — ", "Total stickers · ") + num(summary.stickers);
  },

  reaction({ ctx, text, label, caption, pill, box, star }, summary, { faces }) {
    label(phrase("Любимые реакции", "Favorite reactions"));
    for (let i = 0; i < 2; i++) {
      const rank = summary.ranks[i][0];
      const x = 224 + i * 352;
      ctx.save();
      faceTransform(ctx, i);
      box(-144, -157, 300, 335, 58, ink);
      box(-151, -168, 300, 335, 58, colors[i], 7);
      const glyph = rank?.key ? phrase("Свой эмодзи", "Custom emoji") : rank?.emoji;
      if (faces[i]) paintFace(ctx, i, faces[i]);
      else caption(glyph || "—", 17, rank?.key ? 38 : 136, rank?.key ? "title" : "emoji", 246, 0);
      if (faces[i] && rank && !rank.key) text.push(rank.emoji);
      if (rank) caption(num(rank.count) + " " + times(rank.count), 111, 43, "label", 235, 0);
      ctx.restore();
      caption(summary.names[i], 880, 39, "label", 313, x);
    }
    star(621, 385, 29, cream);
    star(121, 381, 16);
    pill(phrase("Всего реакций — ", "Total reactions · ") + num(summary.reactionTotal));
  },

  split({ icon, label, spread, box }, summary) {
    icon("chat");
    label(phrase("Кто писал чаще?", "Who sent more messages?"), 643);
    spread(summary.counts, 821);
    box(77, 998, 646, 63, 32, ink);
    box(84, 1005, 632, 49, 25, lime);
    if (summary.counts[0]) box(84, 1005, (632 * summary.counts[0]) / summary.total, 49, 25, pink);
  },

  streak({ label, big, caption, box }, summary) {
    const streak = summary.longestStreak;
    label(phrase("Самая длинная серия", "Your longest streak"));
    big(num(streak.length) + " " + days(streak.length), 519);
    caption(phrase("подряд вы писали в чат", "in a row"), 618);
    const all = streak.days;
    const sample = all.slice(0, 35);
    const columns = Math.min(7, sample.length);
    const rows = Math.ceil(sample.length / columns);
    sample.forEach((v, i) => {
      const d = new Date(v.date);
      const x = 400 + ((i % columns) - (columns - 1) / 2) * 86.6;
      const y = 844 + (Math.floor(i / columns) - (rows - 1) / 2) * 66;
      box(x - 36, y - 27, 72, 54, 25, colors[(d.getUTCMonth() + 1) % 2]);
      caption(d.getUTCDate(), y + 10, 29, "label", 63, x);
    });
    if (all.length > 35) {
      caption(phrase("Первые 35 дней серии", "First 35 days of your streak"), 1046, 27, "label");
    }
    caption(
      num(streak.total) +
        " " +
        messages(streak.total) +
        phrase(" за это время", " during your streak"),
      1122,
      38,
    );
    return period(all[0].date, all[all.length - 1].date);
  },

  night: peakHour,
  hour: peakHour,

  final({ friends, big, caption, star }, summary) {
    star(102, 313, 28, cream);
    star(686, 675, 19);
    big(num(summary.activeDays) + " " + days(summary.activeDays), 492, 167);
    caption(phrase("на связи", "in touch"), 630, 111, "title", 692);
    friends(914, 618);
    return "Telegram Recap " + summary.year;
  },
};

function peakHour({ icon, label, big, caption, pill }, summary, { page }) {
  const night = page === "night";
  const hours = night ? summary.hours.slice(0, 6) : summary.hours;
  const values = hours.map(sum);
  const h = values.indexOf(Math.max(...values));
  const count = night ? summary.nightMessages : values[h];
  const interval = clock(h) + phrase(" — ", " – ") + clock(h + 1);
  icon(night ? "moon" : "clock");
  label(night ? phrase("После полуночи", "After midnight") : phrase("Час пик", "Peak hour"), 625);
  big(num(count), 826, 203);
  caption(
    messages(count) +
      (night
        ? phrase(" с 00:00 до 06:00", " from midnight to 6 AM")
        : phrase(" за этот час", " in that hour")),
    913,
  );
  pill(interval, 1017);
  return night
    ? phrase("Самый активный час ночи", "Your busiest hour at night")
    : phrase("Самый активный час в чате", "Your busiest hour");
}
