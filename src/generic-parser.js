/* Telegram Desktop exports are processed entirely on this device. */
(function (global) {
  'use strict';
  const HOUR = 3600, DAY = 24 * HOUR, GAP = 6 * HOUR;
  const english = () => globalThis.document?.documentElement?.lang === 'en';
  const issue = (ru, en) => Object.assign(new Error(english() ? en : ru), {recap:true});
  const months = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
  const shortMonths = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
  const monthsEn = 'January February March April May June July August September October November December'.split(' ');
  const abbreviated = () => english() ? monthsEn.map(m => m.slice(0, 3)) : shortMonths.slice();
  const pair = () => [0, 0];
  const sum = ([a, b]) => a + b;
  const clean = value => typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/gu, ' ').trim() : '';
  const token = value => typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : clean(value);
  const clip = (value, n) => Array.from(value).slice(0, n).join('');
  const who = row => clean(row.from) || clean(row.author) || clean(row.actor);
  const id = row => token(row.from_id ?? row.actor_id ?? row.author_id).replace(/^user(?=\d+$)/, '');
  const displayName = name => clip(name.replace(/^@?[a-z\d_][a-z\d_.-]*\s+(?=[А-Яа-яЁё])/, ''), 48);
  function formatDate(d, includeYear = true) {
    const day = d.getUTCDate(), month = d.getUTCMonth(), year = d.getUTCFullYear();
    return english()
      ? monthsEn[month] + ' ' + day + (includeYear ? ', ' + year : '')
      : day + ' ' + months[month] + (includeYear ? ' ' + year : '');
  }
  const notPersonal = () => issue('Загрузите личный диалог двух человек. Группы и каналы не поддерживаются.',
    'Choose a private chat between two people. Groups and channels aren’t supported.');

  // The calendar always uses the wall clock in Telegram's date string.
  // Unix timestamps measure elapsed time across changes of UTC offset.
  function timeline(row) {
    const raw = clean(row.date);
    const match = raw.match(/^(\d{4}-\d\d-\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?$/);
    const epoch = token(row.date_unixtime);
    const unix = /^-?\d{1,12}$/.test(epoch) ? Number(epoch) : null;
    if (match) {
      const [, day, hour, minute, second] = match;
      const clock = (hour || '00') + ':' + (minute || '00') + ':' + (second || '00');
      const wall = Date.parse(day + 'T' + clock + 'Z');
      if (!Number.isFinite(wall) || Number(hour) >= 24 || new Date(wall).toISOString().slice(0, 10) !== day) return null;
      const zoned = /(?:Z|[+-]\d\d:?\d\d)$/.test(raw);
      const when = unix ?? ((zoned ? Date.parse(raw) : wall) / 1000);
      if (!Number.isFinite(when)) return null;
      return {day, hour: hour === undefined ? null : Number(hour), wall, when, timed: unix !== null || hour !== undefined};
    }
    if (raw || unix === null) return null;
    const d = new Date(unix * 1000);
    return {day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), wall: d.getTime(), when: unix, timed: true};
  }

  function participants(source) {
    const records = [], ids = new Map(), aliases = new Map(), years = new Set();
    function create(name) {
      if (ids.size >= 2) throw notPersonal();
      return {name, count: 0, latest: -Infinity};
    }
    for (const row of source) {
      if (!row || typeof row !== 'object' || (row.type != null && row.type !== 'message')) continue;
      const key = id(row), name = who(row);
      if (!key && !name) continue;
      const time = timeline(row);
      if (!time) continue;
      if (key) {
        if (!ids.has(key)) ids.set(key, create(name));
        const person = ids.get(key);
        if (name && time.when >= person.latest) {
          person.latest = time.when;
          person.name = name;
        }
        // Only use a name for rows without IDs if the match is unambiguous.
        if (name) aliases.set(name, aliases.has(name) && aliases.get(name) !== person ? null : person);
      }
      time.row = row;
      time.key = key;
      time.name = name;
      records.push(time);
      years.add(time.day.slice(0, 4));
    }
    if (!records.length) throw issue('В файле нет обычных сообщений с датами. Проверьте период экспорта.',
      'No dated messages found. Check the date range of your export.');
    for (const r of records) {
      if (!r.key && !aliases.has(r.name)) {
        const person = create(r.name);
        ids.set(Symbol(), person);
        aliases.set(r.name, person);
      }
      r.person = r.key ? ids.get(r.key) : aliases.get(r.name);
      if (!r.person) throw issue('Не удалось различить авторов. Выберите исходный JSON из Telegram Desktop.',
        'Couldn’t tell the senders apart. Choose the original JSON file from Telegram Desktop.');
      r.person.count++;
    }
    if (ids.size !== 2) throw issue('В файле есть сообщения только одного участника. Выгрузите период, в котором писали оба.',
      'Only one person sent messages. Export a period when both of you wrote.');
    const people = [...ids.values()].sort((a, b) => b.count - a.count);
    const unnamed = people.map(p => !p.name);
    const names = people.map((p, index) => {
      p.index = index;
      return displayName(p.name) || (english() ? 'Participant ' : 'Участник ') + (index + 1);
    });
    if (names[0] === names[1]) names.forEach((v, i) => {names[i] = v + ' ' + (i + 1)});
    function author(entry) {
      if (!entry || typeof entry !== 'object') return undefined;
      const key = id(entry);
      return (key ? ids.get(key) : aliases.get(who(entry)))?.index;
    }
    return {records, names, unnamed, author, years: [...years].sort().reverse()};
  }

  // Fixed-sized histograms keep the central response times linear in the
  // number of records and preserve the original order of the samples.
  function median(samples) {
    if (!samples.length) return null;
    const bins = new Uint32Array(GAP + 1);
    for (const seconds of samples) bins[seconds]++;
    const half = samples.length / 2;
    let seen = 0, first = null;
    for (let t = 0; t <= GAP; t++) {
      seen += bins[t];
      if (first === null && seen >= half) first = t;
      if (seen > half) return Math.round((first + t) / 2);
    }
    return null;
  }

  function streak(active) {
    let start = 0, longest = 0, best = 0, previous = null;
    for (let i = 0; i < active.length; i++) {
      const n = Date.parse(active[i].date) / (DAY * 1000);
      if (n !== previous + 1) start = i;
      previous = n;
      if (i - start + 1 > longest) { best = start; longest = i - start + 1; }
    }
    const days = active.slice(best, best + longest);
    return {length: days.length, total: days.reduce((n, d) => n + d.total, 0), days};
  }

  // Paths are not sticker identities. Independent files can have different
  // export names. A ZIP reader may pass a key based on the actual file bytes.
  const stickerId = row => token(row.sticker_key) || token(row.sticker_id) || token(row.file_unique_id)
    || token(row.document_id) || token(row.sticker?.file_unique_id);
  function emojiOf(s) {
    const value = clean(s);
    return value.length <= 48 && /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)
      && !/[\p{L}/\\<>]/u.test(value) ? value : '';
  }

  function reactions(row, author, totals, ranking) {
    if (!Array.isArray(row.reactions)) return 0;
    let n = 0;
    for (const r of row.reactions) {
      if (!r || typeof r !== 'object') continue;
      const recent = Array.isArray(r.recent) ? r.recent : [];
      const value = r.count == null ? recent.length : Number(r.count);
      if (!Number.isSafeInteger(value) || value <= 0) continue;
      n += value;
      const emoji = emojiOf(r.emoji) || emojiOf(r.emoticon);
      const custom = r.type === 'custom_emoji' || (!emoji && r.document_id);
      const identifier = custom && (token(r.document_id) || token(r.custom_emoji_id));
      const key = identifier ? 'custom:' + identifier : emoji.replace(/\ufe0f/g, '') || 'unknown';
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
          const item = {emoji: emoji || '✨', count: 0};
          if (identifier) item.key = identifier;
          map.set(key, item);
        }
        map.get(key).count++;
      }
    }
    return n;
  }

  function parseTelegramExport(input, year = 'all') {
    const source = input?.result && !input.messages ? input.result : input;
    if (source?.chats || source?.left_chats || source?.personal_information) {
      throw issue('Это экспорт аккаунта. Откройте один диалог в Telegram Desktop и выберите «Экспорт истории чата» в формате JSON.',
        'This is a full account export. Open one chat in Telegram Desktop, choose “Export chat history” and select JSON.');
    }
    if (/group|channel|saved_messages/i.test(clean(source?.type))) throw notPersonal();
    const raw = Array.isArray(source) ? source : source?.messages;
    if (!Array.isArray(raw)) throw issue('Выберите result.json из экспорта одного диалога в Telegram Desktop.',
      'Choose result.json from a single chat exported in Telegram Desktop.');
    const {records, names, unnamed, years, author} = participants(raw);
    const period = year == null || year === '' ? 'all' : String(year);
    const selected = period === 'all' ? records : records.filter(r => r.day.slice(0, 4) === period);
    if (!selected.length) throw issue('В выбранном году нет сообщений. Выберите другой период.',
      'No messages found for that year. Choose a different period.');
    selected.sort((a, b) => a.when - b.when);
    const startDate = new Date(selected[0].wall), endDate = new Date(selected[selected.length - 1].wall);
    const counts = pair(), firstStarts = pair(), firstByDay = pair(), voiceSecondsBy = pair();
    const media = Array.from({length: 6}, pair), month = Array.from({length: 12}, pair);
    const hours = Array.from({length: 24}, pair), week = Array.from({length: 7}, pair);
    const active = new Map(), replies = [], replySamples = [[], []];
    const ranking = [new Map(), new Map()], reactionCounts = pair(), stickersByKey = new Map();
    const stickerMode = selected.some(r => r.row.media_type === 'sticker' && stickerId(r.row)) ? 'file' : 'emoji';
    const stickerLabel = english() ? 'Sticker' : 'Стикер';
    const voiceDurations = [];
    let longestVoice = 0, nightMessages = 0, audios = 0, previous = null, reactionTotal = 0;
    let simultaneous = 0, prevMatched = false, identifiedStickers = 0;

    for (const current of selected) {
      const {row, day, hour, when, timed, person} = current;
      const i = person.index, type = row.media_type;
      counts[i]++;
      if (!active.has(day)) {
        firstByDay[i]++;
        active.set(day, {date: day, counts: pair(), total: 0});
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
      const gap = previous ? when - previous.when : Infinity;
      if (!previous || gap > GAP) firstStarts[i]++;
      if (gap > 0) prevMatched = false;
      if (previous && timed && previous.timed && i !== previous.person.index && gap <= GAP) {
        replies.push(gap);
        replySamples[i].push(gap);
        if (gap === 0 && !prevMatched) {simultaneous++; prevMatched = true;}
      }
      previous = current;
      if (row.photo || type === 'photo') media[0][i]++;
      if (type === 'sticker') {
        media[1][i]++;
        const label = emojiOf(row.sticker_emoji) || emojiOf(row.emoji);
        const key = stickerMode === 'file' ? stickerId(row) : label;
        if (key) {
          if (!stickersByKey.has(key)) stickersByKey.set(key, {key, label: label || stickerLabel, count: 0, counts: pair()});
          const sticker = stickersByKey.get(key);
          if (label && sticker.label === stickerLabel) sticker.label = label;
          sticker.count++;
          sticker.counts[i]++;
          identifiedStickers++;
        }
      } else if (type === 'voice_message') {
        media[2][i]++;
        const duration = Number(row.duration_seconds);
        if (Number.isFinite(duration) && duration > 0 && duration <= DAY) {
          const seconds = Math.round(duration);
          voiceDurations.push(seconds);
          voiceSecondsBy[i] += seconds;
          longestVoice = Math.max(longestVoice, seconds);
        }
      } else if (type === 'video_file') media[3][i]++;
      else if (type === 'video_message') media[4][i]++;
      else if (type === 'animation') media[5][i]++;
      else if (type === 'audio_file' || type === 'audio') audios++;
      reactionTotal += reactions(row, author, reactionCounts, ranking);
    }
    const daily = [...active.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    const peak = daily.reduce((best, d) => d.total > best.total ? d : best);
    const [photos, stickers, voices, videos, circles, gifs] = media.map(sum);
    const top = (map, size) => [...map.values()].sort((a, b) => b.count - a.count).slice(0, size);
    const ranks = ranking.map(map => top(map, 5));
    const topStickers = top(stickersByKey, 4);
    const medians = replySamples.map(median);
    const byName = values => Object.fromEntries(names.map((name, i) => [name, values[i]]));
    const stats = {
      names, unnamed, total: selected.length, counts, activeDays: daily.length,
      startDate, endDate, firstStarts, firstByDay, months: month, monthLabels: abbreviated(),
      hours, week, days: daily.map(d => d.total), media, nightMessages, simultaneous,
      peakDay: new Date(peak.date + 'T12:00:00Z'),
      peakCounts: peak.counts, peakTotal: peak.total, longestStreak: streak(daily),
      replies, replySamples, medianReply: median(replies), medians, replyByAuthor: byName(medians),
      photos, videos, gifs, circles, audios, voices, voiceSeconds: sum(voiceSecondsBy), voiceSecondsBy, longestVoice, voiceDurations,
      stickers, stickerMode, uniqueStickers: stickersByKey.size, topSticker: topStickers[0]?.label || null,
      topStickers, unrankedStickers: stickers - identifiedStickers,
      reactionTotal, reactionCounts, ranks, topReactions: byName(ranks), years,
      year: period !== 'all' ? period : years.length === 1 ? years[0] : years[years.length - 1] + '–' + years[0]
    };
    return stats;
  }

  global.TelegramRecapParser = {parseTelegramExport, formatDate, get shortMonths() {return abbreviated();}};
})(typeof window === 'undefined' ? globalThis : window);
