import * as reactions from "../reactions.js";
import { createAudioControls } from "./audio.js";
import { action, createDialog, setDialogLabels } from "./dialog.js";
import { createFaces } from "./faces.js";
import { pad, phrase } from "./format.js";
import { deck, paint } from "./slides.js";

const duration = 9500;

let viewer;
let canvas;
let audio;
let state;
let raf;
let hold;

function get(id) {
  return viewer.querySelector("#" + id);
}

function reduceMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function isReactionSlide() {
  return state.pages[state.index] === "reaction";
}

function syncVideos() {
  const playing = state.playing && !state.point && !document.hidden && !reduceMotion();
  state.media.syncVideos(isReactionSlide(), playing);
}

function draw() {
  paint(canvas, state.pages[state.index], state, state.media.faces);
}

function show(n) {
  state.index = n;
  state.elapsed = 0;
  syncVideos();
  if (isReactionSlide()) state.media.reset();
  state.stamp = performance.now();
  const length = state.pages.length;
  state.meters.forEach((meter, i) => {
    meter.style.transform = "scaleX(" + (i < n ? 1 : 0) + ")";
  });
  get("save").download = "Telegram-Recap-" + state.summary.year + "-" + pad(n + 1) + ".png";
  get("count").textContent = pad(n + 1) + " / " + pad(length);
  get("prev").disabled = n === 0;
  const end = n === length - 1;
  action(
    get("next"),
    end ? "reload" : "forward",
    end ? phrase("Сначала", "Start over") : phrase("Дальше", "Next"),
  );
  draw();
  if (!state.seen.has(n)) {
    state.seen.add(n);
    if (state.seen.size === length) window.recapGoal?.("stories_complete");
  }
  if (!reduceMotion()) {
    canvas.animate?.(
      [
        { opacity: 0.87, transform: "scale(1.015)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 270, easing: "ease-out" },
    );
  }
}

function tick(stamp) {
  if (!state?.playing || !viewer.open) return;
  if (!state.point && !document.hidden) state.elapsed += Math.max(0, stamp - state.stamp);
  state.stamp = stamp;
  state.meters[state.index].style.transform =
    "scaleX(" + Math.min(1, state.elapsed / duration) + ")";
  if (state.elapsed >= duration) {
    if (state.index === state.pages.length - 1) return setPlaying(false);
    show(state.index + 1);
  } else if (isReactionSlide() && !state.point && !document.hidden && !reduceMotion()) {
    state.media.animate(canvas, state.elapsed);
  }
  raf = requestAnimationFrame(tick);
}

function setPlaying(value) {
  cancelAnimationFrame(raf);
  if (value && state.elapsed >= duration) show(0);
  state.stamp = performance.now();
  state.playing = value;
  action(
    get("playbtn"),
    value ? "pause" : "play",
    value ? phrase("Пауза", "Pause") : phrase("Продолжить", "Resume"),
  );
  audio.sync();
  syncVideos();
  if (value) raf = requestAnimationFrame(tick);
}

function toggle() {
  setPlaying(!state.playing);
}

function releasePoint() {
  clearTimeout(hold);
  if (!state) return;
  state.point = null;
  state.stamp = performance.now();
  audio.sync();
  syncVideos();
}

function dispose() {
  cancelAnimationFrame(raf);
  clearTimeout(hold);

  audio.close();
  state.media.close();
  reactions.sync();
  state = null;
  canvas.width = 1;
  canvas.height = 1;
  canvas.removeAttribute("aria-label");
}

export function close() {
  if (!viewer) return;
  if (viewer.open) viewer.close();
  if (state) dispose();
}

function savePng(event) {
  setPlaying(false);
  const link = event.currentTarget;
  // Some clips, including 💋, deliberately disappear mid-loop. Use
  // the resting pose for PNGs, then restore the paused story frame.
  const animated = isReactionSlide() && !reduceMotion();
  if (animated) state.media.animate(canvas, 0);
  link.href = canvas.toDataURL("image/png");
  window.recapGoal?.("png_download");
  if (animated) state.media.animate(canvas, state.elapsed);
  setTimeout(() => {
    link.setAttribute("href", "#");
  }, 1000);
}

function init() {
  viewer = createDialog();
  canvas = get("card");
  audio = createAudioControls(
    viewer,
    () => setPlaying(true),
    () => state?.playing && !document.hidden && !state.point?.long,
  );
  get("playbtn").onclick = toggle;
  get("prev").onclick = () => show(Math.max(0, state.index - 1));
  get("next").onclick = () => {
    if (state.index < state.pages.length - 1) return show(state.index + 1);
    const resume = state.playing || state.elapsed >= duration;
    show(0);
    if (resume) setPlaying(true);
  };
  get("exit").onclick = close;

  get("save").onclick = savePng;
  viewer.onclick = (e) => {
    if (e.target === viewer) close();
  };
  viewer.addEventListener("close", () => {
    if (!viewer.open && state) dispose();
  });
  viewer.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // Let Space activate the focused button, including Next, Close and the music picker.
    if (e.key === " " && e.target.closest("button")) return;
    const keys = {
      ArrowRight: () => get("next").click(),
      ArrowLeft: () => get("prev").click(),
      Home: () => show(0),
      End: () => show(state.pages.length - 1),
      " ": toggle,
      Escape: close,
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      keys[e.key]();
    }
  };
  canvas.onpointerdown = (e) => {
    if (e.isPrimary === false || e.button !== 0 || !state) return;
    canvas.setPointerCapture?.(e.pointerId);
    const point = { x: e.clientX, y: e.clientY, long: false };
    state.point = point;
    syncVideos();
    hold = setTimeout(() => {
      point.long = true;
      audio.sync();
    }, 300);
  };
  canvas.onpointerup = (e) => {
    if (e.isPrimary === false || !state?.point) return;
    const { x, y, long } = state.point;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    const rect = canvas.getBoundingClientRect();
    releasePoint();
    if (dy > 65 && dy > Math.abs(dx)) close();
    else if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      get(dx < 0 ? "next" : "prev").click();
    } else if (!long && Math.abs(dy) < 20) {
      get(x - rect.left < rect.width * 0.36 ? "prev" : "next").click();
    }
  };
  canvas.onpointercancel = releasePoint;
  canvas.oncontextmenu = (e) => e.preventDefault();
  document.addEventListener("visibilitychange", releasePoint);
  window.addEventListener("pagehide", close);
}

function loadAssets(current) {
  const { summary, art } = current;
  const refresh = () => {
    if (current === state) draw();
  };
  if (document.fonts?.load) {
    const fonts = [
      "575 36px Unbounded",
      "520 96px Unbounded",
      "465 92px Unbounded",
      "490 36px Onest",
      "580 36px Onest",
    ];
    Promise.all(fonts.map((f) => document.fonts.load(f, phrase("Я", "A")))).then(refresh, () => {});
  }
  if (art?.decode && !art.naturalWidth) art.decode().then(refresh, () => {});
  const preview = summary.topStickers?.[0]?.preview;
  if (/^data:image\/(?:webp|png|jpe?g);base64,/i.test(preview)) {
    state.sticker = new Image();
    state.sticker.onload = refresh;
    state.sticker.src = preview;
  }
}

export function count(summary) {
  return deck(summary).length;
}

export function open(summary, art) {
  if (!viewer) init();
  if (viewer.open || state) close();

  setDialogLabels(viewer);
  state = { summary, art, pages: deck(summary), seen: new Set() };
  viewer.querySelector(".progress").innerHTML = "<i><u></u></i>".repeat(state.pages.length);
  state.meters = viewer.querySelectorAll(".progress u");
  canvas.width = 1080;
  canvas.height = 1920;

  audio.reset();
  viewer.showModal();
  reactions.sync();
  state.media = createFaces(get("frame"), () => {
    if (isReactionSlide()) draw();
  });
  show(0);
  window.recapGoal?.("stories_open");
  setPlaying(!reduceMotion());
  get("playbtn").focus({ preventScroll: true });

  loadAssets(state);
}
