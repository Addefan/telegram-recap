// Only these strings can cross the boundary between the app and the counter.
export const goalIds = new Set([
  "demo_open",
  "export_guide",
  "archive_loaded",
  "archive_error",
  "stories_open",
  "stories_complete",
  "png_download",
  "recap_download",
  "music_added",
  "language_change",
]);

export function connectGoals(frame) {
  let port;
  const pending = [];

  // The demo and instructions can open before the counter frame has loaded.
  window.recapGoal = (id) => {
    if (!goalIds.has(id)) return;
    if (port) port.postMessage(id);
    else if (pending.length < 32) pending.push(id);
  };

  function ready(event) {
    if (event.source !== frame.contentWindow || event.origin !== "null") return;
    if (event.data !== "recap:ready" || !event.ports[0]) return;
    window.removeEventListener("message", ready);
    port = event.ports[0];
    for (const id of pending) port.postMessage(id);
    pending.length = 0;
  }

  window.addEventListener("message", ready);
  return () => {
    window.removeEventListener("message", ready);
    delete window.recapGoal;
    port?.close();
    pending.length = 0;
  };
}
