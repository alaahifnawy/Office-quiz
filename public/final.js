/* The final winners scene: a Cairo rooftop at dusk, matched to the reference
   (indigo-to-orange sky, purple skyline, tall pigeon tower, laundry, pigeon flocks).
   Everything is drawn in code as SVG rects; the music drives the motion. */
window.FINAL = (function () {
  'use strict';

  var W = 320, H = 180;
  var GROUND = 160;   // where the street starts; the tower and the sky are built around it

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
    // pigeon drawn for the size it is actually shown at: cream body, purple
    // folded wing, ink outline so the silhouette separates from the sky
    birdBody: '#FBF3E4', birdWing: '#7C68AE', birdWingL: '#A897D6',
    birdTail: '#6B5A9E', birdBeak: '#E8A33C',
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

  /* ---------------- the winners' animals, 11x11 at scale 2 ----------------
     Draws the animal each player picked, in the colour they picked, so two
     people with the same animal still look different. */
  function animalAt(x, y, id, s) {
    var info = (window.PX && PX.avatarInfo) ? PX.avatarInfo(id) : null;
    if (!info) return '';
    var out = '';
    for (var ry = 0; ry < info.rows.length; ry++) {
      var row = info.rows[ry];
      for (var rx = 0; rx < row.length; rx++) {
        var col = info.colors[row[rx]];
        if (col) out += r(x + rx * s, y + ry * s, s, s, col);
      }
    }
    return out;
  }

  /* ---------------- pigeon sprites ---------------- */
  // Pixel-grid helpers: a sprite is written as rows of characters, and one
  // char maps to one rect of colour. Same idea as the animal sprites.
  function gridRects(rows, map) {
    var out = [];
    for (var y = 0; y < rows.length; y++) {
      var row = rows[y];
      for (var x = 0; x < row.length; x++) {
        var ch = row.charAt(x);
        if (ch === '.' || !map[ch]) continue;
        out.push([x, y, 1, 1, map[ch]]);
      }
    }
    return out;
  }
  function drawGrid(rows, map, ox, oy) {
    var qs = gridRects(rows, map), o = '';
    ox = ox || 0; oy = oy || 0;
    for (var i = 0; i < qs.length; i++) o += r(qs[i][0] + ox, qs[i][1] + oy, 1, 1, qs[i][4]);
    return o;
  }

  // A flying pigeon, seen from behind with both wings swept up (9x5). Cream
  // wing surface with a lit leading edge and a purple trailing edge, a cream
  // body, an ink eye and an orange beak, so the flock keeps its V silhouette
  // but reads as birds with volume instead of flat dashes.
  var FLY_ROWS = [
    'LL.....LL',
    'LCC...CCL',
    'LCCCCCCCL',
    '.WCCECCW.',
    '...WKW...'
  ];
  // The same bird on the down-beat of the wing, so a flock is a mix of two
  // wing positions instead of one repeated stamp.
  var FLY_DOWN_ROWS = [
    '...CCC...',
    '..CCECC..',
    '.LCCCCCL.',
    'LL..W..LL',
    'L...K...L'
  ];
  var FLY_W = 9;
  // Two body tones and two wing tones, so no two birds in a row match.
  var FLY_SETS = [
    gridRects(FLY_ROWS, { C: C.birdBody, L: '#E6DCF6', W: C.birdWing, K: C.birdBeak, E: C.ink }),
    gridRects(FLY_DOWN_ROWS, { C: '#F1E6D0', L: '#CBBBE8', W: C.birdWing, K: C.birdBeak, E: C.ink }),
    gridRects(FLY_ROWS, { C: '#F1E6D0', L: '#CBBBE8', W: C.birdWing, K: C.birdBeak, E: C.ink }),
    gridRects(FLY_DOWN_ROWS, { C: C.birdBody, L: '#E6DCF6', W: C.birdWing, K: C.birdBeak, E: C.ink })
  ];

  function pigeon(x, y, flip, rects) {
    var qs = rects || FLY_SETS[0], o = '';
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i];
      var dx = flip ? (FLY_W - q[0] - q[2]) : q[0];
      o += r(x + dx, y + q[1], q[2], q[3], q[4]);
    }
    return o;
  }

  // A perched pigeon (14x11 including the tail), ink outline, plump cream body,
  // folded wing, small head with an eye and an orange beak, tail, two legs.
  // y is the ledge the bird stands on; the sprite is drawn upward from there.
  var PERCH_RECTS = [
    // ink silhouette
    [7, 0, 4, 3, C.ink], [3, 3, 6, 1, C.ink], [2, 4, 8, 1, C.ink], [1, 5, 9, 2, C.ink],
    [2, 7, 8, 1, C.ink], [3, 8, 6, 1, C.ink], [-2, 6, 4, 2, C.ink],
    // body
    [3, 4, 6, 1, C.birdBody], [2, 5, 7, 2, C.birdBody], [3, 7, 6, 1, C.birdBody], [4, 8, 4, 1, C.birdBody],
    // head: face, then eye and beak
    [8, 1, 3, 1, C.birdBody], [8, 2, 2, 1, C.birdBody],
    // folded wing
    [2, 5, 5, 2, C.birdWing], [2, 5, 5, 1, C.birdWingL], [2, 7, 4, 1, C.birdTail],
    // tail sticking out behind
    [-1, 6, 3, 1, C.birdTail],
    // eye, beak, legs
    [9, 1, 1, 1, C.ink], [11, 1, 1, 1, C.birdBeak], [4, 9, 1, 2, C.ink], [7, 9, 1, 2, C.ink]
  ];

  function perchPigeon(x, y) {
    var by = y - 4;   // keep the feet where the old sprite's feet were
    var o = '<g class="fin-dance" data-px="' + x + '" data-py="' + by + '" transform="translate(' + x + ',' + by + ')">';
    for (var i = 0; i < PERCH_RECTS.length; i++) {
      var q = PERCH_RECTS[i];
      o += r(q[0], q[1], q[2], q[3], q[4]);
    }
    return o + '</g>';
  }

  // A wooden crate standing on the roof: top is the surface it rests on, so the
  // plank edge always touches the platform under it instead of floating.
  function crate(cx, top, w) {
    var x = cx - w / 2, h = 8, o = '';
    var ink = '#2E1F4A', dark = '#7A5A31', mid = '#B98A4E', light = '#DCAE6E';
    o += r(x, top, w, h, mid);                       // face
    o += r(x, top, w, 1, light);                     // lit top edge
    o += r(x + 1, top + 3, w - 2, 1, dark);          // plank gap
    o += r(x + 1, top + h - 2, w - 2, 1, dark);      // shadow under the last plank
    o += r(x, top, 1, h, ink) + r(x + w - 1, top, 1, h, ink);   // ink sides
    o += r(x, top + h - 1, w, 1, ink);               // ink base
    o += r(x + 2, top + 2, 1, 1, ink) + r(x + w - 3, top + 2, 1, 1, ink);  // nails
    o += r(x + 2, top + 5, 1, 1, light) + r(x + w - 3, top + 5, 1, 1, light);
    return o;
  }

  // A V formation: one bird at the point, then pairs trailing back and out.
  // Each bird is a little bigger or smaller than its neighbours, so the flock
  // has depth instead of reading as one repeated stamp.
  var FLY_SIZES = [1, 0.85, 1.1, 0.95];
  function flock(x, y, n, dir, cls) {
    var out = '<g class="fin-flock ' + cls + '"><g transform="translate(' + x + ',' + y + ')">';
    var put = function (bx, by, i) {
      var s = FLY_SIZES[i % FLY_SIZES.length];
      out += '<g transform="translate(' + bx + ',' + by + ') scale(' + s + ')">' +
        pigeon(0, 0, dir < 0, FLY_SETS[i % FLY_SETS.length]) + '</g>';
    };
    put(0, 0, 0);
    for (var i = 1; i < n; i++) {
      var k = Math.ceil(i / 2), side = (i % 2) ? -1 : 1;
      put(-k * 8 * dir, side * k * 4 + ((i * 5) % 3) - 1, i);
    }
    return out + '</g></g>';
  }

  /* ---------------- skyline ---------------- */
  function skyline() {
    return '<g transform="translate(0,-16)">' + skylineArt() + '</g>';
  }

  function skylineArt() {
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
    // a few lit windows: warm where a flat is awake, dim where it is dark
    var windows = function (x, y, w, h, seed) {
      var o = '';
      for (var yy = y + 2; yy < y + h - 1; yy += 4) {
        for (var xx = x + 2; xx < x + w - 2; xx += 4) {
          var k = (xx * 7 + yy * 13 + seed * 31) % 6;
          if (k === 0) o += r(xx, yy, 1, 1, '#F5D07E');
          else if (k === 1) o += r(xx, yy, 1, 1, '#C79A56');
          else if (k === 3) o += r(xx, yy, 1, 1, '#6A4E9E');
        }
      }
      return o;
    };
    var block = function (x, y, w, h, col, seed) {
      var lit = (col === C.mid) ? '#4E3A7A' : '#3A2A66';
      return r(x, y, w, h, col) + r(x, y, w, 1, lit) + windows(x, y + 1, w, h - 1, seed);
    };
    // far blocks
    s += block(0, 160, 40, base - 160, C.far, 1) + block(34, 152, 26, base - 152, C.far, 2);
    s += block(86, 148, 34, base - 148, C.mid, 3) + block(118, 156, 30, base - 156, C.far, 4);
    s += block(200, 150, 40, base - 150, C.mid, 5) + block(238, 144, 26, base - 144, C.far, 6);
    s += block(262, 152, 58, base - 152, C.mid, 7);
    // minarets
    s += r(178, 116, 5, base - 116, C.mid) + r(176, 112, 9, 4, C.mid) + r(179, 104, 3, 8, C.mid) + r(178, 100, 5, 4, C.mid);
    s += r(248, 124, 4, base - 124, C.far) + r(246, 120, 8, 4, C.far) + r(248, 112, 4, 8, C.far);
    // near rooftops with water tanks and aerials
    s += r(0, 168, 320, base - 168, C.near) + r(0, 168, 320, 1, '#3A2A66');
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
  // Built from GROUND upward: brick base, three lattice tiers that touch, then the
  // wide platform the winners stand on. PLAT is the top surface of that platform.
  var PLAT = 120;
  function tower() {
    var s = '';
    var INK = '#2E1F4A', LIT = '#B07A4E';
    var tiers = [{ y: PLAT + 5, w: 50 }, { y: PLAT + 21, w: 46 }, { y: PLAT + 37, w: 42 }];
    // brick base: lit top course, ink sides, mortar courses with staggered joints
    s += r(148, GROUND, 52, 22, C.towerBrick);
    s += r(148, GROUND, 52, 1, LIT);
    s += r(148, GROUND, 1, 22, INK) + r(199, GROUND, 1, 22, INK);
    for (var co = 0; co < 3; co++) {
      s += r(149, GROUND + 5 + co * 6, 50, 1, C.towerBrick2);
      for (var bj = 0; bj < 6; bj++) {
        s += r(151 + bj * 8 + (co % 2) * 4, GROUND + 2 + co * 6, 1, 3, C.towerBrick2);
      }
    }
    s += r(166, GROUND + 8, 12, 14, C.roof) + r(166, GROUND + 8, 12, 1, INK);
    s += r(146, GROUND - 3, 56, 3, C.towerBrick2) + r(146, GROUND - 3, 56, 1, LIT);
    tiers.forEach(function (t, i) {
      var x0 = 174 - t.w / 2;
      // posts: a lit face on the left, an ink edge on the right
      [x0, x0 + t.w - 2].forEach(function (px2) {
        s += r(px2, t.y, 2, 16, C.towerWood);
        s += r(px2, t.y, 1, 16, LIT);
        s += r(px2 + 1, t.y, 1, 16, INK);
      });
      // spindles between the beams, so each tier reads as a lattice
      for (var sp = 0; sp < 3; sp++) {
        var sx = Math.round(x0 + 8 + sp * (t.w - 16) / 2);
        s += r(sx, t.y, 2, 16, C.towerWood);
        s += r(sx + 1, t.y, 1, 16, C.towerWood2);
      }
      // beams: lit top edge, shaded underside
      for (var k = 0; k < 3; k++) {
        var ry = t.y + k * 7;
        s += r(x0 - 2, ry, t.w + 4, 1, C.towerWood);
        s += r(x0 - 2, ry + 1, t.w + 4, 1, C.towerWood2);
      }
      if (i < tiers.length - 1) s += r(x0 - 1, t.y + 15, t.w + 2, 2, C.towerWood2);
    });
    s += r(126, PLAT, 96, 5, C.towerWood) + r(126, PLAT, 96, 1, C.towerWood2) + r(126, PLAT + 4, 96, 2, C.towerWood2);
    for (var pg = 1; pg < 6; pg++) s += r(126 + pg * 16, PLAT + 1, 1, 4, C.towerWood2);   // plank gaps
    s += r(126, PLAT + 6, 96, 1, 'rgba(36,26,56,0.55)') + r(125, PLAT, 1, 7, 'rgba(36,26,56,0.55)') + r(222, PLAT, 1, 7, 'rgba(36,26,56,0.55)');
    s += r(129, PLAT + 5, 4, 4, C.towerWood2) + r(215, PLAT + 5, 4, 4, C.towerWood2);
    s += perchPigeon(152, tiers[2].y + 2) + perchPigeon(170, tiers[2].y + 3) + perchPigeon(186, tiers[2].y + 2);
    s += perchPigeon(156, tiers[1].y + 2) + perchPigeon(182, tiers[1].y + 3);
    s += perchPigeon(160, tiers[0].y + 2) + perchPigeon(184, tiers[0].y + 3);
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
      var ch2 = 7 + ((seed + i) % 3);
      s += r(cx, y + 1, cw, ch2, col);
      s += r(cx, y + 1, 1, ch2, 'rgba(36,26,56,0.55)');                 // ink left edge
      s += r(cx + cw - 1, y + 1, 1, ch2, 'rgba(36,26,56,0.55)');         // ink right edge
      s += r(cx, y + ch2, cw, 1, 'rgba(36,26,56,0.55)');                 // ink hem
      s += r(cx + Math.max(1, Math.round(cw / 2)), y + 1, 1, ch2, 'rgba(36,26,56,0.16)'); // fold
      s += r(cx + 1, y + 1, 1, 2, '#FFFFFF', ' opacity="0.35"');
    }
    return s + '</g>';
  }

  /* ---------------- the pigeon-poop gag sprites ---------------- */
  // White splash on the head: a shaped burst with a lilac underside and two
  // drips, a stretched drop for the fall, and the mound it leaves behind.
  var GAG_COL = { W: '#FFFFFF', w: '#DCD2EC', X: C.ink };
  var DROP_ROWS = [
    '.X.',
    'XWX',
    'XWX',
    'XWX',
    '.X.'
  ];
  var SPLASH_ROWS = [
    '.W.W.W.',
    'WWWWWWW',
    '.WWWWW.',
    '..w.w..',
    '..w.w..'
  ];
  var BLOB_ROWS = [
    '..WWW....',
    '.WWWWW...',
    '.WwWWWW..',
    'WWWWWWWw.',
    'WwWWWWWw.',
    '.wwwww...',
    'w......W.',
    'w........'
  ];

  function scene(state, host) {
    var jointN = Math.max(0, Math.min(3, Number(state.jointTopCount) || 0));
    var players = (state.leaderboard || []).slice(0, jointN >= 2 ? jointN : 3);
    var asp = 1.6;
    try { asp = ((window.innerWidth || 320) / (window.innerHeight || 200)) || 1.6; } catch (e) {}
    var vb = { x: 0, y: 0, w: W, h: H };
    if (asp < 1.2) {                 // portrait phone: keep the stage centred, add sky and street
      var vw2 = 150, vh2 = Math.round(vw2 / asp);
      vb.x = 174 - vw2 / 2; vb.w = vw2;
      // 0.70 of the frame above the street instead of 0.62: the dancing flock needs
      // the extra sky or its top lobe sits against the top edge on a phone.
      vb.h = vh2; vb.y = GROUND - Math.round(vh2 * 0.70);
    }
    var s = '<svg class="fin-svg" viewBox="' + vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h +
      '" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">';
    s += '<g class="fin-cam" id="finCam">';
    // fill whatever the taller viewBox added above the sky and below the street
    if (vb.y < 0) s += r(vb.x - 8, vb.y, vb.w + 16, -vb.y + 2, C.sky[0]);
    if (vb.y + vb.h > H) s += r(vb.x - 8, H - 2, vb.w + 16, vb.y + vb.h - H + 8, '#1F1440');
    // banded sky: most of the frame
    var bands = C.sky.length, bh = GROUND / bands;
    for (var i = 0; i < bands; i++) s += r(0, Math.round(i * bh), W, Math.ceil(bh) + 1, C.sky[i]);
    for (var b2 = 1; b2 < bands; b2++) {              // 16-bit dither between bands
      var by2 = Math.round(b2 * bh);
      for (var bx = 0; bx < W; bx += 2) s += r(bx + (b2 % 2), by2 - 1, 1, 1, C.sky[b2]);
    }
    // stars up top
    var stars = [[24, 8], [58, 18], [96, 6], [140, 14], [188, 9], [232, 17], [268, 7], [300, 22], [112, 26], [204, 28]];
    stars.forEach(function (p, k) { if (k % 3 !== 2) s += r(p[0], p[1], 1, 1, C.star); });
    // flat pixel clouds, spread through the open sky
    s += r(6, 32, 36, 4, C.cloudB) + r(14, 28, 22, 4, C.cloudA) + r(36, 30, 14, 3, C.cloudA);
    s += r(246, 22, 44, 4, C.cloudA) + r(256, 18, 24, 4, C.cloudC) + r(280, 20, 14, 3, C.cloudB);
    s += r(108, 16, 28, 3, C.cloudC) + r(116, 13, 16, 3, C.cloudA);
    s += r(40, 56, 30, 3, C.cloudB) + r(52, 53, 16, 3, C.cloudA);
    // low sun glow near the horizon
    s += r(60, GROUND - 24, 40, 4, C.sun, ' opacity="0.25"') + r(70, GROUND - 26, 20, 3, C.sun, ' opacity="0.35"');
    // city
    s += skyline();
    // street
    s += r(0, GROUND, W, H - GROUND, '#1F1440') + r(0, GROUND, W, 2, '#3A2A66');
    // tower
    s += tower();
    // laundry lines across the lower frame
    s += laundry(GROUND - 34, 2, 130, 3);
    s += laundry(GROUND - 26, 198, 318, 5);
    // railing across the bottom
    for (var px = 0; px < W; px += 8) s += r(px, GROUND + 8, 2, 14, '#241645');
    s += r(0, GROUND + 8, W, 2, '#3A2A66') + r(0, GROUND + 15, W, 2, '#3A2A66');
    // the top three, small enough that the tower and the sky own the frame.
    // Each winner stands on a crate that rests on the platform at y=66; first
    // place is up on two crates, so his feet are 8 higher than the others.
    var slots;
    if (jointN >= 2) {
      // a level top: the joint winners share the crown, same height, side by side
      var jxs = jointN === 2 ? [152, 196] : [128, 174, 220];
      slots = jxs.map(function (cx) { return { cx: cx, feet: PLAT - 16, crates: 2 }; });
    } else {
      slots = [
        { cx: 174, feet: PLAT - 16, crates: 2 },   // 1st, centre, up on two crates
        { cx: 202, feet: PLAT - 8, crates: 1 },    // 2nd, right
        { cx: 146, feet: PLAT - 8, crates: 1 }     // 3rd, left
      ];
    }
    // a level top: the pigeon drops on the last joint winner, not on an empty third spot
    gagTarget = jointN >= 2 ? { x: slots[jointN - 1].cx, y: slots[jointN - 1].feet - 18 } : null;
    var HS = 1;                            // sprite scale: 24x24 art, 24px on the roof
    var fs = 6.5, ph = 9;
    players.forEach(function (p, i) {
      var slot = slots[i];
      if (!slot) return;
      for (var c = 0; c < slot.crates; c++) s += crate(slot.cx, PLAT - 8 * (c + 1), 22);
      var hx = slot.cx - 12, hy = slot.feet - 24;
      var label = String(p.name || '');
      var pw = Math.max(22, Math.round(label.length * fs * 0.58) + 10);
      var py = Math.max(vb.y + 1, hy - ph - 5);   // plate floats above the head, never over a face
      s += '<g class="fin-player emote' + (i + 1) + '">' + animalAt(hx, hy, p.avatar || p.name, HS) + '</g>';
      s += '<g class="fin-tag"><rect class="fin-plate" x="' + (slot.cx - pw / 2) + '" y="' + py + '" width="' + pw + '" height="' + ph + '" rx="2"/>' +
        '<text class="fin-name" style="font-size:' + fs + 'px" x="' + slot.cx + '" y="' + (py + ph - 2.5) + '" text-anchor="middle">' + escapeXml(label) + '</text></g>';
    });
    // pigeon-poop gag: a bird flies in, drops on third place's head, the splash
    // shows, and the white blob stays on his head for the rest of the scene
    s += '<g class="fin-flyer" id="finFlyer" style="display:none">' + pigeon(0, 0, true) + '</g>';
    s += '<g class="fin-drop" id="finDrop" style="display:none">' + drawGrid(DROP_ROWS, GAG_COL, -1, -2) + '</g>';
    s += '<g class="fin-splat2" id="finSplat2" style="display:none">' + drawGrid(SPLASH_ROWS, GAG_COL, -3, -2) + '</g>';
    s += '<g class="fin-poop2" id="finPoop2" style="display:none">' + drawGrid(BLOB_ROWS, GAG_COL, -4, -4) + '</g>';
    // pigeon flocks
    // the dancing troupe: twelve pigeons that fly from formation to formation
    for (var bi = 0; bi < TROUPE_N; bi++) {
      s += '<g class="fin-troupe" data-i="' + bi + '"><g transform="scale(' + TROUPE_S + ')">' +
        pigeon(-4, -2, bi % 2 === 0, FLY_SETS[bi % FLY_SETS.length]) + '</g></g>';
    }
    s += '</g></svg>';
    return s;
  }

  /* ---------------- audio: the track drives the motion ---------------- */
  var audioEl = null, ctx = null, analyser = null, srcNode = null, data = null;
  var rafId = null, pulse = 0, prevLow = 0, fallbackT = 0;
  var groups = { laundry: [], perched: [], troupe: [] };
  var TROUPE_N = 20, birdPos = [], TROUPE_BEATS = 8, TROUPE_S = 1.2;
  var gagStart = 0, gagRefs = null;
  var gagTarget = null;   // where the pigeon drops when the top is level
  var FIN_BPM = 118;          // fallback tempo when there is no analyser
  var FIN_HOP_EVERY = 4;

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
    troupe();
    camera();
    gag();
    rafId = requestAnimationFrame(animate);
  }

  // Twelve pigeons dancing to the beat. Every 8 beats they change formation:
  // three rows, then a heart, then a rippling wave, and round again. Each bird
  // eases toward its spot, so a change of formation reads as a flock flying into
  // shape, and every bird hops on the beat with a row-by-row cascade.
  // A heart outline, hand-placed so it reads as a heart from across a room:
  // two round lobes, a notch between them, sides curving in to a point at the bottom.
  var HEART = [
    [0.16, 0.13], [0.30, 0.04], [0.42, 0.13], [0.50, 0.24], [0.58, 0.13], [0.70, 0.04], [0.84, 0.13],
    [0.94, 0.30], [0.92, 0.48], [0.80, 0.63], [0.66, 0.78], [0.56, 0.90], [0.50, 1.00],
    [0.44, 0.90], [0.34, 0.78], [0.20, 0.63], [0.08, 0.48], [0.06, 0.30]
  ];

  function formationTarget(form, i, n, el) {
    var col = i % 5, row = Math.floor(i / 5);
    if (form === 0) {                                   // rows, dancing in place
      return { x: 44 + col * 58, y: 20 + row * 15 };
    }
    if (form === 1) {                                   // a heart
      var hp = HEART[(i * HEART.length / n) | 0];
      return { x: 96 + hp[0] * 128, y: 14 + hp[1] * 50 };
    }
    return { x: 28 + i * (264 / (n - 1)), y: 40 + 20 * Math.sin(i * 0.5 - el * 2.6) };  // wave
  }

  function troupe() {
    var list = groups.troupe;
    if (!list.length) return;
    var el = (Date.now() - gagStart) / 1000;
    var beat = el * (FIN_BPM / 60);
    var form = Math.floor(beat / TROUPE_BEATS) % 3;
    var n = list.length;
    for (var i = 0; i < n; i++) {
      var g = list[i];
      var tgt = formationTarget(form, i, n, el);
      var cur = birdPos[i];
      if (!cur) { cur = birdPos[i] = { x: tgt.x, y: tgt.y }; }
      cur.x += (tgt.x - cur.x) * 0.09;
      cur.y += (tgt.y - cur.y) * 0.09;
      var flap = Math.sin(el * 15 + i * 0.7) * 0.5;
      var bob = -(pulse * 2.4) * (1 - 0.22 * (i % 4));   // a hop that runs along the row
      g.setAttribute('transform', 'translate(' + cur.x.toFixed(1) + ',' + (cur.y + flap + bob).toFixed(1) + ')');
    }
  }

  // Smooth push-in on the top three: scale 1 -> 1.55, anchored so the winners sit
  // in the middle of the frame instead of against the top edge.
  function camera() {
    if (!groups.cam) return;
    var t = (Date.now() - gagStart) / 1000;
    var k = Math.max(0, Math.min(1, (t - 0.2) / 2.8));
    k = k * k * (3 - 2 * k);
    var sc = 1 + 0.05 * k, fx = 174, fy = PLAT;
    groups.cam.setAttribute('transform',
      'translate(' + (fx - fx * sc).toFixed(2) + ',' + (fy - fy * sc).toFixed(2) + ') scale(' + sc.toFixed(3) + ')');
  }

  // The gag, on a fixed clock so it cannot be missed:
  // 0.4-1.9s bird flies in and hovers over third place, 2.4-2.9s it drops,
  // 2.9s the splash hits and the white blob stays on his head, 3.3-4.6s bird leaves.
  function gag() {
    var g = gagRefs;
    if (!g) return;
    var t = (Date.now() - gagStart) / 1000;
    var ease = function (u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    var show = function (el, on) { if (el) el.style.display = on ? '' : 'none'; };
    var at = function (el, x, y) { if (el) el.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')'); };
    // bird
    var TX = gagTarget ? gagTarget.x : 146, TY = gagTarget ? gagTarget.y : PLAT - 26;   // third place, or a joint winner when the top is level
    if (t < 0.4 || t > 4.8) { show(g.flyer, false); }
    else {
      show(g.flyer, true);
      var x, y;
      if (t < 1.9) { var u = ease((t - 0.4) / 1.5); x = 352 - (352 - TX) * u; y = 4 + 10 * u; }
      else if (t < 3.3) { x = TX; y = 14 + Math.sin(t * 7) * 1.2; }
      else { var v = ease((t - 3.3) / 1.5); x = TX + 190 * v; y = 14 - 12 * v; }
      at(g.flyer, x, y);
    }
    // the drop falls under gravity and stretches on the way down
    if (t >= 2.3 && t < 2.95) {
      var f = (t - 2.3) / 0.65, ff = f * f;
      show(g.drop, true);
      if (g.drop) g.drop.setAttribute('transform',
        'translate(' + (TX - 1) + ',' + (16 + (TY - 18) * ff).toFixed(1) + ') scale(1,' + (1 + 0.55 * f).toFixed(2) + ')');
    } else show(g.drop, false);
    // impact: the burst pops with a short overshoot, then the mound it leaves
    // behind settles on the head a beat later, so the two moments stay distinct
    var hit = t >= 2.9;
    if (hit && t < 3.6) {
      var u = Math.min(1, (t - 2.9) / 0.3);
      var sc = u < 0.55 ? 0.55 + 0.65 * (u / 0.55) : 1.2 - 0.2 * ((u - 0.55) / 0.45);
      show(g.splat2, true);
      if (g.splat2) g.splat2.setAttribute('transform',
        'translate(' + TX + ',' + (TY - 5) + ') scale(' + sc.toFixed(2) + ')');
    } else show(g.splat2, false);
    show(g.poop2, t >= 3.45);
    if (t >= 3.45) at(g.poop2, TX, TY);
  }

  function startLoop(host) {
    if (rafId) cancelAnimationFrame(rafId);
    groups.laundry = [].slice.call(host.querySelectorAll('.fin-laundry'));
    groups.perched = [].slice.call(host.querySelectorAll('.fin-dance'));
    groups.troupe = [].slice.call(host.querySelectorAll('.fin-troupe'));
    birdPos = [];
    groups.cam = host.querySelector('#finCam');
    gagRefs = {
      flyer: host.querySelector('#finFlyer'), drop: host.querySelector('#finDrop'),
      splat2: host.querySelector('#finSplat2'), poop2: host.querySelector('#finPoop2')
    };
    gagStart = Date.now();
    window.__finT = function () { return (Date.now() - gagStart) / 1000; };   // debug: seconds since the scene mounted
    rafId = requestAnimationFrame(animate);
  }

  // No play button: the end song starts on its own. If the browser still blocks it
  // (no user gesture yet), we retry the same play() on the next tap or key press
  // anywhere on the page, and drop the listener the moment it succeeds.
  var gestureOff = null;

  function armGestureRetry() {
    if (gestureOff) return;
    var handler = function () {
      if (gestureOff) gestureOff();
      if (PX.audio && PX.audio.unlock) PX.audio.unlock();
      startMusic();   // same play(), and it re-arms this retry if it is still blocked
    };
    var off = function () {
      window.removeEventListener('pointerdown', handler, true);
      window.removeEventListener('keydown', handler, true);
      gestureOff = null;
    };
    gestureOff = off;
    window.addEventListener('pointerdown', handler, true);
    window.addEventListener('keydown', handler, true);
  }

  function useFallback() {
    // Only if the end song itself cannot play does the loop come back as a stand-in.
    if (PX.audio && PX.audio.blockBgm) PX.audio.blockBgm(false);
    if (PX.audio && PX.audio.music) PX.audio.music.start();
  }

  function startMusic() {
    if (!audioEl) { audioEl = new Audio('/audio/final.mp3'); window.__finAudio = audioEl; }
    audioEl.loop = true;
    audioEl.volume = 0.6;
    if (!audioEl.__finErrBound) {
      audioEl.__finErrBound = true;
      audioEl.addEventListener('error', useFallback, { once: true });
    }
    var p = audioEl.play();
    if (p && p.then) p.then(function () {
      if (gestureOff) gestureOff();
      attachAnalyser(audioEl);
    }).catch(function (e) {
      if (e && e.name === 'NotAllowedError') { armGestureRetry(); return; }
      useFallback();
    });
  }

  function stopMusic() {
    if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    if (PX.audio && PX.audio.music) PX.audio.music.stop();
  }

  function mount(host, state) {
    // The end song is the only music in this scene: kill the background loop and
    // keep it dead, or unlock() on the play button brings it back underneath.
    if (PX.audio && PX.audio.blockBgm) PX.audio.blockBgm(true);
    else if (PX.audio && PX.audio.music) PX.audio.music.stop();
    document.body.classList.add('is-final');
    host.innerHTML = '<div class="fin-wrap">' + scene(state, host) + '</div>';
    startLoop(host);
    var svg = host.querySelector('.fin-svg');
    if (svg) svg.style.setProperty('--beat', (60 / FIN_BPM).toFixed(3) + 's');
    var onMute = function (e) {
      if (e && e.detail) stopMusic();
      else startMusic();
    };
    window.addEventListener('oq-mute', onMute);
    startMusic();
    return function unmount() {
      window.removeEventListener('oq-mute', onMute);
      if (gestureOff) gestureOff();
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      stopMusic();
      if (PX.audio && PX.audio.blockBgm) PX.audio.blockBgm(false);
      document.body.classList.remove('is-final');
      host.innerHTML = '';
    };
  }

  // Leaving the end screen: silence the song, rewind it so a new round starts it
  // from the beginning, stop the scene's loop, and hand the background music back.
  function stopAll() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    stopMusic();
    if (audioEl) { try { audioEl.currentTime = 0; } catch (e) {} }
    if (PX.audio && PX.audio.blockBgm) PX.audio.blockBgm(false);
    document.body.classList.remove('is-final');
  }

  return { mount: mount, scene: scene, stop: stopAll };
})();
