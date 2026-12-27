// temporary: repeats one check and says where it stalls
const fs = require('fs'), path = require('path');
let s = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8').replace(/^#!.*\n/, '');
const R = (a, b) => { if(s.split(a).length !== 2) throw new Error('no single match: ' + a); s = s.replace(a, () => b); };
const kinds = process.env.KINDS.split(','), END = +process.env.MINUTES*60e3;
R("(FULL ? 20 : 8)*60e3", '45e3');
R("let list = await plan(first);", `let list = []; for(let i = 0; i < 3000; i++) for(const k of ${JSON.stringify(kinds)}) list.push({kind: 'timelineFile', name: k});`);
R("for(let c; (c = list.shift());){", `for(let c; Date.now() - t0 < ${END} && (c = list.shift());){`);
R("  await page.goto(PAGE);", `  await page.addInitScript(() => {
    const T = window.__T = [], t0 = performance.now(), log = m => { T.push(Math.round(performance.now() - t0) + ' ' + m); if(T.length > 60) T.shift(); };
    window.__E = {};
    const VE = window.VideoEncoder;
    window.VideoEncoder = class extends VE {
      constructor(o){ const E = window.__E = {in: 0, out: 0}; super({...o, output: (...a) => { E.out++; o.output(...a); }, error: e => { log('encoder error ' + e); o.error(e); }}); E.enc = this; log('new encoder'); }
      encode(...a){ window.__E.in++; return super.encode(...a); }
      async flush(){ log('flush'); await super.flush(); log('flushed ' + __E.in + '/' + __E.out); }
    };
    const make = document.createElement;
    document.createElement = function(n, ...a){ const el = make.call(this, n, ...a); if(n === 'video'){ window.__V = el; for(const k of ['loadeddata', 'seeking', 'seeked', 'stalled', 'error', 'waiting', 'suspend', 'emptied']) el.addEventListener(k, () => log(k + ' ' + el.currentTime.toFixed(3))); } return el; };
  });
  await page.goto(PAGE);`);
R("}catch(e){ r = {fail:", `}catch(e){ if(P) console.log('STALL ' + String(e.message).slice(0,200) + ' ' + await Promise.race([P.page.evaluate(() => { const v = window.__V, E = window.__E; return JSON.stringify({now: Math.round(performance.now()), status: document.querySelector('#eStatus')?.textContent, enc: {in: E.in, out: E.out, q: E.enc?.encodeQueueSize, st: E.enc?.state}, v: v && {t: v.currentTime, seeking: v.seeking, ready: v.readyState, net: v.networkState, err: v.error?.message, dur: v.duration, src: v.src.slice(0, 20)}, hidden: document.hidden, log: window.__T}); }), new Promise(r => setTimeout(() => r('page does not answer'), 8000))]).catch(e => 'gone ' + e.message)); r = {fail:`);
if(process.env.PATCH) eval(process.env.PATCH);
module.paths.unshift(__dirname);
const m = new module.constructor(path.join(__dirname, 'run.js'), module); m.filename = path.join(__dirname, 'run.js'); m.paths = module.paths; m._compile(s, m.filename);
