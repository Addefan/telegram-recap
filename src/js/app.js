import { $, all } from "./dom.js";
import { readRecapExport } from "./data/import.js";
import { sampleChat } from "./data/demo.js";
import { summarize } from "./data/summary.js";
import { changeLanguage, homeTitle, initializeLocale, language, words } from "./locale.js";
import { download, offlinePage, privatePolicy } from "./offline.js";
import * as reactions from "./reactions.js";
import * as stories from "./stories/viewer.js";
import { listenForFiles } from "./ui/drop.js";
import { renderReport, captureSelection } from "./ui/report.js";

const entrance = $("#upload");
const report = $("#report");
const input = $("#file");
const demo = $("#demo");
const error = $("#uploadError");
const notice = $("#feedback");
const languageSwitch = $(".mast .language");
const help = $("#instructions");
const robots = $('meta[name="robots"]');
const homePolicy = robots.content;

initializeLocale();
reactions.initialize();
const payload = $("#payload");
let saved = payload.textContent;
payload.textContent = "null";
const skeleton = offlinePage();

let busy = false;
let hideNotice;

// Ignore a pending file read if the user has since returned to the home page.
let generation = 0;

function notify(message, persistent = false) {
  clearTimeout(hideNotice);
  notice.textContent = message;
  notice.hidden = !message;
  if (!persistent) {
    hideNotice = setTimeout(() => {
      notice.hidden = true;
    }, 6000);
  }
}

function showError(reason) {
  const message = reason?.recap ? reason.message : words.readError;
  if (entrance.hidden) return notify(message);
  error.textContent = message;
  error.hidden = false;
}

function loading(on) {
  busy = on;
  demo.disabled = input.disabled = on;
  for (const control of all("#year, #download, .launch, .language", report)) {
    control.disabled = on;
  }
  $("#pick span").textContent = on ? words.loading : words.pick;
  $("#pick").setAttribute("aria-busy", String(on));
  if (on) {
    error.hidden = true;
    error.textContent = "";
    if (entrance.hidden) notify(words.loading, true);
  }
}

function cleanURL() {
  if (location.protocol !== "https:" && location.protocol !== "http:") return;
  if (location.search || location.hash) {
    history.replaceState(null, "", new URL("./", location.href).pathname);
  }
}

function reset() {
  generation++;
  loading(false);
  cleanURL();
  stories.close();
  reactions.clear();
  report.replaceChildren();
  report.hidden = true;
  entrance.hidden = false;
  error.hidden = notice.hidden = true;
  input.value = "";
  document.title = homeTitle();
  robots.content = homePolicy;
  window.scrollTo({ top: 0, behavior: "instant" });
  input.focus({ preventScroll: true });
}

async function load(file, sample = false) {
  if (busy || (!file && !sample)) return;
  const request = ++generation;
  if (help.open) help.close();
  stories.close();
  loading(true);
  try {
    await new Promise((resolve) => setTimeout(resolve, 16));
    if (request !== generation) return;
    const source = sample ? sampleChat(language()) : await readRecapExport(file, language());
    if (request !== generation) return;
    await showPeriod(source, sample, "all");
    if (request !== generation) return;
    window.recapGoal?.(sample ? "demo_open" : "archive_loaded");
  } catch (reason) {
    if (request !== generation) return;
    if (!sample) window.recapGoal?.("archive_error");
    showError(reason);
  } finally {
    if (request === generation) loading(false);
  }
}

async function showPeriod(source, sample, period) {
  const request = generation;
  const stats = await summarize(source, period, language());
  if (request !== generation) return;
  display({ stats, source, sample, period });
}

async function switchReport(view) {
  if (busy) return;
  const restore = captureSelection(report);
  changeLanguage(languageSwitch);
  if (view.sample) await showPeriod(sampleChat(language()), true, view.period);
  else display(view);
  restore();
}

function display(view) {
  const { stats, source, sample, period } = view;
  const root = renderReport(stats, sample);
  $("#again", root).onclick = reset;
  $(".language", root).onclick = () => switchReport(view);
  const save = $("#download", root);
  save.hidden = !source;
  save.onclick = () => {
    download(skeleton, stats);
    window.recapGoal?.("recap_download");
    notify(words.saved);
  };

  const year = $("#year", root);
  if (source && stats.years.length > 1) {
    year.hidden = false;
    year.add(new Option(words.all, "all"));
    stats.years.forEach((value) => year.add(new Option(value, value)));
    year.value = period;
    year.onchange = async () => {
      const request = ++generation;
      loading(true);
      try {
        await showPeriod(source, sample, year.value);
        if (request === generation) $("#year", report).focus({ preventScroll: true });
      } catch (reason) {
        if (request !== generation) return;
        year.value = period;
        showError(reason);
      } finally {
        if (request === generation) loading(false);
      }
    };
  }

  if (!sample) cleanURL();
  report.replaceChildren(root);
  reactions.mount($(".reactions", report));
  report.hidden = false;
  entrance.hidden = true;
  notice.hidden = true;
  document.title = "Telegram Recap " + stats.year;
  robots.content = privatePolicy;
  window.scrollTo({ top: 0, behavior: "instant" });
}

listenForFiles({ isBusy: () => busy, load, showError });

input.addEventListener("change", () => {
  const file = input.files?.[0];
  input.value = "";
  load(file);
});
demo.onclick = () => load(null, true);

const plainClick = (e) => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
languageSwitch.onclick = (e) => {
  if (!plainClick(e)) return;
  e.preventDefault();
  if (busy) return;
  changeLanguage(languageSwitch);
  document.title = homeTitle();
  error.hidden = notice.hidden = true;
};

document.addEventListener("click", (e) => {
  if (!plainClick(e) || !e.target.closest("a.brand")) return;
  e.preventDefault();
  reset();
});

function openGuide() {
  help.showModal();
  window.recapGoal?.("export_guide");
}

$("#help-open").onclick = (e) => {
  if (!plainClick(e)) return;
  e.preventDefault();
  openGuide();
};
$("#help-close").onclick = () => help.close();
help.onclose = cleanURL;
help.onclick = (e) => {
  if (e.target === help) help.close();
};

if (saved !== "null") {
  try {
    display({ stats: JSON.parse(saved), sample: false, period: "all" });
  } catch (reason) {
    showError(reason);
  }
  saved = null;
} else {
  const params = new URLSearchParams(location.search);
  if (params.get("guide") === "1") openGuide();
  else if (params.get("demo") === "1") load(null, true);
}
