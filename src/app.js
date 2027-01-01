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
  const languages = JSON.parse($('#translations').textContent);
  const pageData = $('#page-data');
  const pages = pageData && JSON.parse(pageData.textContent);
  pageData?.remove(); // Keep public metadata out of the offline report snapshot.
  let words = languages[document.documentElement.lang];
  const homeTitle = () => pages?.[document.documentElement.lang].title ?? 'Telegram Recap · '+words.heading;
  const english = () => document.documentElement.lang === 'en';
  const fill = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const n = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, english() ? ',' : '\u00a0');
  const pct = (a,b) => b ? (100*a/b).toFixed(1).replace(/\.0$/, '').replace('.', english() ? '.' : ',')+'%' : '—';
  const sum = pair => pair[0]+pair[1];
  function plural(value, forms) {
    if (english()) return forms[value === 1 ? 0 : 1];
    return forms[(value%100 >= 11 && value%100 <= 14) ? 2 : value%10 === 1 ? 0 : (value%10 >= 2 && value%10 <= 4 ? 1 : 2)];
  }
  const amount = (value, forms) => n(value)+' '+plural(value,forms);
  const duration = v => {
    if (v == null) return '—';
    if (v < 60) return v+' '+words.seconds;
    const h = Math.floor(v/3600), m = Math.floor(v/60)%60;
    const mins = m+' '+words.minutes;
    return h ? h+' '+words.hours+(m ? ' '+mins : '') : mins+(v%60 ? ' '+(v%60)+' '+words.shortSeconds : '');
  };
  const date = (d, year = false) => window.TelegramRecapParser.formatDate(new Date(d), year);
  function range(a,b,year = true) {
    const multi = new Date(a).getUTCFullYear() !== new Date(b).getUTCFullYear();
    return (date(a,true) === date(b,true) ? '' : date(a,multi)+(english() ? ' – ' : ' — '))+date(b,year||multi);
  }

  const entrance = $('#upload'), report = $('#report'), input = $('#file'), demo = $('#demo');
  const error = $('#uploadError'), notice = $('#feedback'), overlay = $('#drop'), help = $('#instructions');
  const languageSwitch = $('.mast .language');
  // Only project-owned dictionary entries contain markup. All data from the
  // chat is added separately as text, never interpreted as a translation.
  function translate(root) {
    all('[data-i18n]',root).forEach(node => {node.innerHTML = words[node.dataset.i18n];});
    all('[data-label]',root).forEach(node => node.setAttribute('aria-label',words[node.dataset.label]));
    all('[data-title]',root).forEach(node => {node.title = words[node.dataset.title];});
    all('.language',root).forEach(control => {
      control.lang = english() ? 'ru' : 'en';
      control.textContent = control.lang.toUpperCase();
      control.title = english() ? 'Русский' : 'English';
      control.setAttribute('aria-label',control.title);
      if (control.matches('a')) {
        control.hreflang = control.lang;
        control.setAttribute('href',english() ? '../' : 'en/');
      }
    });
  }
  function updateMetadata(page) {
    $('link[rel="canonical"]').href = page.url;
    $('script[type="application/ld+json"]').textContent = JSON.stringify(page.schema);
    // The report keeps its private robots policy until the user returns home.
    for (const [name, value] of Object.entries(page.tags)) {
      if (name === 'robots') continue;
      const attr = name.startsWith('og:') ? 'property' : 'name';
      $('meta['+attr+'="'+name+'"]').content = value;
    }
  }
  function changeLanguage() {
    const next = languageSwitch.lang;
    if (pages && /^https?:$/.test(location.protocol)) {
      const url = new URL(languageSwitch.href);
      if (new URLSearchParams(location.search).get('demo') === '1') url.search = '?demo=1';
      history.replaceState(null, '', url);
    }
    document.documentElement.lang = next;
    words = languages[next];
    if (pages) updateMetadata(pages[next]);
    if (report.hidden) document.title = homeTitle();
    translate(entrance);
    translate(help);
    translate(overlay);
    error.hidden = notice.hidden = true;
  }
  const payload = $('#payload');
  let saved = payload.textContent;
  // Capture a pristine copy before any user-selected values ever enter the DOM.
  payload.textContent = 'null';
  const robots = $('meta[name="robots"]'), homePolicy = robots.content;
  const privatePolicy = 'noindex,nofollow,nosnippet';
  function offlinePage() {
    const copy = document.documentElement.cloneNode(true);
    all('link[rel="canonical"],link[rel="alternate"],meta[property^="og:"],meta[name^="twitter:"],meta[name="description"],script[type="application/ld+json"],.guide-link',copy)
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
    const button = el('button',null,'language');
    button.type = 'button';
    $('.mast .language',copy).replaceWith(button);
    return copy;
  }
  const skeleton = offlinePage();
  let busy = false, hideNotice, dropTimeout, generation = 0;
  function notify(message, persistent = false) {
    clearTimeout(hideNotice);
    notice.textContent = message;
    notice.hidden = !message;
    if (!persistent) hideNotice = setTimeout(() => {notice.hidden = true;}, 6000);
  }
  function showError(reason) {
    const message = reason?.recap ? reason.message : words.readError;
    if (entrance.hidden) return notify(message);
    error.textContent = message;
    error.hidden = false;
  }
  function loading(on) {
    busy = on;
    demo.disabled = input.disabled = on;
    $('#pick span').textContent = on ? words.loading : words.pick;
    $('#pick').setAttribute('aria-busy', String(on));
    if (on) {
      error.hidden = true;
      error.textContent = '';
      if (entrance.hidden) notify(words.loading,true);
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
    document.title = homeTitle();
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
  languageSwitch.onclick = e => {
    if (!plainClick(e)) return;
    e.preventDefault();
    if (!busy) changeLanguage();
  };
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
    if (files?.length !== 1) return showError({recap:true, message:words.oneFile});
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
    skeleton.lang = document.documentElement.lang;
    translate(skeleton);
    translate($('#report-template',skeleton).content);
    $('noscript',skeleton).textContent = words.noScript;
    const page = ('<!doctype html>\n'+skeleton.outerHTML).replace(/(<script id="payload" type="application\/json">)null/, (_,open) => open+safe);
    const link = el('a');
    link.download = 'Telegram Recap '+stats.year+'.html';
    link.href = URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}));
    document.body.append(link);
    link.click();
    link.remove();
    notify(words.saved);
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
  function switchReport(s, source, sample, period) {
    if (busy) return;
    const selected = ['#speedtabs','#roletabs','#graphTabs','#bars','#stickers','#calendar'].map(id => {
      const index = all(id+' button', report).findIndex(b => b.getAttribute('aria-pressed') === 'true');
      return [id,index];
    });
    const paused = $('.reactions',report).classList.contains('paused');
    changeLanguage();
    if (sample) {
      source = window.sampleChat();
      s = summarize(source,period);
    }
    display(s,source,sample,period);
    for (const [id,i] of selected) if (i >= 0) all(id+' button', report)[i]?.click();
    if ($('.reactions',report).classList.contains('paused') !== paused) $('#rx-toggle',report).click();
    $('#report .language').focus({preventScroll:true});
  }
  function display(s, source, sample, period) {
    const root = document.importNode($('#report-template').content,true);
    translate(root);
    s.unnamed?.forEach((missing,i) => {if (missing) s.names[i] = words.participant+' '+(i+1);});
    s.monthLabels = window.TelegramRecapParser.shortMonths;
    for (const sticker of s.topStickers) {
      if (sticker.label === 'Стикер' || sticker.label === 'Sticker') sticker.label = words.sticker;
    }
    const q = key => $(key,root), put = (key,text) => {q(key).textContent = text;};
    const art = q('#heroimage');
    art.src = $('#mascots').src;
    put('#brand-label',sample ? 'Telegram Recap · '+words.sample : 'Telegram Recap '+s.year);
    put('.eyebrow',range(s.startDate,s.endDate));
    put('h1',s.names.join(' x '));
    if (s.names.join('').length > 19) q('h1').style.fontSize = 'clamp(28px,4vw,47px)';
    if (s.year.includes('–')) put('#summary',words.summary);
    const count = window.RecapStories.count(s);
    put('.action > span',amount(count,words.storyCount));
    all('.launch',root).forEach(btn => btn.onclick = () => window.RecapStories.open(s,art));
    q('#again').onclick = reset;
    q('.language').onclick = () => switchReport(s,source,sample,period);
    q('#download').onclick = () => download(s);
    q('#download').hidden = !source;
    const year = q('#year');
    if (source && s.years.length > 1) {
      year.hidden = false;
      year.add(new Option(words.all,'all'));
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
      const unit = i === 2 && /^(\d+) (\S+)$/.exec(value);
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
    q('.compare .tag').textContent = amount(total,words.replyCount);
    all('.pair>div',root).forEach((box,i) => {
      $('b',box).textContent = duration(s.medians[i]);
      $('p',box).textContent = amount(s.replyCounts[i],words.replyCount);
    });
    if (total) {
      const pctValue = q('#pct'), text = q('#pcopy');
      const tracks = all('.rate>div',root);
      tabs(q('#speedtabs'),words.speedTabs,2,i => {
        const values = s.speed[i];
        pctValue.textContent = pct(sum(values),total);
        text.textContent = words.speedLabels[i];
        tracks.forEach((row,j) => {
          const base = s.replyCounts[j];
          $('i',row).style.width = (base ? values[j]*100/base : 0)+'%';
          $('b',row).textContent = pct(values[j],base);
          $('b',row).title = fill(words.outOf,{count:n(values[j]),total:n(base)});
        });
      });
    } else {
      q('.speed').hidden = q('.rate').hidden = true;
      q('.compare .note').textContent = words.noReplies;
    }
    const roleTitle = q('#roleTitle');
    const l=q('#nL'),r=q('#nV'), donut=q('.donut'), num=q('#dnum'), unit=q('#dwhat'), info=q('#roleinfo');
    tabs(q('#roletabs'),words.roleTabs,2,i => {
      roleTitle.textContent = words.roleTitles[i];
      const pair = [s.firstStarts,s.firstByDay,s.counts][i], count = sum(pair);
      l.textContent = n(pair[0]); r.textContent = n(pair[1]);
      donut.style.setProperty('--part',(100*pair[0]/count)+'%');
      num.textContent = n(count);
      num.classList.toggle('long',count>=10000);
      unit.textContent = plural(count,[words.conversationCount,words.dayCount,words.messageCount][i]);
      info.textContent = [
        words.startNote,
        words.dayNote,
        s.names.map((name,j) => name+' — '+pct(pair[j],count)).join(', ')+'.'
      ][i];
    });
  }

  function activity(root,s) {
    const bars = $('#bars',root), read = $('#barread',root), info = $('#barinfo',root);
    $('.legend',root).replaceChildren(...legend(s,s.counts));
    const {months, weekdays, shortWeek:week, messageCount:msg} = words;
    const hours = Array.from({length:24},(_,i) => String(i).padStart(2,'0'));
    const times = hours.map((h,i) => english() ? (i%12||12)+':00–'+(i%12||12)+':59 '+(i<12?'AM':'PM') : h+':00–'+h+':59');
    const withHours = s.hours.some(sum);
    const groups = words.graphTabs.slice(0,withHours ? 3 : 2);
    tabs($('#graphTabs',root),groups,0,t => {
      const pairs = [s.months,s.week,s.hours][t];
      const labels = [s.monthLabels,week,hours.map((h,i) => i%3 ? '' : english() ? (i%12||12)+(i<12?'a':'p') : h)][t];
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
        fill(words.peakNote,{date:date(s.peakDay,true),count:amount(s.peakTotal,msg)}),
        words.weekNote,
        words.hourNote
      ][t];
    });

    const streak = s.longestStreak, list = streak.days, first = list[0], last = list[list.length-1];
    const title = $('.streak h3',root), description = $('.streak p',root);
    const cal = $('#calendar',root), caption = $('#dayread',root);
    if (streak.length < 2) {
      title.textContent = words.peakDay;
      description.textContent = date(s.peakDay,true)+' · '+amount(s.peakTotal,msg);
      caption.append(...legend(s,s.peakCounts));
      cal.hidden = true;
      return;
    }
    title.textContent = fill(words.streak,{count:amount(streak.length,words.dayCount)});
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
      $('.tag',stickers).textContent = amount(s.stickers,words.stickerCount);
      const emoji = s.stickerMode === 'emoji';
      if (emoji) $('h3',stickers).textContent = words.byEmoji;
      s.topStickers.forEach((sticker,i) => {
        const button = el('button'), tile = el('span',null,'tile');
        const plain = sticker.label === words.sticker;
        const fallback = () => {
          tile.textContent = plain ? words.number+(i+1) : sticker.label;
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
        button.setAttribute('aria-label',sticker.label+' · '+amount(sticker.count,words.useCount));
        button.onclick = () => {
          choose(list,i);
          details.replaceChildren(...legend(s,sticker.counts));
        };
        list.append(button);
      });
      if (list.firstChild) list.firstChild.click();
      else list.hidden = details.hidden = true;
      $('.note',stickers).textContent = !list.firstChild
        ? words.noStickers
        : emoji ? words.emojiNote
        : fill(words.distinct,{count:n(s.uniqueStickers)});
      if (s.unrankedStickers && list.firstChild) $('.note',stickers).append(' '+fill(words.unlabeled,{count:n(s.unrankedStickers)}));
    }
    if (s.voices) {
      $('h3',voice).textContent = words.voice;
      $('.voicebig',voice).textContent = s.knownVoice ? duration(s.voiceSeconds) : n(s.voices);
      $('p',voice).textContent = s.names.map((name,i) => name+' — '+amount(s.media[2][i],words.voiceCount)).join(', ')+'.';
      const bars = $('#wave',root);
      bars.hidden = !s.knownVoice;
      s.voiceBars.forEach(v => {
        const bar = el('i');
        bar.style.height = Math.max(5,100*v/s.longestVoice)+'%';
        bar.title = duration(v);
        bars.append(bar);
      });
      $('.note',voice).textContent = s.knownVoice ?
        fill(words.longest,{time:duration(s.longestVoice)})+(s.voices>s.knownVoice ?
          ' '+fill(words.known,{count:n(s.knownVoice),total:n(s.voices)}) : '') : words.noDuration;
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
    $('.note',panel).textContent = amount(s.reactionTotal,words.reactionCount)+
      (missing ? ' · '+words.unknown+' — '+n(missing) : '');
    if (s.reactionTotal === missing) {list.hidden=true;return;}
    s.ranks.forEach((rank,i) => {
      const person = el('section',null,'rx-person'), items = el('ul',null,'rx-list');
      person.append(el('h4',s.names[i]+' · '+n(s.reactionCounts[i]),'name '+(i?'v':'l')));
      if (!rank.length) person.append(el('p',words.none,'note'));
      else person.append(items);
      list.append(person);
      rank.forEach((item,j) => {
        const li = el('li',null,'reaction');
        const glyph = el('span',null,'rx-glyph');
        const placeholder = () => glyph.replaceChildren(el('span',words.custom+(j+1),'custom'));
        if (item.preview) {
          const isVideo = item.preview.startsWith('data:video/');
          const media = el(isVideo ? 'video' : 'img');
          if (isVideo) {
            media.autoplay = media.playsInline = media.muted = media.loop = true;
            media.setAttribute('muted','');
          } else media.alt = words.reaction+' '+(j+1);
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
      $('.note',panel).append('. '+words.zipNote);
    }
    toggle.hidden = !$('.rx-glyph[data-emoji],video',panel);
    function pause(value) {
      panel.classList.toggle('paused',value);
      if (panel.isConnected) window.RecapReactions.sync();
      toggle.setAttribute('aria-label',value?words.resume:words.pause);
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
