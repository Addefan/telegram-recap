import { test, describe, before, afterEach, after } from "node:test";
import assert from "node:assert/strict";
import { open, close, count } from "../src/js/stories/viewer.js";

const summary = {
  names: ["A", "B"],
  year: "2026",
  startDate: "2026-01-01",
  endDate: "2026-01-01",
  total: 2,
  activeDays: 1,
  firstStarts: [1, 0],
  reactionTotal: 1,
  ranks: [[{ key: true, count: 1 }], []],
};

// No browser, codec or real export is required in CI. A frame is identified
// by its media time. Exercise the same viewer controls as a user would.

function fakeBrowser() {
  const elements = {};
  const events = {};
  const players = [];
  const frames = [];
  let reduce = false;
  let tick;
  const noop = () => {};
  const ctx = new Proxy(
    {
      measureText: () => ({ width: 100 }),
      drawImage(media) {
        if (players.includes(media)) frames.push(media.currentTime);
      },
    },
    { get: (obj, key) => obj[key] ?? noop },
  );
  const get = (name) =>
    (elements[name] ??= {
      setAttribute(k, v) {
        this[k] = v;
      },
      removeAttribute(k) {
        delete this[k];
      },
      hasAttribute(k) {
        return k in this;
      },
      querySelector: get,
      focus: noop,
      prepend: noop,
      getContext: () => ctx,
      toDataURL: () => String(frames.at(-1)),
    });
  const dialog = Object.assign(get("viewer"), {
    addEventListener: noop,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    querySelectorAll: () => Array.from({ length: 10 }, () => ({ style: {} })),
  });

  Object.assign(get("#music"), {
    paused: true,
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
  });
  const original = {
    tagName: "VIDEO",
    paused: true,
    readyState: 2,
    src: "data:video/webm;base64,AAAA",
  };
  const glyph = { dataset: {}, querySelector: () => original };
  const document = {
    hidden: false,
    body: { append: noop },
    documentElement: { lang: "en" },
    addEventListener(type, fn) {
      events[type] = fn;
    },
    querySelectorAll: () => [{ querySelector: () => glyph }],
    createElement(tag) {
      if (tag === "dialog") return dialog;
      if (tag === "canvas") return get("poster");
      assert.equal(tag, "video");
      const video = {
        setAttribute: noop,
        removeAttribute(k) {
          delete this[k];
        },
        load: noop,
        readyState: 2,
        paused: true,
        currentTime: 0,
        remove() {
          this.removed = true;
        },
        play() {
          this.paused = false;
          return Promise.resolve();
        },
        pause() {
          this.paused = true;
        },
      };
      players.push(video);
      return video;
    },
  };

  globalThis.window = { addEventListener: noop, matchMedia: () => ({ matches: reduce }) };
  globalThis.document = document;
  globalThis.Path2D = class {
    constructor() {
      return new Proxy({}, { get: () => noop });
    }
  };
  globalThis.requestAnimationFrame = (fn) => {
    tick = fn;
  };
  globalThis.cancelAnimationFrame = () => {
    tick = null;
  };

  return (reducedMotion = false, lang = "en") => {
    frames.length = 0;
    players.length = 0;
    reduce = reducedMotion;
    document.hidden = false;
    document.documentElement.lang = lang;
    open(summary, null);
    return {
      dialog,
      document,
      events,
      get,
      original,
      video: players[0],
      frames,
      advance: (ms) => tick?.(performance.now() + ms),
    };
  };
}

describe("story viewer", () => {
  let viewer;
  before(() => {
    viewer = fakeBrowser();
  });

  afterEach(() => close());

  after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.Path2D;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });

  test("custom story video loops independently, pauses, resumes and releases its source", () => {
    const { get, video, original, frames, advance, document, events } = viewer();
    assert.ok(video.loop && video.muted && video.playsInline && video.paused);
    assert.equal(video.src, original.src);
    get("#next").onclick();
    assert.ok(video.paused);
    get("#next").onclick();
    assert.ok(!video.paused && original.paused);
    video.currentTime = 0.1;
    advance(100);
    video.currentTime = 0.2;
    advance(200);
    assert.deepEqual(frames, [0.1, 0.2]);
    get("#card").onpointerdown({ button: 0 });
    assert.ok(video.paused);
    get("#card").onpointercancel();
    assert.ok(!video.paused);
    document.hidden = true;
    events.visibilitychange();
    assert.ok(video.paused);
    document.hidden = false;
    events.visibilitychange();
    assert.ok(!video.paused);
    get("#playbtn").onclick();
    advance(300);
    assert.ok(video.paused);
    assert.equal(frames.length, 2);
    get("#playbtn").onclick();
    video.currentTime = 0.4;
    advance(400);
    const link = get("#save");
    link.onclick({ currentTarget: link });
    assert.ok(video.paused);
    assert.equal(link.href, "0.4");
    get("#playbtn").onclick();
    get("#next").onclick();
    assert.ok(video.paused);
    assert.equal(video.currentTime, 0);
    get("#prev").onclick();
    assert.ok(!video.paused);
    get("#exit").onclick();
    assert.ok(video.paused && video.removed && !video.src && original.paused);
  });

  test("reduced motion keeps the WebM still even when advancing stories", () => {
    const { video, get, advance, frames } = viewer(true);
    get("#next").onclick();
    get("#next").onclick();
    get("#playbtn").onclick();
    advance(100);
    assert.ok(video.paused);
    assert.deepEqual(frames, []);
  });

  test("music picker lists audio extensions and rejects non-audio files", () => {
    const { dialog, get } = viewer();
    const formats = dialog.innerHTML.match(/id="local-music"[^>]+accept="([^"]+)"/)[1].split(",");
    for (const ext of [".flac", ".mp3", ".m4a", ".ogg", ".wav", ".aac", ".opus"]) {
      assert.ok(formats.includes(ext));
    }
    assert.ok(formats.every((ext) => /^\.[a-z0-9]+$/.test(ext)));
    const input = get("#local-music");
    for (const name of ["photo.jpg", "video.mp4", "result.json", "archive.zip"]) {
      input.files = [{ name }];
      input.onchange();
      assert.equal(get("#track").textContent, "Choose an audio file");
      assert.ok(!get("#music").src);
    }
  });

  test("reopening stories in another language refreshes captions and controls", () => {
    const { get, document, dialog } = viewer(false, "ru");
    assert.equal(count(summary), 4);
    assert.equal(dialog["aria-label"], "Сторис переписки");
    assert.match(get("#card")["aria-label"], /сообщения за 1 день общения/);
    assert.equal(get("#next").title, "Дальше");
    document.documentElement.lang = "en";
    open(summary, null);
    assert.equal(dialog["aria-label"], "Recap stories");
    assert.match(get("#card")["aria-label"], /messages over 1 day/);
    assert.equal(get("#next").title, "Next");
    assert.equal(get("#save").download, "Telegram-Recap-2026-01.png");
  });

  test("adding music after the last story restarts playback from the cover", () => {
    const { get, advance } = viewer();
    for (let i = 1; i < count(summary); i++) get("#next").onclick();
    advance(10000);
    assert.equal(get("#playbtn").title, "Resume");
    const input = get("#local-music");
    input.files = [new File(["track"], "voice.mp3", { type: "audio/mpeg" })];
    input.onchange();
    advance(100);
    assert.equal(get("#count").textContent, "01 / 04");
    assert.equal(get("#music").paused, false);
  });

  test("choosing local music resumes playback and closing the viewer releases it", () => {
    const { get } = viewer(true);
    const input = get("#local-music");
    const music = get("#music");
    input.files = [new File(["track"], "voice.mp3", { type: "audio/mpeg" })];
    input.onchange();
    assert.equal(get("#track").textContent, "voice");
    assert.equal(music.volume, 0);
    assert.equal(music.paused, false);
    assert.match(music.src, /^blob:/);
    get("#sound").onclick();
    assert.equal(music.muted, true);
    close();
    assert.equal(music.paused, true);
    assert.equal(music.hasAttribute("src"), false);
    assert.equal(get("#track").textContent, "");
  });
});
