/* Drawing game ("ارسم وخمّن") client. Same transport and chrome as the quiz. */
window.GAME_DRAW = (function () {
  'use strict';
  var C = window.CORE, PX = window.PX;
  var ANIMALS = ['cat', 'dog', 'fox', 'bear', 'rabbit', 'panda', 'frog', 'penguin', 'owl', 'gazelle', 'lion', 'pigeon'];

  function t(k) { return C.t(k); }
  function esc(s) { return C.esc(s); }

  function randomAvatar() {
    return ANIMALS[Math.floor(Math.random() * ANIMALS.length)] + ':' + Math.floor(Math.random() * 8);
  }

  function secsLeft(state) {
    if (!state.deadline) return 0;
    return Math.max(0, Math.ceil((state.deadline - state.serverNow) / 1000));
  }

  function timerBar(state, totalSec) {
    var left = secsLeft(state);
    var ratio = Math.max(0, Math.min(1, left / (totalSec || 1)));
    var col = ratio > 0.5 ? '#4FA46A' : ratio > 0.22 ? '#E8B33C' : '#D65A4A';
    return '<div class="row meta"><span class="timer-chip">' + PX.art.clock + '<b id="digits">' + left + '</b>' +
      '<span class="unit">' + esc(t('sec')) + '</span></span></div>' +
      '<div class="tbar"><i id="tfill" style="width:' + (ratio * 100).toFixed(1) + '%;background:' + col + '"></i></div>';
  }

  // One chime each time somebody solves the word. Nothing else in this game makes
  // a sound except the end scene's song.
  function solvedChime(view, state) {
    var n = 0, feed = state.feed || [];
    for (var i = 0; i < feed.length; i++) if (feed[i] && feed[i].correct) n++;
    if (view.corrects >= 0 && n > view.corrects) { try { PX.audio.ding(); } catch (e) {} }
    view.corrects = n;
  }

  // Live timer bar update without rebuilding the screen.
  function updateTimer(state, totalSec) {
    var fill = document.getElementById('tfill');
    if (!fill) return;
    var ratio = Math.max(0, Math.min(1, secsLeft(state) / (totalSec || 1)));
    fill.style.width = (ratio * 100).toFixed(1) + '%';
    fill.style.background = ratio > 0.5 ? '#4FA46A' : ratio > 0.22 ? '#E8B33C' : '#D65A4A';
  }

  /* ---------------- canvas ---------------- */
  // The locked 16-bit palette: eight inks, the last one being the paper itself,
  // which is what the eraser paints with.
  var INKS = ['#2E1F4A', '#D65A4A', '#E8843C', '#E8B33C', '#4FA46A', '#4A7BD6', '#6B4BA8', '#FBF3E4'];
  var PEN = [0.016, 0.032, 0.062];   // pen widths as a share of the canvas width
  var PAPER = '#FBF3E4';

  function inkOf(i) { return INKS[Math.max(0, Math.min(7, i | 0))] || INKS[0]; }
  function penOf(i) { return PEN[Math.max(0, Math.min(2, i | 0))] || PEN[1]; }

  function paint(canvas, strokes) {
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 300, h = canvas.clientHeight || 220;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var i = 0; i < strokes.length; i++) {
      var s = strokes[i];
      var pts = s && s.p ? s.p : s;            // older strokes were bare point arrays
      if (!pts || pts.length < 2) continue;
      ctx.strokeStyle = s && s.e ? PAPER : inkOf(s && s.c);
      ctx.lineWidth = Math.max(2, penOf(s && s.w) * w);
      ctx.beginPath();
      ctx.moveTo((pts[0] / 1000) * w, (pts[1] / 1000) * h);
      for (var j = 2; j + 1 < pts.length; j += 2) ctx.lineTo((pts[j] / 1000) * w, (pts[j + 1] / 1000) * h);
      if (pts.length === 2) ctx.lineTo((pts[0] / 1000) * w + 0.1, (pts[1] / 1000) * h + 0.1);
      ctx.stroke();
    }
  }

  function feedHtml(state) {
    var rows = (state.feed || []).slice(-8).map(function (f) {
      if (f.sys === 'choosing') return '<li class="sys">' + esc(f.who) + ' بيختار كلمة…</li>';
      if (f.sys === 'drawing') return '<li class="sys">' + esc(f.who) + ' بيبدأ يرسم</li>';
      if (f.sys === 'turnEnd') return '<li class="sys">الكلمة كانت: <b dir="auto">' + esc(f.word || '') + '</b></li>';
      if (f.correct) return '<li class="ok">✓ ' + esc(f.name) + ' خمّنها' + (f.points ? ' <b>+' + f.points + '</b>' : '') + '</li>';
      if (f.close) return '<li class="close">قريب! <span dir="auto">' + esc(f.text) + '</span></li>';
      return '<li><b>' + esc(f.name) + ':</b> <span dir="auto">' + esc(f.text) + '</span></li>';
    });
    return rows.length ? '<ul class="draw-feed">' + rows.join('') + '</ul>' : '<div class="hint">' + esc('التخمينات هتظهر هنا') + '</div>';
  }

  /* ---------------- host ---------------- */
  function mountHost(root, code) {
    var token = C.store.get('token.' + code, null) || new URLSearchParams(location.search).get('t') || '';
    var joinUrl = location.origin + '/r/' + code;
    var qrOpen = true, view = { state: null, endSig: '', canvas: null, painted: -1, corrects: -1 };

    root.innerHTML = C.topbar(code, '<button class="icon-btn wide" id="qrBtn">QR</button>') +
      '<div id="qrPanel"></div><div id="main"></div>';
    C.wireChrome(root);
    C.connBanner(root);

    function renderQr() {
      var p = document.getElementById('qrPanel');
      if (!p) return;
      if (!qrOpen) { p.innerHTML = ''; return; }
      p.innerHTML = '<div class="card panel qr-panel">' +
        '<div class="qr-frame"><img src="/api/qr?d=' + encodeURIComponent(joinUrl) + '" alt="QR"></div>' +
        '<div class="grow"><div class="label-sm">' + esc(t('joinLink')) + '</div>' +
        '<div class="join-line">' + esc(joinUrl) + '</div>' +
        '<div class="row" style="margin-top:10px"><button class="btn small" id="copyBtn">' + esc(t('copy')) + '</button></div>' +
        '</div></div>';
      var cb = document.getElementById('copyBtn');
      if (cb) cb.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(joinUrl).then(function () { C.toast(t('copied')); }, function () {});
      });
    }
    document.getElementById('qrBtn').addEventListener('click', function () { qrOpen = !qrOpen; renderQr(); });
    renderQr();

    function hostAction(name) {
      C.post('/api/room/' + code + '/' + name, token, {})
        .catch(function () { C.toast(t('actionFailed')); });
    }

    function playersHtml(state) {
      var ps = state.participants || [];
      if (!ps.length) return '<div class="empty">' + esc(t('nobody')) + '</div>';
      return ps.map(function (p) {
        return '<span class="chip' + (p.isDrawer ? ' done' : '') + '">' + PX.avatarFor(p.avatar || p.name) +
          esc(p.name) + '<b class="chip-score">' + (p.score || 0) + '</b></span>';
      }).join('');
    }

    function renderLobby(main, state) {
      main.innerHTML = '<div class="card panel lobby-fill">' +
        '<h2 class="h1">ارسم وخمّن</h2>' +
        '<p class="sub">كل واحد بياخد دوره يرسم كلمة، والباقي يخمنوا. اللي يخمن بدري بياخد نقط أكتر.</p>' +
        '<div class="row wrap lobby-row">' +
        '<div class="grow"><div class="label-sm">' + PX.art.users + ' ' + esc(t('joined')) + ' (' + (state.playerCount || 0) + ')</div>' +
        '<div class="chips" id="chips">' + playersHtml(state) + '</div></div>' +
        '<button class="btn primary" id="startBtn"' + ((state.playerCount || 0) < 1 ? ' disabled' : '') + '>' + esc(t('start')) + '</button>' +
        '</div>' +
        '<div class="hint">' + esc((state.playerCount || 0) < 1 ? 'لازم واحد على الأقل يدخل' : 'لما الكل يدخل، اضغط ابدأ') + '</div>' +
        '</div>';
      document.getElementById('startBtn').addEventListener('click', function () { hostAction('start'); });
    }

    function canvasBlock() {
      return '<div class="draw-frame"><canvas id="cv" class="draw-canvas"></canvas></div>';
    }

    function renderChoosing(main, state) {
      main.innerHTML = '<div class="card panel center draw-center">' +
        '<div class="draw-big">' + PX.avatarFor((state.participants || []).filter(function (p) { return p.isDrawer; }).map(function (p) { return p.avatar; })[0] || 'cat:0') + '</div>' +
        '<h2 class="h1">' + esc(state.drawerName) + ' بيختار كلمة</h2>' +
        timerBar(state, 25) +
        '</div>';
    }

    function renderDrawing(main, state) {
      main.innerHTML = '<div class="card panel draw-live">' +
        '<div class="row meta"><span class="pill">' + esc(state.drawerName) + ' بيرسم</span>' +
        '<span class="pill">' + (state.solvedCount || 0) + '/' + Math.max(0, (state.playerCount || 1) - 1) + ' خمنوا</span>' +
        '<span class="spacer"></span>' +
        '<span class="timer-chip">' + PX.art.clock + '<b id="digits">' + secsLeft(state) + '</b><span class="unit">' + esc(t('sec')) + '</span></span></div>' +
        '<div class="tbar"><i id="tfill"></i></div>' +
        '<div class="word-slots" dir="auto">' + esc(state.word || '') + '</div>' +
        canvasBlock() +
        '<div class="row actions"><button class="btn primary grow" id="skipBtn">' + esc('خلّص الدور') + '</button>' +
        '<button class="btn danger" id="endBtn">' + esc(t('endQuiz')) + '</button></div>' +
        '<div id="feed">' + feedHtml(state) + '</div>' +
        '</div>';
      document.getElementById('skipBtn').addEventListener('click', function () { hostAction('skip'); });
      document.getElementById('endBtn').addEventListener('click', function () {
        if (window.confirm(t('endConfirm'))) hostAction('end');
      });
      view.canvas = document.getElementById('cv');
      view.painted = -1;
      syncCanvas(state);
    }

    function syncCanvas(state) {
      if (!view.canvas) return;
      var n = (state.strokes || []).length;
      if (n === view.painted) return;
      view.painted = n;
      paint(view.canvas, state.strokes || []);
    }

    function renderTurnEnd(main, state) {
      main.innerHTML = '<div class="card panel center draw-center">' +
        '<div class="label-sm">الكلمة كانت</div>' +
        '<h2 class="word-big" dir="auto">' + esc(state.word || '') + '</h2>' +
        '<div class="chips center">' + playersHtml(state) + '</div>' +
        '<div class="row actions"><button class="btn primary grow" id="nextBtn">' + esc(state.turn + 1 >= state.total ? 'النتيجة' : 'الدور اللي بعده') + '</button></div>' +
        '</div>';
      document.getElementById('nextBtn').addEventListener('click', function () { hostAction('next'); });
    }

    function renderEnded(main, state) {
      var lb = (state.participants || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
      var sig = 'end|' + lb.map(function (p) { return p.name + ':' + p.score; }).join(',');
      if (sig === view.endSig && main.querySelector('.fin-svg')) return;
      view.endSig = sig;
      if (window.FINAL) FINAL.stop();
      main.innerHTML = '<div class="fin-stage"><div id="finScene" class="fin-host"></div>' +
        '<div class="fin-hud"><div class="fin-float card">' +
        '<h2 class="h1">' + esc(t('leaderboard')) + '</h2>' +
        '<ul class="lb">' + lb.map(function (p, i) {
          return '<li' + (i === 0 ? ' class="first"' : '') + '><span class="rank">' + (i + 1) + '</span>' +
            PX.avatarFor(p.avatar || p.name) + '<span class="name" dir="auto">' + esc(p.name) + '</span>' +
            '<b class="pts">' + (p.score || 0) + '</b></li>';
        }).join('') + '</ul>' +
        '<button class="btn primary block" id="resetBtn">' + esc(t('newRound')) + '</button>' +
        '</div></div></div>';
      var el = document.getElementById('finScene');
      if (el && window.FINAL) FINAL.mount(el, { leaderboard: lb.map(function (p) { return { name: p.name, avatar: p.avatar, score: p.score, points: p.score }; }) });
      document.getElementById('resetBtn').addEventListener('click', function () { hostAction('reset'); });
    }

    function render(state) {
      view.state = state;
      solvedChime(view, state);
      var main = document.getElementById('main');
      if (!main) return;
      if (state.phase !== 'lobby' && qrOpen) { qrOpen = false; renderQr(); }
      if (state.phase === 'lobby') return renderLobby(main, state);
      if (state.phase === 'choosing') return renderChoosing(main, state);
      if (state.phase === 'drawing') return renderDrawing(main, state);
      if (state.phase === 'turnEnd') return renderTurnEnd(main, state);
      return renderEnded(main, state);
    }

    var conn = C.connect({ code: code, role: 'host', token: token }, function (state) {
      var prev = view.state;
      if (prev && prev.phase === 'drawing' && state.phase === 'drawing') {
        solvedChime(view, state);
        // cheap path: keep the canvas and the clock live without rebuilding
        var d = document.getElementById('digits');
        if (d) d.textContent = secsLeft(state);
        var fill = document.getElementById('tfill');
        if (fill) {
          var ratio = Math.max(0, Math.min(1, secsLeft(state) / 80));
          fill.style.width = (ratio * 100).toFixed(1) + '%';
          fill.style.backgroundColor = ratio > 0.5 ? '#4FA46A' : ratio > 0.22 ? '#E8B33C' : '#D65A4A';
        }
        var feed = document.getElementById('feed');
        if (feed) feed.innerHTML = feedHtml(state);
        view.state = state;
        syncCanvas(state);
        return;
      }
      view.endSig = state.phase === 'ended' ? view.endSig : '';
      render(state);
    }, function (ev) {
      if (ev.type === 'error') document.getElementById('main').innerHTML = '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1></div>';
    });
    void conn;
  }

  /* ---------------- player ---------------- */
  function mountPlayer(root, code) {
    var pid = C.store.get('pid', null) || C.uid();
    C.store.set('pid', pid);
    var name = C.store.get('name', '') || '';
    var avatar = C.store.get('avatar', '') || randomAvatar();
    var view = { state: null, joined: false, canvas: null, local: [], painted: -1, pending: [], flushT: null, drawing: false, endSig: '', corrects: -1 };

    function send(path, body) {
      body = body || {};
      body.pid = pid;
      return C.post('/api/room/' + code + '/' + path, null, body).catch(function () {});
    }

    function joinCard() {
      root.innerHTML = C.topbar(code, '') +
        '<div class="card panel center">' +
        '<h1 class="h1">ارسم وخمّن</h1>' +
        '<p class="sub">اكتب اسمك، وبعدها استنى دورك في الرسم.</p>' +
        '<div class="row join-row">' +
        '<button class="av-current" id="avBtn" aria-label="avatar">' + PX.avatarFor(avatar) + '</button>' +
        '<input class="input big grow" id="nameIn" dir="auto" maxlength="40" placeholder="' + esc(t('namePh')) + '" value="' + esc(name) + '">' +
        '</div>' +
        '<div class="av-hint">' + esc('دوس على الأفاتار تغيّره') + '</div>' +
        '<div class="err" id="nameErr"></div>' +
        '<button class="btn primary block xl" id="joinBtn">' + esc(t('enter')) + '</button>' +
        '</div>';
      C.wireChrome(root);
      C.connBanner(root);
      var nameIn = document.getElementById('nameIn');
      document.getElementById('avBtn').addEventListener('click', function () {
        var next = randomAvatar();
        while (next === avatar && ANIMALS.length > 1) next = randomAvatar();
        avatar = next;
        C.store.set('avatar', avatar);
        document.getElementById('avBtn').innerHTML = PX.avatarFor(avatar);
        PX.audio.tap();
      });
      document.getElementById('joinBtn').addEventListener('click', function () {
        var v = (nameIn.value || '').trim();
        if (!v) { document.getElementById('nameErr').textContent = t('needName'); return; }
        name = v;
        C.store.set('name', name);
        C.store.set('avatar', avatar);
        PX.audio.unlock();
        start();
      });
    }

    function start() {
      view.joined = true;
      root.innerHTML = C.topbar(code, '') + '<div id="main" class="player"></div>';
      C.wireChrome(root);
      C.connBanner(root);
      C.connect({ code: code, role: 'player', playerId: pid, name: name, avatar: avatar }, function (state) {
        view.state = state;
        render(state);
      }, function (ev) {
        if (ev.type === 'error') {
          document.getElementById('main').innerHTML = '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1></div>';
        }
      });
    }

    function myScore(state) {
      var p = (state.participants || []).filter(function (x) { return x.id === pid; })[0];
      return p ? (p.score || 0) : 0;
    }

    function renderLobby(state) {
      document.getElementById('main').innerHTML = '<div class="card panel center">' +
        '<div class="draw-big">' + PX.avatarFor(avatar) + '</div>' +
        '<h2 class="h1">' + esc(name) + '</h2>' +
        '<p class="sub">' + esc(t('waitingHost')) + '</p>' +
        '<div class="chips center">' + (state.participants || []).map(function (p) {
          return '<span class="chip">' + PX.avatarFor(p.avatar || p.name) + esc(p.name) + '</span>';
        }).join('') + '</div></div>';
    }

    function renderChoosing(state) {
      if (state.iAmDrawer && state.choices) {
        document.getElementById('main').innerHTML = '<div class="card panel center">' +
          '<h2 class="h1">' + esc('اختار كلمة') + '</h2>' +
          '<p class="sub">' + esc('زي ما هي، الطول مش مهم. اللي يخمنها بسرعة ياخد نقط أكتر.') + '</p>' +
          timerBar(state, 25) +
          '<div class="word-choices">' + state.choices.map(function (w) {
            return '<button class="btn word-choice" data-w="' + esc(w) + '" dir="auto">' + esc(w) + '</button>';
          }).join('') + '</div></div>';
        Array.prototype.forEach.call(document.querySelectorAll('.word-choice'), function (b) {
          b.addEventListener('click', function () { send('pick', { word: b.getAttribute('data-w') }); });
        });
      } else {
        document.getElementById('main').innerHTML = '<div class="card panel center">' +
          '<h2 class="h1">' + esc(state.drawerName) + ' بيختار كلمة</h2>' + timerBar(state, 25) + '</div>';
      }
    }

    function canvasHtml() {
      return '<div class="draw-frame"><canvas id="cv" class="draw-canvas"></canvas></div>';
    }

    function renderDrawing(state) {
      var mine = state.iAmDrawer;
      var main = document.getElementById('main');
      var score = myScore(state);
      if (mine) {
        if (!view.tool) view.tool = { c: 0, w: 1, e: 0 };
        main.innerHTML = '<div class="card panel draw-live">' +
          '<div class="row meta"><span class="pill">' + esc('إنت بترسم') + '</span><span class="pill">' + score + ' ' + esc(t('score')) + '</span>' +
          '<span class="spacer"></span><span class="timer-chip">' + PX.art.clock + '<b id="digits">' + secsLeft(state) + '</b><span class="unit">' + esc(t('sec')) + '</span></span></div>' +
          '<div class="tbar"><i id="tfill"></i></div>' +
          '<div class="word-slots mine" dir="auto">' + esc(state.word || '') + '</div>' +
          canvasHtml() +
          '<div class="draw-tools">' +
          '<div class="inks">' + INKS.slice(0, 7).map(function (col, i) {
            return '<button class="swatch' + (view.tool.c === i && !view.tool.e ? ' on' : '') + '" data-c="' + i + '" style="background:' + col + '" aria-label="لون"></button>';
          }).join('') + '</div>' +
          '<div class="pens">' + PEN.map(function (sz, i) {
            return '<button class="pen' + (view.tool.w === i ? ' on' : '') + '" data-w="' + i + '"><i style="width:' + Math.round(4 + i * 5) + 'px;height:' + Math.round(4 + i * 5) + 'px"></i></button>';
          }).join('') + '</div>' +
          '<button class="tool-btn' + (view.tool.e ? ' on' : '') + '" id="eraserBtn">' + esc('استيكة') + '</button>' +
          '</div>' +
          '<div class="row actions">' +
          '<button class="btn ghost" id="undoBtn">' + esc('تراجع') + '</button>' +
          '<button class="btn ghost" id="clearBtn">' + esc('امسح الكل') + '</button>' +
          '<button class="btn primary grow" id="doneBtn">' + esc('خلصت') + '</button></div>' +
          '</div>';
        view.canvas = document.getElementById('cv');
        if (!view.local || !view.local.length) {
          view.local = (state.strokes || []).map(function (st) {
            return { c: st.c | 0, w: st.w | 0, e: st.e ? 1 : 0, p: (st.p || []).slice() };
          });
        }
        view.painted = (state.strokes || []).length;
        paint(view.canvas, view.local);
        wireDrawerCanvas(view.canvas, state);
        Array.prototype.forEach.call(main.querySelectorAll('.swatch'), function (b) {
          b.addEventListener('click', function () {
            view.tool.c = Number(b.getAttribute('data-c')) || 0;
            view.tool.e = 0;
            renderDrawing(view.state);
          });
        });
        Array.prototype.forEach.call(main.querySelectorAll('.pen'), function (b) {
          b.addEventListener('click', function () {
            view.tool.w = Number(b.getAttribute('data-w')) || 0;
            renderDrawing(view.state);
          });
        });
        document.getElementById('eraserBtn').addEventListener('click', function () {
          view.tool.e = view.tool.e ? 0 : 1;
          renderDrawing(view.state);
        });
        document.getElementById('undoBtn').addEventListener('click', function () {
          if (view.local.length) {
            view.local.pop();
            paint(view.canvas, view.local);
          }
          send('undo', {});
        });
        document.getElementById('clearBtn').addEventListener('click', function () {
          view.local = [];
          paint(view.canvas, view.local);
          send('clear', {});
        });
        document.getElementById('doneBtn').addEventListener('click', function () { send('done', {}); });
      } else {
        var solvedNow = !!state.word || (!!view.solvedWord && view.solvedTurn === state.turn);
        if (state.word) { view.solvedWord = state.word; view.solvedTurn = state.turn; }
        main.innerHTML = '<div class="card panel draw-live">' +
          '<div class="row meta"><span class="pill">' + esc(state.drawerName) + ' بيرسم</span><span class="pill">' + score + ' ' + esc(t('score')) + '</span>' +
          '<span class="spacer"></span><span class="timer-chip">' + PX.art.clock + '<b id="digits">' + secsLeft(state) + '</b><span class="unit">' + esc(t('sec')) + '</span></span></div>' +
          '<div class="tbar"><i id="tfill"></i></div>' +
          '<div class="word-slots' + (solvedNow ? ' mine' : '') + '" dir="auto">' + esc(solvedNow ? (state.word || view.solvedWord) : (state.mask || '')) +
          (solvedNow ? '' : '<span class="word-count">(' + (state.wordLen || 0) + ')</span>') + '</div>' +
          canvasHtml() +
          (solvedNow
            ? '<div class="row"><span class="pill solved-pill">' + esc('خمّنتها، استنى الباقي') + '</span></div>'
            : '<div class="row guess-row"><input class="input grow" id="guessIn" dir="auto" placeholder="' + esc('اكتب تخمينك') + '" autocomplete="off">' +
              '<button class="btn primary" id="guessBtn">' + esc('خمّن') + '</button></div>') +
          '<div id="feed">' + feedHtml(state) + '</div>' +
          '</div>';
        view.canvas = document.getElementById('cv');
        view.painted = -1;
        syncCanvas(state);
        if (!solvedNow) {
          var inp = document.getElementById('guessIn');
          var submit = function () {
            var v = (inp.value || '').trim();
            if (!v) return;
            inp.value = '';
            fetch('/api/room/' + code + '/answer', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pid: pid, optionId: v })
            }).then(function (r) { return r.json(); }).then(function (res) {
              if (res && res.correct && res.word) {
                view.solvedWord = res.word;
                view.solvedTurn = (view.state || {}).turn;
                renderDrawing(Object.assign({}, view.state, { word: res.word }));
              }
            }).catch(function () {});
            PX.audio.tap();
          };
          document.getElementById('guessBtn').addEventListener('click', submit);
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
        }
      }
    }

    function syncCanvas(state) {
      if (!view.canvas || view.state === null) return;
      var strokes = state.strokes || [];
      if (strokes.length === view.painted) return;
      view.painted = strokes.length;
      paint(view.canvas, strokes);
    }

    function wireDrawerCanvas(canvas, state) {
      var cur = null, lastPaint = 0, lastFlush = 0;
      if (!view.tool) view.tool = { c: 0, w: 1, e: 0 };

      function toNorm(e) {
        var r = canvas.getBoundingClientRect();
        var x = Math.round(((e.clientX - r.left) / r.width) * 1000);
        var y = Math.round(((e.clientY - r.top) / r.height) * 1000);
        return [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y))];
      }

      function flush() {
        if (!view.pending || !view.pending.length) return;
        var pts = view.pending.slice();
        view.pending = [];
        send('stroke', { points: pts, c: view.tool.c, w: view.tool.w, e: view.tool.e });
      }

      // Repaint every local stroke, not just the newest segment: the drawer has to
      // see their own line the instant it is drawn, before the server echoes it.
      function repaintLocal() { paint(canvas, view.local); }

      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        var p = toNorm(e);
        cur = { c: view.tool.c, w: view.tool.w, e: view.tool.e, p: [p[0], p[1]] };
        view.local.push(cur);
        view.pending.push(p[0], p[1]);
        repaintLocal();
        flush();
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!cur) return;
        e.preventDefault();
        var p = toNorm(e);
        cur.p.push(p[0], p[1]);
        view.pending.push(p[0], p[1]);
        var now = Date.now();
        if (now - lastPaint > 45) { lastPaint = now; repaintLocal(); }
        if (now - lastFlush > 140) { lastFlush = now; flush(); }
      });
      function end() {
        if (!cur) return;
        cur = null;
        flush();
        repaintLocal();
      }
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', end);
      void state;
    }

    function renderTurnEnd(state) {
      document.getElementById('main').innerHTML = '<div class="card panel center">' +
        '<div class="label-sm">الكلمة كانت</div>' +
        '<h2 class="word-big" dir="auto">' + esc(state.word || '') + '</h2>' +
        '<div class="chips center">' + (state.participants || []).map(function (p) {
          return '<span class="chip">' + PX.avatarFor(p.avatar || p.name) + esc(p.name) + '<b class="chip-score">' + (p.score || 0) + '</b></span>';
        }).join('') + '</div>' +
        '<p class="sub">' + esc('استنى الدور اللي بعده…') + '</p></div>';
    }

    function renderEnded(state) {
      var lb = (state.participants || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
      var sig = 'end|' + lb.map(function (p) { return p.name + ':' + p.score; }).join(',');
      if (sig === view.endSig) return;
      view.endSig = sig;
      if (window.FINAL) FINAL.stop();
      document.getElementById('main').innerHTML = '<div class="fin-stage"><div id="finScene" class="fin-host"></div>' +
        '<div class="fin-hud col"><div class="fin-float card center">' +
        '<h2 class="h1">' + esc(t('thanks')) + '</h2>' +
        '<ul class="lb">' + lb.map(function (p, i) {
          return '<li' + (i === 0 ? ' class="first"' : '') + '><span class="rank">' + (i + 1) + '</span>' +
            PX.avatarFor(p.avatar || p.name) + '<span class="name" dir="auto">' + esc(p.name) + '</span>' +
            '<b class="pts">' + (p.score || 0) + '</b></li>';
        }).join('') + '</ul></div></div></div>';
      var el = document.getElementById('finScene');
      if (el && window.FINAL) FINAL.mount(el, { leaderboard: lb.map(function (p) { return { name: p.name, avatar: p.avatar, score: p.score, points: p.score }; }) });
    }

    function render(state) {
      solvedChime(view, state);
      var main = document.getElementById('main');
      if (!main) return;
      var phaseChanged = !view.phase || view.phase !== state.phase;
      var prevPhase = view.phase;
      view.phase = state.phase;
      if (state.phase === 'choosing') { view.solvedWord = ''; view.solvedTurn = null; }

      if (state.phase === 'lobby') return renderLobby(state);
      if (state.phase === 'choosing') return renderChoosing(state);
      if (state.phase === 'drawing') {
        if (prevPhase === 'drawing') {
          // A guesser who just solved has to switch to the word view at once.
          if (!state.iAmDrawer && !!state.word !== !!view.solvedFlag) {
            view.solvedFlag = !!state.word;
            return renderDrawing(state);
          }
          view.solvedFlag = !!state.word;
          var d = document.getElementById('digits');
          if (d) d.textContent = secsLeft(state);
          updateTimer(state, 80);
          var feed = document.getElementById('feed');
          if (feed) feed.innerHTML = feedHtml(state);
          if (!state.iAmDrawer) syncCanvas(state);
          return;
        }
        return renderDrawing(state);
      }
      if (state.phase === 'turnEnd') return renderTurnEnd(state);
      return renderEnded(state);
      void phaseChanged;
    }

    joinCard();
    void view;
  }

  return { mountHost: mountHost, mountPlayer: mountPlayer };
})();
