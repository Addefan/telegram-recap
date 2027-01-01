/* Reads a File from either the file picker or a drop. Only the directory,
 * result.json and referenced stickers/reactions are read from a ZIP. */
(() => {
  'use strict';
  const MiB = 1024 * 1024, jsonLimit = 64 * MiB;
  const tooLarge = ['Файл JSON больше 64 МБ. Экспортируйте один чат за меньший период.',
    'The JSON file is larger than 64 MiB. Export one chat for a shorter period.'];
  const damaged = ['Не удалось прочитать ZIP. Распакуйте архив и выберите result.json.',
    'Couldn’t read this ZIP. Unzip it and choose result.json.'];
  const unsupported = ['Распакуйте архив и выберите result.json. Это сжатие ZIP не поддерживается браузером.',
    'Your browser doesn’t support this ZIP compression method. Unzip the file and choose result.json.'];
  const split = ['Выберите цельный ZIP или распакуйте архив и откройте result.json.',
    'Choose a single ZIP file or unzip the archive and open result.json.'];
  function issue([ru, en]) {
    const message = globalThis.document?.documentElement?.lang === 'en' ? en : ru;
    return Object.assign(new Error(message), {recap:true});
  }
  const check = (v, message = damaged) => { if (!v) throw issue(message); };
  const u16 = (v, i) => v.getUint16(i, true);
  const u32 = (v, i) => v.getUint32(i, true);
  function u64(v, i) {
    const n = u32(v, i) + 4294967296 * u32(v, i + 4);
    check(Number.isSafeInteger(n));
    return n;
  }
  async function part(file, at, size) {
    check(at >= 0 && at + size <= file.size);
    const bytes = await file.slice(at, at + size).arrayBuffer();
    check(bytes.byteLength === size);
    return new DataView(bytes);
  }
  function path(name) {
    if (typeof name !== 'string' || name.length > 4096) return '';
    name = name.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
    if (/^(?:\/|\w:)|(?:^|\/)\.\.(?:\/|$)|\0/.test(name)) return '';
    return name;
  }

  async function catalog(file) {
    const start = Math.max(0, file.size - 65557);
    const tail = await part(file, start, file.size - start);
    let p = tail.byteLength - 22;
    while (p >= 0 && (u32(tail, p) !== 0x06054b50 || p + 22 + u16(tail, p + 20) !== tail.byteLength)) p--;
    check(p >= 0);
    check(!u16(tail, p + 4) && !u16(tail, p + 6) && u16(tail, p + 8) === u16(tail, p + 10), split);
    let count = u16(tail, p + 10), size = u32(tail, p + 12), offset = u32(tail, p + 16);
    if (count === 65535 || size === 0xffffffff || offset === 0xffffffff) {
      const locator = await part(file, start + p - 20, 20);
      check(u32(locator, 0) === 0x07064b50 && !u32(locator, 4) && u32(locator, 16) === 1, split);
      const large = await part(file, u64(locator, 8), 56);
      check(u32(large, 0) === 0x06064b50 && !u32(large, 16) && !u32(large, 20), split);
      count = u64(large, 32); size = u64(large, 40); offset = u64(large, 48);
    }
    check(size <= 32 * MiB && count <= 200000, ['В ZIP слишком много файлов. Распакуйте его и выберите result.json.',
      'There are too many files in this ZIP. Unzip it and choose result.json.']);
    check(offset + size <= start + p && size >= 46 * count);
    const dir = await part(file, offset, size);
    const decoder = new TextDecoder(), entries = new Map(), matches = [];
    let at = 0;
    for (let i = 0; i < count; i++) {
      check(at + 46 <= size && u32(dir, at) === 0x02014b50);
      const len = u16(dir, at + 28), extra = at + 46 + len, end = extra + u16(dir, at + 30);
      const next = end + u16(dir, at + 32);
      check(next <= size && u16(dir, at + 34) === 0, split);
      const name = path(decoder.decode(new Uint8Array(dir.buffer, at + 46, len)));
      let uncompressed = u32(dir, at + 24), packed = u32(dir, at + 20), local = u32(dir, at + 42);
      if ([uncompressed, packed, local].includes(0xffffffff)) {
        // ZIP64 stores only fields with a placeholder in the directory.
        let k = extra;
        while (k + 4 <= end && u16(dir, k) !== 1) k += 4 + u16(dir, k + 2);
        check(k + 4 <= end && u16(dir, k) === 1);
        const limit = k + 4 + u16(dir, k + 2);
        check(limit <= end);
        k += 4;
        const field = n => { if (n !== 0xffffffff) return n; check(k + 8 <= limit); k += 8; return u64(dir, k - 8); };
        uncompressed = field(uncompressed); packed = field(packed); local = field(local);
      }
      if (name && !name.startsWith('__MACOSX/') && !name.endsWith('/')) {
        const item = {local, packed, uncompressed, method:u16(dir, at + 10), flags:u16(dir, at + 8), crc:u32(dir, at + 16)};
        entries.set(name, item);
        if (/(^|\/)result\.json$/i.test(name)) matches.push(name);
      }
      at = next;
    }
    check(matches.length, ['В ZIP нет result.json. Выберите экспорт чата Telegram в формате JSON.',
      'This ZIP doesn’t contain result.json. Choose a Telegram chat exported in JSON format.']);
    check(matches.length === 1, ['В ZIP несколько файлов result.json. Выберите экспорт одного чата.',
      'This ZIP contains multiple result.json files. Choose an export of just one chat.']);
    const name = matches[0];
    return {file, entries, offset, json:entries.get(name), folder:name.slice(0, name.lastIndexOf('/') + 1)};
  }

  const crcTable = Uint32Array.from({length:256}, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n;
  });
  async function unpack(zip, item, max) {
    const {packed, uncompressed, method, local} = item;
    check(!(item.flags & 1), ['ZIP защищён паролем. Распакуйте его и выберите result.json.',
      'This ZIP is password protected. Unzip it and choose result.json.']);
    check(uncompressed <= max && packed <= max + MiB, tooLarge);
    check(method === 0 || method === 8, unsupported);
    const head = await part(zip.file, local, 30);
    check(u32(head, 0) === 0x04034b50 && u16(head, 8) === method && !(u16(head, 6) & 1));
    const at = local + 30 + u16(head, 26) + u16(head, 28);
    check(at + packed <= zip.offset && (method !== 0 || packed === uncompressed));
    const blob = zip.file.slice(at, at + packed);
    let bytes;
    if (method === 0) {
      bytes = new Uint8Array(await blob.arrayBuffer());
    } else {
      let inflate;
      try { inflate = new DecompressionStream('deflate-raw'); }
      catch { throw issue(unsupported); }
      const reader = blob.stream().pipeThrough(inflate).getReader();
      bytes = new Uint8Array(uncompressed);
      let written = 0;
      try {
        for (;;) {
          const {value, done} = await reader.read();
          if (done) break;
          // Never trust a ZIP entry's declared size as the actual limit.
          check(value.byteLength <= bytes.length - written);
          bytes.set(value, written); written += value.byteLength;
        }
        check(written === bytes.length);
      } catch {
        await reader.cancel().catch(() => {});
        throw issue(damaged);
      } finally { reader.releaseLock(); }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    check((~crc >>> 0) === item.crc);
    return bytes;
  }

  function shortWebM(bytes) {
    // Restrict video previews to small WebM stickers with a known duration.
    const header = String.fromCharCode(...bytes.subarray(0, 4096));
    if (!header.startsWith('\x1a\x45\xdf\xa3') || !header.includes('\x42\x82\x84webm') ||
        !/V_VP[89]/.test(header) || /A_(?:OPUS|VORBIS)/.test(header)) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const scale = header.search(/\x2a\xd7\xb1[\x81-\x84]/);
    let nanoseconds = 1000000;
    if (scale >= 0) {
      nanoseconds = 0;
      for (let i = 0; i < (bytes[scale + 3] & 127); i++) nanoseconds = nanoseconds * 256 + bytes[scale + 4 + i];
    }
    const duration = header.search(/\x44\x89[\x84\x88]/);
    if (duration < 0) return false;
    const ticks = bytes[duration + 2] === 0x88 ? view.getFloat64(duration + 3) : view.getFloat32(duration + 3);
    return ticks * nanoseconds > 0 && ticks * nanoseconds <= 5000000000;
  }

  function preview(bytes, video = false) {
    const matches = (i, ...values) => values.every(n => n === bytes[i++]);
    const mime = matches(0, 0xff, 0xd8, 0xff) ? 'image/jpeg' :
      matches(0, 137, 80, 78, 71, 13, 10, 26, 10) ? 'image/png' :
      matches(0, 82, 73, 70, 70) && matches(8, 87, 69, 66, 80) ? 'image/webp' :
      video && shortWebM(bytes) ? 'video/webm' : '';
    if (!mime) return '';
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return 'data:' + mime + ';base64,' + btoa(binary);
  }

  function rankReactions(ranks, reactions) {
    for (const r of reactions) {
      if (!Array.isArray(r?.recent)) continue;
      const count = Number(r.count ?? r.recent.length);
      if (!Number.isSafeInteger(count) || count <= 0) continue;
      const custom = r.type === 'custom_emoji' || (!r.emoji && !r.emoticon && r.document_id);
      const doc = custom ? path(r.document_id) : '';
      const key = doc ? 'custom:' + doc : String(r.emoji || r.emoticon || '').replace(/\ufe0f/g, '');
      const seen = new Set();
      for (const actor of r.recent) {
        const by = actor?.from_id ?? actor?.actor_id ?? actor?.from ?? actor?.actor;
        if (!by || seen.has(by) || seen.size >= count) continue;
        seen.add(by);
        if (!ranks.has(by) && ranks.size < 2) ranks.set(by, new Map());
        const rank = ranks.get(by);
        if (!rank) continue;
        if (!rank.has(key)) rank.set(key, {doc, count:0});
        rank.get(key).count++;
      }
    }
  }

  async function reactionPreviews(zip, ranks) {
    const images = Object.create(null);
    for (const rank of ranks.values()) {
      for (const {doc} of [...rank.values()].sort((a,b) => b.count - a.count).slice(0,5)) {
        if (!doc || images[doc] || !/\.(webm|webp|png|jpe?g)$/i.test(doc)) continue;
        const entry = zip.entries.get(zip.folder + doc);
        if (!entry || entry.uncompressed > MiB / 4) continue;
        try {
          const url = preview(await unpack(zip, entry, MiB / 4), /\.webm$/i.test(doc));
          if (url) images[doc] = url;
        } catch { /* Missing reaction media is optional. */ }
      }
    }
    return images;
  }

  async function augment(source, zip) {
    const data = source?.result && !source.messages ? source.result : source;
    const rows = Array.isArray(data) ? data : data?.messages;
    // Never use URLs supplied by a JSON file as preview media.
    for (const item of [source, data]) {
      if (!item || typeof item !== 'object') continue;
      delete item.stickerPreviews;
      delete item.reactionPreviews;
    }
    if (!Array.isArray(rows)) return;
    const refs = new Map(), ranking = new Map(), ranks = new Map();
    const files = zip?.entries;
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      delete row.sticker_key;
      if (!files || (row.type && row.type !== 'message')) continue;
      if (Array.isArray(row.reactions)) rankReactions(ranks, row.reactions);
      if (row.media_type !== 'sticker') continue;
      const name = path(row.file);
      if (!name) continue;
      const item = files.get(zip.folder + name);
      if (!item || !item.uncompressed || item.uncompressed > 2 * MiB) continue;
      if (!refs.has(item)) refs.set(item, []);
      refs.get(item).push(row);
    }
    if (ranks.size) source.reactionPreviews = data.reactionPreviews = await reactionPreviews(zip, ranks);
    const subtle = globalThis.crypto?.subtle;
    if (!subtle || !refs.size) return;
    // Optional media never makes an otherwise valid export unreadable.
    let budget = 96 * MiB, left = 3000;
    for (const [item, messages] of refs) {
      if (item.uncompressed > budget || item.packed > 3 * MiB || left <= 0) continue;
      budget -= Math.max(item.uncompressed, item.packed);
      left--;
      let digest;
      try { digest = await subtle.digest('SHA-256', await unpack(zip, item, 2 * MiB)); }
      catch { continue; }
      const key = 'sha256:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      for (const message of messages) message.sticker_key = key;
      const row = messages[0], thumbnail = path(row.thumbnail);
      if (!ranking.has(key)) ranking.set(key, {count:0, item, thumb:thumbnail && files.get(zip.folder + thumbnail)});
      ranking.get(key).count += messages.length;
    }
    const images = {};
    for (const [key, {item, thumb}] of [...ranking].sort((a,b) => b[1].count - a[1].count).slice(0,4)) {
      for (const entry of [item, thumb]) {
        if (!entry || entry.uncompressed > MiB / 2) continue;
        try {
          const url = preview(await unpack(zip, entry, MiB / 2));
          if (url) { images[key] = url; break; }
        } catch { /* Missing or invalid thumbnail. Keep the sticker's count. */ }
      }
    }
    source.stickerPreviews = images;
    if (source !== data) data.stickerPreviews = images;
  }

  window.readRecapExport = async file => {
    check(file?.size, ['Файл пуст. Выберите result.json или ZIP с экспортом чата.',
      'The file is empty. Choose result.json or a ZIP containing your chat export.']);
    let text, zip, source;
    if (/\.zip$/i.test(file.name)) {
      zip = await catalog(file);
      text = new TextDecoder().decode(await unpack(zip, zip.json, jsonLimit));
    } else {
      check(/\.json$/i.test(file.name), ['Выберите result.json или ZIP с экспортом чата Telegram в формате JSON.',
        'Choose result.json or a ZIP containing a Telegram chat exported in JSON format.']);
      check(file.size <= jsonLimit, tooLarge);
      text = await file.text();
    }
    try { source = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch {
      throw issue(['Не удалось прочитать JSON. Выберите исходный result.json из Telegram Desktop.',
        'Couldn’t read the JSON. Choose the original result.json from Telegram Desktop.']);
    }
    await augment(source, zip);
    return source;
  };
})();
