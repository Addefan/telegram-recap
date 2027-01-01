'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const page = read('dist/index.html');
const site = 'https://telegram.addefan.ru/';

test('only the allowlisted public files can be deployed', () => {
  assert.deepEqual(fs.readdirSync(path.join(root, 'dist')).sort(),
    ['favicon.png', 'hero.png', 'index.html']);
  assert.ok(page.includes('name="robots" content="noindex,nofollow"'));
  assert.doesNotMatch(page, /<script[^>]+ src=|<link rel="canonical"/);
  assert.ok(page.includes('<script id="payload" type="application/json">null</script>'));
  assert.ok(page.includes('<div id="report" class="shell" data-nosnippet hidden></div>'));
  assert.ok(page.includes("connect-src 'none'"));
  // Lottie ships an unused XHR loader. Pin the exact vendor code and check
  // the rest of the page independently. CSP disallows all connections.
  const vendor = read('assets/vendor/lottie_light_canvas.min.js');
  assert.equal(require('node:crypto').createHash('sha256').update(vendor).digest('hex'),
    '0930bfecb5b5dad59dd9049a139fa957e57f70e0805fc94a311204e524e45e28');
  assert.ok(page.includes(vendor));
  assert.ok(!/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|indexedDB)\b/.test(page.replace(vendor,'')));
  assert.ok(page.includes(read('assets/vendor/lottie-web.LICENSE')));
  assert.ok(page.includes(read('LICENSE')));
  assert.ok(!/data:(?:audio|video)\/\w+;base64,[A-Za-z0-9+/]{20}/.test(page));
  const assets = [...page.matchAll(/data:(?:image\/(?:png|webp)|font\/woff2);base64,([A-Za-z0-9+/=]{100,})/g)];
  const publicAssets = [
    'art/icon-64.png','art/icon-180.png','art/hero.png','fonts/Onest.woff2','fonts/Unbounded.woff2'
  ];
  const expected = new Set(publicAssets.map(file => fs.readFileSync(path.join(root,'assets',file)).toString('base64')));
  assert.equal(assets.length, expected.size);
  for (const [, data] of assets) assert.ok(expected.delete(data));
});

test('both language guides link to the public site, demo and export instructions', () => {
  for (const doc of ['README.md', 'README.ru.md']) {
    const source = read(doc);
    for (const suffix of ['', '?demo=1','guide/']) {
      assert.ok(source.includes(site + suffix + ')'));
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
