import { $, all } from "../dom.js";
import { amount, duration, fill, number, percentage, plural, sum } from "../format.js";
import { words } from "../locale.js";
import { tabs } from "./controls.js";

export function renderReplies(root, stats) {
  const q = (key) => $(key, root);
  const total = sum(stats.replyCounts);
  q(".compare .tag").textContent = amount(total, words.replyCount);
  all(".pair>div", root).forEach((box, i) => {
    $("b", box).textContent = duration(stats.medians[i]);
    $("p", box).textContent = amount(stats.replyCounts[i], words.replyCount);
  });
  if (total) {
    const pctValue = q("#pct");
    const text = q("#pcopy");
    const tracks = all(".rate>div", root);
    tabs(q("#speedtabs"), words.speedTabs, 2, (i) => {
      const values = stats.speed[i];
      pctValue.textContent = percentage(sum(values), total);
      text.textContent = words.speedLabels[i];
      tracks.forEach((row, j) => {
        const base = stats.replyCounts[j];
        $("i", row).style.width = (base ? (values[j] * 100) / base : 0) + "%";
        $("b", row).textContent = percentage(values[j], base);
        $("b", row).title = fill(words.outOf, { count: number(values[j]), total: number(base) });
      });
    });
  } else {
    q(".speed").hidden = q(".rate").hidden = true;
    q(".compare .note").textContent = words.noReplies;
  }
}

export function renderParticipation(root, stats) {
  const title = $("#roleTitle", root);
  const first = $("#nL", root);
  const second = $("#nV", root);
  const donut = $(".donut", root);
  const total = $("#dnum", root);
  const unit = $("#dwhat", root);
  const info = $("#roleinfo", root);
  const pairs = [stats.firstStarts, stats.firstByDay, stats.counts];
  const units = [words.conversationCount, words.dayCount, words.messageCount];
  const notes = [
    words.startNote,
    words.dayNote,
    stats.names
      .map((name, index) => name + " — " + percentage(stats.counts[index], stats.total))
      .join(", ") + ".",
  ];

  tabs($("#roletabs", root), words.roleTabs, 2, (index) => {
    title.textContent = words.roleTitles[index];
    const pair = pairs[index];
    const count = sum(pair);
    first.textContent = number(pair[0]);
    second.textContent = number(pair[1]);
    donut.style.setProperty("--part", (100 * pair[0]) / count + "%");
    total.textContent = number(count);
    total.classList.toggle("long", count >= 10000);
    unit.textContent = plural(count, units[index]);
    info.textContent = notes[index];
  });
}
