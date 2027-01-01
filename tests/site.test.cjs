'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const page = read('dist/index.html');

test('only the allowlisted public files can be deployed', () => {
  assert.deepEqual(fs.readdirSync(path.join(root, 'dist')).sort(),
    ['CNAME', 'favicon.png', 'hero.png', 'index.html']);
  assert.equal(read('CNAME'), read('dist/CNAME'));
  assert.ok(page.includes('https://' + read('CNAME').trim() + '/'));
  assert.ok(page.includes('<script id="payload" type="application/json">null</script>'));
  assert.ok(page.includes('<div id="report" class="shell" hidden></div>'));
  assert.ok(page.includes("connect-src 'none'"));
  assert.ok(!/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|indexedDB)\b/.test(page));
  assert.ok(!/data:(?:audio|video)\/\w+;base64,[A-Za-z0-9+/]{20}/.test(page));
  const assets = [...page.matchAll(/data:(?:image\/(?:png|webp)|font\/woff2);base64,([A-Za-z0-9+/=]{100,})/g)];
  const publicAssets = [
    'art/icon-64.png','art/icon-180.png','art/hero.png','fonts/Onest.woff2','fonts/Unbounded.woff2',
    'reactions/heart.webp','reactions/smile.webp','reactions/eyes.webp','reactions/tears.webp'
  ];
  const expected = new Set(publicAssets.map(file => fs.readFileSync(path.join(root,'assets',file)).toString('base64')));
  assert.equal(assets.length, expected.size);
  for (const [, data] of assets) assert.ok(expected.delete(data));
});

test('both language guides link to the public site, demo and export instructions', () => {
  for (const doc of ['README.md', 'README.ru.md']) {
    const source = read(doc);
    for (const suffix of ['', '?demo=1','?guide=1']) {
      assert.ok(source.includes('https://' + read('CNAME').trim() + '/' + suffix + ')'));
    }
    for (const [,file] of source.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      assert.ok(fs.existsSync(path.join(root, file)), file);
    }
  }
});

test('demo uses the same parser as an imported chat', () => {
  global.window = global;
  require('../src/generic-parser.js');
  require('../src/demo.js');
  const stats = TelegramRecapParser.parseTelegramExport(sampleChat());
  assert.equal(stats.names.length,2);
  assert.equal(stats.total, stats.counts[0] + stats.counts[1]);
  assert.ok(stats.medianReply > 0 && stats.reactionTotal > 0);
  assert.ok(stats.stickers > 0 && stats.voices > 0);
  assert.ok(!('peakQuestion' in stats));
});

test('90 animation frames share one clock and return to frame zero', () => {
  const pos = [...page.matchAll(/([\d.]+)%\{background-position:([\d.]+)% ([\d.]+)%\}/g)];
  assert.equal(pos.length,91);
  pos.forEach(([,time,x,y],i) => {
    assert.ok(Math.abs(Number(time) / 100 - i / 90) < 1e-8);
    assert.ok(Math.abs(Number(x) * 9 / 100 - (i % 10)) < 1e-8);
    assert.ok(Math.abs(Number(y) * 8 / 100 - (Math.floor(i / 10) % 9)) < 1e-8);
  });
});
