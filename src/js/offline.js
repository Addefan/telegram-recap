import { $, all, el } from "./dom.js";
import { translate, words, language } from "./locale.js";

export const privatePolicy = "noindex,nofollow,nosnippet";

const publicMetadata = [
  'link[rel="canonical"]',
  'link[rel="alternate"]',
  'meta[property^="og:"]',
  'meta[name^="twitter:"]',
  'meta[name="description"]',
  'script[type="application/ld+json"]',
  "[data-public]",
  ".guide-link",
].join(",");

// Always snapshot the empty application before a chat or a saved report enters the DOM.
export function offlinePage() {
  const copy = document.documentElement.cloneNode(true);
  all(publicMetadata, copy).forEach((node) => node.remove());
  $("title", copy).textContent = "Telegram Recap";
  $('meta[name="robots"]', copy).content = privatePolicy;
  const policy = $('meta[http-equiv="Content-Security-Policy"]', copy);
  policy.content = policy.content
    .replace("frame-src 'self'", "frame-src 'none'")
    .replaceAll(" 'self'", "");
  const icon = $('link[rel="icon"][data-offline]', copy);
  if (icon) {
    icon.href = icon.dataset.offline;
    delete icon.dataset.offline;
  }
  $("#help-open", copy).setAttribute("href", "#instructions");
  const button = el("button", null, "language");
  button.type = "button";
  $(".mast .language", copy).replaceWith(button);
  return copy;
}

export function download(skeleton, stats) {
  // The period picker belongs to the live archive. Even the list of other years is private.
  const safe = JSON.stringify({ ...stats, years: undefined })
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  skeleton.lang = language();
  translate(skeleton);
  translate($("#report-template", skeleton).content);
  $("noscript", skeleton).textContent = words.noScript;
  // Serialize the detached template without retaining the last imported chat.
  const payload = $("#payload", skeleton);
  payload.textContent = safe;
  const page = "<!doctype html>\n" + skeleton.outerHTML;
  payload.textContent = "null";

  const link = el("a");
  link.download = "Telegram Recap " + stats.year + ".html";
  link.href = URL.createObjectURL(new Blob([page], { type: "text/html;charset=utf-8" }));
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
