/* The quiz game UI. Swap this file (plus games/quiz.js on the server) for another game. */
window.GAME = (function () {
  'use strict';

  var C = window.CORE;
  var t = C.t, esc = C.esc;
  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  // The office round the host asked for: ten picture questions, and the choices are
  // the team's own names, exactly as he spelled them.
  var VOTE_NAMES = ['Nancy', 'Osama', '3ala2', 'Sara', 'Norhan', 'Kamel', 'Hossam',
    'Amera', 'Hend', '5afef', 'Hagar', 'Shahy', 'Nassar'];
  var OFFICE_ROUND = [
    { text: 'مين أكتر موظف عيوط؟', image: '/art/vote/01.jpg' },
    { text: 'مين أكتر موظف بياكل؟', image: '/art/vote/02.jpg' },
    { text: 'مين أكتر موظف دمه خفيف؟', image: '/art/vote/03.jpg' },
    { text: 'مين أكتر موظف مش بيهمه حد؟', image: '/art/vote/04.jpg' },
    { text: 'أكتر واحد بياخد بريك؟', image: '/art/vote/05.jpg' },
    { text: 'أكتر موظف مزعج في الشركة؟', image: '/art/vote/06.jpg' },
    { text: 'أكتر موظف جدع في الشركة؟', image: '/art/vote/07.jpg' },
    { text: 'أكتر واحد بيسرح في الميتينج؟', image: '/art/vote/08.jpg' },
    // The salary question is the joke: one option, so the whole room lands on it.
    { text: 'أكتر واحد بيستنى المرتب؟', image: '/art/vote/09.jpg', only: 'الشركة كلها' },
    { text: 'أكتر موظف طيب في الشركة؟', image: '/art/vote/10.jpg' },
    // These five have no picture yet: the round plays them with the question text only,
    // and a picture can be dropped in later without touching anything else.
    { text: 'مين ابن الشركة؟', image: '/art/vote/meme-q1.jpg' },
    { text: 'مين أكتر واحد بيسأل بعد الميتينج بيخلص؟', image: '/art/vote/meme-q2.jpg' },
    { text: 'مين أكتر واحد بيعمل نفسه فاهم ويقول أيوة تمام؟', image: '/art/vote/meme-q3.jpg' },
    { text: 'مين أكتر واحد بيجيب حلويات للفريق؟', image: null },
    { text: 'مين أكتر حد فاشونيستا في نفسه؟', image: null },
    { text: 'مين أكتر حد عنده فرط حركة؟', image: null },
    { text: 'مين أكتر حد بيوتر الناس؟', image: null },
    { text: 'مين أكتر حد عصبي في الشركة؟', image: '/art/vote/meme-q4.jpg' }
  ];

  // One vote question, ready to edit: the names are the options and nobody types them.
  function voteQuestion(q) {
    // `only` replaces the whole name list with a single forced option.
    var names = q.only ? [q.only] : VOTE_NAMES;
    return {
      id: C.uid(), type: 'vote', text: q.text, image: q.image || null, timer: 50,
      options: names.map(function (n) { return { id: C.uid(), text: n }; })
    };
  }

  // A vote lists up to thirteen names, so the badge is a number, not a letter.
  function badge(i, state) {
    return isVote(state) ? String(i + 1) : LETTERS[i];
  }

  /* ---------------- timer ---------------- */

  var raf = null;
  function stopTimer() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

  // Smooth green -> yellow -> red. No steps.
  function colorFor(r) {
    var g = [79, 164, 106], y = [232, 179, 60], d = [214, 90, 74], a, b, k;
    if (r >= 0.5) { a = g; b = y; k = (1 - r) / 0.5; }
    else { a = y; b = d; k = 1 - r / 0.5; }
    var c = a.map(function (v, i) { return Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, k))); });
    return 'rgb(' + c.join(',') + ')';
  }

  function runTimer(state, fill, digits) {
    stopTimer();
    var total = Math.max(1, (state.question.timer || 20) * 1000);
    var deadline = performance.now() + Math.max(0, state.deadline - state.serverNow);
    var lastSec = null;
    function frame() {
      var ms = Math.max(0, deadline - performance.now());
      var ratio = Math.min(1, ms / total);
      if (fill && fill.isConnected) {
        fill.style.width = (ratio * 100).toFixed(2) + '%';
        fill.style.backgroundColor = colorFor(ratio);
      }
      var sec = Math.ceil(ms / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        if (digits && digits.isConnected) digits.textContent = sec;
        if (sec > 0) PX.audio.tick(sec <= 5);
      }
      if (ms > 0 && fill && fill.isConnected) raf = requestAnimationFrame(frame);
    }
    frame();
  }

  /* ---------------- shared bits ---------------- */

  function optionTile(o, i, state) {
    var cls = 'opt';
    var extra = '';
    if (state.phase === 'reveal') {
      var total = 0;
      Object.keys(state.counts || {}).forEach(function (k) { total += state.counts[k]; });
      var n = (state.counts || {})[o.id] || 0;
      var pct = total ? Math.round((n / total) * 100) : 0;
      if (isWinner(o.id, state)) cls += ' correct';
      else cls += ' dim';
      extra = '<span class="fill" style="width:' + pct + '%"></span>' +
        '<span class="pct">' + pct + '%</span>';
    } else if (state.host && state.yourAnswer === o.id) {
      cls += ' sel';        // the host's own pick, shown like a player's
    }
    return '<div class="' + cls + '" data-opt="' + esc(o.id) + '">' + extra +
      '<span class="letter">' + badge(i, state) + '</span>' +
      '<span class="lbl" dir="auto">' + esc(o.text) + '</span>' +
      (state.phase === 'reveal' && isWinner(o.id, state) ? '<span class="tick">' + PX.art.check + '</span>' : '') +
      votersHtml(o, state) +
      '</div>';
  }

  function isVote(state) { return !!(state.question && state.question.type === 'vote'); }

  // A vote can list every player, so the list scrolls instead of pushing the
  // question and the timer off a phone screen.
  function optsMany(state) {
    var n = (state.question && state.question.options ? state.question.options.length : 0);
    return n > 5;
  }

  function optsClass(state) { return 'opts' + (optsMany(state) ? ' many' : ''); }

  function isWinner(id, state) { return (state.winners || []).indexOf(id) !== -1; }

  // In a vote the top count can be shared: everybody on it is a joint winner, shown
  // green at the same level, with the same count and percentage. No tiebreak.
  function jointTop(rows) {
    if (!rows || !rows.length) return { top: 0, tied: false };
    var top = rows[0].points;
    return { top: top, tied: rows.filter(function (r) { return r.points === top; }).length > 1 };
  }

  function winnerText(state) {
    var ids = state.winners || [];
    return (state.question.options || []).filter(function (o) { return ids.indexOf(o.id) !== -1; })
      .map(function (o) { return o.text; }).join(' / ');
  }

  function votersHtml(o, state) {
    if (state.phase !== 'reveal' || !state.voters) return '';
    var list = state.voters[o.id] || [];
    if (!list.length) return '<div class="voters none">' + esc(t('noOnePicked')) + '</div>';
    return '<div class="voters">' + list.map(function (v) {
      return '<span class="voter">' + PX.avatarFor(v.avatar || v.name) + '<span dir="auto">' + esc(v.name) + '</span></span>';
    }).join('') + '</div>';
  }

  // Two choices: the animal, then the colour. Two people can pick the same
  // animal and still look different.
  function avatarGridHtml(selected) {
    var cur = PX.parseAvatar(selected);
    var out = '<div class="av-animals">';
    PX.animals.forEach(function (a) {
      out += '<button type="button" class="av-pick' + (a.id === cur.animal ? ' on' : '') + '" data-av="' + a.id +
        '" title="' + esc(a.name) + '">' + PX.animalArt(a.id, cur.color) + '</button>';
    });
    out += '</div><div class="av-colors">';
    PX.colors.forEach(function (c, i) {
      out += '<button type="button" class="av-color' + (i === cur.color ? ' on' : '') + '" data-color="' + i +
        '" style="background:' + c + '" aria-label="' + i + '"></button>';
    });
    return out + '</div>';
  }

  function wireAvatarGrid(root, onPick) {
    var current = root.getAttribute('data-cur') || '';
    var repaint = function (id) {
      current = id;
      root.setAttribute('data-cur', id);
      root.innerHTML = avatarGridHtml(id);
      wireAvatarGrid(root, onPick);
    };
    Array.prototype.forEach.call(root.querySelectorAll('.av-pick'), function (b) {
      b.addEventListener('click', function () {
        var cur = PX.parseAvatar(current);
        var id = b.getAttribute('data-av') + ':' + cur.color;
        PX.audio.tap();
        repaint(id);
        onPick(id);
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('.av-color'), function (b) {
      b.addEventListener('click', function () {
        var cur = PX.parseAvatar(current);
        var id = cur.animal + ':' + b.getAttribute('data-color');
        PX.audio.tap();
        repaint(id);
        onPick(id);
      });
    });
  }

  function mediaHtml(state) {
    if (!state.question || !state.question.image) return '';
    // If the picture is missing the frame removes itself, so the question plays anyway.
    return '<div class="tv"><div class="tv-in"><img src="' + esc(state.question.image) +
      '" alt="" onerror="var t=this.closest(\'.tv\');if(t)t.style.display=\'none\'"></div></div>';
  }

  function metaHtml(state, extra) {
    return '<div class="meta">' +
      '<span class="pill">' + esc(t('question')) + ' ' + (state.index + 1) + ' ' + esc(t('of')) + ' ' + state.total + '</span>' +
      (extra || '') +
      '<span class="spacer"></span>' +
      '<span class="timer-chip">' + PX.art.clock + '<b id="digits">--</b><span class="unit">' + esc(t('sec')) + '</span></span>' +
      '</div>' +
      '<div class="tbar"><i id="tfill"></i></div>';
  }

  function wireSoundToggle() {}

  /* ---------------- host ---------------- */

  function mountHost(root, code) {
    var token = new URLSearchParams(location.search).get('t') || C.store.get('token.' + code, '');
    C.setRedraw(function () { if (view.state) render(view.state); });
    if (!token) {
      root.innerHTML = C.topbar(code, '') +
        '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1>' +
        '<a class="btn primary" href="/">' + esc(t('hostBtn')) + '</a></div>';
      C.wireChrome(root);
      return;
    }
    C.store.set('token.' + code, token);

    var view = {
      code: code, token: token, state: null, draft: null, dirty: false, saveTimer: null,
      phase: null, qrOpen: false, saveState: '', lobbyMounted: false,
    };

    root.innerHTML = C.topbar(code, '<button class="icon-btn wide" id="qrBtn">QR</button>') +
      '<div id="qrPanel"></div><div id="main"></div>';
    C.wireChrome(root);
    C.connBanner(root);

    var joinUrl = location.origin + '/r/' + code;

    document.getElementById('qrBtn').addEventListener('click', function () {
      PX.audio.unlock();
      view.qrOpen = !view.qrOpen;
      renderQr();
    });

    function renderQr() {
      var p = document.getElementById('qrPanel');
      if (!view.qrOpen) { p.innerHTML = ''; return; }
      p.innerHTML = '<div class="card panel qr-panel">' +
        '<div class="qr-frame"><img src="/api/qr?d=' + encodeURIComponent(joinUrl) + '" alt="QR"></div>' +
        '<div class="grow">' +
        '<div class="label-sm">' + esc(t('joinLink')) + '</div>' +
        '<div class="join-line">' + esc(joinUrl) + '</div>' +
        '<div class="row" style="margin-top:10px"><button class="btn small" id="copyBtn">' + esc(t('copy')) + '</button></div>' +
        '</div></div>';
      var cb = document.getElementById('copyBtn');
      if (cb) cb.addEventListener('click', function () {
        PX.audio.tap();
        var done = function () { C.toast(t('copied')); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(joinUrl).then(done, fb);
        else fb();
        function fb() {
          var ta = document.createElement('textarea');
          ta.value = joinUrl; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    }
    renderQr();

    var conn = C.connect({ code: code, role: 'host', token: token }, function (state) {
      var prev = view.phase;
      view.state = state;
      if (state.phase === 'lobby' && prev !== 'lobby') {
        view.draft = JSON.parse(JSON.stringify(state.quiz || { title: state.title, questions: [] }));
        view.lobbyMounted = false;
        // the waiting screen is where people scan: show the QR without a click
        view.qrOpen = true;
        renderQr();
      }
      if (state.phase !== 'lobby') view.lobbyMounted = false;
      // The join QR is only needed while people are arriving. Once the quiz is
      // running it costs a third of the laptop screen and pushes the question
      // and the options off the fold, so fold it away; the QR button in the
      // top bar brings it back at any time.
      if (state.phase !== 'lobby' && view.qrOpen) { view.qrOpen = false; renderQr(); }
      if (!view.draft) view.draft = JSON.parse(JSON.stringify(state.quiz || { title: state.title, questions: [] }));
      if (prev !== state.phase) {
        if (state.phase === 'question') PX.audio.start();
        else if (state.phase === 'locked') { stopTimer(); PX.audio.timeUp(); }
        else if (state.phase === 'reveal') { stopTimer(); PX.audio.ding(); }
        else if (state.phase === 'ended') { stopTimer(); PX.audio.ding(); }
      }
      view.phase = state.phase;
      render(state);
    }, function (ev) {
      if (ev.type === 'error') {
        document.getElementById('main').innerHTML = '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1></div>';
      }
      if (ev.type === 'closed') C.toast(t('reconnecting'));
    });

    /* ---- saving ---- */
    function scheduleSave() {
      view.dirty = true; view.saveState = 'saving'; updateSaveFlag();
      clearTimeout(view.saveTimer);
      view.saveTimer = setTimeout(saveNow, 700);
    }
    function saveNow() {
      clearTimeout(view.saveTimer);
      var payload = JSON.parse(JSON.stringify(view.draft));
      payload.questions = (payload.questions || []).map(function (q) {
        return {
          id: q.id, type: q.type || 'choice', text: q.text, image: q.image || null, timer: q.timer,
          options: (q.options || []).filter(function (o) { return (o.text || '').trim(); })
            .map(function (o) { return { id: o.id, text: o.text }; })
        };
      });
      return C.api('/api/room/' + code + '/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-host-token': token },
        body: JSON.stringify(payload),
      }).then(function (r) {
        view.dirty = false;
        view.saveState = r && r.error ? 'failed' : 'saved';
        updateSaveFlag();
      }).catch(function () { view.saveState = 'failed'; updateSaveFlag(); });
    }
    function updateSaveFlag() {
      var el = document.getElementById('saveFlag');
      if (!el) return;
      el.textContent = view.saveState === 'saving' ? t('saving') : view.saveState === 'failed' ? t('saveFailed') : t('saved');
      el.className = 'saveflag ' + view.saveState;
    }
    function hostAction(action, body) {
      PX.audio.unlock();
      var go = view.dirty && action === 'start' ? saveNow() : Promise.resolve();
      go.then(function () {
        return C.post('/api/room/' + code + '/' + action, token, body);
      }).then(function () {
        C.noteOk();
        conn.refresh();
      }, function () {
        C.toast(t('actionFailed'));
      });
    }

    /* ---- render ---- */
    function render(state) {
      var main = document.getElementById('main');
      if (!main) return;
      stopTimer();
      // leaving the end screen must silence the end song, or it plays on under the lobby
      if (state.phase !== 'ended' && window.FINAL && endSig !== null) { FINAL.stop(); endSig = null; }
      if (state.phase === 'lobby') return renderLobby(main, state);
      if (state.phase === 'question') return renderQuestion(main, state);
      if (state.phase === 'locked') return renderLocked(main, state);
      if (state.phase === 'reveal') return renderReveal(main, state);
      return renderEnded(main, state);
    }

    function chipsHtml(state) {
      var ps = state.participants || [];
      if (!ps.length) return '<div class="empty">' + esc(t('nobody')) + '</div>';
      return ps.map(function (p) {
        return '<span class="chip' + (p.answered ? ' done' : '') + '">' + PX.avatarFor(p.avatar || p.id || p.name) +
          (p.answered ? PX.art.check : '') + esc(p.name) + '</span>';
      }).join('');
    }

    function updateLobbyBits(state) {
      var chips = document.getElementById('chips');
      if (chips) chips.innerHTML = chipsHtml(state);
      var startBtn = document.getElementById('startBtn');
      if (startBtn) {
        var hasQ = (view.draft.questions || []).length > 0;
        startBtn.disabled = !hasQ;
        startBtn.textContent = hasQ ? t('start') : t('needQuestions');
      }
      var cnt = document.getElementById('joinCount');
      if (cnt) cnt.textContent = (state.participants || []).length;
    }

    function renderLobby(main, state) {
      if (view.lobbyMounted && document.getElementById('editor')) { updateLobbyBits(state); return; }
      var d = view.draft;
      main.innerHTML =
        '<div class="card panel ready">' +
          '<div class="row wrap">' +
            '<div class="grow">' +
              '<div class="label-sm">' + PX.art.users + ' ' + esc(t('officeRoundKicker')) + '</div>' +
              '<div class="ready-title" dir="auto">' + esc(t('officeRoundName')) + '</div>' +
              '<div class="hint" style="margin:2px 0 0">' + esc(t('officeRoundHint')) + '</div>' +
            '</div>' +
            '<button class="btn primary" id="officeBtn">' + esc(t('officeRoundBtn')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="card panel">' +
          '<div class="row wrap">' +
            '<label class="field grow"><span>' + esc(t('quizTitle')) + '</span><input class="input" id="quizTitle" dir="auto"></label>' +
            '<span class="saveflag" id="saveFlag"></span>' +
          '</div>' +
          '<div class="row wrap lobby-row">' +
            '<div class="grow"><div class="label-sm">' + PX.art.users + ' ' + esc(t('joined')) + ' (<span id="joinCount">0</span>)</div>' +
            '<div class="chips" id="chips"></div></div>' +
            '<button class="btn primary" id="startBtn">' + esc(t('start')) + '</button>' +
          '</div>' +
          '<div class="row wrap lobby-row host-seat">' +
            '<label class="field grow"><span>' + esc(t('hostPlays')) + '</span>' +
              '<input class="input" id="hostName" dir="auto" maxlength="40" placeholder="' + esc(t('yourName')) + '"></label>' +
            '<button class="btn small" id="hostJoinBtn">' + esc(t('hostJoin')) + '</button>' +
          '</div>' +
          '<div class="hint">' + esc(t('startHint')) + '</div>' +
        '</div>' +
        '<div class="section-head"><h2 class="h2">' + esc(t('questions')) + '</h2></div>' +
        '<div id="editor"></div>' +
        '<div style="margin-top:14px"><button class="btn block dashed" id="addQ">' + esc(t('addQuestion')) + '</button></div>';

      var titleIn = document.getElementById('quizTitle');
      titleIn.value = d.title || '';
      titleIn.addEventListener('input', function () { d.title = titleIn.value; scheduleSave(); });

      document.getElementById('startBtn').addEventListener('click', function () { hostAction('start'); });

      // The host plays too: this is their own name and animal, sent as a participant.
      var hostNameIn = document.getElementById('hostName');
      hostNameIn.value = C.store.get('hostName.' + code, '') || '';
      document.getElementById('hostJoinBtn').addEventListener('click', function () {
        var nm = (hostNameIn.value || '').trim();
        if (!nm) { C.toast(t('namePh')); return; }
        var pid = C.store.get('hostPid.' + code, '') || 'h' + Math.random().toString(36).slice(2, 10);
        var av = C.store.get('avatar', '') || PX.avatars[Math.floor(Math.random() * PX.avatars.length)];
        C.store.set('hostPid.' + code, pid);
        C.store.set('hostName.' + code, nm);
        C.store.set('avatar', av);
        hostAction('join', { pid: pid, name: nm, avatar: av });
      });
      var officeBtn = document.getElementById('officeBtn');
      if (officeBtn) officeBtn.addEventListener('click', function () {
        PX.audio.tap();
        // Adds the ten questions to the quiz he is building; he presses ابدأ when the
        // room is in. Existing questions are kept, so a real quiz can follow the round.
        OFFICE_ROUND.forEach(function (q) { d.questions.push(voteQuestion(q)); });
        scheduleSave();
        renderEditor();
        C.toast(t('officeAdded'));
      });
      document.getElementById('addQ').addEventListener('click', function () {
        PX.audio.tap();
        d.questions.push({ id: C.uid(), text: '', image: null, timer: 20, options: [{ id: C.uid(), text: '' }, { id: C.uid(), text: '' }] });
        scheduleSave();
        renderEditor();
      });

      view.lobbyMounted = true;
      updateSaveFlag();
      updateLobbyBits(state);
      renderEditor();
    }

    function renderEditor() {
      var host = document.getElementById('editor');
      if (!host) return;
      host.innerHTML = '';
      (view.draft.questions || []).forEach(function (q, i) { host.appendChild(questionCard(q, i)); });
    }

    function questionCard(q, qi) {
      var card = document.createElement('div');
      card.className = 'card q-editor';
      card.innerHTML =
        '<div class="row">' +
          '<span class="qnum">' + (qi + 1) + '</span>' +
          '<div class="spacer"></div>' +
          '<button class="icon-btn" data-act="up" title="↑">↑</button>' +
          '<button class="icon-btn" data-act="down" title="↓">↓</button>' +
          '<button class="btn small danger" data-act="del">' + esc(t('del')) + '</button>' +
        '</div>' +
        '<label class="field"><span>' + esc(t('questionText')) + '</span>' +
          '<textarea class="input" rows="2" dir="auto" data-f="text" placeholder="' + esc(t('questionPh')) + '"></textarea></label>' +
        '<div class="field"><span>' + esc(t('image')) + '</span><div class="img-slot">' +
          '<input type="file" accept="image/*" hidden>' +
          '<button class="btn small" data-act="pick">' + esc(t(q.image ? 'changeImage' : 'chooseImage')) + '</button>' +
          '<button class="btn small ghost" data-act="rmimg"' + (q.image ? '' : ' hidden') + '>' + esc(t('removeImage')) + '</button>' +
          '<img data-prev' + (q.image ? ' src="' + esc(q.image) + '"' : ' hidden') + ' alt="">' +
        '</div></div>' +
        (q.type === 'vote'
          ? '<div class="field"><span>' + esc(t('voteOptions')) + '</span>' +
              '<div class="vote-names">' + VOTE_NAMES.map(function (n) { return '<span class="chip" dir="auto">' + esc(n) + '</span>'; }).join('') + '</div>' +
              '<div class="hint" style="margin:6px 0 0">' + esc(t('voteFixed')) + '</div></div>'
          : '<div class="field"><span>' + esc(t('options')) + '</span><div data-opts></div>' +
              '<button class="btn small ghost" data-act="addopt" style="margin-top:8px">' + esc(t('addOption')) + '</button></div>') +
        '<div class="field"><span>' + esc(t('timer')) + '</span>' +
          '<input class="input narrow" type="number" min="5" max="300" step="5" data-f="timer"></div>';

      var ta = card.querySelector('[data-f="text"]');
      ta.value = q.text || '';
      ta.addEventListener('input', function () { q.text = ta.value; scheduleSave(); });

      var timerIn = card.querySelector('[data-f="timer"]');
      timerIn.value = q.timer || 20;
      timerIn.addEventListener('input', function () {
        q.timer = Math.min(300, Math.max(5, Number(timerIn.value) || 20));
        scheduleSave();
      });

      var fileIn = card.querySelector('input[type=file]');
      fileIn.addEventListener('change', function () {
        var f = fileIn.files && fileIn.files[0];
        if (!f) return;
        downscale(f, function (dataUrl) {
          C.api('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl: dataUrl }) })
            .then(function (res) {
              if (!res.url) throw new Error('no url');
              q.image = res.url; scheduleSave(); renderEditor();
            })
            .catch(function () { C.toast(t('uploadFailed')); });
        });
      });

      function renderOpts() {
        var box = card.querySelector('[data-opts]');
        if (!box) return;                 // a vote card lists its fixed names instead
        box.innerHTML = '';
        (q.options || []).forEach(function (o, oi) {
          var row = document.createElement('div');
          row.className = 'opt-row';
          row.innerHTML =
            '<input class="input" dir="auto" placeholder="' + esc(t('optionPh')) + ' ' + (oi + 1) + '">' +
            '<button class="icon-btn" data-act="delopt">✕</button>';
          var inp = row.querySelector('.input');
          inp.value = o.text || '';
          inp.addEventListener('input', function () { o.text = inp.value; scheduleSave(); });
          row.querySelector('[data-act="delopt"]').addEventListener('click', function () {
            q.options.splice(oi, 1);
            scheduleSave(); renderOpts();
          });
          box.appendChild(row);
        });
      }
      renderOpts();

      card.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act]');
        if (!btn) return;
        var act = btn.getAttribute('data-act');
        if (act === 'pick') return fileIn.click();
        if (act === 'rmimg') { q.image = null; scheduleSave(); renderEditor(); return; }
        if (act === 'addopt') {
          if ((q.options || []).length >= 8) return;
          PX.audio.tap();
          q.options.push({ id: C.uid(), text: '' });
          scheduleSave(); renderOpts(); return;
        }
        if (act === 'up' || act === 'down') {
          var arr = view.draft.questions;
          var to = act === 'up' ? qi - 1 : qi + 1;
          if (to < 0 || to >= arr.length) return;
          var tmp = arr[qi]; arr[qi] = arr[to]; arr[to] = tmp;
          scheduleSave(); renderEditor(); return;
        }
        if (act === 'del') { view.draft.questions.splice(qi, 1); scheduleSave(); renderEditor(); }
      });

      return card;
    }

    function answeredPill(state) {
      var all = state.playerCount > 0 && state.answeredCount >= state.playerCount;
      return '<span class="pill' + (all ? ' good' : '') + '">' + state.answeredCount + '/' + state.playerCount + ' ' +
        esc(t('answeredOf')) + (all ? ' ' + esc(t('allAnswered')) : '') + '</span>';
    }

    function renderQuestion(main, state) {
      main.innerHTML =
        '<div class="card panel live' + (state.question.image ? '' : ' no-media') + (optsMany(state) ? ' many' : '') + '">' +
          metaHtml(state, answeredPill(state)) +
          mediaHtml(state) +
          '<h2 class="qtext" dir="auto">' + esc(state.question.text || '') + '</h2>' +
          '<div class="' + optsClass(state) + '">' + state.question.options.map(function (o, i) { return optionTile(o, i, state); }).join('') + '</div>' +
          '<div class="row actions">' +
            '<button class="btn primary grow" id="showBtn">' + esc(t('showResults')) + '</button>' +
            '<button class="btn danger" id="endBtn">' + esc(t('endQuiz')) + '</button>' +
          '</div>' +
        '</div>';
      document.getElementById('showBtn').addEventListener('click', function () { hostAction('reveal'); });
      document.getElementById('endBtn').addEventListener('click', function () { hostAction('end'); });
      // ...and answers like everyone else, without losing those two controls.
      if (state.hostPid) {
        main.querySelectorAll('.opt[data-opt]').forEach(function (el) {
          el.classList.add('pickable');
          el.addEventListener('click', function () {
            var id = el.getAttribute('data-opt');
            if (state.yourAnswer === id) return;
            PX.audio.tap();
            C.api('/api/room/' + code + '/answer', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pid: state.hostPid, optionId: id }),
            });
            state.yourAnswer = id;
            main.querySelectorAll('.opt[data-opt]').forEach(function (x) { x.classList.remove('sel'); });
            el.classList.add('sel');
          });
        });
      }
      runTimer(state, document.getElementById('tfill'), document.getElementById('digits'));
    }

    function renderLocked(main, state) {
      main.innerHTML =
        '<div class="card panel center locked">' +
          '<div class="big-art">' + PX.art.clock + '</div>' +
          '<h2 class="h1">' + esc(t('timeUp')) + '</h2>' +
          '<p class="sub">' + esc(t('waitingResults')) + '</p>' +
          '<div class="locked-pill">' + answeredPill(state) + '</div>' +
          '<button class="btn primary xl block" id="showBtn">' + esc(t('showResults')) + '</button>' +
          '<button class="btn ghost block" id="endBtn">' + esc(t('endQuiz')) + '</button>' +
        '</div>';
      document.getElementById('showBtn').addEventListener('click', function () { hostAction('reveal'); });
      document.getElementById('endBtn').addEventListener('click', function () { hostAction('end'); });
    }

    function renderReveal(main, state) {
      var isLast = state.index + 1 >= state.total;
      main.innerHTML =
        '<div class="card panel live reveal' + (optsMany(state) ? ' many' : '') + '">' +
          '<div class="meta"><span class="pill">' + esc(t('question')) + ' ' + (state.index + 1) + ' ' + esc(t('of')) + ' ' + state.total + '</span>' +
          '<span class="spacer"></span>' + answeredPill(state) + '</div>' +
          (winnerText(state) ? '<div class="banner good">' + PX.art.check + esc(t('majority')) + ': ' +
            esc(winnerText(state)) + '</div>' : '') +
          mediaHtml(state) +
          '<h2 class="qtext" dir="auto">' + esc(state.question.text || '') + '</h2>' +
          '<div class="' + optsClass(state) + '">' + state.question.options.map(function (o, i) { return optionTile(o, i, state); }).join('') + '</div>' +
          '<div class="row actions">' +
            '<button class="btn primary grow" id="nextBtn">' + esc(t(isLast ? 'finish' : 'next')) + '</button>' +
            '<button class="btn danger" id="endBtn">' + esc(t('endQuiz')) + '</button>' +
          '</div>' +
        '</div>';
      document.getElementById('nextBtn').addEventListener('click', function () { hostAction('next'); });
      document.getElementById('endBtn').addEventListener('click', function () { hostAction('end'); });
    }

    var endSig = null;
    function renderEnded(main, state) {
      // A round made only of votes has no points to rank, so the podium crowns the
      // names the room voted for, with their vote count instead of a score.
      var voteRound = !!state.voteRound;
      var lb = voteRound
        ? (state.voteTally || []).map(function (v) { return { name: v.name, avatar: null, points: v.votes }; })
        : (state.leaderboard || []);
      var jt = voteRound ? jointTop(lb) : { tied: false, top: 0 };
      var scoreOf = function (p) {
        if (voteRound) return p.points + ' ' + t('votesLabel');
        return state.scoredQuestions ? p.points + '/' + state.scoredQuestions : p.answered;
      };
      var totalVotes = 0;
      lb.forEach(function (p) { totalVotes += (p.points || 0); });
      var jointNames = (voteRound && jt.tied) ? lb.filter(function (p) { return p.points === jt.top; }) : [];
      var jointTie = jointNames.length > 1;
      var pctOf = function (v) { return totalVotes ? Math.round(v * 100 / totalVotes) : 0; };
      var listHtml = jointTie
        ? '<div class="joint-row">' + jointNames.map(function (p) {
            return '<div class="joint-card"><span class="rank">1</span>' + PX.avatarFor(p.avatar || p.name) +
              '<span class="name" dir="auto">' + esc(p.name) + '</span>' +
              '<span class="score">' + p.points + ' ' + t('votesLabel') + ' \u00b7 ' + pctOf(p.points) + '%</span></div>';
          }).join('') + '</div>'
        : (lb.length ? '<ul class="lb">' + lb.slice(0, voteRound ? 10 : 20).map(function (p, i) {
            var joint = voteRound && jt.tied && p.points === jt.top;
            return '<li' + (i === 0 ? ' class="first"' : '') + (joint ? ' joint' : '') + '>' +
              '<span class="rank">' + (joint ? 1 : (i + 1)) + '</span>' +
              PX.avatarFor(p.avatar || p.name) +
              '<span class="name" dir="auto">' + esc(p.name) + '</span>' +
              '<span class="score">' + scoreOf(p) + '</span></li>';
          }).join('') + '</ul>' : '<p class="sub">' + esc(t('nobody')) + '</p>');
      // the room keeps polling: do not rebuild the scene (and restart its music) on every tick
      var sig = state.phase + '|' + (voteRound ? 'v' : 'p') + '|' + lb.map(function (p) { return p.name + ':' + p.points; }).join(',');
      if (sig === endSig && main.querySelector('.fin-svg')) return;
      endSig = sig;
      if (window.FINAL) FINAL.stop();
      main.innerHTML =
        '<div class="fin-stage">' +
          '<div id="finScene" class="fin-host"></div>' +
          '<div class="fin-hud">' +
            '<div class="fin-float card' + (jointTie ? ' jointwide' : '') + '">' +
              '<h2 class="h1">' + esc(t(voteRound ? 'voteResult' : 'leaderboard')) + '</h2>' +
              listHtml +
              '<button class="btn primary block" id="resetBtn">' + esc(t('newRound')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      var finEl = document.getElementById('finScene');
      if (finEl && window.FINAL) FINAL.mount(finEl, voteRound ? Object.assign({}, state, { leaderboard: lb, jointTopCount: jointTie ? jointNames.length : 0 }) : state);
      document.getElementById('resetBtn').addEventListener('click', function () {
        if (window.FINAL) FINAL.stop();   // silence the end song the moment he leaves
        endSig = null;
        hostAction('reset');
      });
    }
  }

  /* ---------------- player ---------------- */

  function mountPlayer(root, code) {
    var pid = C.store.get('pid', null) || C.uid();
    C.store.set('pid', pid);
    var name = C.store.get('name', '') || '';
    var avatar = C.store.get('avatar', '') || '';
    if (!avatar) { avatar = PX.avatars[Math.floor(Math.random() * PX.avatars.length)]; C.store.set('avatar', avatar); }
    var view = { state: null, phase: null, conn: null };
    C.setRedraw(function () { if (view.state) render(view.state); });

    root.innerHTML = C.topbar(code, '') + '<div id="main" class="player"></div>';
    C.wireChrome(root);
    C.connBanner(root);
    var main = document.getElementById('main');

    if (!name) return joinForm();
    start();

    function joinForm() {
      main.innerHTML =
        '<div class="card panel join-form">' +
          '<div class="big-art" id="bigArt">' + PX.avatarFor(avatar) + '</div>' +
          '<h2 class="h1">' + esc(t('yourName')) + '</h2>' +
          '<p class="sub">' + esc(t('joinTitle')) + ' <b>' + esc(code) + '</b></p>' +
          '<div class="av-join">' +
            '<button type="button" class="av-current" id="avBtn" aria-label="' + esc(t('yourAvatar')) + '">' +
              PX.avatarFor(avatar) + '</button>' +
            '<input class="input big grow" id="nameIn" dir="auto" maxlength="40" placeholder="' + esc(t('namePh')) + '">' +
          '</div>' +
          '<div class="av-hint" id="avHint">' + esc(t('tapToChange')) + '</div>' +
          '<div class="av-wrap" id="avWrap" hidden data-cur="' + esc(avatar) + '">' + avatarGridHtml(avatar) + '</div>' +
          '<div class="err" id="nameErr"></div>' +
          '<button class="btn primary block xl" id="joinBtn">' + esc(t('enter')) + '</button>' +
        '</div>';
      var nameIn = document.getElementById('nameIn');
      var avBtn = document.getElementById('avBtn');
      var avWrap = document.getElementById('avWrap');
      function repaintJoinAvatar() {
        avBtn.innerHTML = PX.avatarFor(avatar);
        var bigArt = document.getElementById('bigArt');
        if (bigArt) bigArt.innerHTML = PX.avatarFor(avatar);
        avWrap.setAttribute('data-cur', avatar);
        avWrap.innerHTML = avatarGridHtml(avatar);
        wireAvatarGrid(avWrap, function (id) {
          avatar = id;
          C.store.set('avatar', id);
          avBtn.innerHTML = PX.avatarFor(id);
          var big = document.getElementById('bigArt');
          if (big) big.innerHTML = PX.avatarFor(id);
        });
      }
      avBtn.addEventListener('click', function () {
        PX.audio.unlock();
        PX.audio.tap();
        var open = avWrap.hasAttribute('hidden');
        if (open) avWrap.removeAttribute('hidden'); else avWrap.setAttribute('hidden', '');
      });
      repaintJoinAvatar();
      nameIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      document.getElementById('joinBtn').addEventListener('click', go);
      function go() {
        var v = nameIn.value.trim();
        if (!v) { document.getElementById('nameErr').textContent = t('needName'); return; }
        PX.audio.unlock();
        PX.audio.start();
        name = v;
        C.store.set('name', v);
        start();
      }
    }

    function start() {
      main.innerHTML = '<div class="card panel center"><div class="big-art spin">' + PX.art.dice + '</div><p class="sub">' + esc(t('loading')) + '</p></div>';
      view.conn = C.connect({ code: code, role: 'player', playerId: pid, name: name, avatar: avatar }, function (state) {
        var prev = view.phase;
        view.state = state;
        if (prev !== state.phase) {
          if (state.phase === 'question') PX.audio.start();
          else if (state.phase === 'locked') { stopTimer(); PX.audio.timeUp(); }
          else if (state.phase === 'reveal') { stopTimer(); PX.audio.ding(); }
          else if (state.phase === 'ended') { stopTimer(); PX.audio.ding(); }
        }
        view.phase = state.phase;
        render(state);
      }, function (ev) {
        if (ev.type === 'error' && ev.error === 'not_found') {
          stopTimer();
          main.innerHTML = '<div class="card panel center"><h2 class="h1">' + esc(t('roomNotFound')) + '</h2></div>';
        }
        if (ev.type === 'closed') C.toast(t('reconnecting'));
      });
    }

    function render(state) {
      stopTimer();
      if (state.phase === 'lobby') return renderLobby(state);
      if (state.phase === 'question') return renderQuestion(state);
      if (state.phase === 'locked') return renderLocked(state);
      if (state.phase === 'reveal') return renderReveal(state);
      return renderEnded(state);
    }

    function sendAvatar(id) {
      avatar = id;
      C.store.set('avatar', id);
      if (view.conn && view.conn.send) view.conn.send({ type: 'avatar', avatar: id });
      C.api('/api/room/' + code + '/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pid: pid, avatar: id }),
      }).then(function () { if (view.conn) view.conn.refresh(); }, function () {});
    }

    function renderLobby(state) {
      main.innerHTML =
        '<div class="card panel center">' +
          '<div class="big-av">' + PX.avatarFor(avatar) + '</div>' +
          '<h2 class="h1">' + esc(t('waitingHost')) + '</h2>' +
          '<p class="sub">' + esc(t('youAreIn')) + ' <b>' + esc(name) + '</b></p>' +
          '<div class="pill">' + state.playerCount + ' 👥</div>' +
          '<div class="av-label">' + esc(t('yourAvatar')) + '</div>' +
          avatarGridHtml(avatar) +
        '</div>';
      wireAvatarGrid(main, sendAvatar);
    }

    function renderQuestion(state) {
      main.innerHTML =
        '<div class="card panel live' + (optsMany(state) ? ' many' : '') + '">' +
          metaHtml(state, '') +
          mediaHtml(state) +
          '<h2 class="qtext" dir="auto">' + esc(state.question.text || '') + '</h2>' +
          '<div class="' + optsClass(state) + ' pick">' + state.question.options.map(function (o, i) {
            var cls = 'opt';
            if (state.yourAnswer === o.id) cls += ' sel';
            return '<button class="' + cls + '" data-opt="' + esc(o.id) + '">' +
              '<span class="letter">' + badge(i, state) + '</span>' +
              '<span class="lbl" dir="auto">' + esc(o.text) + '</span>' +
              (state.yourAnswer === o.id ? '<span class="tick">' + PX.art.check + '</span>' : '') + '</button>';
          }).join('') + '</div>' +
          '<div class="hint" id="pickHint">' + esc(t(state.yourAnswer ? 'canChange' : 'pickOne')) + '</div>' +
        '</div>';

      main.querySelectorAll('[data-opt]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-opt');
          if (state.yourAnswer === id) return;
          PX.audio.tap();
          view.conn.send({ type: 'answer', optionId: id });   // the newest pick replaces the old one
          state.yourAnswer = id;
          main.querySelectorAll('[data-opt]').forEach(function (x) { x.classList.remove('sel'); });
          b.classList.add('sel');
          var hint = document.getElementById('pickHint');
          if (hint) hint.textContent = t('canChange');
        });
      });

      runTimer(state, document.getElementById('tfill'), document.getElementById('digits'));
    }

    function renderLocked(state) {
      main.innerHTML =
        '<div class="card panel center locked">' +
          '<div class="big-art">' + PX.art.clock + '</div>' +
          '<h2 class="h1">' + esc(t('timeUp')) + '</h2>' +
          '<p class="sub">' + esc(t('waitingResults')) + '</p>' +
          (state.yourAnswer ? '<div class="banner">' + esc(t('yourAnswer')) + ': ' +
            esc((state.question.options.filter(function (o) { return o.id === state.yourAnswer; })[0] || {}).text || '') + '</div>'
            : '<div class="banner warn">' + esc(t('didNotAnswer')) + '</div>') +
        '</div>';
    }

    function renderReveal(state) {
      var total = 0;
      Object.keys(state.counts || {}).forEach(function (k) { total += state.counts[k]; });
      var mine = state.yourAnswer;
      var mineText = ((state.question.options || []).filter(function (o) { return o.id === mine; })[0] || {}).text || '';
      main.innerHTML =
        '<div class="card panel live reveal' + (optsMany(state) ? ' many' : '') + '">' +
          '<div class="meta"><span class="pill">' + esc(t('question')) + ' ' + (state.index + 1) + ' ' + esc(t('of')) + ' ' + state.total + '</span></div>' +
          (winnerText(state) ? '<div class="banner good">' + PX.art.check + esc(t('majority')) + ': ' + esc(winnerText(state)) + '</div>' : '') +
          (mine
            ? '<div class="banner' + (isWinner(mine, state) ? ' good' : '') + '">' + esc(t('yourAnswer')) + ': ' + esc(mineText) +
              (isWinner(mine, state) ? ' — ' + esc(t('pointEarned')) : '') + '</div>'
            : '<div class="banner warn">' + esc(t('didNotAnswer')) + '</div>') +
          mediaHtml(state) +
          '<h2 class="qtext" dir="auto">' + esc(state.question.text || '') + '</h2>' +
          '<div class="opts">' + state.question.options.map(function (o, i) {
            var n = (state.counts || {})[o.id] || 0;
            var pct = total ? Math.round((n / total) * 100) : 0;
            var cls = 'opt';
            if (isWinner(o.id, state)) cls += ' correct';
            else cls += ' dim';
            return '<div class="' + cls + '"><span class="fill" style="width:' + pct + '%"></span>' +
              '<span class="letter">' + badge(i, state) + '</span><span class="lbl" dir="auto">' + esc(o.text) + '</span>' +
              '<span class="pct">' + pct + '%</span>' + votersHtml(o, state) + '</div>';
          }).join('') + '</div>' +
        '</div>';
    }

    var endSig = null;
    function renderEnded(state) {
      var sc = state.yourScore || { points: 0, answered: 0 };
      var voteRound = !!state.voteRound;
      var lb = voteRound
        ? (state.voteTally || []).map(function (v) { return { name: v.name, avatar: null, points: v.votes }; })
        : (state.leaderboard || []);
      var jt = voteRound ? jointTop(lb) : { tied: false, top: 0 };
      var scoreOf = function (p) {
        if (voteRound) return p.points + ' ' + t('votesLabel');
        return state.scoredQuestions ? p.points + '/' + state.scoredQuestions : p.answered;
      };
      var sig = state.phase + '|' + (voteRound ? 'v' : 'p') + '|' + lb.map(function (p) { return p.name + ':' + p.points; }).join(',');
      if (sig === endSig && main.querySelector('.fin-svg')) return;
      endSig = sig;
      if (window.FINAL) FINAL.stop();
      main.innerHTML =
        '<div class="fin-stage">' +
          '<div id="finScene" class="fin-host"></div>' +
          '<div class="fin-hud col">' +
            '<div class="fin-float card center">' +
              '<h2 class="h1">' + esc(t('thanks')) + '</h2>' +
              (voteRound
                ? '<p class="sub">' + esc(t('voteNoPoints')) + '</p>'
                : '<p class="sub">' + esc(t('yourScore')) + ': <b class="big-score">' +
                  (state.scoredQuestions ? sc.points + '/' + state.scoredQuestions : sc.answered) + '</b></p>') +
            '</div>' +
            (lb.length ? '<div class="fin-float card"><h3 class="h1">' + esc(t(voteRound ? 'voteResult' : 'leaderboard')) + '</h3>' +
              '<ul class="lb">' +
              lb.slice(0, voteRound ? 10 : 8).map(function (p, i) {
                var joint = voteRound && jt.tied && p.points === jt.top;
                return '<li' + (i === 0 ? ' class="first"' : '') + (joint ? ' joint' : '') + '>' +
                  '<span class="rank">' + (joint ? 1 : (i + 1)) + '</span>' +
                  PX.avatarFor(p.avatar || p.name) +
                  '<span class="name" dir="auto">' + esc(p.name) + '</span>' +
                  '<span class="score">' + scoreOf(p) + '</span></li>';
              }).join('') + '</ul></div>' : '') +
          '</div>' +
        '</div>';
      var finEl = document.getElementById('finScene');
      if (finEl && window.FINAL) FINAL.mount(finEl, voteRound ? Object.assign({}, state, { leaderboard: lb }) : state);
    }
  }

  /* ---------------- image downscale ---------------- */

  function downscale(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.width, h = img.height;
        if (Math.max(w, h) > max) { var k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { cb(reader.result); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  return { mountHost: mountHost, mountPlayer: mountPlayer };
})();
