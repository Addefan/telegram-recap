import { $, all, el } from "../dom.js";
import { amount, duration, fill, number, sum } from "../format.js";
import { words } from "../locale.js";
import { choose, legend } from "./controls.js";
import { showReactions } from "./rankings.js";

export function renderAttachments(root, stats) {
  const stickers = $(".sticker", root);
  const voice = $(".voice", root);
  const reactions = $(".reactions", root);
  stickers.hidden = !stats.stickers;
  voice.hidden = !stats.voices;
  reactions.hidden = !stats.reactionTotal;
  if (!stats.stickers || !stats.voices) (stats.stickers ? stickers : voice).classList.add("full");
  if (stats.stickers) showStickers(stickers, stats);
  if (stats.voices) showVoice(voice, stats);
  if (stats.reactionTotal) showReactions(reactions, stats);
  all(".media tbody tr", root).forEach((row, i) => {
    all("td", row).forEach((col, j) => {
      col.textContent = number(stats.media[i][j]);
    });
  });
  if (!stats.media.some(sum)) {
    $(".media", root).hidden = true;
    if (!stats.reactionTotal) $("#shared", root).parentElement.hidden = true;
  }
}

function showStickers(stickers, stats) {
  const list = $("#stickers", stickers);
  const details = $("#stickerread", stickers);
  $(".tag", stickers).textContent = amount(stats.stickers, words.stickerCount);
  const emoji = stats.stickerMode === "emoji";
  if (emoji) $("h3", stickers).textContent = words.byEmoji;
  stats.topStickers.forEach((sticker, i) => {
    const button = el("button");
    const tile = el("span", null, "tile");
    const plain = sticker.label === words.sticker;
    const fallback = () => {
      tile.textContent = plain ? words.number + (i + 1) : sticker.label;
      tile.classList.toggle("plain", plain);
    };
    if (sticker.preview) {
      const img = el("img");
      img.alt = sticker.label;
      img.onerror = fallback;
      img.src = sticker.preview;
      tile.append(img);
    } else fallback();
    button.append(tile, el("b", number(sticker.count)));
    button.setAttribute(
      "aria-label",
      sticker.label + " · " + amount(sticker.count, words.useCount),
    );
    button.onclick = () => {
      choose(list, i);
      details.replaceChildren(...legend(stats, sticker.counts));
    };
    list.append(button);
  });
  if (list.firstChild) list.firstChild.click();
  else list.hidden = details.hidden = true;
  $(".note", stickers).textContent = !list.firstChild
    ? words.noStickers
    : emoji
      ? words.emojiNote
      : fill(words.distinct, { count: number(stats.uniqueStickers) });
  if (stats.unrankedStickers && list.firstChild) {
    $(".note", stickers).append(
      " " + fill(words.unlabeled, { count: number(stats.unrankedStickers) }),
    );
  }
}

function showVoice(voice, stats) {
  $("h3", voice).textContent = words.voice;
  $(".voicebig", voice).textContent = stats.knownVoice
    ? duration(stats.voiceSeconds)
    : number(stats.voices);
  $("p", voice).textContent =
    stats.names
      .map((name, i) => name + " — " + amount(stats.media[2][i], words.voiceCount))
      .join(", ") + ".";
  const bars = $("#wave", voice);
  bars.hidden = !stats.knownVoice;
  stats.voiceBars.forEach((v) => {
    const bar = el("i");
    bar.style.height = Math.max(5, (100 * v) / stats.longestVoice) + "%";
    bar.title = duration(v);
    bars.append(bar);
  });
  $(".note", voice).textContent = stats.knownVoice
    ? fill(words.longest, { time: duration(stats.longestVoice) }) +
      (stats.voices > stats.knownVoice
        ? " " + fill(words.known, { count: number(stats.knownVoice), total: number(stats.voices) })
        : "")
    : words.noDuration;
}
