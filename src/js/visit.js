import { connectGoals } from "./goals.js";

// Only the public site runs the counter. Never pass a chat, a report title or an arbitrary URL.
function countVisit() {
  const page = new URL(document.querySelector('link[rel="canonical"]').href);
  if (location.origin !== page.origin || window !== window.top) return;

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

  // The fragment stays in the browser. The opaque frame cannot read the parent document.
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.dataset.public = "";
  frame.sandbox = "allow-scripts";
  frame.referrerPolicy = "no-referrer";
  frame.src = "/metrika.html#" + new URLSearchParams({ url: page.href, referrer });
  connectGoals(frame);
  document.body.append(frame);
}

countVisit();

// The standalone guide has no app bundle and navigates to switch languages.
if (location.pathname.endsWith("/guide/")) {
  window.recapGoal?.("export_guide");
  document.addEventListener("click", (event) => {
    if (event.target.closest("a.language")) window.recapGoal?.("language_change");
  });
}
