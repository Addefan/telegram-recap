import { clean, token, recapError } from "./fields.js";

const clip = (value, n) => Array.from(value).slice(0, n).join("");
const who = (row) => clean(row.from) || clean(row.author) || clean(row.actor);
const id = (row) =>
  token(row.from_id ?? row.actor_id ?? row.author_id).replace(/^user(?=\d+$)/, "");
const displayName = (name) => clip(name.replace(/^@?[a-z\d_][a-z\d_.-]*\s+(?=[А-Яа-яЁё])/, ""), 48);

const notPersonal = (lang) =>
  recapError(
    lang,
    "Загрузите личный диалог двух человек. Группы и каналы не поддерживаются.",
    "Choose a private chat between two people. Groups and channels aren’t supported.",
  );

// The calendar always uses the wall clock in Telegram's date string.
// Measure elapsed time in milliseconds across changes of UTC offset.
function timeline(row) {
  const raw = clean(row.date);
  const match = raw.match(
    /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?(Z|[+-]\d\d:?\d\d)?)?$/,
  );
  const epoch = token(row.date_unixtime);
  const unix = /^-?\d{1,12}$/.test(epoch) ? Number(epoch) * 1000 : null;
  if (match) {
    const [, day, hour, minute = "00", second = "00", fraction, zone] = match;
    const ms = fraction ? "." + fraction.slice(0, 3).padEnd(3, "0") : "";
    const local = day + "T" + (hour ?? "00") + ":" + minute + ":" + second + ms;
    const wall = Date.parse(local + "Z");
    if (
      !Number.isFinite(wall) ||
      Number(hour) >= 24 ||
      new Date(wall).toISOString().slice(0, 10) !== day
    ) {
      return null;
    }
    const when = unix ?? (zone ? Date.parse(local + zone) : wall);
    if (!Number.isFinite(when)) return null;
    return {
      day,
      hour: hour === undefined ? null : Number(hour),
      wall,
      when,
      timed: unix !== null || hour !== undefined,
    };
  }
  if (raw || unix === null) return null;
  const d = new Date(unix);
  if (d.getUTCFullYear() < 0 || d.getUTCFullYear() > 9999) return null;
  return {
    day: d.toISOString().slice(0, 10),
    hour: d.getUTCHours(),
    wall: d.getTime(),
    when: unix,
    timed: true,
  };
}

function participants(source, lang) {
  const records = [];
  const ids = new Map();
  const aliases = new Map();
  const years = new Set();
  function create(name) {
    if (ids.size >= 2) throw notPersonal(lang);
    return { name, count: 0, latest: -Infinity };
  }
  for (const row of source) {
    if (!row || typeof row !== "object" || (row.type != null && row.type !== "message")) continue;
    const key = id(row);
    const name = who(row);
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
      if (name) {
        aliases.set(name, aliases.has(name) && aliases.get(name) !== person ? null : person);
      }
    }
    time.row = row;
    time.key = key;
    time.name = name;
    records.push(time);
    years.add(time.day.slice(0, 4));
  }
  if (!records.length) {
    throw recapError(
      lang,
      "В файле нет обычных сообщений с датами. Проверьте период экспорта.",
      "No dated messages found. Check the date range of your export.",
    );
  }
  for (const r of records) {
    if (!r.key && !aliases.has(r.name)) {
      const person = create(r.name);
      ids.set(Symbol(), person);
      aliases.set(r.name, person);
    }
    r.person = r.key ? ids.get(r.key) : aliases.get(r.name);
    if (!r.person) {
      throw recapError(
        lang,
        "Не удалось различить авторов. Выберите исходный JSON из Telegram Desktop.",
        "Couldn’t tell the senders apart. Choose the original JSON file from Telegram Desktop.",
      );
    }
    r.person.count++;
  }
  if (ids.size !== 2) {
    throw recapError(
      lang,
      "В файле есть сообщения только одного участника. Выгрузите период, в котором писали оба.",
      "Only one person sent messages. Export a period when both of you wrote.",
    );
  }
  const people = [...ids.values()].sort((a, b) => b.count - a.count);
  const unnamed = people.map((p) => !p.name);
  const names = people.map((p, index) => {
    p.index = index;
    return displayName(p.name) || (lang === "en" ? "Participant " : "Участник ") + (index + 1);
  });
  if (names[0] === names[1]) {
    names.forEach((v, i) => {
      names[i] = v + " " + (i + 1);
    });
  }
  function author(entry) {
    if (!entry || typeof entry !== "object") return undefined;
    const key = id(entry);
    return (key ? ids.get(key) : aliases.get(who(entry)))?.index;
  }
  return { records, names, unnamed, author, years: [...years].sort().reverse() };
}

export function prepareMessages(input, year, lang) {
  const source = input?.result && !input.messages ? input.result : input;
  if (source?.chats || source?.left_chats || source?.personal_information) {
    throw recapError(
      lang,
      "Это экспорт аккаунта. Откройте один диалог в Telegram Desktop и выберите «Экспорт истории чата» в формате JSON.",
      "This is a full account export. Open one chat in Telegram Desktop, choose “Export chat history” and select JSON.",
    );
  }
  if (/group|channel|saved_messages/i.test(clean(source?.type))) throw notPersonal(lang);
  const raw = Array.isArray(source) ? source : source?.messages;
  if (!Array.isArray(raw)) {
    throw recapError(
      lang,
      "Выберите result.json из экспорта одного диалога в Telegram Desktop.",
      "Choose result.json from a single chat exported in Telegram Desktop.",
    );
  }
  const { records, names, unnamed, years, author } = participants(raw, lang);
  const period = year == null || year === "" ? "all" : String(year);
  const selected = period === "all" ? records : records.filter((r) => r.day.slice(0, 4) === period);
  if (!selected.length) {
    throw recapError(
      lang,
      "В выбранном году нет сообщений. Выберите другой период.",
      "No messages found for that year. Choose a different period.",
    );
  }
  selected.sort((a, b) => a.when - b.when);
  return { selected, names, unnamed, years, author, period };
}
