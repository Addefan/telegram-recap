import { buttonLabel, musicFormats } from "./dialog.js";
import { phrase } from "./format.js";

export function createAudioControls(viewer, resume, shouldPlay) {
  const player = viewer.querySelector("#music");
  const sound = viewer.querySelector("#sound");
  const track = viewer.querySelector("#track");
  const changeTrack = viewer.querySelector("#change-track");
  const chooser = viewer.querySelector("#local-music");
  let fade;

  function release() {
    clearInterval(fade);
    player.onplaying = null;
    if (!player.hasAttribute("src")) return;
    player.pause();
    URL.revokeObjectURL(player.src);
    player.removeAttribute("src");
  }

  function sync() {
    if (!player.hasAttribute("src")) return;
    if (!shouldPlay()) return player.pause();
    if (!player.paused) return;

    const url = player.src;
    player.play().catch((error) => {
      if (error.name === "AbortError" || url !== player.src) return;
      release();
      updateLabel(phrase("Не удалось открыть. Другой файл?", "Can’t play this file. Try another?"));
    });
  }

  function updateLabel(label) {
    const loaded = player.hasAttribute("src");
    const toggle = player.muted
      ? phrase("Включить звук", "Unmute")
      : phrase("Выключить звук", "Mute");
    const symbol = player.muted ? "#muted" : "#audible";
    buttonLabel(sound, loaded ? toggle : phrase("Добавить свою музыку", "Add music"));
    sound.querySelector("use").setAttribute("href", loaded ? symbol : "#recap-note");
    if (label) track.textContent = label;
    changeTrack.hidden = !loaded;
  }

  function chooseAudio(file) {
    if (!viewer.open || !file) return;
    const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
    if (!musicFormats.includes(extension) || /^(video|image)\//i.test(file.type)) {
      updateLabel(phrase("Выберите аудиофайл", "Choose an audio file"));
      return;
    }

    release();
    player.src = URL.createObjectURL(file);
    player.onplaying = () => {
      player.onplaying = null;
      window.recapGoal?.("music_added");
    };
    player.muted = false;
    updateLabel(file.name.replace(/\.[^.]*$/, ""));
    player.volume = 0;
    resume();
    fade = setInterval(() => {
      player.volume = Math.min(0.6, player.volume + 0.015);
      if (player.volume >= 0.6) clearInterval(fade);
    }, 40);
  }

  chooser.onchange = () => {
    const file = chooser.files[0];
    chooser.value = "";
    chooseAudio(file);
  };
  changeTrack.onclick = () => chooser.click();
  sound.onclick = () => {
    if (!player.hasAttribute("src")) return chooser.click();
    player.muted = !player.muted;
    updateLabel();
    sync();
  };

  return {
    sync,
    reset() {
      updateLabel(phrase("Своя музыка", "Add music"));
    },
    close() {
      release();
      track.textContent = "";
    },
  };
}
