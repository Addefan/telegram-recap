import { prepareMessages } from "./messages.js";
import { numeric } from "./fields.js";
import { stickerId, emojiOf, countReactions } from "./emoji.js";

const HOUR = 3600;
const DAY = 24 * HOUR;
const GAP = 6 * HOUR;
const pair = () => [0, 0];
const sum = ([a, b]) => a + b;

const months =
  "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(" ");
const abbreviatedRu = "янв фев мар апр май июн июл авг сен окт ноя дек".split(" ");
const monthsEn =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const shortMonths = (lang = "ru") =>
  lang === "en" ? monthsEn.map((m) => m.slice(0, 3)) : abbreviatedRu.slice();

export function formatDate(d, includeYear = true, lang = "ru") {
  const day = d.getUTCDate();
  const month = d.getUTCMonth();
  const year = d.getUTCFullYear();
  return lang === "en"
    ? monthsEn[month] + " " + day + (includeYear ? ", " + year : "")
    : day + " " + months[month] + (includeYear ? " " + year : "");
}

// Fixed-sized histograms keep the central response times linear in the
// number of records and preserve the original order of the samples.
function median(samples) {
  if (!samples.length) return null;
  // Telegram normally supplies whole seconds. Fractional gaps need millisecond precision
  // until the final rounding and cannot be used as histogram indices.
  if (!samples.every(Number.isInteger)) {
    const ms = Uint32Array.from(samples, (s) => Math.round(s * 1000)).sort();
    return Math.round((ms[Math.floor((ms.length - 1) / 2)] + ms[Math.floor(ms.length / 2)]) / 2000);
  }
  const bins = new Uint32Array(GAP + 1);
  for (const seconds of samples) bins[seconds]++;
  const half = samples.length / 2;
  let seen = 0;
  let first = null;
  for (let t = 0; t <= GAP; t++) {
    seen += bins[t];
    if (first === null && seen >= half) first = t;
    if (seen > half) return Math.round((first + t) / 2);
  }
  return null;
}

function streak(active) {
  let start = 0;
  let longest = 0;
  let best = 0;
  let previous = null;
  for (let i = 0; i < active.length; i++) {
    const n = Date.parse(active[i].date) / (DAY * 1000);
    if (n !== previous + 1) start = i;
    previous = n;
    if (i - start + 1 > longest) {
      best = start;
      longest = i - start + 1;
    }
  }
  const days = active.slice(best, best + longest);
  return { length: days.length, total: days.reduce((n, d) => n + d.total, 0), days };
}

// Calculate local chat totals without keeping message bodies in the returned report.
export function parseTelegramExport(source, period = "all", lang = "ru") {
  const {
    selected,
    names,
    unnamed,
    years,
    author,
    period: selectedPeriod,
  } = prepareMessages(source, period, lang);
  let firstWall = Infinity;
  let lastWall = -Infinity;
  const counts = pair();
  const firstStarts = pair();
  const firstByDay = pair();
  const voiceSecondsBy = pair();
  const media = Array.from({ length: 6 }, pair);
  const month = Array.from({ length: 12 }, pair);
  const hours = Array.from({ length: 24 }, pair);
  const week = Array.from({ length: 7 }, pair);
  const active = new Map();
  const replies = [];
  const replySamples = [[], []];
  const ranking = [new Map(), new Map()];
  const reactionCounts = pair();
  const stickersByKey = new Map();
  const stickerMode = selected.some((r) => r.row.media_type === "sticker" && stickerId(r.row))
    ? "file"
    : "emoji";
  const stickerLabel = lang === "en" ? "Sticker" : "Стикер";
  const voiceDurations = [];
  let longestVoice = 0;
  let nightMessages = 0;
  let audios = 0;
  let previous = null;
  let reactionTotal = 0;
  let simultaneous = 0;
  let prevMatched = false;
  let identifiedStickers = 0;

  for (const current of selected) {
    const { row, day, hour, when, timed, person } = current;
    firstWall = Math.min(firstWall, current.wall);
    lastWall = Math.max(lastWall, current.wall);
    const i = person.index;
    const type = row.media_type;
    counts[i]++;
    if (!active.has(day)) {
      firstByDay[i]++;
      active.set(day, { date: day, counts: pair(), total: 0 });
    }
    const today = active.get(day);
    today.counts[i]++;
    today.total++;
    month[Number(day.slice(5, 7)) - 1][i]++;
    const weekday = (Math.floor(current.wall / (DAY * 1000)) + 3) % 7;
    week[(weekday + 7) % 7][i]++;
    if (hour !== null) {
      hours[hour][i]++;
      if (hour < 6) nightMessages++;
    }
    const gap = previous ? (when - previous.when) / 1000 : Infinity;
    if (!previous || gap > GAP) firstStarts[i]++;
    if (gap > 0) prevMatched = false;
    if (previous && timed && previous.timed && i !== previous.person.index && gap <= GAP) {
      replies.push(gap);
      replySamples[i].push(gap);
      if (gap === 0 && !prevMatched) {
        simultaneous++;
        prevMatched = true;
      }
    }
    previous = current;
    if (row.photo || type === "photo") media[0][i]++;
    if (type === "sticker") {
      media[1][i]++;
      const label = emojiOf(row.sticker_emoji) || emojiOf(row.emoji);
      const key = stickerMode === "file" ? stickerId(row) : label;
      if (key) {
        if (!stickersByKey.has(key)) {
          stickersByKey.set(key, { key, label: label || stickerLabel, count: 0, counts: pair() });
        }
        const sticker = stickersByKey.get(key);
        if (label && sticker.label === stickerLabel) sticker.label = label;
        sticker.count++;
        sticker.counts[i]++;
        identifiedStickers++;
      }
    } else if (type === "voice_message") {
      media[2][i]++;
      const duration = numeric(row.duration_seconds);
      const seconds = Math.round(duration);
      if (seconds > 0 && duration <= DAY) {
        voiceDurations.push(seconds);
        voiceSecondsBy[i] += seconds;
        longestVoice = Math.max(longestVoice, seconds);
      }
    } else if (type === "video_file") media[3][i]++;
    else if (type === "video_message") media[4][i]++;
    else if (type === "animation") media[5][i]++;
    else if (type === "audio_file" || type === "audio") audios++;
    reactionTotal += countReactions(row, author, reactionCounts, ranking);
  }
  const daily = [...active.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
  const peak = daily.reduce((best, d) => (d.total > best.total ? d : best));
  const [photos, stickers, voices, videos, circles, gifs] = media.map(sum);
  const top = (map, size) => [...map.values()].sort((a, b) => b.count - a.count).slice(0, size);
  const ranks = ranking.map((map) => top(map, 5));
  const topStickers = top(stickersByKey, 4);
  const medians = replySamples.map(median);
  const byName = (values) => Object.fromEntries(names.map((name, i) => [name, values[i]]));
  const stats = {
    names,
    unnamed,
    total: selected.length,
    counts,
    activeDays: daily.length,
    startDate: new Date(firstWall),
    endDate: new Date(lastWall),
    firstStarts,
    firstByDay,
    months: month,
    monthLabels: shortMonths(lang),
    hours,
    week,
    days: daily.map((d) => d.total),
    media,
    nightMessages,
    simultaneous,
    peakDay: new Date(peak.date + "T12:00:00Z"),
    peakCounts: peak.counts,
    peakTotal: peak.total,
    longestStreak: streak(daily),
    replies,
    replySamples,
    medianReply: median(replies),
    medians,
    replyByAuthor: byName(medians),
    photos,
    videos,
    gifs,
    circles,
    audios,
    voices,
    voiceSeconds: sum(voiceSecondsBy),
    voiceSecondsBy,
    longestVoice,
    voiceDurations,
    stickers,
    stickerMode,
    uniqueStickers: stickersByKey.size,
    topSticker: topStickers[0]?.label || null,
    topStickers,
    unrankedStickers: stickers - identifiedStickers,
    reactionTotal,
    reactionCounts,
    ranks,
    topReactions: byName(ranks),
    years,
    year:
      selectedPeriod !== "all"
        ? selectedPeriod
        : years.length === 1
          ? years[0]
          : years[years.length - 1] + "–" + years[0],
  };
  return stats;
}
