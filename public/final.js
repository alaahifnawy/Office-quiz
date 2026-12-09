/* The final winners scene: a Cairo rooftop at dusk, matched to the reference
   (indigo-to-orange sky, purple skyline, tall pigeon tower, laundry, pigeon flocks).
   Everything is drawn in code as SVG rects; the music drives the motion. */
window.FINAL = (function () {
  'use strict';

  var W = 320, H = 220;

  var C = {
    ink: '#2E1F4A', white: '#FFFFFF', cream: '#FBF3E4', lilac: '#E7DDF7',
    // sky, top to horizon
    sky: ['#2B1E52', '#33235E', '#3D2870', '#4A2C7C', '#5A2F86', '#6E338C', '#84388E',
          '#9C3E8C', '#B44884', '#C85479', '#D9636B', '#E5765C', '#EE8C52', '#F2A34E'],
    cloudA: '#E68BC0', cloudB: '#A468BE', cloudC: '#F2A8CF',
    star: '#F5E7FF',
    far: '#4A3178', mid: '#3B2668', near: '#2E1D57', roof: '#241645',
    towerWood: '#8A5A3A', towerWood2: '#6E4429', towerBrick: '#7A4B36', towerBrick2: '#5E3728',
    pigeon: '#9FC6E8', pigeonDark: '#5C7FA8', pigeonWing: '#E8F2FB',
    cloths: ['#D65A4A', '#4A7BC8', '#4FA46A', '#E8B33C', '#E07FB0'],
    sun: '#FFD98A'
  };

  var SKIN = ['#D9A06B', '#C68B58', '#B47A47', '#8E5B32'];
  var HAIR = ['#2E1F4A', '#4A3222', '#6B4BA8', '#8A5A3A', '#1F1633'];
  var SHIRT = ['#6B4BA8', '#4FA46A', '#E8B33C', '#D65A4A', '#4A7BC8', '#B85C9E'];
  var PANTS = ['#3E2E63', '#5A4A85', '#6E5C9E', '#2A2438'];

  function hash(s) {
    var h = 2166136261;
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }

  function r(x, y, w, h, fill, extra) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"' + (extra || '') + '/>';
  }
  function escapeXml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ---------------- human sprite, 8x10 at scale 2 ---------------- */
  function human(x, y, seed, s) {
    var h = hash(seed);
    var skin = SKIN[h % SKIN.length];
    var hair = HAIR[(h >> 3) % HAIR.length];
    var shirt = SHIRT[(h >> 7) % SHIRT.length];
    var pants = PANTS[(h >> 11) % PANTS.length];
    var style = (h >> 15) % 3;             // 0 short, 1 long, 2 cap
    var head = style === 2 ? shirt : hair;
    var out = '';
    var put = function (px, py, pw, ph, col) { out += r(x + px * s, y + py * s, pw * s, ph * s, col); };
    put(1, 0, 6, 1, head);                 // hair top
    put(1, 1, 1, 2, head); put(6, 1, 1, 2, head);
    put(2, 1, 4, 3, skin);                 // face
    put(2, 2, 1, 1, C.ink); put(5, 2, 1, 1, C.ink);   // eyes
    put(3, 3, 2, 1, '#B07B4E');            // mouth
    put(2, 4, 4, 1, skin);                 // neck / chin
    put(1, 4, 6, 1, shirt);                // shoulders
    put(1, 5, 6, 2, shirt);                // body
    put(0, 4, 1, 3, shirt); put(7, 4, 1, 3, shirt);   // arms
    put(0, 7, 1, 1, skin); put(7, 7, 1, 1, skin);     // hands
    put(2, 7, 2, 2, pants); put(4, 7, 2, 2, pants);   // legs
    put(2, 9, 2, 1, C.ink); put(4, 9, 2, 1, C.ink);   // shoes
    if (style === 1) { put(0, 1, 1, 3, hair); put(7, 1, 1, 3, hair); put(0, 3, 1, 2, hair); put(7, 3, 1, 2, hair); }
    if (style === 2) { put(0, 0, 8, 1, head); put(7, 0, 1, 1, head); }
    return out;
  }

  /* ---------------- pigeon sprite, 5x4 ---------------- */
  // side-on flying pigeon: body, head, and two swept wings
  function pigeon(x, y, flip) {
    var o = '';
    var pale = '#CFE4F5', body = C.pigeon, dark = C.pigeonDark, wing = '#F2F8FF';
    var px = function (dx, dy, w, h, col) { return r(x + (flip ? -dx - w + 7 : dx), y + dy, w, h, col); };
    o += px(1, 0, 1, 1, wing) + px(5, 0, 1, 1, wing);
    o += px(1, 1, 2, 1, pale) + px(4, 1, 2, 1, pale);
    o += px(2, 2, 2, 1, wing) + px(4, 2, 1, 1, wing);
    o += px(2, 2, 4, 2, body);
    o += px(3, 3, 3, 1, pale);
    o += px(1, 3, 2, 1, dark);
    o += px(5, 1, 2, 2, dark);
    o += px(6, 2, 1, 1, '#FFFFFF');
    return o;
  }

  function perchPigeon(x, y) {
    return '<g class="fin-dance" data-px="' + x + '" data-py="' + y + '" transform="translate(' + x + ',' + y + ')">' +
      r(0, 2, 6, 4, C.pigeon) + r(1, 1, 3, 1, C.pigeon) + r(4, 1, 2, 2, C.pigeonDark) +
      r(1, 2, 3, 2, C.pigeonWing) + r(0, 6, 1, 1, C.pigeonDark) + r(4, 6, 1, 1, C.pigeonDark) + '</g>';
  }

  function flock(x, y, n, dir, cls) {
    var out = '<g class="fin-flock ' + cls + '"><g transform="translate(' + x + ',' + y + ')">';
    for (var i = 0; i < n; i++) {
      var row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
      out += pigeon(side * row * 7 * dir, row * 5, dir < 0);
    }
    out += '</g></g>';
    return out;
  }

  /* ---------------- skyline ---------------- */
  function skyline() {
    var s = '';
    var base = 176;
    // pyramids on the left
    var pyr = function (px, py, w, h, col) {
      var out = '', step = 3;
      for (var yy = 0; yy < h; yy += step) {
        var ww = Math.round(w * (1 - yy / h));
        out += r(px + Math.round((w - ww) / 2), py + yy, ww, step, col);
      }
      return out;
    };
    s += pyr(6, 128, 46, 48, C.far);
    s += pyr(44, 140, 34, 36, C.mid);
    // far blocks
    s += r(0, 160, 40, base - 160, C.far) + r(34, 152, 26, base - 152, C.far);
    s += r(86, 148, 34, base - 148, C.mid) + r(118, 156, 30, base - 156, C.far);
    s += r(200, 150, 40, base - 150, C.mid) + r(238, 144, 26, base - 144, C.far);
    s += r(262, 152, 58, base - 152, C.mid);
    // minarets
    s += r(178, 116, 5, base - 116, C.mid) + r(176, 112, 9, 4, C.mid) + r(179, 104, 3, 8, C.mid) + r(178, 100, 5, 4, C.mid);
    s += r(248, 124, 4, base - 124, C.far) + r(246, 120, 8, 4, C.far) + r(248, 112, 4, 8, C.far);
    // near rooftops with water tanks and aerials
    s += r(0, 168, 320, base - 168, C.near);
    s += r(58, 162, 14, 6, C.near) + r(150, 164, 12, 4, C.near) + r(230, 166, 16, 2, C.near);
    s += r(66, 156, 6, 6, C.roof) + r(67, 154, 4, 2, C.roof);           // water tank
    s += r(236, 158, 7, 6, C.roof) + r(237, 156, 5, 2, C.roof);
    s += r(96, 150, 1, 12, C.roof) + r(93, 152, 7, 1, C.roof) + r(94, 156, 5, 1, C.roof);
    s += r(214, 154, 1, 10, C.roof) + r(211, 156, 7, 1, C.roof);
    // satellite dishes bolted to walls
    s += r(60, 150, 2, 8, '#4E3A7A') + r(56, 146, 9, 5, '#6E5C9E') + r(58, 147, 5, 3, '#8E7BBE') + r(64, 148, 2, 1, '#4E3A7A');
    s += r(120, 146, 2, 6, '#4E3A7A') + r(117, 142, 8, 5, '#6E5C9E') + r(119, 143, 4, 3, '#8E7BBE');
    // air-conditioning boxes
    s += r(100, 156, 12, 7, '#5C4C86') + r(101, 157, 10, 1, '#3E3163') + r(101, 159, 10, 1, '#3E3163') + r(101, 161, 10, 1, '#3E3163');
    s += r(232, 160, 11, 6, '#5C4C86') + r(233, 161, 9, 1, '#3E3163') + r(233, 163, 9, 1, '#3E3163');
    // wooden shutters
    s += r(140, 152, 14, 10, '#3E3163') + r(141, 153, 5, 8, '#6E4429') + r(148, 153, 5, 8, '#6E4429');
    for (var sh = 0; sh < 4; sh++) { s += r(141, 154 + sh * 2, 5, 1, '#4A2E1B') + r(148, 154 + sh * 2, 5, 1, '#4A2E1B'); }
    // doorway with a step, and a cat sitting on it
    s += r(16, 164, 14, 12, '#1A1033') + r(15, 175, 16, 2, '#4E3A7A');
    s += r(24, 170, 4, 3, '#2E1F4A') + r(27, 168, 2, 2, '#2E1F4A') + r(23, 172, 1, 2, '#2E1F4A');
    return s;
  }

  /* ---------------- the pigeon tower ---------------- */
  function tower() {
    var s = '';
    var tiers = [
      { y: 145, w: 52 }, { y: 126, w: 48 }, { y: 108, w: 44 }, { y: 90, w: 40 }, { y: 74, w: 36 }
    ];
    // brick base with slats and a dark doorway
    s += r(148, 176, 52, 30, C.towerBrick);
    for (var i = 0; i < 8; i++) s += r(150 + i * 6, 178, 2, 26, C.towerBrick2);
    s += r(166, 190, 12, 16, C.roof);
    s += r(146, 174, 56, 3, C.towerBrick2);
    // lattice body: vertical rails + thin horizontal perches
    tiers.forEach(function (t, i) {
      var x0 = 174 - t.w / 2;
      s += r(x0, t.y, 2, 16, C.towerWood);
      s += r(x0 + t.w - 2, t.y, 2, 16, C.towerWood);
      for (var k = 0; k < 4; k++) {
        s += r(x0 - 2, t.y + k * 5, t.w + 4, 1, k % 2 ? C.towerWood2 : C.towerWood);
      }
      if (i < tiers.length - 1) {
        s += r(x0 - 1, t.y + 16, t.w + 2, 2, C.towerWood2);
      }
    });
    // top platform
    s += r(132, 66, 76, 5, C.towerWood) + r(132, 66, 76, 1, C.towerWood2) + r(132, 70, 76, 2, C.towerWood2);
    // crate for first place
    s += r(161, 50, 18, 8, '#B98A4E') + r(161, 50, 18, 1, '#8A6A3A') + r(161, 56, 18, 2, '#8A6A3A') +
      r(169, 51, 1, 5, '#8A6A3A');
    // perched pigeons on the ledges
    s += perchPigeon(152, 141) + perchPigeon(170, 142) + perchPigeon(186, 141);
    s += perchPigeon(156, 122) + perchPigeon(182, 123);
    s += perchPigeon(160, 104) + perchPigeon(184, 105);
    s += perchPigeon(166, 86) + perchPigeon(180, 87);
    s += perchPigeon(148, 62) + perchPigeon(196, 62);
    return s;
  }

  /* ---------------- laundry ---------------- */
  function laundry(y, x0, x1, seed) {
    var s = '<g class="fin-laundry" data-line="' + y + '">';
    s += r(x0, y, x1 - x0, 1, C.roof);
    var n = 4 + (seed % 2);
    for (var i = 0; i < n; i++) {
      var cw = 6 + ((seed + i * 7) % 5);
      var cx = x0 + 10 + i * Math.round((x1 - x0 - 24) / n);
      var col = C.cloths[(seed + i) % C.cloths.length];
      s += r(cx, y + 1, cw, 7 + ((seed + i) % 3), col);
      s += r(cx + 1, y + 1, 1, 2, '#FFFFFF', ' opacity="0.35"');
    }
    return s + '</g>';
  }

  function scene(state, host) {
    var players = (state.leaderboard || []).slice(0, 3);
    var s = '<svg class="fin-svg" viewBox="0 0 ' + W + ' ' + H + '" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">';
    // banded sky
    var bands = C.sky.length, bh = 178 / bands;
    for (var i = 0; i < bands; i++) s += r(0, Math.round(i * bh), W, Math.ceil(bh) + 1, C.sky[i]);
    // stars up top
    var stars = [[24, 12], [58, 26], [96, 10], [140, 20], [188, 14], [232, 24], [268, 12], [300, 30], [112, 34], [204, 36]];
    stars.forEach(function (p, k) { if (k % 3 !== 2) s += r(p[0], p[1], 1, 1, C.star); });
    // flat pixel clouds
    s += r(6, 40, 36, 4, C.cloudB) + r(14, 36, 22, 4, C.cloudA) + r(36, 38, 14, 3, C.cloudA);
    s += r(246, 30, 44, 4, C.cloudA) + r(256, 26, 24, 4, C.cloudC) + r(280, 28, 14, 3, C.cloudB);
    s += r(108, 22, 28, 3, C.cloudC) + r(116, 19, 16, 3, C.cloudA);
    // low sun glow near the horizon
    s += r(60, 150, 40, 4, C.sun, ' opacity="0.25"') + r(70, 148, 20, 3, C.sun, ' opacity="0.35"');
    // city
    s += skyline();
    // street
    s += r(0, 176, W, H - 176, '#1F1440') + r(0, 176, W, 2, '#3A2A66');
    // tower
    s += tower();
    // laundry lines across the lower frame
    s += laundry(150, 2, 130, 3);
    s += laundry(158, 198, 318, 5);
    // railing across the bottom
    for (var px = 0; px < W; px += 8) s += r(px, 196, 2, 22, '#241645');
    s += r(0, 196, W, 2, '#3A2A66') + r(0, 206, W, 2, '#3A2A66');
    // the top three, big enough to read: 16x20 each
    var slots = [{ cx: 170, feet: 50 }, { cx: 142, feet: 66 }, { cx: 198, feet: 66 }];
    var cardW = (host && host.getBoundingClientRect ? host.getBoundingClientRect().width : 640) || 640;
    var compact = cardW < 480;
    var fs = compact ? 11.5 : 10;
    var ph = compact ? 16 : 14;
    players.forEach(function (p, i) {
      var slot = slots[i];
      if (!slot) return;
      var hx = slot.cx - 12, hy = slot.feet - 30;
      var label = String(p.name || '');
      var pw = Math.max(compact ? 30 : 26, Math.round(label.length * fs * 0.56) + 12);
      var py = hy - (compact ? 19 : 18);
      s += '<g class="fin-player emote' + (i + 1) + '">' + human(hx, hy, (p && p.name) || ('p' + i), 3) + '</g>';
      s += '<g class="fin-tag"><rect class="fin-plate" x="' + (slot.cx - pw / 2) + '" y="' + py + '" width="' + pw + '" height="' + ph + '" rx="3"/>' +
        '<text class="fin-name" style="font-size:' + fs + 'px" x="' + slot.cx + '" y="' + (py + ph - 4) + '" text-anchor="middle">' + escapeXml(label) + '</text></g>';
    });
    // poop gag lands on third place
    s += '<g class="fin-splat" transform="translate(198,39)">' + r(-3, -2, 6, 2, '#FFFFFF') + r(-2, 0, 2, 1, '#FFFFFF') + r(1, 0, 2, 1, '#FFFFFF') + '</g>';
    s += '<g class="fin-poop">' + r(0, 0, 4, 3, '#FFFFFF') + r(1, 3, 2, 2, '#FFFFFF') + '</g>';
    // pigeon flocks
    s += flock(70, 30, 7, 1, 'f1') + flock(210, 52, 5, -1, 'f2') + flock(120, 74, 4, 1, 'f3');
    s += '</svg>';
    return s;
  }

  /* ---------------- audio: the track drives the motion ---------------- */
  var audioEl = null, ctx = null, analyser = null, srcNode = null, data = null;
  var rafId = null, pulse = 0, prevLow = 0, fallbackT = 0;
  var groups = { laundry: [], perched: [] };
  var FIN_BPM = 118;          // fallback tempo when there is no analyser
  var FIN_HOP_EVERY = 4;

  function audioReady() { return !!(PX.audio && PX.audio.unlocked && PX.audio.unlocked()); }

  function attachAnalyser(el) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) ctx = new AC();
      if (!srcNode) {
        srcNode = ctx.createMediaElementSource(el);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.65;
        srcNode.connect(analyser);
        analyser.connect(ctx.destination);
        data = new Uint8Array(analyser.frequencyBinCount);
      }
      window.__finAnalyser = analyser;
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    } catch (e) { return false; }
  }

  function lowEnergy() {
    if (!analyser) return null;
    analyser.getByteFrequencyData(data);
    var sum = 0, n = 0;
    for (var i = 1; i <= 10; i++) { sum += data[i]; n++; }
    return sum / n / 255;
  }

  function animate() {
    var low = lowEnergy();
    if (low !== null) {
      var d = low - prevLow;
      prevLow = prevLow + d * 0.25;
      if (d > 0.015) pulse = Math.min(1, pulse + d * 7);
      pulse *= 0.9;
    } else {
      fallbackT += 1 / 60;
      var beatLen = 60 / FIN_BPM;
      pulse = 0.25 + 0.75 * Math.max(0, 1 - (fallbackT % beatLen) / (beatLen * 0.6));
      if ((fallbackT % (beatLen * FIN_HOP_EVERY)) > beatLen * 3) pulse = Math.max(pulse, 0.8);
    }
    var amp = 1 + (low || 0.12) * 3 + pulse * 4;
    groups.laundry.forEach(function (g, i) {
      var dir = i % 2 ? -1 : 1;
      g.setAttribute('transform', 'rotate(' + (dir * amp).toFixed(2) + ' ' + (i % 2 ? 316 : 4) + ' ' + g.getAttribute('data-line') + ')');
    });
    groups.perched.forEach(function (g) {
      var px = Number(g.getAttribute('data-px')) || 0;
      var py = Number(g.getAttribute('data-py')) || 0;
      g.setAttribute('transform', 'translate(' + px + ',' + (py - Math.round(pulse * 3)) + ')');
    });
    rafId = requestAnimationFrame(animate);
  }

  function startLoop(host) {
    if (rafId) cancelAnimationFrame(rafId);
    groups.laundry = [].slice.call(host.querySelectorAll('.fin-laundry'));
    groups.perched = [].slice.call(host.querySelectorAll('.fin-dance'));
    rafId = requestAnimationFrame(animate);
  }

  function startMusic() {
    if (!audioEl) { audioEl = new Audio('/audio/final.mp3'); window.__finAudio = audioEl; }
    audioEl.loop = true;
    audioEl.volume = 0.6;
    var useFallback = function () { if (PX.audio && PX.audio.music) PX.audio.music.start(); };
    audioEl.addEventListener('error', useFallback, { once: true });
    var p = audioEl.play();
    if (p && p.then) p.then(function () { attachAnalyser(audioEl); }).catch(function (e) {
      if (e && e.name === 'NotAllowedError') { paintPlayPrompt(); return; }
      useFallback();
    });
  }

  function stopMusic() {
    if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    if (PX.audio && PX.audio.music) PX.audio.music.stop();
  }

  function paintPlayPrompt() {
    var el = document.querySelector('.fin-play');
    if (el) el.classList.add('show');
  }

  function mount(host, state) {
    if (PX.audio && PX.audio.music) PX.audio.music.stop();  // the end song replaces the background loop
    host.innerHTML = '<div class="fin-wrap">' + scene(state, host) +
      '<button class="btn primary fin-play">دوس تشغيل الصوت</button></div>';
    startLoop(host);
    var svg = host.querySelector('.fin-svg');
    if (svg) svg.style.setProperty('--beat', (60 / FIN_BPM).toFixed(3) + 's');
    var onMute = function (e) {
      if (e && e.detail) stopMusic();
      else { if (audioEl) audioEl.play().catch(function () {}); else startMusic(); }
    };
    window.addEventListener('oq-mute', onMute);
    var btn = host.querySelector('.fin-play');
    btn.addEventListener('click', function () {
      if (PX.audio && PX.audio.unlock) PX.audio.unlock();
      btn.classList.remove('show');
      startMusic();
    });
    if (audioReady()) startMusic();
    else paintPlayPrompt();
    return function unmount() {
      window.removeEventListener('oq-mute', onMute);
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      stopMusic();
      host.innerHTML = '';
    };
  }

  return { mount: mount, scene: scene, stop: stopMusic };
})();
