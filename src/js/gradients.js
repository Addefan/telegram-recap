// Lottie's canvas renderer drops opacity when RGB and alpha stops have
// different offsets. This turns the highlight on 🆒 into a solid white tile.
// Sample both gradients at the same offsets, including every keyframe.
function alignGradient(gradient) {
  const values = gradient.k.a
    ? gradient.k.k.flatMap((k) => [k.s, k.e]).filter(Boolean)
    : [gradient.k.k];
  const split = 4 * gradient.p;
  if (!values.length || values[0].length === split) return;
  if (
    values.every(
      (stopsData) =>
        stopsData.length === gradient.p * 6 &&
        stopsData.slice(split).every((x, i) => i % 2 || x === stopsData[i * 2]),
    )
  ) {
    return;
  }
  const stops = new Set();
  for (const stopsData of values) {
    for (let i = 0; i < split; i += 4) stops.add(stopsData[i]);
    for (let i = split; i < stopsData.length; i += 2) stops.add(stopsData[i]);
  }
  const offsets = Array.from(stops).sort((a, b) => a - b);
  function sample(stopsData, stride, x) {
    let i = 0;
    while (i + stride < stopsData.length && stopsData[i + stride] <= x) i += stride;
    const start = stopsData.slice(i + 1, i + stride);
    if (x <= stopsData[i] || i + stride >= stopsData.length) return [x, ...start];
    const t = (x - stopsData[i]) / (stopsData[i + stride] - stopsData[i]);
    return [x, ...start.map((c, j) => c + t * (stopsData[i + stride + j + 1] - c))];
  }
  for (const stopsData of values) {
    const colors = stopsData.slice(0, split);
    const alpha = stopsData.slice(split);
    stopsData.splice(
      0,
      stopsData.length,
      ...offsets.flatMap((x) => sample(colors, 4, x)),
      ...offsets.flatMap((x) => sample(alpha, 2, x)),
    );
  }
  gradient.p = offsets.length;
}

export function alignShapes(shapes) {
  for (const shape of shapes) {
    if (shape.ty === "gf" || shape.ty === "gs") alignGradient(shape.g);
    if (shape.it) alignShapes(shape.it);
  }
}
