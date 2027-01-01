import { $, all, el } from "../dom.js";
import { amount, number, sum } from "../format.js";
import { words } from "../locale.js";
import * as reactionPlayer from "../reactions.js";

function reactionGlyph(item, position) {
  const glyph = el("span", null, "rx-glyph");
  const placeholder = () => glyph.replaceChildren(el("span", words.custom + position, "custom"));
  if (item.preview) {
    const isVideo = item.preview.startsWith("data:video/");
    const media = el(isVideo ? "video" : "img");
    if (isVideo) {
      media.autoplay = media.playsInline = media.muted = media.loop = true;
      media.setAttribute("muted", "");
    } else media.alt = words.reaction + " " + position;
    media.onerror = placeholder;
    media.src = item.preview;
    glyph.append(media);
  } else if (item.key) placeholder();
  else {
    glyph.textContent = item.emoji;
    if (reactionPlayer.has(item.emoji)) {
      glyph.dataset.emoji = item.emoji;
      glyph.setAttribute("role", "img");
      glyph.setAttribute("aria-label", item.emoji);
    }
  }
  return glyph;
}

export function showReactions(panel, stats) {
  const list = $(".rx-ranks", panel);
  const missing = stats.reactionTotal - sum(stats.reactionCounts);
  $(".note", panel).textContent =
    amount(stats.reactionTotal, words.reactionCount) +
    (missing ? " · " + words.unknown + " — " + number(missing) : "");
  if (stats.reactionTotal === missing) {
    list.hidden = true;
    return;
  }
  stats.ranks.forEach((rank, i) => {
    const person = el("section", null, "rx-person");
    const items = el("ul", null, "rx-list");
    person.append(
      el("h4", stats.names[i] + " · " + number(stats.reactionCounts[i]), "name " + (i ? "v" : "l")),
    );
    if (!rank.length) person.append(el("p", words.none, "note"));
    else person.append(items);
    list.append(person);
    rank.forEach((item, j) => {
      const li = el("li", null, "reaction");
      const glyph = reactionGlyph(item, j + 1);
      li.append(glyph, el("span", number(item.count), "rx-count"));
      items.append(li);
    });
  });
  if (stats.ranks.some((rank) => rank.some((v) => v.key && !v.preview))) {
    $(".note", panel).append(". " + words.zipNote);
  }
  bindPlayback(panel);
}

function bindPlayback(panel) {
  const toggle = $("#rx-toggle", panel);
  toggle.hidden = !$(".rx-glyph[data-emoji],video", panel);
  function pause(value) {
    panel.classList.toggle("paused", value);
    if (panel.isConnected) reactionPlayer.sync();
    toggle.setAttribute("aria-label", value ? words.resume : words.pause);
    toggle.innerHTML = '<svg class="ic"><use href="#' + (value ? "play" : "pause") + '"/></svg>';
    all("video", panel).forEach((video) => {
      video.autoplay = !value;
      if (value) video.pause();
      else if (video.isConnected) video.play()?.catch(() => {});
    });
  }
  toggle.onclick = () => pause(!panel.classList.contains("paused"));
  pause(!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}
