/* Pixel art sprites + in-browser sound. No external files, no fonts. */
window.PX = (function () {
  'use strict';

  var PAL = {
    a: '#6B4BA8', // purple
    b: '#9B7FE0', // light purple
    c: '#FBF3E4', // cream
    d: '#2E1F4A', // ink
    e: '#4FA46A', // green
    f: '#E8B33C', // yellow
    g: '#D65A4A', // red
    h: '#E7DDF7', // lilac
    // people: skin, hair, lip, extra clothes
    '1': '#EFC49B', // skin, light
    '2': '#D9A06B', // skin, tan
    '3': '#B47A47', // skin, brown
    '4': '#8A5836', // skin, deep
    '5': '#241A38', // hair, black
    '6': '#5A3A22', // hair, brown
    '7': '#A0522D', // hair, auburn
    '8': '#E4C46A', // hair, blonde
    '9': '#FFFFFF', // white
    k: '#C0566A', // lip
    n: '#2F8F9E', // teal
    o: '#E07FB0', // pink
    p: '#3B4C86', // navy
    N: '#B07B4E', // nose and cheek shade
    '.': null,
  };

  function sprite(rows, scale) {
    var h = rows.length, w = rows[0].length, out = [];
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y][x];
        var color = PAL[ch];
        if (!color) continue;
        out.push('<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + color + '"/>');
      }
    }
    return '<svg class="pix" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' + out.join('') + '</svg>';
  }

  var ART = {
    crown: sprite([
      '............',
      '.a........a.',
      '.aa..aa..aa.',
      '.aaa.aa.aaa.',
      '.aaaaaaaaaa.',
      '.aaaaaaaaaa.',
      '.aabaaaaaba.',
      '.aaaaaaaaaa.',
      '.dddddddddd.',
      '............',
    ]),
    trophy: sprite([
      '............',
      '.aaaaaaaaaa.',
      '.abbbbbbbba.',
      '.aabbbbbbaa.',
      '..abbbbbba..',
      '...abbbba...',
      '....abba....',
      '.....aa.....',
      '....aaaa....',
      '...aaaaaa...',
      '............',
    ]),
    clock: sprite([
      '..dddddd..',
      '.dhhhhhhd.',
      'dhhdhhhhhd',
      'dhhhdhhhhd',
      'dhhhddhhhd',
      'dhhhhhhhhd',
      'dhhhhhhhhd',
      '.dhhhhhhd.',
      '..dddddd..',
      '..........',
    ]),
    users: sprite([
      '..........',
      '..aa..aa..',
      '..aa..aa..',
      '..........',
      '.aaaa.aaa.',
      '.aaaa.aaa.',
      '.aaaa.aaa.',
      '..........',
      '..........',
      '..........',
    ]),
    check: sprite([
      '.........',
      '.......ee',
      '......eee',
      '.e...eee.',
      '.ee.eee..',
      '..eeee...',
      '...ee....',
      '.........',
      '.........',
    ]),
    star: sprite([
      '.....a.....',
      '....aaa....',
      '....aaa....',
      '.aaaaaaaaa.',
      '..aaaaaaa..',
      '...aaaaa...',
      '..aaaaaaa..',
      '..aa...aa..',
      '...........',
    ]),
    spark: sprite([
      '...f...',
      '..fff..',
      '.fffff.',
      '..fff..',
      '...f...',
    ]),
    dice: sprite([
      'dddddddd',
      'dhhhhhhd',
      'dhahhahd',
      'dhhhhhhd',
      'dhhhhhhd',
      'dhahhahd',
      'dhhhhhhd',
      'dddddddd',
    ]),
    soundOn: sprite([
      '....d...',
      '...dd..d',
      'ddddd.dd',
      'ddddd.dd',
      'ddddd.dd',
      '...dd..d',
      '....d...',
      '........',
    ]),
    soundOff: sprite([
      '....d...',
      '...dd...',
      'ddddd.dd',
      'dddddd.d',
      'ddddd.dd',
      '...dd...',
      '....d...',
      '........',
    ]),
    ghost: sprite([
      '..aaaa..',
      '.aaaaaa.',
      'aa.aa.aa',
      'aaaaaaaa',
      'aaaaaaaa',
      'aaaaaaaa',
      'a.aa.a.a',
      '........',
    ]),
    heart: sprite([
      '.aa.aa.',
      'aaaaaaa',
      'aaaaaaa',
      '.aaaaa.',
      '..aaa..',
      '...a...',
      '.......',
    ]),
  };

  /* ---------- sound (WebAudio, starts on the first tap) ---------- */
  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem('oq.muted') === '1'; } catch (e) {}


  /* Background music: a real track if it loads, the chiptune otherwise. */
  var bgmEl = null, bgmFailed = false;
  var BGM_VOL = 0.12, BGM_DUCK = 0.035;
  var bgmBlocked = false;   // the end scene owns the audio; nothing may restart the loop
  function bgmStart() {
    if (muted || bgmFailed || bgmBlocked) return false;
    try {
      if (!bgmEl) {
        bgmEl = new Audio('/audio/bgm.mp3');
        bgmEl.loop = true;
        bgmEl.volume = BGM_VOL;
        bgmEl.addEventListener('error', function () { bgmFailed = true; }, { once: true });
      }
      var pr = bgmEl.play();
      if (pr && pr.catch) pr.catch(function (e) {
        if (e && e.name === 'NotAllowedError') bgmArmRetry();
      });
      return true;
    } catch (e) { bgmFailed = true; return false; }
  }
  function bgmStop() { if (bgmEl) { try { bgmEl.pause(); } catch (e) {} } }

  // A blocked autoplay must not mean silence for good: retry on the next gesture.
  var bgmRetryArmed = false;
  function bgmArmRetry() {
    if (bgmRetryArmed) return;
    bgmRetryArmed = true;
    var handler = function () {
      off();
      if (muted || bgmFailed || bgmBlocked || !bgmEl) return;
      var p = bgmEl.play();
      if (p && p.catch) p.catch(function () {});
    };
    var off = function () {
      window.removeEventListener('pointerdown', handler, true);
      window.removeEventListener('keydown', handler, true);
      bgmRetryArmed = false;
    };
    window.addEventListener('pointerdown', handler, true);
    window.addEventListener('keydown', handler, true);
  }

  function unlock() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (ctx && !muted) musicStart();
    } catch (e) {}
  }

  function tone(freq, dur, type, vol, delay) {
    if (!ctx || muted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  var audio = {
    unlock: unlock,
    isMuted: function () { return muted; },
    setMuted: function (v) {
      muted = !!v;
      try { localStorage.setItem('oq.muted', muted ? '1' : '0'); } catch (e) {}
      if (muted) musicStop(); else musicStart();
    },
    toggle: function () { audio.setMuted(!muted); return muted; },
    tick: function (urgent) {
      duck(true);
      setTimeout(function () { duck(false); }, 200);
      tone(urgent ? 1046 : 784, 0.045, 'square', urgent ? 0.075 : 0.05);
    },
    music: { start: musicStart, stop: musicStop },
    // The end scene calls this so the background loop cannot come back under the
    // end song, not even from unlock() on the tap-to-play button or the mute toggle.
    blockBgm: function (on) { bgmBlocked = !!on; if (bgmBlocked) musicStop(); },
    tap: function () { tone(1244, 0.035, 'square', 0.05); },
    timeUp: function () { tone(659, 0.12, 'square', 0.08, 0); tone(523, 0.12, 'square', 0.08, 0.13); tone(392, 0.26, 'square', 0.08, 0.26); },
    ding: function () { tone(784, 0.09, 'triangle', 0.09, 0); tone(1046, 0.09, 'triangle', 0.09, 0.1); tone(1318, 0.18, 'triangle', 0.09, 0.2); },
    start: function () { tone(523, 0.08, 'square', 0.08, 0); tone(784, 0.08, 'square', 0.08, 0.09); tone(1046, 0.14, 'square', 0.08, 0.18); },
  };

  /* ---------- people avatars: 8 women, 8 men, drawn on the same 11x11 grid ----------
     A = hair/headwear, S = skin, D = eye, M = mouth, C = clothes, B = cap brim.
     Each cut is a different silhouette, so the picker reads as different people. */
  var BUST = {
    short: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    buzz: [
      '...AAAAA...',
      '..ASSSSSA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    side: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..AASSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    curly: [
      '..AAAAAAA..',
      '.AAAAAAAAA.',
      '.AASSSSSAA.',
      '.AASDSDSAA.',
      '.AASSSSSAA.',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    bun: [
      '....AAA....',
      '...AAAAA...',
      '..AAAAAAA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.'
    ],
    pony: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..ASSSSSAA.',
      '..ASDSDSA.A',
      '..ASSSSSA.A',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    pigtail: [
      '...AAAAA...',
      '..AAAAAAA..',
      'AA.AASSSA.AA',
      'AA.AASDSA.AA',
      'AA.AASSSA.AA',
      '..AASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    long: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '..ASSSSSA..',
      '.AACCCCCAA.',
      '.AACCCCCAA.',
      '.A.CCCCC.A.',
      '...CCCCC...'
    ],
    bob: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '.AASSMSSAA.',
      '.AA.SSS.AA.',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    scarf: [
      '...AAAAA...',
      '..AAAAAAA..',
      '.AASSSSSAA.',
      '.AASDSDSAA.',
      '.AASSSSSAA.',
      '.AASSMSSAA.',
      '..ASSSSSA..',
      '..ACCCCCA..',
      '.AACCCCCAA.',
      '.AA.CCC.AA.',
      '...CCCCC...'
    ],
    cap: [
      '...AAAAA...',
      '..AAAAAAA..',
      '..AAAAAAAAB',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.',
      '..CCCCCCC..'
    ],
    manbun: [
      '......AAA..',
      '...AAAAAA..',
      '..AAAAAAA..',
      '..ASSSSSA..',
      '..ASDSDSA..',
      '..ASSSSSA..',
      '..ASSMSSA..',
      '...SSSSS...',
      '..CCCCCCC..',
      '.CCCCCCCCC.',
      '.CCCCCCCCC.'
    ]
  };

  // hair, skin, clothes, cut, and the face details that say woman or man
  var PEOPLE = [
    { hair: '5', skin: '2', shirt: 'o', cut: 'long', lip: true, tag: 'f' },
    { hair: '6', skin: '1', shirt: 'n', cut: 'bun', lip: true, tag: 'f' },
    { hair: '8', skin: '1', shirt: 'a', cut: 'pony', lip: true, tag: 'f' },
    { hair: '5', skin: '4', shirt: 'f', cut: 'curly', lip: true, tag: 'f' },
    { hair: 'h', skin: '2', shirt: 'b', cut: 'scarf', lip: true, tag: 'f' },
    { hair: '7', skin: '1', shirt: 'e', cut: 'bob', lip: true, tag: 'f' },
    { hair: '5', skin: '4', shirt: 'g', cut: 'pigtail', lip: true, tag: 'f' },
    { hair: '5', skin: '3', shirt: 'p', cut: 'bun', lip: true, tag: 'f' },
    { hair: '5', skin: '2', shirt: 'b', cut: 'short', tag: 'm' },
    { hair: '6', skin: '1', shirt: 'e', cut: 'buzz', tag: 'm' },
    { hair: '5', skin: '4', shirt: 'f', cut: 'curly', beard: true, tag: 'm' },
    { hair: '8', skin: '1', shirt: 'g', cut: 'side', glasses: true, tag: 'm' },
    { hair: '5', skin: '4', shirt: 'c', cut: 'short', beard: true, tag: 'm' },
    { hair: 'a', skin: '2', shirt: 'a', cut: 'cap', tag: 'm' },
    { hair: '6', skin: '3', shirt: 'n', cut: 'curly', beard: true, tag: 'm' },
    { hair: '5', skin: '2', shirt: 'p', cut: 'manbun', tag: 'm' }
  ];

  function bustRows(p) {
    var out = BUST[p.cut].map(function (row) {
      return row.replace(/A/g, p.hair).replace(/S/g, p.skin).replace(/B/g, p.hair)
        .replace(/M/g, p.lip ? 'k' : 'd').replace(/C/g, p.shirt);
    });
    // women: lined eyes (a hair-coloured pixel at each outer corner); men: wider shoulders
    if (p.lip) {
      var r3 = out[3].split(''); if (r3[3] === p.skin) r3[3] = p.hair; if (r3[7] === p.skin) r3[7] = p.hair;
      out[3] = r3.join('');
    } else {
      if (out[8].indexOf('C') >= 0) out[8] = 'C' + out[8].replace(/^\.+|\.+$/g, '') + 'C';
      if (out[9].indexOf('C') >= 0) out[9] = 'C' + out[9].replace(/^\.+|\.+$/g, '') + 'C';
    }
    // a nose pixel in the middle of the face gives it real features
    var r4 = out[4].split(''); if (r4[5] === p.skin) { r4[5] = 'N'; out[4] = r4.join(''); }
    // beard: hair round the mouth and along the jaw
    if (p.beard) {
      var row5 = out[5].split('');
      row5[2] = p.hair; row5[4] = p.hair; row5[6] = p.hair;
      out[5] = row5.join('');
      out[6] = out[6].replace(/.../, p.hair + p.hair + p.hair);
    }
    // glasses: a dark bar across both eyes
    if (p.glasses) out[3] = out[3].replace(/SDSDS/, 'D' + p.skin + 'D' + p.skin + 'D');
    return out;
  }

  var AVATARS = PEOPLE.map(bustRows);

  var AVATAR_IDS = AVATARS.map(function (_, i) { return 'av' + i; });
  AVATARS.forEach(function (rows, i) { ART['av' + i] = sprite(rows); });

  function avatarFor(id) {
    var s = String(id || '');
    var h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return ART['av' + (h % AVATARS.length)];
  }

  /* ---------- background music: a short silly 8-bit loop ---------- */
  var MUS = { on: false, timer: null, next: 0, step: 0, bus: null };
  var MEL = [523, 0, 659, 784, 0, 659, 523, 0, 587, 0, 698, 880, 0, 784, 698, 0];
  var BASS = [131, 0, 131, 0, 165, 0, 165, 0, 147, 0, 147, 0, 175, 0, 175, 0];
  var STEP = 0.235;

  function bus() {
    if (!ctx) return null;
    if (!MUS.bus) {
      MUS.bus = ctx.createGain();
      MUS.bus.gain.value = 0.045;
      MUS.bus.connect(ctx.destination);
    }
    return MUS.bus;
  }

  function blip(freq, at, dur, type, vol, dest) {
    try {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(at);
      osc.stop(at + dur + 0.02);
    } catch (e) {}
  }

  function musicPump() {
    if (!MUS.on || !ctx || muted) return;
    var b = bus();
    if (!b) return;
    var horizon = ctx.currentTime + 0.6;
    while (MUS.next < horizon) {
      var i = MUS.step % 16;
      if (MEL[i]) blip(MEL[i], MUS.next, STEP * 0.7, 'square', 0.05, b);
      if (BASS[i]) blip(BASS[i], MUS.next, STEP * 0.9, 'triangle', 0.075, b);
      if (i % 4 === 2) blip(1500, MUS.next, 0.025, 'square', 0.018, b);
      MUS.step += 1;
      MUS.next += STEP;
    }
  }

  function musicStart() {
    if (bgmBlocked) return;
    if (bgmStart()) return;
    if (!ctx || muted || MUS.on) return;
    MUS.on = true;
    MUS.step = 0;
    MUS.next = ctx.currentTime + 0.15;
    if (!MUS.timer) MUS.timer = setInterval(musicPump, 120);
    musicPump();
  }

  function musicStop() {
    bgmStop();
    MUS.on = false;
    if (MUS.timer) { clearInterval(MUS.timer); MUS.timer = null; }
  }

  // The per-second tick has to cut through, so the loop drops while it plays.
  function duck(on) {
    if (bgmBlocked) return;   // the end scene owns the audio
    if (bgmEl) { try { bgmEl.volume = on ? BGM_DUCK : BGM_VOL; } catch (e) {} }
    if (!MUS.bus || !ctx || !MUS.on) return;
    try {
      MUS.bus.gain.cancelScheduledValues(ctx.currentTime);
      MUS.bus.gain.setTargetAtTime(on ? 0.012 : 0.045, ctx.currentTime, 0.04);
    } catch (e) {}
  }

  function avatarRowsFor(id, fallbackIndex) {
    var i = AVATAR_IDS.indexOf(id);
    if (i < 0) i = Math.abs(Number(fallbackIndex) || 0) % AVATARS.length;
    return AVATARS[i];
  }
  function avatarCfg(id, fallbackIndex) {
    var i = AVATAR_IDS.indexOf(id);
    if (i < 0) i = Math.abs(Number(fallbackIndex) || 0) % PEOPLE.length;
    return PEOPLE[i];
  }

  return { art: ART, audio: audio, sprite: sprite, avatarFor: avatarFor, avatars: AVATAR_IDS,
    pal: PAL, avatarRowsFor: avatarRowsFor, avatarCfg: avatarCfg, people: PEOPLE,
    avatarRows: function (i) { return AVATARS[Math.abs(i | 0) % AVATARS.length]; } };

})();
