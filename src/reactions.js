// Only built-in Telegram Animated Emoji enter the vector renderer. Imported
// custom reactions stay on the separate, local image/video path.
(() => {
  'use strict';
  const embedded = document.getElementById('emoji-bank');
  // The public page loads two fixed, local packs before import. Restore the
  // inline form before app.js takes its snapshot for offline downloads.
  const bank = window.recapPacks || JSON.parse(embedded.textContent);
  if (window.recapPacks) {
    embedded.textContent = JSON.stringify(bank);
    delete window.recapPacks;
  }
  document.querySelectorAll('script[data-pack]').forEach(script => script.remove());
  const key = emoji => emoji.replace(/[\ufe0e\ufe0f]/g, '');
  const has = emoji => Object.hasOwn(bank, key(emoji));

  // Lottie's canvas renderer drops opacity when RGB and alpha stops have
  // different offsets. This turns the highlight on 🆒 into a solid white tile.
  // Sample both gradients at the same offsets, including every keyframe.
  function alignGradient(g) {
    const values = g.k.a ? g.k.k.flatMap(k => [k.s,k.e]).filter(Boolean) : [g.k.k];
    const split = 4 * g.p;
    if (!values.length || values[0].length === split) return;
    if (values.every(v => v.length === g.p * 6 &&
        v.slice(split).every((x,i) => i%2 || x === v[i*2]))) return;
    const stops = new Set();
    for (const v of values) {
      for (let i=0; i<split; i+=4) stops.add(v[i]);
      for (let i=split; i<v.length; i+=2) stops.add(v[i]);
    }
    const offsets = Array.from(stops).sort((a,b) => a-b);
    function sample(v, stride, x) {
      let i = 0;
      while (i+stride < v.length && v[i+stride] <= x) i += stride;
      const start = v.slice(i+1,i+stride);
      if (x <= v[i] || i+stride >= v.length) return [x,...start];
      const t = (x-v[i]) / (v[i+stride]-v[i]);
      return [x,...start.map((c,j) => c + t*(v[i+stride+j+1]-c))];
    }
    for (const v of values) {
      const colors = v.slice(0,split), alpha = v.slice(split);
      v.splice(0,v.length,...offsets.flatMap(x => sample(colors,4,x)),...offsets.flatMap(x => sample(alpha,2,x)));
    }
    g.p = offsets.length;
  }
  function alignShapes(shapes) {
    for (const shape of shapes) {
      if (shape.ty === 'gf' || shape.ty === 'gs') alignGradient(shape.g);
      if (shape.it) alignShapes(shape.it);
    }
  }

  async function create(emoji, size) {
    const bytes = Uint8Array.from(atob(bank[key(emoji)]), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data = await new Response(stream).json();
    for (const comp of [data,...data.assets]) {
      for (const layer of comp.layers) if (layer.shapes) alignShapes(layer.shapes);
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const player = window.lottie.loadAnimation({
      renderer: 'canvas', autoplay: false, loop: false, animationData: data,
      rendererSettings: {context:canvas.getContext('2d'), dpr:1}
    });
    // Lottie adds the TGS in-point internally, including for ⚡ and 🤡.
    // Use elapsed time so a slow frame never changes the playback speed.
    let last = -1;
    function frame(ms) {
      const current = Math.floor(ms * data.fr / 1000) % (data.op - data.ip);
      if (current === last) return false;
      player.goToAndStop(current, true);
      last = current;
      return true;
    }
    frame(0);
    return {canvas, frame, destroy:() => player.destroy()};
  }

  let active;
  function clear() {
    if (!active) return;
    cancelAnimationFrame(active.raf);
    active.observer?.disconnect();
    for (const clip of active.clips) clip.destroy();
    active = null;
  }

  function sync() {
    const group = active;
    if (!group) return;
    cancelAnimationFrame(group.raf);
    if (!group.visible || document.hidden || group.panel.classList.contains('paused') ||
        document.getElementById('viewer')?.open || !group.clips.length) return;
    const origin = performance.now() - group.elapsed;
    function draw(now) {
      group.elapsed = Math.max(0, now - origin);
      for (const clip of group.clips) {
        if (clip.frame(group.elapsed)) clip.copy();
      }
      group.raf = requestAnimationFrame(draw);
    }
    group.raf = requestAnimationFrame(draw);
  }

  function mount(panel) {
    clear();
    const cells = new Map();
    for (const glyph of panel.querySelectorAll('.rx-glyph[data-emoji]')) {
      const id = key(glyph.dataset.emoji);
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push(glyph);
    }
    if (!cells.size) return;
    const group = active = {panel, clips:[], elapsed:0, visible:true};
    if ('IntersectionObserver' in window) {
      group.visible = false;
      group.observer = new IntersectionObserver(([entry]) => {
        if (active !== group) return;
        group.visible = entry.isIntersecting;
        sync();
      });
      group.observer.observe(panel);
    }
    // When both people used the same emoji, decode and draw it only once.
    for (const [emoji, [first, ...others]] of cells) {
      create(emoji, 144).then(clip => {
        if (active !== group) return clip.destroy();
        first.replaceChildren(clip.canvas);
        const copies = others.map(glyph => {
          const mirror = clip.canvas.cloneNode();
          glyph.replaceChildren(mirror);
          return mirror.getContext('2d');
        });
        clip.copy = () => {
          for (const ctx of copies) {
            ctx.clearRect(0,0,clip.canvas.width,clip.canvas.height);
            ctx.drawImage(clip.canvas,0,0);
          }
        };
        clip.copy();
        group.clips.push(clip);
        sync();
      }, () => { /* Keep the native glyph when gzip or canvas is unavailable. */ });
    }
  }

  document.addEventListener('visibilitychange',sync);
  window.RecapReactions = {has, create, mount, sync, clear};
})();
