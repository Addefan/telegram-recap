import { goalIds } from "./goals.js";

// This module runs only in the sandboxed counter frame.
const visit = new URLSearchParams(location.hash.slice(1));
const url = visit.get("url");

if (window !== window.top && url && new URL(url).origin === location.origin) {
  const id = 116791630;
  const ym = (window.ym = function () {
    (ym.a ??= []).push(arguments);
  });
  ym.l = Date.now();

  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://mc.yandex.ru/metrika/tag.js?id=" + id;
  document.head.append(tag);

  ym(id, "init", {
    ssr: true,
    url,
    referrer: visit.get("referrer"),
    accurateTrackBounce: true,
    webvisor: false,
    clickmap: true,
    trackLinks: true,
    ecommerce: "dataLayer",
  });

  // Give only the public parent a port. Never accept arbitrary window messages as goals.
  const channel = new MessageChannel();
  channel.port1.onmessage = ({ data }) => {
    if (goalIds.has(data)) window.ym(id, "reachGoal", data);
  };
  window.parent.postMessage("recap:ready", location.origin, [channel.port2]);
}
