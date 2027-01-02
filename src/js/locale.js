import { $, all } from "./dom.js";

export const language = () => document.documentElement.lang;
export const isEnglish = () => language() === "en";

let languages;
let pages;
export let words;

export function initializeLocale() {
  languages = JSON.parse($("#translations").textContent);
  words = languages[language()];
  const metadata = $("#page-data");
  if (metadata) {
    pages = JSON.parse(metadata.textContent);
    for (const lang of Object.keys(pages)) Object.assign(languages[lang], pages[lang].footer);
    metadata.remove(); // Keep public metadata out of the offline report snapshot.
  }
}

export const homeTitle = () => pages?.[language()].title ?? "Telegram Recap · " + words.heading;

// Only project-owned dictionary entries contain markup. All data from the
// chat is added separately as text, never interpreted as a translation.
export function translate(root) {
  all("[data-i18n]", root).forEach((node) => {
    node.innerHTML = words[node.dataset.i18n];
  });
  all("[data-label]", root).forEach((node) =>
    node.setAttribute("aria-label", words[node.dataset.label]),
  );
  all("[data-title]", root).forEach((node) => {
    node.title = words[node.dataset.title];
  });
  all(".language", root).forEach((control) => {
    control.lang = isEnglish() ? "ru" : "en";
    control.textContent = control.lang.toUpperCase();
    control.title = isEnglish() ? "Русский" : "English";
    control.setAttribute("aria-label", control.title);
    if (control.matches("a")) {
      control.hreflang = control.lang;
      control.setAttribute("href", isEnglish() ? "../" : "en/");
    }
  });
}

function updateMetadata(page) {
  $('link[rel="canonical"]').href = page.url;
  $('script[type="application/ld+json"]').textContent = JSON.stringify(page.schema);
  // The report keeps its private robots policy until the user returns home.
  for (const [name, value] of Object.entries(page.tags)) {
    if (name === "robots") continue;
    const attr = name.startsWith("og:") ? "property" : "name";
    $("meta[" + attr + '="' + name + '"]').content = value;
  }
}

export function changeLanguage(languageSwitch) {
  const next = languageSwitch.lang;
  if (pages && /^https?:$/.test(location.protocol)) {
    const url = new URL(languageSwitch.href);
    if (new URLSearchParams(location.search).get("demo") === "1") url.search = "?demo=1";
    history.replaceState(null, "", url);
  }
  document.documentElement.lang = next;
  words = languages[next];
  if (pages) updateMetadata(pages[next]);
  window.recapGoal?.("language_change");

  translate($("#upload"));
  translate($("#instructions"));
  translate($("#drop"));
  if (pages) translate($("#site-footer"));
}
