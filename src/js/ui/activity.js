import { $, el } from "../dom.js";
import { amount, date, fill, number, range, sum } from "../format.js";
import { isEnglish, words } from "../locale.js";
import { choose, legend, tabs } from "./controls.js";

function hourlyLabels() {
  const labels = [];
  const titles = [];
  for (let hour = 0; hour < 24; hour++) {
    const clock = isEnglish() ? hour % 12 || 12 : String(hour).padStart(2, "0");
    const suffix = isEnglish() ? (hour < 12 ? " AM" : " PM") : "";
    titles.push(clock + ":00–" + clock + ":59" + suffix);
    const tick = isEnglish() ? clock + (hour < 12 ? "a" : "p") : clock;
    labels.push(hour % 3 === 0 ? tick : "");
  }
  return { labels, titles };
}

function activityGroups(stats) {
  const groups = [
    {
      pairs: stats.months,
      labels: stats.monthLabels,
      titles: words.months,
      note: fill(words.peakNote, {
        date: date(stats.peakDay, true),
        count: amount(stats.peakTotal, words.messageCount),
      }),
    },
    { pairs: stats.week, labels: words.shortWeek, titles: words.weekdays, note: words.weekNote },
  ];
  if (stats.hours.some(sum)) {
    groups.push({ pairs: stats.hours, ...hourlyLabels(), note: words.hourNote });
  }
  return groups;
}

function barSegment(value, total) {
  const part = el("i");
  part.style.height = (total ? (value * 100) / total : 0) + "%";
  return part;
}

export function renderActivity(root, stats) {
  const bars = $("#bars", root);
  const read = $("#barread", root);
  const info = $("#barinfo", root);
  $(".legend", root).replaceChildren(...legend(stats, stats.counts));
  const groups = activityGroups(stats);

  tabs($("#graphTabs", root), words.graphTabs.slice(0, groups.length), 0, (index) => {
    const { pairs, labels, titles, note } = groups[index];
    const totals = pairs.map(sum);
    const max = Math.max(...totals);
    bars.replaceChildren();
    pairs.forEach((pair, i) => {
      const count = totals[i];
      const bar = el("button");
      const strip = el("span");
      bar.title = titles[i] + " · " + amount(count, words.messageCount);
      bar.setAttribute("aria-label", bar.title);

      const fraction = count ? Math.max(count / max, 0.015) : 0;
      strip.style.height = "calc((100% - 60px) * " + fraction + ")";
      strip.append(barSegment(pair[1], count), barSegment(pair[0], count), el("b", number(count)));
      bar.append(strip, el("em", labels[i]));
      bar.onclick = () => {
        choose(bars, i);
        read.replaceChildren(el("b", titles[i] + " · " + number(count)), ...legend(stats, pair));
      };
      bars.append(bar);
    });
    bars.children[totals.indexOf(max)].click();
    info.textContent = note;
  });
}

export function renderStreak(root, stats) {
  const { shortWeek: week, messageCount: msg } = words;
  const streak = stats.longestStreak;
  const list = streak.days;
  const first = list[0];
  const last = list[list.length - 1];
  const title = $(".streak h3", root);
  const description = $(".streak p", root);
  const cal = $("#calendar", root);
  const caption = $("#dayread", root);
  if (streak.length < 2) {
    title.textContent = words.peakDay;
    description.textContent = date(stats.peakDay, true) + " · " + amount(stats.peakTotal, msg);
    caption.append(...legend(stats, stats.peakCounts));
    cal.hidden = true;
    return;
  }
  title.textContent = fill(words.streak, { count: amount(streak.length, words.dayCount) });
  description.textContent = range(first.date, last.date, false) + " · " + amount(streak.total, msg);
  week.forEach((label) => cal.append(el("span", label)));
  const offset = (new Date(first.date).getUTCDay() + 6) % 7;
  const maximum = list.reduce((max, d) => Math.max(max, d.total), 0);
  function selectDay(button, d) {
    cal.querySelector("[aria-pressed=true]")?.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    caption.replaceChildren(
      el("b", date(d.date) + " · " + number(d.total)),
      ...legend(stats, d.counts),
    );
  }
  list.forEach((d, i) => {
    const day = new Date(d.date);
    const button = el("button", day.getUTCDate());
    if (!i) button.style.gridColumnStart = String(1 + offset);
    const heat = 9 + 91 * Math.sqrt(d.total / maximum);
    button.style.setProperty("--value", heat + "%");
    if (heat > 51) button.setAttribute("data-bold", "");
    button.setAttribute("aria-pressed", "false");
    button.title = date(d.date, true) + " · " + amount(d.total, msg);
    button.setAttribute("aria-label", button.title);
    button.onclick = () => selectDay(button, d);
    cal.append(button);
    if (!i) selectDay(button, d);
  });
}
