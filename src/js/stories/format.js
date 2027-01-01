import { number, plural as pluralForm, duration, range } from "../format.js";
import { isEnglish } from "../locale.js";

export function phrase(ru, en) {
  return isEnglish() ? en : ru;
}

export function pad(value) {
  return String(value).padStart(2, "0");
}

// Canvas captions use regular spaces and compact units to fit a fixed width.
export const num = (value) => number(value, " ");
export const time = (seconds) => duration(seconds, true);
export const period = (from, to) => range(from, to, false);

export function plural(count, forms, word) {
  return pluralForm(count, isEnglish() ? [word, word + "s"] : forms);
}

export const days = (n) => plural(n, ["день", "дня", "дней"], "day");
export const messages = (n) => plural(n, ["сообщение", "сообщения", "сообщений"], "message");
export const times = (n) => plural(n, ["раз", "раза", "раз"], "time");

export function clock(hour) {
  if (!isEnglish()) return pad(hour) + ":00";
  return (hour % 12 || 12) + (hour % 24 < 12 ? " AM" : " PM");
}
