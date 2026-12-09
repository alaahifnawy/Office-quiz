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

  /* ---------- animal avatars: 12 animals, each in any of 8 colours ----------
     A = body (the player's colour), B = shade, C = highlight, D = ink,
     W = white, K = accent (beak, nose, horn - fixed per animal). */
  var ANIMALS = [
    { id: 'cat', name: 'قطة', rows: [
      '................',
      '.....A....A.....',
      '....ARA..ARA....',
      '...AAAAAAAAAA...',
      '....AAAAAAAA....',
      '...AEEAAAAEEA...',
      '...AEEAAAAEEA...',
      '...AAAAAAAAAA...',
      '.KKAAAARRAAAAKK.',
      '....AAAAAAAA....',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '....AAAAAAAAA...',
      '....AAAAAAAAA...',
      '....AAAAAAAAA...',
      '.....AAAAAAAA...'
    ] },
    { id: 'dog', name: 'كلب', rows: [
      '................',
      '................',
      '................',
      '...BBAAAAAABB...',
      '...BAAAAAAAAB...',
      '...BEEAAAAEEB...',
      '...AEEAAAAEEA...',
      '...BAAWKKWAAB...',
      '...BAAWWWWAAA...',
      '.....AAAAAAAA...',
      '.....AAAAAAAA...',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '.....AAAAAAA....',
      '.....A.A.A.A....',
      '.....A.A.A.A....'
    ] },
    { id: 'fox', name: 'تعلب', rows: [
      '....AA....AAA...',
      '...ARR....RR....',
      '...ARR....RR....',
      '...AAAAAAA......',
      '....AAAAAAAA....',
      '....EEAAAAEE....',
      '...AEEAAAAEEA...',
      '....AAWWWWAA....',
      '....AAWWWWAA....',
      '......WKKW......',
      '.....AAAAAA.....',
      '.....AAAAAA.AA..',
      '....AAAAAAAAAWW.',
      '.....AAAAAAAAWW.',
      '.....AAAAAAAAA..',
      '.....AA..AA.....'
    ] },
    { id: 'bear', name: 'دب', rows: [
      '................',
      '...BB......BB...',
      '...BB......BB...',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '...AAEEAAEEAA...',
      '...AAAAAAAAAA...',
      '...AAACKKCAAA...',
      '...AAACCCCAAA...',
      '....AAAAAAAA....',
      '..AA.AAAAAA.AA..',
      '..AAAAAAAAAAAA..',
      '..AAAAAAAAAAAA..',
      '....AAAAAAAA....',
      '....AAAAAAAA....',
      '....AAA..AAA....'
    ] },
    { id: 'rabbit', name: 'أرنب', rows: [
      '....AA....AA....',
      '....RR....RR....',
      '....RR....RR....',
      '....RR....RR....',
      '....RR....RR....',
      '....AAAAAAAA....',
      '....AAAAAAAA....',
      '....AEEAAEEA....',
      '...AAAAAAAAAA...',
      '....AAARRAAA....',
      '....AAAWWAAA....',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '.....AA..AA.....'
    ] },
    { id: 'panda', name: 'باندا', rows: [
      '................',
      '...KK......KK...',
      '...KK......KK...',
      '.....AAAAAA.....',
      '....KKAAAAKK....',
      '...AKWAAAAWKA...',
      '...AKKAAAAKKA...',
      '...AAAWKKWAAA...',
      '...AAAWWWWAAA...',
      '....AAAAAAAA....',
      '.....AWWWWA.....',
      '....AAWWWWAA....',
      '...AAAWWWWAAA...',
      '....AAAAAAAA....',
      '.....KKAAKK.....',
      '.....KK..KK.....'
    ] },
    { id: 'frog', name: 'ضفدع', rows: [
      '................',
      '................',
      '...WWW....WWW...',
      '...WEW....WEW...',
      '................',
      '.....AAAAAA.....',
      '...AAKAAAAKAA...',
      '...AAAKKKKAAA...',
      '...AAAAAAAAAA...',
      '...AAAAAAAAAA...',
      '...AAAAAAAAAA...',
      '...AAAAAAAAAA...',
      '.AA.AAAAAAAA.AA.',
      '.AA.AAAAAAAA.AA.',
      '....AAAAAAAA....',
      '....AAA..AAA....'
    ] },
    { id: 'penguin', name: 'بطريق', rows: [
      '................',
      '......AAAA......',
      '.....AAAAAA.....',
      '.....AEAAEA.....',
      '....AAAAAAAA....',
      '.....AAOOAA.....',
      '.....AAAAAA.....',
      '....AAWWWWAA....',
      '...OAAWWWWAAO...',
      '...OAAWWWWAAO...',
      '...OAAWWWWAAO...',
      '...OAAWWWWAAO...',
      '...AAAWWWWAAA...',
      '....AAAAAAAA....',
      '....AOOAAOOA....',
      '.....OOAAOO.....'
    ] },
    { id: 'owl', name: 'بومة', rows: [
      '....B......B....',
      '....B......B....',
      '.....AAAAAA.....',
      '....AWAAAAWA....',
      '...AWWWAAWWWA...',
      '...WWEWWWWEWW...',
      '...AWWWAAWWWA...',
      '...AAWAOOAWAA...',
      '...AAAAOOAAAA...',
      '...AAAAAAAAAA...',
      '...AAACCCCAAA...',
      '...AAABCCBAAA...',
      '....AACCCCAA....',
      '.....AABAAA.....',
      '.....OO..OO.....',
      '.....OO..OO.....'
    ] },
    { id: 'gazelle', name: 'غزالة', rows: [
      '....KK....KK....',
      '...KK......KK...',
      '...K........K...',
      '..A..AAAAAA..A..',
      '..A.AAAAAAAA.A..',
      '...AEEAAAAEEA...',
      '...AEEAAAAEEA...',
      '...AAAWWWWAAA...',
      '....AAWKKWAA....',
      '.....AAAAAA.....',
      '......AAAA......',
      '....AAAAAAAA....',
      '....AAAAAAAA....',
      '....AAAAAAAA....',
      '....AA....AA....',
      '....AA....AA....'
    ] },
    { id: 'lion', name: 'أسد', rows: [
      '................',
      '......BBBB......',
      '....BBBBBBBB....',
      '...BBBAAAABBB...',
      '..BBBAAAAAABBB..',
      '..BBAEEAAEEABB..',
      '..BBAEEAAEEABB..',
      '.BBAAAAAAAAAABB.',
      '..BBAACCCCAABB..',
      '..BBAACKKCAABB..',
      '..BBBACCCCABBB..',
      '...BBAAAAAABBB..',
      '....BAAAAAAAA...',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '.....AA..AA.....'
    ] },
    { id: 'pigeon', name: 'حمامة', rows: [
      '................',
      '........A.......',
      '......AAAAA.....',
      '......AAEAOO....',
      '......AAAAOO....',
      '......AAAAA.....',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '...AABBBBAAAA...',
      '...AABBBBAAAA...',
      '...AABBBBAABBB..',
      '...AABBBBAABBB..',
      '...AAAAAAAAAA...',
      '....AAAAAAAA....',
      '.....AOAAOA.....',
      '......O..O......'
    ] }
  ];

  // eight colours, so two people with the same animal still look different
  var COLORS = ['#6B4BA8', '#2F8F9E', '#4FA46A', '#E8B33C', '#E07A3C', '#D65A4A', '#E07FB0', '#4A7BC8'];

  // markings stay the same whatever colour the player picks
  var ACCENT = { K: '#241A38', E: '#241A38', W: '#FBF3E4', O: '#E8A33C', R: '#E07FB0', D: '#2E1F4A' };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r0 = (n >> 16) & 255, g0 = (n >> 8) & 255, b0 = n & 255;
    var f = function (v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); };
    return '#' + ((1 << 24) + (f(r0) << 16) + (f(g0) << 8) + f(b0)).toString(16).slice(1);
  }

  function parseAvatar(id) {
    var s = String(id == null ? '' : id);
    var parts = s.split(':');
    var ai = -1;
    for (var i = 0; i < ANIMALS.length; i++) if (ANIMALS[i].id === parts[0]) ai = i;
    if (ai < 0) {
      // legacy ids (av0, av7, ...) and free text still land on an animal and a colour
      var h = 7;
      for (var j = 0; j < s.length; j++) h = (h * 31 + s.charCodeAt(j)) >>> 0;
      ai = h % ANIMALS.length;
      return { animal: ANIMALS[ai].id, index: ai, color: (h >> 5) % COLORS.length };
    }
    var c = parseInt(parts[1], 10);
    if (!(c >= 0 && c < COLORS.length)) c = 0;
    return { animal: ANIMALS[ai].id, index: ai, color: c };
  }

  function avatarColors(color) {
    var main = COLORS[color] || COLORS[0];
    return { A: main, B: shade(main, -0.32), C: shade(main, 0.34), D: ACCENT.D, E: ACCENT.E, W: ACCENT.W, K: ACCENT.K, O: ACCENT.O, R: ACCENT.R };
  }

  function avatarInfo(id) {
    var p = parseAvatar(id);
    return { animal: p.animal, color: p.color, rows: ANIMALS[p.index].rows, colors: avatarColors(p.color) };
  }

  // the picker / list version: one svg, coloured
  function animalArt(animalId, color) {
    var a = null;
    for (var i = 0; i < ANIMALS.length; i++) if (ANIMALS[i].id === animalId) a = ANIMALS[i];
    if (!a) a = ANIMALS[0];
    var cols = avatarColors(color);
    var out = [];
    a.rows.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var c = cols[row[x]];
        if (c) out.push('<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + c + '"/>');
      }
    });
    return '<svg class="pix" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' + out.join('') + '</svg>';
  }

  var AVATAR_IDS = ANIMALS.map(function (a) { return a.id + ':0'; });
  ANIMALS.forEach(function (a) { ART[a.id] = animalArt(a.id, 0); });

  function avatarFor(id) {
    var p = parseAvatar(id);
    return animalArt(p.animal, p.color);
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

  return { art: ART, audio: audio, sprite: sprite, avatarFor: avatarFor, avatars: AVATAR_IDS,
    pal: PAL, animals: ANIMALS, colors: COLORS,
    parseAvatar: parseAvatar, avatarInfo: avatarInfo, animalArt: animalArt };

})();
