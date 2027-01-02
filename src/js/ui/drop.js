import { $ } from "../dom.js";
import { words } from "../locale.js";

export function listenForFiles({ isBusy, load, showError }) {
  const overlay = $("#drop");
  let dropTimeout;
  const endDrag = () => {
    overlay.hidden = true;
    clearTimeout(dropTimeout);
  };
  function drag(e) {
    const transfer = e.dataTransfer;
    if (
      !transfer ||
      (transfer.types?.length &&
        !Array.from(transfer.types).includes("Files") &&
        !transfer.files?.length)
    ) {
      return;
    }
    e.preventDefault();
    transfer.dropEffect = isBusy() ? "none" : "copy";
    overlay.hidden = isBusy();
    clearTimeout(dropTimeout);
    dropTimeout = setTimeout(endDrag, 1200);
  }
  window.addEventListener("dragenter", drag, true);
  window.addEventListener("dragover", drag, true);
  window.addEventListener(
    "dragleave",
    (e) => {
      if (
        !e.relatedTarget &&
        (e.target === document || e.target === document.documentElement || !e.clientX || !e.clientY)
      ) {
        endDrag();
      }
    },
    true,
  );
  window.addEventListener("dragend", endDrag, true);
  window.addEventListener(
    "drop",
    (e) => {
      e.preventDefault();
      endDrag();
      if (isBusy()) return;
      const files = e.dataTransfer?.files;
      if (files?.length !== 1) {
        if (files?.length) window.recapGoal?.("archive_error");
        return showError({ recap: true, message: words.oneFile });
      }
      load(files[0]);
    },
    true,
  );
}
