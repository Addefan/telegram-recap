'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../src/generic-parser.js');
require('../src/import.js');
require('../src/demo.js');
const parser = global.TelegramRecapParser;
const parse = parser.parseTelegramExport;

function englishPage(t) {
  const previous = global.document;
  t.after(() => {
    if (previous === undefined) delete global.document;
    else global.document = previous;
  });
  global.document = {documentElement: {lang:'en'}};
  return global.document.documentElement;
}

test('switching languages changes labels and dates without touching real names or counts', t => {
  const page = englishPage(t);
  const source = [
    {from_id:'user1', from:'Маша', date:'2026-03-08T23:59:50', media_type:'sticker', sticker_id:1},
    {from_id:'user2', date:'2026-03-09T00:00:10'}
  ];
  const en = parse(source);
  assert.deepEqual(en.names, ['Маша','Participant 2']);
  assert.deepEqual(en.unnamed, [false,true]);
  assert.equal(en.topSticker, 'Sticker');
  assert.equal(parser.formatDate(en.startDate), 'March 8, 2026');
  assert.equal(parser.formatDate(en.startDate, false), 'March 8');
  assert.deepEqual(en.monthLabels, 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '));
  page.lang = 'ru';
  const ru = parse(source);
  assert.deepEqual(ru.names, ['Маша','Участник 2']);
  assert.equal(ru.topSticker, 'Стикер');
  assert.equal(parser.formatDate(en.startDate, false), '8 марта');
  assert.equal(parser.shortMonths[2], 'мар');
  assert.deepEqual(ru.counts, en.counts);
  assert.equal(ru.medianReply, en.medianReply);
  page.lang = 'en';
  assert.equal(parser.shortMonths[2], 'Mar');
});

test('the demo has localized names and identical activity in both languages', t => {
  const page = englishPage(t);
  const en = parse(sampleChat());
  page.lang = 'ru';
  const ru = parse(sampleChat());
  assert.deepEqual(en.names, ['Anna','Mike']);
  assert.deepEqual(ru.names, ['Аня','Миша']);
  for (const field of ['counts', 'firstStarts', 'medians', 'ranks', 'media']) {
    assert.deepEqual(en[field], ru[field]);
  }
});

test('parser and import errors are localized when thrown and tagged for display', async t => {
  const page = englishPage(t);
  const read = (text, name) => readRecapExport(new File([text], name));
  assert.throws(() => parse({chats:{}}), {recap:true, message:/full account/});
  assert.throws(() => parse({type:'group'}), {recap:true, message:/Groups/});
  assert.throws(() => parse([{from:'A',date:'2025-01-01'}]), {recap:true, message:/Only one person/});
  await assert.rejects(read('abc','bad.zip'), {recap:true, message:/read this ZIP/});
  await assert.rejects(read('', 'empty.json'), {recap:true, message:/empty/});
  await assert.rejects(read('?', 'result.json'), {recap:true, message:/read the JSON/});
  page.lang = 'ru';
  assert.throws(() => parse({chats:{}}), {recap:true, message:/аккаунта/});
  await assert.rejects(read('abc','bad.zip'), {recap:true, message:/прочитать ZIP/});
});
