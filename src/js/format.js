import { formatDate } from "./data/parser.js";
import { isEnglish, language, words } from "./locale.js";

export const fill = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (_, key) => values[key]);
export const number = (value, space = "\u00a0") =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, isEnglish() ? "," : space);
export const sum = ([first, second]) => first + second;
export const amount = (value, forms) => number(value) + " " + plural(value, forms);

export function percentage(count, total) {
  if (!total) return "—";
  const value = ((100 * count) / total).toFixed(1).replace(/\.0$/, "");
  return (isEnglish() ? value : value.replace(".", ",")) + "%";
}

export function plural(value, forms) {
  if (isEnglish()) return forms[value === 1 ? 0 : 1];
  const ending = value % 100;
  const digit = value % 10;
  if (ending >= 11 && ending <= 14) return forms[2];
  if (digit === 1) return forms[0];
  return digit >= 2 && digit <= 4 ? forms[1] : forms[2];
}

export function duration(seconds, compact = false) {
  if (seconds == null) return "—";

  const labels = compact
    ? isEnglish()
      ? ["h", "m", "s", "s"]
      : [" ч", " мин", " с", " с"]
    : [words.hours, words.minutes, words.seconds, words.shortSeconds].map((label) => " " + label);
  const [hour, minute, second, shortSecond] = labels;
  if (seconds < 60) return seconds + second;

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const minuteLabel = minutes + minute;
  if (hours) return hours + hour + (minutes ? " " + minuteLabel : "");
  const remainder = seconds % 60;
  return minuteLabel + (remainder ? " " + remainder + shortSecond : "");
}

export function date(value, year = false) {
  return formatDate(new Date(value), year, language());
}

export function range(start, end, year = true) {
  const multipleYears = new Date(start).getUTCFullYear() !== new Date(end).getUTCFullYear();
  const last = date(end, year || multipleYears);
  if (date(start, true) === date(end, true)) return last;
  return date(start, multipleYears) + (isEnglish() ? " – " : " — ") + last;
}
