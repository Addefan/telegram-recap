import { num } from "./format.js";

export const pink = "#ff90cd";
export const lime = "#c1fa53";
export const cream = "#fff6d8";
export const ink = "#19142b";
export const lilac = "#b5a5ff";
export const orange = "#ffb568";

const fonts = {
  label: [580, "Onest", -0.012],
  body: [490, "Onest", -0.015],
  title: [520, "Unbounded", -0.041],
  big: [465, "Unbounded", -0.038],
  name: [575, "Unbounded", -0.035],
  emoji: [400, '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"', 0],
};

export function faceTransform(ctx, i) {
  ctx.translate(224 + i * 352, 593);
  ctx.rotate(i ? 0.09 : -0.09);
}

export function paintFace(ctx, i, face) {
  // Cover the previous frame inside the solid area of its card.
  ctx.fillStyle = i ? lime : pink;
  ctx.fillRect(-95, -135, 190, 190);
  ctx.drawImage(face, -94, -134, 188, 188);
}

// Compose each 1080 × 1920 image on an 800-unit grid. Text is collected before
// fitting so the accessible description includes even very long names.
export function createCanvasTools(canvas, bg, names, art) {
  const ctx = canvas.getContext("2d");
  const text = [];
  ctx.setTransform(1.35, 0, 0, 1.35, 0, 0);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 1423);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  function shape(path, fill, border = 0) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (border) {
      ctx.lineWidth = border;
      ctx.strokeStyle = ink;
      ctx.stroke(path);
    }
  }

  function box(x, y, w, h, r, color, border) {
    const path = new Path2D();
    r = Math.min(r, w / 2, h / 2);
    path.moveTo(x + r, y);
    path.arcTo(x + w, y, x + w, y + h, r);
    path.arcTo(x + w, y + h, x, y + h, r);
    path.arcTo(x, y + h, x, y, r);
    path.arcTo(x, y, x + w, y, r);
    path.closePath();
    shape(path, color, border);
  }

  function star(x, y, r, color = ink) {
    const path = new Path2D();
    path.moveTo(x, y - 1.25 * r);
    for (const [a, b] of [
      [r, 0],
      [0, 1.25 * r],
      [-r, 0],
      [0, -1.25 * r],
    ]) {
      path.quadraticCurveTo(x, y, x + a, y + b);
    }
    shape(path, color);
  }

  function caption(value, y, size = 39, role = "body", width = 685, x = 400, color = ink) {
    let str = String(value);
    text.push(str);
    const [weight, family, tracking] = fonts[role];
    function setFont(px) {
      ctx.font = weight + " " + px + "px " + family + ",sans-serif";
      if ("letterSpacing" in ctx) ctx.letterSpacing = tracking * px + "px";
    }
    setFont(size);
    const fit = (size * width) / Math.max(1, ctx.measureText(str).width);
    if (fit < size) {
      setFont(Math.max(24, fit));
      if (fit < 24) {
        const chars = Array.from(str);
        while (chars.length > 1 && ctx.measureText(chars.join("") + "…").width > width) chars.pop();
        str = chars.join("") + "…";
      }
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  }

  function label(value, y = 309) {
    caption(value, y, 35, "label");
  }

  function big(value, y, size = 176) {
    caption(value, y, size, "big", 705);
  }

  function spread(pair, y, values = num) {
    box(399, y - 58, 2, 118, 1, ink);
    for (let i = 0; i < 2; i++) {
      const x = 215 + 370 * i;
      caption(values(pair[i]), y, 61, "big", 300, x);
      caption(names[i], y + 52, 33, "label", 322, x);
    }
  }

  function pill(value, y = 1004) {
    box(107, y, 586, 100, 50, ink);
    caption(value, y + 64, 40, "label", 527, 400, bg);
    star(83, y - 5, 28);
    star(725, y + 91, 20);
  }

  function friends(y, w) {
    if (art?.naturalWidth) ctx.drawImage(art, 400 - w / 2, y - (w * 5) / 16, w, (w * 5) / 8);
    else icon("chat", y, 1.25);
  }

  function icon(kind, y = 430, scale = 0.94) {
    ctx.save();
    ctx.translate(400, y);
    ctx.scale(scale, scale);
    star(163, -83, 27, bg === cream ? pink : cream);
    star(-165, 75, 19);
    const fill = bg === lime ? pink : lime;
    const path = (d, color, width = 8) => shape(new Path2D(d), color, width);
    const circle = (x, y, r, color, border) => {
      const path = new Path2D();
      path.arc(x, y, r, 0, Math.PI * 2);
      shape(path, color, border);
    };
    if (kind === "clock") {
      ctx.rotate(0.16);
      box(-14, -126, 28, 44, 3, ink);
      box(-32, -135, 64, 23, 7, cream, 8);
      path("M54 -68L74 -98", null, 16);
      circle(0, 4, 102, fill, 8);
      for (let j = 0; j < 12; j++) {
        ctx.rotate(Math.PI / 6);
        path(j % 3 ? "M0 -82V-76" : "M0 -82V-68", null, 5);
      }
      path("M0 -52V4L43 24", null, 12);
      circle(0, 4, 9, cream, 5);
    } else if (kind === "flash") {
      path("M12 -122L-94 17H-16L-39 121L91 -35H20L58 -122Z", fill);
      star(105, 63, 29, cream);
      star(-105, -63, 29, cream);
    } else if (kind === "moon") {
      path("M-18 -111C-183 -78 -99 149 47 83Q88 58 99 15C24 75 -72 -23 -18 -111Z", fill);
      star(50, -58, 49, cream);
      star(117, -15, 15);
    } else if (kind === "mic") {
      ctx.rotate(0.29);
      box(-49, -127, 98, 166, 49, fill, 8);
      path("M-46 -79H-22M46 -79H22M-46 -55H-22M46 -55H22M-46 -31H-22M46 -31H22", null, 6);
      path("M-80 -26C-88 108 88 108 80 -26M0 74V113M-45 113H45");
      star(-117, 15, 20, cream);
    } else if (kind === "photo") {
      ctx.rotate(-0.16);
      box(-123, -97, 253, 218, 14, ink);
      box(-133, -111, 253, 218, 14, cream, 8);
      box(-108, -86, 203, 138, 7, lilac, 6);
      path("M-108 28L-50 -43L4 13L49 -26L95 20V52H-108Z", fill, 6);
      circle(38, -52, 17, cream, 5);
    } else {
      path(
        "M-48 -34Q-126 77 -4 80H61L100 103L93 61C153 28 115 -32 68 -34Z",
        bg === lime ? lilac : cream,
      );
      path("M-44 -104C-132 -107 -166 -10 -99 15L-117 61L-58 27L2 26C82 26 84 -101 7 -104Z", fill);
      for (let i = 0; i < 3; i++) circle(-77 + 32 * i, -36, 8, ink);
    }
    ctx.restore();
  }

  return { ctx, text, caption, label, big, spread, box, pill, friends, icon, star };
}
