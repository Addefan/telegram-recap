import { all, el } from "../dom.js";
import { number } from "../format.js";

export const choose = (parent, index) =>
  all("button", parent).forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));

export function tabs(parent, labels, initial, action) {
  parent.setAttribute("role", "group");
  labels.forEach((text, i) => {
    const button = el("button", text);
    button.onclick = () => {
      choose(parent, i);
      action(i);
    };
    parent.append(button);
  });
  parent.children[initial].click();
}

export function legend(stats, values) {
  return values.map((v, i) =>
    el("span", stats.names[i] + " · " + number(v), "name " + (i ? "v" : "l")),
  );
}
