/* One on-demand 1080 × 1920 canvas, including for PNG downloads. */
(() => {
  'use strict';
  const pink = '#ff90cd', lime = '#c1fa53', cream = '#fff6d8', ink = '#19142b',
    lilac = '#b5a5ff', orange = '#ffb568';
  const pad = n => String(n).padStart(2, '0');
  const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sum = pair => pair[0] + pair[1];
  function plural(n, forms) {
    return forms[(n % 100 >= 11 && n % 100 <= 14) ? 2 : n % 10 === 1 ? 0 : (n % 10 >= 2 && n % 10 <= 4 ? 1 : 2)];
  }
  const days = n => plural(n, ['день', 'дня', 'дней']);
  const messages = n => plural(n, ['сообщение', 'сообщения', 'сообщений']);
  const date = (d, year = false) => new Date(d).toLocaleDateString('ru-RU', {
    day:'numeric', month:'long', year: year ? 'numeric' : undefined, timeZone:'UTC'
  }).replace(/\s*г\.$/, '');
  function period(a, b) {
    const years = new Date(a).getUTCFullYear() !== new Date(b).getUTCFullYear();
    const start = date(a, years), end = date(b, years);
    return start === end ? start : start + ' — ' + end;
  }
  function time(n) {
    if (n == null) return '—';
    if (n < 60) return n + ' с';
    const hours = Math.floor(n / 3600), mins = Math.floor(n / 60) % 60;
    return hours ? hours + ' ч' + (mins ? ' ' + mins + ' мин' : '') :
      mins + ' мин' + (n % 60 ? ' ' + n % 60 + ' с' : '');
  }

  // Empty sections are skipped. No message text is read, even for the closing slide.
  function deck(s) {
    const slides = ['cover'];
    if (s.activeDays > 1) slides.push('peak');
    if (s.medianReply != null) slides.push('reply');
    slides.push(s.simultaneous ? 'sync' : 'first');
    if (s.voices) slides.push('voice');
    else if (s.photos) slides.push('photo');
    if (s.stickers) slides.push('sticker');
    slides.push(s.reactionTotal && s.ranks?.some(rank => rank.length) ? 'reaction' : 'split');
    if (s.longestStreak?.length > 1) slides.push('streak');
    if (s.hours?.some(sum)) slides.push(s.nightMessages ? 'night' : 'hour');
    slides.push('final');
    return slides;
  }

  function faceTransform(ctx,i) {
    ctx.translate(224 + i*352,593);
    ctx.rotate(i ? .09 : -.09);
  }
  function paintFace(ctx,i,face) {
    // Cover the previous frame inside the solid area of its card.
    ctx.fillStyle = i ? lime : pink;
    ctx.fillRect(-95,-135,190,190);
    ctx.drawImage(face,-94,-134,188,188);
  }
  function paint(canvas, page, s, art, sticker, faces) {
    const ctx = canvas.getContext('2d');
    const text = [];
    const bg = {
      cover:pink, peak:lime, reply:lilac, sync:orange, first:orange, photo:lime,
      voice:lime, sticker:pink, split:lilac, reaction:lilac, streak:cream,
      night:'#b7acff', hour:orange, final:pink
    }[page];
    const colors = [pink, lime];
    ctx.setTransform(1.35, 0, 0, 1.35, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 1423);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    function shape(path, fill, border = 0) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
      if (border) { ctx.lineWidth = border; ctx.strokeStyle = ink; ctx.stroke(path); }
    }
    function box(x, y, w, h, r, color, border) {
      const p = new Path2D();
      r = Math.min(r, w / 2, h / 2);
      p.moveTo(x + r, y);
      p.arcTo(x + w, y, x + w, y + h, r);
      p.arcTo(x + w, y + h, x, y + h, r);
      p.arcTo(x, y + h, x, y, r);
      p.arcTo(x, y, x + w, y, r);
      p.closePath();
      shape(p, color, border);
    }
    function star(x, y, r, color = ink) {
      const p = new Path2D();
      p.moveTo(x, y - 1.25*r);
      for (const [a,b] of [[r,0], [0,1.25*r], [-r,0], [0,-1.25*r]]) p.quadraticCurveTo(x,y,x + a,y + b);
      shape(p, color);
    }
    function caption(value, y, size = 39, role = 'body', width = 685, x = 400, color = ink) {
      let str = String(value);
      text.push(str);
      const [weight, family, tracking] = {
        label:[580,'Onest',-.012], body:[490,'Onest',-.015], title:[520,'Unbounded',-.041],
        big:[465,'Unbounded',-.038], name:[575,'Unbounded',-.035], emoji:[400,'"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"',0]
      }[role];
      function font(px) {
        ctx.font = weight + ' ' + px + 'px ' + family + ',sans-serif';
        if ('letterSpacing' in ctx) ctx.letterSpacing = (tracking * px) + 'px';
      }
      font(size);
      const fit = size * width / Math.max(1, ctx.measureText(str).width);
      if (fit < size) {
        font(Math.max(24, fit));
        if (fit < 24) {
          const chars = Array.from(str);
          while (chars.length > 1 && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
          str = chars.join('') + '…';
        }
      }
      ctx.fillStyle = color;
      ctx.fillText(str, x, y, width);
    }
    function label(value, y = 309) { caption(value, y, 35, 'label'); }
    function big(value, y, size = 176) { caption(value, y, size, 'big', 705); }
    function spread(pair, y, values = num) {
      box(399, y - 58, 2, 118, 1, ink);
      for (let i = 0; i < 2; i++) {
        const x = 215 + 370 * i;
        caption(values(pair[i]), y, 61, 'big', 300, x);
        caption(s.names[i], y + 52, 33, 'label', 322, x);
      }
    }
    function pill(value, y = 1004) {
      box(107, y, 586, 100, 50, ink);
      caption(value, y + 64, 40, 'label', 527, 400, bg);
      star(83, y - 5, 28);
      star(725, y + 91, 20);
    }
    function friends(y, w) {
      if (art?.naturalWidth) ctx.drawImage(art, 400 - w/2, y - w*5/16, w, w*5/8);
      else icon('chat', y, 1.25);
    }
    function icon(kind, y = 430, scale = .94) {
      ctx.save();
      ctx.translate(400, y);
      ctx.scale(scale, scale);
      star(163,-83,27,bg === cream ? pink : cream);
      star(-165,75,19);
      const fill = bg === lime ? pink : lime;
      const path = (d, color, width = 8) => shape(new Path2D(d), color, width);
      const circle = (x,y,r,color,border) => {
        const p = new Path2D();
        p.arc(x,y,r,0,Math.PI*2);
        shape(p,color,border);
      };
      if (kind === 'clock') {
        ctx.rotate(.16);
        box(-14,-126,28,44,3,ink);
        box(-32,-135,64,23,7,cream,8);
        path('M54 -68L74 -98',null,16);
        circle(0,4,102,fill,8);
        for (let j = 0; j < 12; j++) {
          ctx.rotate(Math.PI/6);
          path(j%3 ? 'M0 -82V-76' : 'M0 -82V-68',null,5);
        }
        path('M0 -52V4L43 24',null,12);
        circle(0,4,9,cream,5);
      } else if (kind === 'flash') {
        path('M12 -122L-94 17H-16L-39 121L91 -35H20L58 -122Z',fill);
        star(105,63,29,cream);
        star(-105,-63,29,cream);
      } else if (kind === 'moon') {
        path('M-18 -111C-183 -78 -99 149 47 83Q88 58 99 15C24 75 -72 -23 -18 -111Z',fill);
        star(50,-58,49,cream);
        star(117,-15,15);
      } else if (kind === 'mic') {
        ctx.rotate(.29);
        box(-49,-127,98,166,49,fill,8);
        path('M-46 -79H-22M46 -79H22M-46 -55H-22M46 -55H22M-46 -31H-22M46 -31H22',null,6);
        path('M-80 -26C-88 108 88 108 80 -26M0 74V113M-45 113H45');
        star(-117,15,20,cream);
      } else if (kind === 'photo') {
        ctx.rotate(-.16);
        box(-123,-97,253,218,14,ink);
        box(-133,-111,253,218,14,cream,8);
        box(-108,-86,203,138,7,lilac,6);
        path('M-108 28L-50 -43L4 13L49 -26L95 20V52H-108Z',fill,6);
        circle(38,-52,17,cream,5);
      } else {
        path('M-48 -34Q-126 77 -4 80H61L100 103L93 61C153 28 115 -32 68 -34Z',bg===lime ? lilac : cream);
        path('M-44 -104C-132 -107 -166 -10 -99 15L-117 61L-58 27L2 26C82 26 84 -101 7 -104Z',fill);
        for (let i = 0; i < 3; i++) circle(-77 + 32*i,-36,8,ink);
      }
      ctx.restore();
    }

    const year = String(s.year);
    const initials = s.names.map(name => {
      const chars = Array.from(name);
      return chars.length > 15 ? chars.slice(0,14).join('') + '…' : name;
    });
    caption(initials.join(' x ') + '   ·   ' + year, 180, 36, 'name', 666);
    const range = period(s.startDate, s.endDate);
    let footer = range;
    switch (page) {
      case 'cover':
        friends(496, 728);
        big(num(s.total), 933, 232);
        caption(messages(s.total) + ' за ' + num(s.activeDays) + ' ' + days(s.activeDays) + ' общения', 1030, 40);
        break;
      case 'peak':
        icon('chat',407,.89);
        label('Самый разговорчивый день',619);
        caption(date(s.peakDay),770,121,'title',705);
        spread(s.peakCounts,925);
        pill(num(s.peakTotal) + ' ' + messages(s.peakTotal) + ' за день',1045);
        footer = date(s.peakDay, true);
        break;
      case 'reply':
        icon('clock',449,.94);
        label('Медианное время ответа',674);
        big(time(s.medianReply),865,181);
        spread(s.medians,1032,time);
        footer = 'Паузы дольше 6 часов не учитывались';
        break;
      case 'sync':
        icon('flash');
        label('С точностью до секунды',638);
        big(num(s.simultaneous),847,214);
        caption(plural(s.simultaneous, ['раз','раза','раз']) + ' вы отправили сообщения',944);
        caption('в одну и ту же секунду',997);
        break;
      case 'first':
        icon('chat');
        label('Кто писал первым?',633);
        big(num(sum(s.firstStarts)),829,192);
        caption(plural(sum(s.firstStarts), ['разговор', 'разговора', 'разговоров']),913);
        spread(s.firstStarts,1062);
        footer = 'Новый разговор после 6 часов тишины';
        break;
      case 'voice':
        icon('mic');
        label('Голосовые сообщения',631);
        big(s.voiceSeconds ? time(s.voiceSeconds) : num(s.voices),827,171);
        caption(s.voiceSeconds ? 'в ' + num(s.knownVoice) + ' ' + plural(s.knownVoice,['записи','записях','записях']) : plural(s.voices,['запись','записи','записей']) + ' в чате',909);
        spread(s.media[2],1052);
        if (s.longestVoice) footer = 'Самая длинная запись — ' + time(s.longestVoice);
        break;
      case 'photo':
        icon('photo');
        label('Фото в переписке',638);
        big(num(s.photos),861,219);
        spread(s.media[0],1038);
        break;
      case 'sticker': {
        const top = s.topStickers?.[0], byEmoji = s.stickerMode === 'emoji';
        label(top ? byEmoji ? 'Самый частый эмодзи на стикерах' : 'Любимый стикер' : 'Стикеры');
        if (sticker?.naturalWidth && top?.preview) {
          const f = 363 / Math.max(sticker.naturalWidth, sticker.naturalHeight);
          const w = sticker.naturalWidth * f, h = sticker.naturalHeight * f;
          ctx.drawImage(sticker,400-w/2,565-h/2,w,h);
        } else if (top?.label && top.label !== 'Стикер') {
          caption(top.label,665,263,'emoji',430);
        } else {
          icon('chat',555,1.25);
        }
        star(138,432,42,cream); star(674,692,29);
        const count = top?.count || s.stickers;
        caption(num(count) + ' ' + plural(count,['отправка','отправки','отправок']),890,96,'title');
        spread(top?.counts || s.media[1],1048);
        footer = 'Всего стикеров — ' + num(s.stickers);
        break;
      }
      case 'reaction':
        label('Любимые реакции');
        for (let i = 0; i < 2; i++) {
          const rank = s.ranks[i][0], x = 224 + i*352;
          ctx.save();
          faceTransform(ctx,i);
          box(-144,-157,300,335,58,ink);
          box(-151,-168,300,335,58,colors[i],7);
          const glyph = rank?.key ? 'Свой эмодзи' : rank?.emoji;
          if (faces[i]) paintFace(ctx,i,faces[i]);
          else caption(glyph || '—',17,rank?.key ? 38 : 136,rank?.key ? 'title' : 'emoji',246,0);
          if (faces[i] && rank && !rank.key) text.push(rank.emoji);
          if (rank) caption(num(rank.count) + ' ' + plural(rank.count,['раз','раза','раз']),111,43,'label',235,0);
          ctx.restore();
          caption(s.names[i],880,39,'label',313,x);
        }
        star(621,385,29,cream); star(121,381,16);
        pill('Всего реакций — ' + num(s.reactionTotal));
        break;
      case 'split':
        icon('chat');
        label('Кто писал чаще?',643);
        spread(s.counts,821);
        box(77,998,646,63,32,ink);
        box(84,1005,632,49,25,lime);
        if (s.counts[0]) box(84,1005,632*s.counts[0]/s.total,49,25,pink);
        break;
      case 'streak': {
        const streak = s.longestStreak;
        label('Самая длинная серия');
        big(num(streak.length) + ' ' + days(streak.length),519);
        caption('подряд вы писали в чат',618);
        const all = streak.days, sample = all.slice(0,35);
        const columns = Math.min(7,sample.length), rows = Math.ceil(sample.length/columns);
        sample.forEach((v,i) => {
          const d = new Date(v.date), x = 400 + ((i % columns) - (columns-1)/2)*86.6;
          const y = 844 + (Math.floor(i/columns) - (rows-1)/2)*66;
          box(x-36,y-27,72,54,25,colors[(d.getUTCMonth() + 1)%2]);
          caption(d.getUTCDate(),y + 10,29,'label',63,x);
        });
        if (all.length > 35) caption('Первые 35 дней серии',1046,27,'label');
        caption(num(streak.total) + ' ' + messages(streak.total) + ' за это время',1122,38);
        footer = period(all[0].date, all[all.length - 1].date);
        break;
      }
      case 'night':
      case 'hour': {
        const night = page === 'night';
        const hours = night ? s.hours.slice(0,6) : s.hours;
        const values = hours.map(sum), h = values.indexOf(Math.max(...values));
        const count = night ? s.nightMessages : values[h];
        const interval = pad(h) + ':00 — ' + pad(h + 1) + ':00';
        icon(night ? 'moon' : 'clock');
        label(night ? 'После полуночи' : 'Час пик',625);
        big(num(count),826,203);
        caption(messages(count) + (night ? ' с 00:00 до 06:00' : ' за этот час'),913);
        pill(interval,1017);
        footer = night ? 'Самый активный час ночи' : 'Самый активный час в чате';
        break;
      }
      case 'final':
        star(102,313,28,cream);
        star(686,675,19);
        big(num(s.activeDays) + ' ' + days(s.activeDays),492,167);
        caption('на связи',630,111,'title',692);
        friends(914,618);
        footer = 'Telegram Recap ' + year;
        break;
    }
    caption(footer,1207,30,'label',699);
    canvas.setAttribute('aria-label', text.join('. '));
  }

  let viewer, canvas, sound, player, state, raf, hold, fade;
  const icon = id => '<svg class="ic" aria-hidden="true"><use href="#'+id+'"/></svg>';
  const get = id => viewer.querySelector('#' + id);
  const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration = 9500;

  function action(id, symbol, label) {
    const button = get(id);
    button.innerHTML = icon(symbol);
    button.title = label;
    button.setAttribute('aria-label', label);
  }
  function releaseAudio() {
    clearInterval(fade);
    if (!player?.hasAttribute('src')) return;
    player.pause();
    URL.revokeObjectURL(player.src);
    player.removeAttribute('src');
  }
  function syncAudio() {
    if (!player?.hasAttribute('src')) return;
    if (!state?.playing || document.hidden || state.point?.long) return player.pause();
    if (!player.paused) return;
    const url = player.src;
    player.play().catch(err => {
      if (err.name === 'AbortError' || url !== player.src) return;
      releaseAudio();
      audioLabel('Не удалось открыть. Другой файл?');
    });
  }
  function audioLabel(label) {
    const loaded = player.hasAttribute('src');
    const title = loaded ? (player.muted ? 'Включить звук' : 'Выключить звук') : 'Добавить свою музыку';
    sound.title = title;
    sound.setAttribute('aria-label',title);
    sound.querySelector('use').setAttribute('href', loaded ? (player.muted ? '#muted' : '#audible') : '#recap-note');
    if (label) get('track').textContent = label;
    get('change-track').hidden = !loaded;
  }
  function chooseAudio(file) {
    if (!state || !file) return;
    releaseAudio();
    player.src = URL.createObjectURL(file);
    player.muted = false;
    audioLabel(file.name.replace(/\.[^.]*$/, ''));
    player.volume = 0;
    setPlaying(true);
    fade = setInterval(() => {
      player.volume = Math.min(.60, player.volume + .015);
      if (player.volume >= .60) clearInterval(fade);
    },40);
  }

  // Standard reactions get their own high-resolution clock. Custom images
  // and video previews are snapshots, so they also work in exported PNGs.
  function loadFaces(session) {
    session.faces = [];
    session.clips = [];
    document.querySelectorAll('#report .rx-person').forEach((person,i) => {
      const box = person.querySelector('.reaction .rx-glyph');
      if (!box) return;
      if (box.dataset.emoji) {
        window.RecapReactions.create(box.dataset.emoji, 256).then(clip => {
          if (state !== session) return clip.destroy();
          session.clips[i] = clip;
          session.faces[i] = clip.canvas;
          if (session.pages[session.index] === 'reaction') draw();
        }, () => { /* Keep the native emoji fallback. */ });
        return;
      }
      const media = box.querySelector('img,video');
      if (!media) return;
      const render = () => {
        if (state !== session) return;
        const still = document.createElement('canvas');
        still.width = still.height = 192;
        const ctx = still.getContext('2d');
        try {
          ctx.drawImage(media,0,0,192,192);
          ctx.getImageData(0,0,1,1);
        } catch {return;}
        session.faces[i] = still;
        if (session.pages[session.index] === 'reaction') draw();
      };
      if (media.naturalWidth || media.readyState >= 2) render();
      else media.addEventListener(media.tagName === 'VIDEO' ? 'loadeddata' : 'load',render,{once:true});
    });
  }
  function draw() {
    if (!state) return;
    const {pages, index, summary, art, sticker} = state;
    paint(canvas,pages[index],summary,art,sticker,state.faces);
  }
  function animateFaces(elapsed) {
    const ctx = canvas.getContext('2d');
    state.clips.forEach((clip,i) => {
      if (!clip.frame(elapsed)) return;
      ctx.save();
      faceTransform(ctx,i);
      paintFace(ctx,i,clip.canvas);
      ctx.restore();
    });
  }
  function show(n) {
    state.index = n;
    state.elapsed = 0;
    if (state.pages[n] === 'reaction') state.clips.forEach(clip => clip.frame(0));
    state.stamp = performance.now();
    const length = state.pages.length;
    state.meters.forEach((meter, i) => {meter.style.transform = 'scaleX('+(i < n ? 1 : 0)+')'});
    get('save').download = 'Telegram-Recap-' + state.summary.year + '-' + pad(n + 1) + '.png';
    get('count').textContent = pad(n + 1) + ' / ' + pad(length);
    get('prev').disabled = n === 0;
    const end = n === length - 1;
    action('next', end ? 'reload' : 'forward', end ? 'Сначала' : 'Дальше');
    draw();
    if (!reduce()) canvas.animate?.([{opacity:.87,transform:'scale(1.015)'},{opacity:1,transform:'scale(1)'}], {duration:270,easing:'ease-out'});
  }
  function tick(stamp) {
    if (!state?.playing || !viewer.open) return;
    if (!state.point && !document.hidden) state.elapsed += Math.max(0,stamp - state.stamp);
    state.stamp = stamp;
    state.meters[state.index].style.transform = 'scaleX('+ Math.min(1,state.elapsed/duration) +')';
    if (state.elapsed >= duration) {
      if (state.index === state.pages.length - 1) return setPlaying(false);
      show(state.index + 1);
    } else if (state.pages[state.index] === 'reaction' && !reduce()) {
      animateFaces(state.elapsed);
    }
    raf = requestAnimationFrame(tick);
  }
  function setPlaying(value) {
    cancelAnimationFrame(raf);
    state.stamp = performance.now();
    state.playing = value;
    action('playbtn', value ? 'pause' : 'play', value ? 'Пауза' : 'Продолжить');
    syncAudio();
    if (value) raf = requestAnimationFrame(tick);
  }
  function toggle() {
    if (!state.playing && state.elapsed >= duration) show(0);
    setPlaying(!state.playing);
  }
  function releasePoint() {
    clearTimeout(hold);
    if (!state) return;
    state.point = null;
    state.stamp = performance.now();
    syncAudio();
  }
  function tidy() {
    cancelAnimationFrame(raf);
    clearTimeout(hold);
    releaseAudio();
    state.clips.forEach(clip => clip.destroy());
    window.RecapReactions.sync();
    state = null;
    canvas.width = canvas.height = 1;
    canvas.removeAttribute('aria-label');
    get('track').textContent = '';
  }
  function close() {
    if (!viewer) return;
    if (viewer.open) viewer.close();
    if (state) tidy();
  }
  function init() {
    viewer = document.createElement('dialog');
    viewer.id = 'viewer';
    viewer.setAttribute('aria-label','Сторис переписки');
    viewer.innerHTML = `
      <audio id="music" hidden preload="none" loop playsinline></audio>
      <input id="local-music" hidden type="file" accept="audio/*,.flac,.m4a,.mp3,.ogg,.wav">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
        <symbol id="recap-note" viewBox="0 0 24 24"><path d="M9 17V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="15.5" rx="3" ry="2.6"/></symbol>
      </defs></svg>
      <div id="frame">
        <canvas id="card" role="img"></canvas>
        <div class="progress"></div>
        <div class="vtop">
          <button type="button" id="sound">${icon('recap-note')}<span id="track"></span></button>
          <div>
            <button type="button" id="change-track" hidden aria-label="Сменить музыку" title="Сменить музыку">${icon('recap-note')}</button>
            <button type="button" id="playbtn"></button>
            <button type="button" id="exit" title="Закрыть" aria-label="Закрыть">${icon('close')}</button>
          </div>
        </div>
        <div class="vbottom">
          <button type="button" id="prev" title="Назад" aria-label="Назад">${icon('back')}</button>
          <span id="count" aria-live="polite"></span>
          <a id="save" download href="#" aria-label="Сохранить карточку PNG" title="Сохранить PNG">${icon('down')}PNG</a>
          <button type="button" id="next"></button>
        </div>
      </div>`;
    document.body.append(viewer);
    canvas = get('card');
    sound = get('sound');
    player = get('music');
    const chooser = get('local-music');
    chooser.onchange = () => {
      const file = chooser.files[0];
      chooser.value = '';
      chooseAudio(file);
    };
    get('change-track').onclick = () => chooser.click();
    sound.onclick = () => {
      if (!player.hasAttribute('src')) return chooser.click();
      player.muted = !player.muted;
      audioLabel();
      syncAudio();
    };
    get('playbtn').onclick = toggle;
    get('prev').onclick = () => show(Math.max(0,state.index - 1));
    get('next').onclick = () => {
      if (state.index < state.pages.length - 1) return show(state.index + 1);
      const resume = state.playing || state.elapsed >= duration;
      show(0);
      if (resume) setPlaying(true);
    };
    get('exit').onclick = close;
    get('save').onclick = e => {
      setPlaying(false);
      const link = e.currentTarget;
      // Some clips, including 💋, deliberately disappear mid-loop. Use
      // the resting pose for PNGs, then restore the paused story frame.
      const animated = state.pages[state.index] === 'reaction' && !reduce();
      if (animated) animateFaces(0);
      link.href = canvas.toDataURL('image/png');
      if (animated) animateFaces(state.elapsed);
      setTimeout(() => {link.setAttribute('href','#')},1000);
    };
    viewer.onclick = e => { if (e.target === viewer) close(); };
    viewer.addEventListener('close', () => { if (!viewer.open && state) tidy(); });
    viewer.onkeydown = e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const keys = {ArrowRight:() => get('next').click(), ArrowLeft:() => get('prev').click(),
        Home:() => show(0), End:() => show(state.pages.length - 1), ' ':toggle, Escape:close};
      if (Object.hasOwn(keys,e.key)) { e.preventDefault(); keys[e.key](); }
    };
    canvas.onpointerdown = e => {
      if (e.isPrimary === false || e.button !== 0 || !state) return;
      canvas.setPointerCapture?.(e.pointerId);
      const point = state.point = {x:e.clientX, y:e.clientY, long:false};
      hold = setTimeout(() => { point.long = true; syncAudio(); },300);
    };
    canvas.onpointerup = e => {
      if (e.isPrimary === false || !state?.point) return;
      const {x,y,long} = state.point;
      const dx = e.clientX - x, dy = e.clientY - y;
      const rect = canvas.getBoundingClientRect();
      releasePoint();
      if (dy > 65 && dy > Math.abs(dx)) close();
      else if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) get(dx < 0 ? 'next' : 'prev').click();
      else if (!long && Math.abs(dy) < 20) get(x - rect.left < rect.width * .36 ? 'prev' : 'next').click();
    };
    canvas.onpointercancel = releasePoint;
    canvas.oncontextmenu = e => e.preventDefault();
    document.addEventListener('visibilitychange', releasePoint);
    window.addEventListener('pagehide', close);
  }
  function open(summary, art) {
    if (!viewer) init();
    if (viewer.open || state) close();
    const current = state = {summary, art, pages:deck(summary)};
    viewer.querySelector('.progress').innerHTML = '<i><u></u></i>'.repeat(state.pages.length);
    state.meters = viewer.querySelectorAll('.progress u');
    canvas.width = 1080;
    canvas.height = 1920;
    audioLabel('Своя музыка');
    viewer.showModal();
    window.RecapReactions.sync();
    loadFaces(state);
    show(0);
    setPlaying(!reduce());
    get('playbtn').focus({preventScroll:true});
    const refresh = () => { if (current === state) draw(); };
    if (document.fonts?.load) {
      const fonts = ['575 36px Unbounded','520 96px Unbounded','465 92px Unbounded','490 36px Onest','580 36px Onest'];
      Promise.all(fonts.map(f => document.fonts.load(f,'Я'))).then(refresh, () => {});
    }
    if (art?.decode && !art.naturalWidth) art.decode().then(refresh, () => {});
    const preview = summary.topStickers?.[0]?.preview;
    if (/^data:image\/(?:webp|png|jpe?g);base64,/i.test(preview)) {
      state.sticker = new Image();
      state.sticker.onload = refresh;
      state.sticker.src = preview;
    }
  }
  window.RecapStories = {open,close,count:summary => deck(summary).length};
})();
