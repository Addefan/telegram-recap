(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const n = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const pct = (a,b) => b ? (100*a/b).toFixed(1).replace(/\.0$/, '').replace('.', ',')+'%' : '—';
  const sum = pair => pair[0]+pair[1];
  function plural(value, forms) {
    return forms[(value%100 >= 11 && value%100 <= 14) ? 2 : value%10 === 1 ? 0 : (value%10 >= 2 && value%10 <= 4 ? 1 : 2)];
  }
  const amount = (value, forms) => n(value)+' '+plural(value,forms);
  const msg = ['сообщение','сообщения','сообщений'], days = ['день','дня','дней'];
  const reply = ['ответ','ответа','ответов'];
  const week = 'пн вт ср чт пт сб вс'.split(' ');
  const duration = v => {
    if (v == null) return '—';
    if (v < 60) return v+' сек';
    const h = Math.floor(v/3600), m = Math.floor(v/60)%60;
    return h ? h+' ч'+(m ? ' '+m+' мин' : '') : m+' мин'+(v%60 ? ' '+(v%60)+' с' : '');
  };
  const date = (d, year = false) => {
    const formatted = window.TelegramRecapParser.formatDate(new Date(d));
    return year ? formatted : formatted.replace(/ \d{4}$/, '');
  };
  function range(a,b,year = true) {
    const multi = new Date(a).getUTCFullYear() !== new Date(b).getUTCFullYear();
    return (date(a,true) === date(b,true) ? '' : date(a,multi)+' — ')+date(b,year||multi);
  }

  const entrance = $('#upload'), report = $('#report'), input = $('#file'), demo = $('#demo');
  const error = $('#uploadError'), notice = $('#feedback'), overlay = $('#drop'), help = $('#instructions');
  const payload = $('#payload');
  let saved = payload.textContent;
  // Capture a pristine copy before any user-selected values ever enter the DOM.
  payload.textContent = 'null';
  const robots = $('meta[name="robots"]'), homePolicy = robots.content;
  const privatePolicy = 'noindex,nofollow,nosnippet';
  function offlinePage() {
    const copy = document.documentElement.cloneNode(true);
    all('link[rel="canonical"],meta[property^="og:"],meta[name^="twitter:"],meta[name="description"],script[type="application/ld+json"],.guide-link',copy)
      .forEach(node => node.remove());
    $('title',copy).textContent = 'Telegram Recap';
    $('meta[name="robots"]',copy).content = privatePolicy;
    const policy = $('meta[http-equiv="Content-Security-Policy"]',copy);
    policy.content = policy.content.replaceAll(" 'self'", '');
    const icon = $('link[rel="icon"][data-offline]',copy);
    if (icon) {
      icon.href = icon.dataset.offline;
      delete icon.dataset.offline;
    }
    $('#help-open',copy).setAttribute('href','#instructions');
    return '<!doctype html>\n'+copy.outerHTML;
  }
  const skeleton = offlinePage();
  const pageTitle = document.title;
  let busy = false, hideNotice, dropTimeout, generation = 0;
  function notify(message, persistent = false) {
    clearTimeout(hideNotice);
    notice.textContent = message;
    notice.hidden = !message;
    if (!persistent) hideNotice = setTimeout(() => {notice.hidden = true;}, 6000);
  }
  function showError(reason) {
    const message = reason?.message && /[А-Яа-яЁё]/.test(reason.message)
      ? reason.message : 'Не удалось прочитать файл. Выберите result.json из экспорта одного личного чата.';
    if (entrance.hidden) return notify(message);
    error.textContent = message;
    error.hidden = false;
  }
  function loading(on) {
    busy = on;
    demo.disabled = input.disabled = on;
    $('#pick span').textContent = on ? 'Считаю итоги…' : 'Загрузить экспорт';
    $('#pick').setAttribute('aria-busy', String(on));
    if (on) {
      error.hidden = true;
      error.textContent = '';
      if (entrance.hidden) notify('Считаю итоги…',true);
    }
  }
  function cleanURL() {
    if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
    if (location.search || location.hash) history.replaceState(null, '', new URL('./', location.href).pathname);
  }
  function reset() {
    generation++;
    loading(false);
    cleanURL();
    window.RecapStories?.close();
    window.RecapReactions.clear();
    report.replaceChildren();
    report.hidden = true;
    entrance.hidden = false;
    error.hidden = notice.hidden = true;
    input.value = '';
    document.title = pageTitle;
    robots.content = homePolicy;
    window.scrollTo({top:0,behavior:'instant'});
    input.focus({preventScroll:true});
  }
  async function load(file, sample = false) {
    if (busy || (!file && !sample)) return;
    const request = ++generation;
    if (help.open) help.close();
    window.RecapStories?.close();
    loading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 16));
      if (request !== generation) return;
      const source = sample ? window.sampleChat() : await window.readRecapExport(file);
      if (request !== generation) return;
      display(summarize(source, 'all'), source, sample, 'all');
    } catch (reason) { if (request === generation) showError(reason); }
    finally { if (request === generation) loading(false); }
  }
  // The actual file control covers the pink label. No scripted picker, network or server.
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    load(file);
  });
  demo.onclick = () => load(null,true);
  const plainClick = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  document.addEventListener('click', e => {
    if (!plainClick(e) || !e.target.closest('a.brand')) return;
    e.preventDefault();
    reset();
  });
  $('#help-open').onclick = e => {
    if (!plainClick(e)) return;
    e.preventDefault();
    help.showModal();
  };
  $('#help-close').onclick = () => help.close();
  help.onclose = cleanURL;
  help.onclick = e => { if (e.target === help) help.close(); };
  const endDrag = () => { overlay.hidden = true; clearTimeout(dropTimeout); };
  function drag(e) {
    const transfer = e.dataTransfer;
    if (!transfer || (transfer.types?.length && !Array.from(transfer.types).includes('Files') && !transfer.files?.length)) return;
    e.preventDefault();
    transfer.dropEffect = busy ? 'none' : 'copy';
    overlay.hidden = busy;
    clearTimeout(dropTimeout);
    dropTimeout = setTimeout(endDrag, 1200);
  }
  window.addEventListener('dragenter',drag,true);
  window.addEventListener('dragover',drag,true);
  window.addEventListener('dragleave',e => { if (!e.relatedTarget && (e.target === document || e.target === document.documentElement || !e.clientX || !e.clientY)) endDrag(); },true);
  window.addEventListener('dragend',endDrag,true);
  window.addEventListener('drop',e => {
    e.preventDefault();
    endDrag();
    if (busy) return;
    const files = e.dataTransfer?.files;
    if (files?.length !== 1) return showError(new Error('Перетащите один файл result.json или один ZIP с экспортом чата.'));
    load(files[0]);
  },true);

  function summarize(source, period) {
    const stats = window.TelegramRecapParser.parseTelegramExport(source,period);
    stats.replyCounts = stats.replySamples.map(a => a.length);
    stats.speed = [60,300,3600].map(t => stats.replySamples.map(a => a.reduce((count,secs) => count + (secs <= t),0)));
    const voice = stats.voiceDurations;
    stats.knownVoice = voice.length;
    const stride = Math.max(1,Math.ceil(voice.length / 64));
    stats.voiceBars = [];
    for (let i=0;i<voice.length;i+=stride) stats.voiceBars.push(Math.max(...voice.slice(i,i+stride)));
    stats.topStickers = stats.topStickers.map(({key,count,label,counts}) =>
      ({label, count, counts, preview:source.stickerPreviews?.[key]}));
    stats.ranks = stats.ranks.map(rank => rank.map(({emoji,count,key}) =>
      ({emoji,count,key:!!key,preview:key ? source.reactionPreviews?.[key] : undefined})));
    // Keep only the rendered aggregates and previews. No texts, message rows, paths or sender IDs.
    for (const key of ['replySamples','replies','replyByAuthor','topReactions','voiceDurations','days']) delete stats[key];
    return stats;
  }

  function download(stats) {
    const safe = JSON.stringify(stats).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
    const page = skeleton.replace(/(<script id="payload" type="application\/json">)null/, (_,open) => open+safe);
    const link = el('a');
    link.download = 'Telegram Recap '+stats.year+'.html';
    link.href = URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}));
    document.body.append(link);
    link.click();
    link.remove();
    notify('В файле есть имена, статистика и доступные превью. Тексты сообщений в него не входят.');
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
  }
  const choose = (parent, index) => all('button',parent).forEach((btn,i) => btn.setAttribute('aria-pressed',String(i===index)));
  function tabs(parent,labels,initial,action) {
    parent.setAttribute('role','group');
    labels.forEach((text,i) => {
      const button = el('button',text);
      button.onclick = () => {choose(parent,i);action(i);};
      parent.append(button);
    });
    parent.children[initial].click();
  }
  function legend(s, values) {
    return values.map((v,i) => el('span',s.names[i]+' · '+n(v),'name '+(i?'v':'l')));
  }
  function display(s, source, sample, period) {
    const root = document.importNode($('#report-template').content,true);
    const q = key => $(key,root), put = (key,text) => {q(key).textContent = text;};
    const art = q('#heroimage');
    art.src = $('#mascots').src;
    put('#brand-label',sample ? 'Telegram Recap · Демо' : 'Telegram Recap '+s.year);
    put('.eyebrow',range(s.startDate,s.endDate));
    put('h1',s.names.join(' x '));
    if (s.names.join('').length > 19) q('h1').style.fontSize = 'clamp(28px,4vw,47px)';
    if (s.year.includes('–')) put('#summary','Чат в цифрах');
    const count = window.RecapStories.count(s);
    put('.action span',amount(count,['история','истории','историй']));
    all('.launch',root).forEach(btn => btn.onclick = () => window.RecapStories.open(s,art));
    q('#again').onclick = reset;
    q('#download').onclick = () => download(s);
    q('#download').hidden = !source;
    const year = q('#year');
    if (source && s.years.length > 1) {
      year.hidden = false;
      year.add(new Option('За всё время','all'));
      s.years.forEach(y => year.add(new Option(y,y)));
      year.value = period;
      year.onchange = () => {
        try {display(summarize(source,year.value),source,sample,year.value);}
        catch (reason) {year.value = period; showError(reason);}
      };
    }
    all('.name',root).forEach(name => { name.textContent = s.names[Number(name.classList.contains('v'))]; });
    all('.kpis strong',root).forEach((k,i) => {
      const value = [n(s.total), n(s.activeDays), duration(s.medianReply), n(s.photos)][i];
      const unit = /^(\d+) (сек|мин|ч)$/.exec(value);
      if (unit) k.append(unit[1]+' ',el('small',unit[2])); else k.textContent = value;
      k.classList.toggle('long',value.length>6);
    });
    comparison(root,s);
    activity(root,s);
    shared(root,s);
    // Construct under a detached template so faulty input cannot expose a partial report.
    if (!sample) cleanURL();
    report.replaceChildren(root);
    window.RecapReactions.mount($('.reactions',report));
    report.hidden = false;
    entrance.hidden = true;
    notice.hidden = true;
    document.title = 'Telegram Recap '+s.year;
    robots.content = privatePolicy;
    window.scrollTo({top:0,behavior:'instant'});
  }

  function comparison(root,s) {
    const q = key => $(key,root), total = sum(s.replyCounts);
    q('.compare .tag').textContent = amount(total,reply);
    all('.pair>div',root).forEach((box,i) => {
      $('b',box).textContent = duration(s.medians[i]);
      $('p',box).textContent = amount(s.replyCounts[i],reply);
    });
    if (total) {
      const pctValue = q('#pct'), text = q('#pcopy');
      const tracks = all('.rate>div',root);
      tabs(q('#speedtabs'),['1 мин','5 мин','1 час'],2,i => {
        const values = s.speed[i];
        pctValue.textContent = pct(sum(values),total);
        text.textContent = ['ответов за минуту','ответов за 5 минут','ответов за час'][i];
        tracks.forEach((row,j) => {
          const base = s.replyCounts[j];
          $('i',row).style.width = (base ? values[j]*100/base : 0)+'%';
          $('b',row).textContent = pct(values[j],base);
          $('b',row).title = n(values[j])+' из '+n(base);
        });
      });
    } else {
      q('.speed').hidden = q('.rate').hidden = true;
      q('.compare .note').textContent = 'В этом периоде не было ответов в пределах шести часов. Более длинные паузы разделяют разговоры.';
    }
    const l=q('#nL'),r=q('#nV'), donut=q('.donut'), num=q('#dnum'), unit=q('#dwhat'), info=q('#roleinfo');
    tabs(q('#roletabs'),['В разговоре','За день','Все сообщения'],2,i => {
      const pair = [s.firstStarts,s.firstByDay,s.counts][i], count = sum(pair);
      l.textContent = n(pair[0]); r.textContent = n(pair[1]);
      donut.style.setProperty('--part',(100*pair[0]/count)+'%');
      num.textContent = n(count);
      num.classList.toggle('long',count>=10000);
      unit.textContent = plural(count,[['разговор','разговора','разговоров'],days,msg][i]);
      info.textContent = [
        'Новый разговор начинается после паузы дольше шести часов.',
        'Здесь учитывается первое сообщение каждого дня.',
        s.names.map((name,j) => name+' — '+pct(pair[j],count)).join(', ')+'.'
      ][i];
    });
  }

  function activity(root,s) {
    const bars = $('#bars',root), read = $('#barread',root), info = $('#barinfo',root);
    $('.legend',root).replaceChildren(...legend(s,s.counts));
    const months = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
    const weekdays = 'Понедельник Вторник Среда Четверг Пятница Суббота Воскресенье'.split(' ');
    const hours = Array.from({length:24},(_,i) => String(i).padStart(2,'0'));
    const times = hours.map(h => h+':00–'+h+':59');
    const withHours = s.hours.some(sum);
    const groups = withHours ? ['Месяцы','Дни недели','Часы'] : ['Месяцы','Дни недели'];
    tabs($('#graphTabs',root),groups,0,t => {
      const pairs = [s.months,s.week,s.hours][t];
      const labels = [s.monthLabels,week,hours.map((h,i) => i%3 ? '' : h)][t];
      const titles = [months,weekdays,times][t], max = Math.max(...pairs.map(sum));
      bars.replaceChildren();
      pairs.forEach((v,i) => {
        const count = sum(v), bar=el('button'), strip=el('span');
        bar.title = titles[i]+' · '+amount(count,msg);
        bar.setAttribute('aria-label',bar.title);
        strip.style.height = 'calc((100% - 60px) * '+(count ? Math.max(count/max,.015) : 0)+')';
        for (const x of [v[1],v[0]]) {
          const part=el('i');
          part.style.height = (count ? x*100/count : 0)+'%';
          strip.append(part);
        }
        strip.append(el('b',n(count)));
        bar.append(strip,el('em',labels[i]));
        bar.onclick = () => {
          choose(bars,i);
          read.replaceChildren(el('b',titles[i]+' · '+n(count)),...legend(s,v));
        };
        bars.append(bar);
      });
      bars.children[pairs.map(sum).indexOf(max)].click();
      info.textContent = [
        'Самый активный день — '+date(s.peakDay,true)+'. За день вы отправили '+amount(s.peakTotal,msg)+'.',
        'Здесь собраны все сообщения за каждый день недели.',
        'Часы указаны по времени из экспорта Telegram.'
      ][t];
    });

    const streak = s.longestStreak, list = streak.days, first = list[0], last = list[list.length-1];
    const title = $('.streak h3',root), description = $('.streak p',root);
    const cal = $('#calendar',root), caption = $('#dayread',root);
    if (streak.length < 2) {
      title.textContent = 'Самый активный день';
      description.textContent = date(s.peakDay,true)+' · '+amount(s.peakTotal,msg);
      caption.append(...legend(s,s.peakCounts));
      cal.hidden = true;
      return;
    }
    title.textContent = amount(streak.length,days)+' подряд';
    description.textContent = range(first.date,last.date,false)+' · '+amount(streak.total,msg);
    week.forEach(label => cal.append(el('span',label)));
    const offset = (new Date(first.date).getUTCDay()+6)%7;
    const maximum = list.reduce((max,d) => Math.max(max,d.total),0);
    function selectDay(button,d) {
      cal.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      caption.replaceChildren(el('b',date(d.date)+' · '+n(d.total)),...legend(s,d.counts));
    }
    list.forEach((d,i) => {
      const day = new Date(d.date), button = el('button',day.getUTCDate());
      if (!i) button.style.gridColumnStart = String(1+offset);
      const heat = 9+91*Math.sqrt(d.total/maximum);
      button.style.setProperty('--value',heat+'%');
      if (heat>51) button.setAttribute('data-bold','');
      button.setAttribute('aria-pressed','false');
      button.title = date(d.date,true)+' · '+amount(d.total,msg);
      button.setAttribute('aria-label',button.title);
      button.onclick = () => selectDay(button,d);
      cal.append(button);
      if (!i) selectDay(button,d);
    });
  }

  function shared(root,s) {
    const stickers = $('.sticker',root), voice = $('.voice',root), reactions = $('.reactions',root);
    stickers.hidden = !s.stickers;
    voice.hidden = !s.voices;
    reactions.hidden = !s.reactionTotal;
    if (!s.stickers || !s.voices) (s.stickers ? stickers : voice).classList.add('full');
    if (s.stickers) {
      const list = $('#stickers',root), details = $('#stickerread',root);
      $('.tag',stickers).textContent = amount(s.stickers,['отправка','отправки','отправок']);
      const emoji = s.stickerMode === 'emoji';
      if (emoji) $('h3',stickers).textContent = 'Стикеры по эмодзи';
      s.topStickers.forEach((sticker,i) => {
        const button = el('button'), tile = el('span',null,'tile');
        const plain = sticker.label === 'Стикер';
        const fallback = () => {
          tile.textContent = plain ? '№ '+(i+1) : sticker.label;
          tile.classList.toggle('plain',plain);
        };
        if (sticker.preview) {
          const img = el('img');
          img.alt = sticker.label;
          img.onerror = fallback;
          img.src = sticker.preview;
          tile.append(img);
        } else fallback();
        button.append(tile,el('b',n(sticker.count)));
        button.setAttribute('aria-label',sticker.label+' · '+amount(sticker.count,['раз','раза','раз']));
        button.onclick = () => {
          choose(list,i);
          details.replaceChildren(...legend(s,sticker.counts));
        };
        list.append(button);
      });
      if (list.firstChild) list.firstChild.click();
      else list.hidden = details.hidden = true;
      $('.note',stickers).textContent = !list.firstChild
        ? 'Для рейтинга нужен ZIP с файлами стикеров.'
        : emoji ? 'В JSON разные стикеры могут иметь один эмодзи. Чтобы сравнить сами стикеры, откройте ZIP с файлами.'
        : 'Разных стикеров в чате — '+n(s.uniqueStickers)+'.';
      if (s.unrankedStickers && list.firstChild) $('.note',stickers).append(' Без метки — '+n(s.unrankedStickers)+'.');
    }
    if (s.voices) {
      $('h3',voice).textContent = 'Голосовые';
      $('.voicebig',voice).textContent = s.knownVoice ? duration(s.voiceSeconds) : n(s.voices);
      $('p',voice).textContent = s.names.map((name,i) => name+' — '+amount(s.media[2][i],['запись','записи','записей'])).join(', ')+'.';
      const bars = $('#wave',root);
      bars.hidden = !s.knownVoice;
      s.voiceBars.forEach(v => {
        const bar = el('i');
        bar.style.height = Math.max(5,100*v/s.longestVoice)+'%';
        bar.title = duration(v);
        bars.append(bar);
      });
      $('.note',voice).textContent = s.knownVoice ?
        'Самое длинное голосовое — '+duration(s.longestVoice)+'.'+(s.voices>s.knownVoice ? ' Длительность известна для '+n(s.knownVoice)+' из '+n(s.voices)+'.' : '') :
        'В экспорте нет длительности записей.';
    }
    if (s.reactionTotal) showReactions(reactions,s);
    all('.media tbody tr',root).forEach((row,i) => {
      all('td',row).forEach((col,j) => {col.textContent = n(s.media[i][j]);});
    });
    if (!s.media.some(sum)) {
      $('.media',root).hidden = true;
      if (!s.reactionTotal) $('#shared',root).parentElement.hidden = true;
    }
  }

  function showReactions(panel,s) {
    const toggle = $('#rx-toggle',panel), list = $('.rx-ranks',panel);
    const missing = s.reactionTotal-sum(s.reactionCounts);
    $('.note',panel).textContent = amount(s.reactionTotal,['реакция','реакции','реакций'])+
      (missing ? ' · без указания автора — '+n(missing) : '');
    if (s.reactionTotal === missing) {list.hidden=true;return;}
    s.ranks.forEach((rank,i) => {
      const person = el('section',null,'rx-person'), items = el('ul',null,'rx-list');
      person.append(el('h4',s.names[i]+' · '+n(s.reactionCounts[i]),'name '+(i?'v':'l')));
      if (!rank.length) person.append(el('p','Нет реакций с этим автором.','note'));
      else person.append(items);
      list.append(person);
      rank.forEach((item,j) => {
        const li = el('li',null,'reaction');
        const glyph = el('span',null,'rx-glyph');
        const placeholder = () => glyph.replaceChildren(el('span','Своя №'+(j+1),'custom'));
        if (item.preview) {
          const isVideo = item.preview.startsWith('data:video/');
          const media = el(isVideo ? 'video' : 'img');
          if (isVideo) {
            media.autoplay = media.playsInline = media.muted = media.loop = true;
            media.setAttribute('muted','');
          } else media.alt = 'Реакция '+(j+1);
          media.onerror = placeholder;
          media.src = item.preview;
          glyph.append(media);
        } else if (item.key) placeholder();
        else {
          glyph.textContent = item.emoji;
          if (window.RecapReactions.has(item.emoji)) {
            glyph.dataset.emoji = item.emoji;
            glyph.setAttribute('role','img');
            glyph.setAttribute('aria-label',item.emoji);
          }
        }
        li.append(glyph,el('span',n(item.count),'rx-count'));
        items.append(li);
      });
    });
    if (s.ranks.some(rank => rank.some(v => v.key && !v.preview))) {
      $('.note',panel).append('. Для показа собственных эмодзи нужен ZIP с их файлами.');
    }
    toggle.hidden = !$('.rx-glyph[data-emoji],video',panel);
    function pause(value) {
      panel.classList.toggle('paused',value);
      if (panel.isConnected) window.RecapReactions.sync();
      toggle.setAttribute('aria-label',value?'Включить анимацию реакций':'Приостановить анимацию реакций');
      toggle.innerHTML = '<svg class="ic"><use href="#'+(value?'play':'pause')+'"/></svg>';
      all('video',panel).forEach(video => {
        video.autoplay = !value;
        if (value) video.pause();
        else if (video.isConnected) video.play()?.catch(() => {});
      });
    }
    toggle.onclick = () => pause(!panel.classList.contains('paused'));
    pause(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  if (saved !== 'null') {
    try {display(JSON.parse(saved),null,false,'all');}
    catch (reason) {showError(reason);}
    saved = null;
  } else {
    const params = new URLSearchParams(location.search);
    if (params.get('guide') === '1') help.showModal();
    else if (params.get('demo') === '1') load(null, true);
  }
})();
