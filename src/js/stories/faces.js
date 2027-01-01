import * as reactions from "../reactions.js";
import { faceTransform, paintFace } from "./canvas.js";

const size = 256;

// Keep a poster for paused slides, unsupported playback and PNG export.
function capture(source) {
  const still = document.createElement("canvas");
  still.width = size;
  still.height = size;
  const ctx = still.getContext("2d");
  try {
    ctx.drawImage(source, 0, 0, size, size);
    ctx.getImageData(0, 0, 1, 1);
    return still;
  } catch {
    return null;
  }
}

// The report's video may be paused or off screen. Let a separate decoder loop
// the WebM at its native rate, including very short clips.
function loadVideo(frame, source, onReady) {
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("aria-hidden", "true");
  video.onloadeddata = () => onReady(video);
  frame.prepend(video);
  video.src = source.src;
  return video;
}

export function createFaces(frame, redraw) {
  const faces = [];
  const clips = [];
  const videos = [];
  let closed = false;

  function load(person, index) {
    const box = person.querySelector(".reaction .rx-glyph");
    if (!box) return;
    if (box.dataset.emoji) {
      reactions.create(box.dataset.emoji, size).then(
        (clip) => {
          if (closed) return clip.destroy();
          clips[index] = clip;
          faces[index] = clip.canvas;
          redraw();
        },
        () => {
          // Keep the native emoji fallback.
        },
      );
      return;
    }

    const media = box.querySelector("img,video");
    if (!media) return;
    function savePoster(source) {
      if (closed) return;
      const poster = capture(source);
      if (!poster) return;
      faces[index] = poster;
      redraw();
    }
    if (media.tagName === "VIDEO") {
      if (media.readyState >= 2) savePoster(media);
      videos[index] = loadVideo(frame, media, savePoster);
    } else if (media.naturalWidth) {
      savePoster(media);
    } else {
      media.addEventListener("load", () => savePoster(media), { once: true });
    }
  }

  function syncVideos(active, playing) {
    videos.forEach((video) => {
      if (active && playing) {
        if (video.paused) {
          video.play()?.catch(() => {
            // Keep the last decoded frame.
          });
        }
      } else {
        video.pause();
        if (!active && video.currentTime) video.currentTime = 0;
      }
    });
  }

  function animate(canvas, elapsed) {
    const ctx = canvas.getContext("2d");
    function render(source, index) {
      ctx.save();
      faceTransform(ctx, index);
      paintFace(ctx, index, source);
      ctx.restore();
    }

    clips.forEach((clip, index) => {
      if (clip.frame(elapsed)) render(clip.canvas, index);
    });
    videos.forEach((video, index) => {
      if (video.readyState >= 2 && !video.seeking && !video.paused) render(video, index);
    });
  }

  function close() {
    closed = true;
    clips.forEach((clip) => clip.destroy());
    videos.forEach((video) => {
      video.onloadeddata = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    });
  }

  document.querySelectorAll("#report .rx-person").forEach(load);
  return {
    faces,
    animate,
    syncVideos,
    reset() {
      clips.forEach((clip) => clip.frame(0));
    },
    close,
  };
}
