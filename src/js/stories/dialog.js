import { phrase } from "./format.js";

export const musicFormats = [
  ".mp3",
  ".m4a",
  ".aac",
  ".flac",
  ".wav",
  ".ogg",
  ".oga",
  ".opus",
  ".weba",
  ".aif",
  ".aiff",
  ".caf",
  ".m4b",
];

function icon(id) {
  return `<svg class="ic" aria-hidden="true"><use href="#${id}"/></svg>`;
}

export function buttonLabel(button, title, label = title) {
  button.title = title;
  button.setAttribute("aria-label", label);
}

export function action(button, symbol, label) {
  button.innerHTML = icon(symbol);
  buttonLabel(button, label);
}

export function setDialogLabels(viewer) {
  const get = (id) => viewer.querySelector("#" + id);
  viewer.setAttribute("aria-label", phrase("Сторис переписки", "Recap stories"));
  buttonLabel(get("change-track"), phrase("Сменить музыку", "Change music"));
  buttonLabel(get("exit"), phrase("Закрыть", "Close"));
  buttonLabel(get("prev"), phrase("Назад", "Previous"));
  buttonLabel(
    get("save"),
    phrase("Сохранить PNG", "Save PNG"),
    phrase("Сохранить карточку PNG", "Save story as PNG"),
  );
}

export function createDialog() {
  const viewer = document.createElement("dialog");
  viewer.id = "viewer";
  viewer.innerHTML = `
      <audio id="music" hidden preload="none" loop playsinline></audio>
      <input id="local-music" hidden type="file" accept="${musicFormats.join(",")}">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
        <symbol id="recap-note" viewBox="0 0 24 24">
          <path d="M9 17V5l12-3v13M9 9l12-3"/>
          <ellipse cx="6" cy="18" rx="3" ry="2.6"/>
          <ellipse cx="18" cy="15.5" rx="3" ry="2.6"/>
        </symbol>
      </defs></svg>
      <div id="frame">
        <canvas id="card" role="img"></canvas>
        <div class="progress"></div>
        <div class="vtop">
          <button type="button" id="sound">${icon("recap-note")}<span id="track"></span></button>
          <div>
            <button type="button" id="change-track" hidden>${icon("recap-note")}</button>
            <button type="button" id="playbtn"></button>
            <button type="button" id="exit">${icon("close")}</button>
          </div>
        </div>
        <div class="vbottom">
          <button type="button" id="prev">${icon("back")}</button>
          <span id="count" aria-live="polite"></span>
          <a id="save" download href="#">${icon("down")}PNG</a>
          <button type="button" id="next"></button>
        </div>
      </div>`;
  document.body.append(viewer);
  return viewer;
}
