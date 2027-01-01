// Run node tools/social.js [ru|en] with @napi-rs/canvas 1.2.1 to regenerate the checked-in cards.
import { createCanvas, GlobalFonts, loadImage, Path2D } from "@napi-rs/canvas";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const path = (name) => resolve(import.meta.dirname, "..", name);

async function render(lang) {
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext("2d");
  for (const font of ["Onest", "Unbounded"]) {
    GlobalFonts.registerFromPath(path("assets/fonts/" + font + ".woff2"), font);
  }
  const ink = "#19142b";
  const pink = "#ff91ce";
  const lime = "#c1fa53";
  const cream = "#fff9ed";
  ctx.fillStyle = pink;
  ctx.fillRect(0, 0, 1200, 630);
  const art = await loadImage(path("assets/art/hero.png"));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(art, 569, 124, 602, 376);
  const logo = readFileSync(path("src/logo.html"), "utf8");
  const shapes = Array.from(logo.matchAll(/<path d="([^"]+)"/g), (m) => new Path2D(m[1]));
  ctx.save();
  ctx.translate(64, 68);
  ctx.scale(1.34, 1.34);
  ctx.fillStyle = ink;
  ctx.fill(shapes[0]);
  ctx.strokeStyle = pink;
  ctx.lineWidth = 3.5;
  ctx.stroke(shapes[1]);
  ctx.fillStyle = lime;
  ctx.fill(shapes[1]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.stroke(shapes[2]);
  ctx.restore();
  function text(value, x, y, style, spacing, width, color = ink) {
    ctx.fillStyle = color;
    ctx.font = style;
    ctx.letterSpacing = spacing + "px";
    ctx.fillText(value, x, y, width);
  }
  text("Telegram Recap", 136, 109, "600 40px Onest", -1.6, 420);
  if (lang === "en") {
    text("Your year", 64, 291, "600 88px Unbounded", -3.2, 520);
    text("in chat", 64, 388, "600 88px Unbounded", -3.2, 520);
  } else {
    text("Итоги", 64, 295, "600 91px Unbounded", -4.9, 520);
    text("переписки", 64, 388, "600 84px Unbounded", -4.6, 530);
  }
  const url = new Path2D();
  url.roundRect(65, 492, 371, 66, 33);
  ctx.fill(url);
  text("telegram.addefan.ru", 92, 535, "550 28px Onest", -0.8, 273, cream);
  ctx.strokeStyle = cream;
  ctx.lineWidth = 3.3;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(new Path2D("M382 535L402 515M384 515H402V533"));
  writeFileSync(path("assets/social/recap-" + lang + ".png"), canvas.toBuffer("image/png"));
}

async function main() {
  const lang = process.argv[2];
  if (lang && !["ru", "en"].includes(lang)) throw new Error("Expected ru or en");
  for (const locale of lang ? [lang] : ["ru", "en"]) await render(locale);
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
