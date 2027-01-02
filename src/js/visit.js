import { connectGoals } from "./goals.js";

const preference = "telegram-recap:metrica";
const dialog = document.querySelector("#privacy-dialog");
const toggle = document.querySelector("#allow-metrica");
const hint = document.querySelector("#privacy-hint");
let counter;
let disconnectGoals;
let temporaryOptOut = false;

// Capture the public landing URL before a language switch or an import changes it.
function counterSource() {
  const page = new URL(document.querySelector('link[rel="canonical"]').href);
  if (location.origin !== page.origin || window !== window.top) return null;

  const campaign = new URLSearchParams(location.search);
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_id",
    "utm_content",
    "utm_term",
    "_openstat",
    "yclid",
    "ysclid",
    "gclid",
  ]) {
    if (campaign.has(key)) page.searchParams.set(key, campaign.get(key));
  }
  const source = document.referrer && new URL(document.referrer);
  const referrer = source && /^https?:$/.test(source.protocol) ? source.origin + "/" : "";

  return "/metrika.html#" + new URLSearchParams({ url: page.href, referrer });
}

const source = counterSource();

function setEnabled(enabled) {
  toggle.checked = enabled;
  if (!enabled) {
    disconnectGoals?.();
    disconnectGoals = null;
    counter?.remove();
    counter = null;
    return;
  }
  if (counter || !source) return;

  // The opaque frame cannot read the parent document. Removing it also stops its timers.
  counter = document.createElement("iframe");
  counter.hidden = true;
  counter.dataset.public = "";
  counter.sandbox = "allow-scripts";
  counter.referrerPolicy = "no-referrer";
  counter.src = source;
  disconnectGoals = connectGoals(counter);
  document.body.append(counter);
}

function showStorageStatus(saved) {
  hint.querySelector('[data-i18n="rememberChoice"]').hidden = !saved;
  hint.querySelector('[data-i18n="temporaryChoice"]').hidden = saved;
}

function restoreChoice() {
  // Storage may remain readable after a failed write. Its old value cannot undo this opt-out.
  if (temporaryOptOut) return;
  let enabled = toggle.checked;
  try {
    enabled = localStorage.getItem(preference) !== "off";
    showStorageStatus(true);
  } catch {
    showStorageStatus(false);
  }
  setEnabled(enabled);
}

toggle.onchange = () => {
  temporaryOptOut = false;
  setEnabled(toggle.checked);
  try {
    localStorage.setItem(preference, toggle.checked ? "on" : "off");
    showStorageStatus(true);
  } catch {
    temporaryOptOut = !toggle.checked;
    showStorageStatus(false);
  }
};

window.addEventListener("storage", (event) => {
  if (event.key === preference || event.key === null) restoreChoice();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) restoreChoice();
});

document.querySelector("#privacy-open").onclick = () => dialog.showModal();
document.querySelector("#privacy-close").onclick = () => dialog.close();
dialog.onclick = (event) => {
  if (event.target === dialog) dialog.close();
};
document.querySelector(".privacy-action").hidden = false;
restoreChoice();

// The standalone guide has no app bundle and navigates to switch languages.
if (location.pathname.endsWith("/guide/")) {
  window.recapGoal?.("export_guide");
  document.addEventListener("click", (event) => {
    if (event.target.closest("a.language")) window.recapGoal?.("language_change");
  });
}
