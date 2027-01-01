'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const source = readFileSync(join(__dirname,'../src/stories.js'),'utf8');

// No browser, codec or real export is required in CI. A frame is identified
// by its media time. Exercise the same viewer controls as a user would.
function viewer(reduce = false) {
  const elements = {}, events = {}, players = [], frames = [];
  let tick;
  const noop = () => {};
  const ctx = new Proxy({
    measureText: () => ({width:100}),
    drawImage(media) { if (players.includes(media)) frames.push(media.currentTime); }
  },{get:(obj,key) => obj[key] ?? noop});
  const get = name => elements[name] ??= {
    setAttribute(k,v) {this[k]=v;}, removeAttribute(k) {delete this[k];}, hasAttribute(k) {return k in this;},
    querySelector:get, focus:noop, prepend:noop, getContext:()=>ctx,
    toDataURL:()=>String(frames.at(-1))
  };
  const dialog = Object.assign(get('viewer'),{
    addEventListener:noop, showModal(){this.open=true;},close(){this.open=false;},
    querySelectorAll:()=>Array.from({length:10},()=>({style:{}}))
  });
  const original = {tagName:'VIDEO',paused:true,readyState:2,src:'data:video/webm;base64,AAAA'};
  const glyph = {dataset:{},querySelector:()=>original};
  const document = {
    hidden:false,body:{append:noop},documentElement:{lang:'en'},
    addEventListener(type,fn){events[type]=fn;},
    querySelectorAll:()=>[{querySelector:()=>glyph}],
    createElement(tag){
      if(tag==='dialog')return dialog;
      if(tag==='canvas')return get('poster');
      assert.equal(tag,'video');
      const video={
        setAttribute:noop,removeAttribute(k){delete this[k];},load:noop,
        readyState:2,paused:true,currentTime:0,remove(){this.removed=true;},
        play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}
      };
      players.push(video);
      return video;
    }
  };
  const window = {addEventListener:noop,RecapReactions:{sync:noop},matchMedia:()=>({matches:reduce})};
  class Path2D {constructor(){return new Proxy({},{get:()=>noop});}}
  runInNewContext(source,{window,document,Path2D,clearInterval:noop,clearTimeout:noop,setTimeout:noop,
    performance:{now:()=>0},requestAnimationFrame:fn=>{tick=fn;},cancelAnimationFrame:()=>{tick=null;}});
  window.RecapStories.open({names:['A','B'],year:'2026',startDate:'2026-01-01',endDate:'2026-01-01',
    total:2,activeDays:1,firstStarts:[1,0],reactionTotal:1,ranks:[[{key:true,count:1}],[]]},null);
  return {dialog,document,events,get,original,video:players[0],frames,advance:ms=>tick?.(ms)};
}

test('custom story video loops independently, pauses, resumes and releases its source', () => {
  const {get,video,original,frames,advance,document,events}=viewer();
  assert.ok(video.loop && video.muted && video.playsInline && video.paused);
  assert.equal(video.src,original.src);
  get('#next').onclick();
  assert.ok(video.paused);
  get('#next').onclick();
  assert.ok(!video.paused && original.paused);
  video.currentTime=.1;advance(100);
  video.currentTime=.2;advance(200);
  assert.deepEqual(frames,[.1,.2]);
  get('#card').onpointerdown({button:0});
  assert.ok(video.paused);
  get('#card').onpointercancel();
  assert.ok(!video.paused);
  document.hidden=true;events.visibilitychange();assert.ok(video.paused);
  document.hidden=false;events.visibilitychange();assert.ok(!video.paused);
  get('#playbtn').onclick();advance(300);
  assert.ok(video.paused);
  assert.equal(frames.length,2);
  get('#playbtn').onclick();video.currentTime=.4;advance(400);
  const link = get('#save');
  link.onclick({currentTarget:link});
  assert.ok(video.paused);
  assert.equal(link.href,'0.4');
  get('#playbtn').onclick();
  get('#next').onclick();
  assert.ok(video.paused);
  assert.equal(video.currentTime,0);
  get('#prev').onclick();
  assert.ok(!video.paused);
  get('#exit').onclick();
  assert.ok(video.paused && video.removed && !video.src && original.paused);
});

test('reduced motion keeps the WebM still even when advancing stories', () => {
  const {video,get,advance,frames}=viewer(true);
  get('#next').onclick();get('#next').onclick();get('#playbtn').onclick();advance(100);
  assert.ok(video.paused);
  assert.deepEqual(frames,[]);
});

test('music picker lists audio extensions and rejects non-audio files', () => {
  const {dialog,get}=viewer();
  const formats=dialog.innerHTML.match(/id="local-music"[^>]+accept="([^"]+)"/)[1].split(',');
  for (const ext of ['.flac','.mp3','.m4a','.ogg','.wav','.aac','.opus']) assert.ok(formats.includes(ext));
  assert.ok(formats.every(ext=>/^\.[a-z0-9]+$/.test(ext)));
  const input=get('#local-music');
  for(const name of ['photo.jpg','video.mp4','result.json','archive.zip']){
    input.files=[{name}];
    input.onchange();
    assert.equal(get('#track').textContent,'Choose an audio file');
    assert.ok(!get('#music').src);
  }
});
