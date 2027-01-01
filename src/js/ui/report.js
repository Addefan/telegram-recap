import { $, all, el } from "../dom.js";
import { amount, duration, number, range } from "../format.js";
import { language, translate, words } from "../locale.js";
import { shortMonths } from "../data/parser.js";
import * as stories from "../stories/viewer.js";
import { renderActivity, renderStreak } from "./activity.js";
import { renderAttachments } from "./attachments.js";
import { renderReplies, renderParticipation } from "./comparison.js";

function localizeStats(stats) {
  stats.unnamed?.forEach((missing, i) => {
    if (missing) stats.names[i] = words.participant + " " + (i + 1);
  });
  stats.monthLabels = shortMonths(language());
  for (const sticker of stats.topStickers) {
    if (sticker.label === "Стикер" || sticker.label === "Sticker") sticker.label = words.sticker;
  }
}

function renderCover(root, stats, sample) {
  const q = (key) => $(key, root);
  const put = (key, text) => {
    q(key).textContent = text;
  };
  const art = q("#heroimage");
  art.src = $("#mascots").src;
  put("#brand-label", sample ? "Telegram Recap · " + words.sample : "Telegram Recap " + stats.year);
  put(".eyebrow", range(stats.startDate, stats.endDate));
  put("h1", stats.names.join(" x "));
  if (stats.names.join("").length > 19) q("h1").style.fontSize = "clamp(28px,4vw,47px)";
  if (stats.year.includes("–")) put("#summary", words.summary);
  const count = stories.count(stats);
  put(".action > span", amount(count, words.storyCount));
  all(".launch", root).forEach((btn) => (btn.onclick = () => stories.open(stats, art)));
}

function renderHighlights(root, stats) {
  const values = [
    number(stats.total),
    number(stats.activeDays),
    duration(stats.medianReply),
    number(stats.photos),
  ];
  all(".name", root).forEach((name) => {
    name.textContent = stats.names[Number(name.classList.contains("v"))];
  });
  all(".kpis strong", root).forEach((k, i) => {
    const value = values[i];
    const unit = i === 2 && /^(\d+) (\S+)$/.exec(value);
    if (unit) k.append(unit[1] + " ", el("small", unit[2]));
    else k.textContent = value;
    k.classList.toggle("long", value.length > 6);
  });
}

// Render off screen so a bad import never replaces a working report with a partial one.
export function renderReport(stats, sample) {
  const root = document.importNode($("#report-template").content, true);
  translate(root);
  localizeStats(stats);
  renderCover(root, stats, sample);
  renderHighlights(root, stats);
  renderReplies(root, stats);
  renderParticipation(root, stats);
  renderActivity(root, stats);
  renderStreak(root, stats);
  renderAttachments(root, stats);
  return root;
}

// Restore the chart selection and animation state after changing the report language.
export function captureSelection(report) {
  const selected = ["#speedtabs", "#roletabs", "#graphTabs", "#bars", "#stickers", "#calendar"].map(
    (id) => {
      const index = all(id + " button", report).findIndex(
        (b) => b.getAttribute("aria-pressed") === "true",
      );
      return [id, index];
    },
  );
  const paused = $(".reactions", report).classList.contains("paused");
  return () => {
    for (const [id, i] of selected) if (i >= 0) all(id + " button", report)[i]?.click();
    if ($(".reactions", report).classList.contains("paused") !== paused) {
      $("#rx-toggle", report).click();
    }
    $("#report .language").focus({ preventScroll: true });
  };
}
