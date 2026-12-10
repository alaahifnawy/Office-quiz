/* Core: i18n, storage, transport (WebSocket with polling fallback), routing, shared chrome. */
window.CORE = (function () {
  'use strict';

  var STR = {
    appName: { ar: 'ألعاب المكتب', en: 'Office games' },
    tagline: {
      ar: 'ارفع صورة وسؤال، حط الاختيارات، والمكتب يصوّت. المؤقت بيعد، والنتيجة مش بتظهر غير لما إنت تضغط.',
      en: 'Put up an image and a question, set the options, and the room votes. The clock runs, and results show only when you press the button.'
    },
    hostBtn: { ar: 'أنا الهوست — ابدأ لعبة', en: "I'm the host - start a game" },
    joinTitle: { ar: 'انضم بالكود', en: 'Join with a code' },
    joinBtn: { ar: 'دخول', en: 'Enter' },
    or: { ar: 'أو', en: 'or' },
    quizTitle: { ar: 'عنوان الكويز', en: 'Quiz title' },
    addQuestion: { ar: '+ سؤال جديد', en: '+ New question' },
    questionText: { ar: 'السؤال', en: 'Question' },
    questionPh: { ar: 'اكتب السؤال هنا', en: 'Type the question here' },
    image: { ar: 'الصورة', en: 'Image' },
    chooseImage: { ar: 'اختر صورة', en: 'Choose image' },
    changeImage: { ar: 'غيّر الصورة', en: 'Change image' },
    removeImage: { ar: 'احذف الصورة', en: 'Remove image' },
    options: { ar: 'الاختيارات', en: 'Options' },
    addOption: { ar: '+ اختيار', en: '+ Option' },
    optionPh: { ar: 'اختيار', en: 'Option' },
    timer: { ar: 'المؤقت (ثانية)', en: 'Timer (seconds)' },
    correct: { ar: 'الصح', en: 'Correct' },
    del: { ar: 'حذف', en: 'Delete' },
    saved: { ar: 'محفوظ', en: 'Saved' },
    saving: { ar: 'بيحفظ…', en: 'Saving…' },
    saveFailed: { ar: 'الحفظ فشل، جرّب تاني', en: 'Save failed, try again' },
    connLost: { ar: 'الاتصال بالسيرفر اتقطع — الصفحة مش بتوصل حاجة. افتح الصفحة من جديد.', en: 'Lost the connection to the server. Reopen the page.' },
    reload: { ar: 'افتح الصفحة من جديد', en: 'Reopen page' },
    actionFailed: { ar: 'الإجراء ما وصلش للسيرفر — جرّب تاني', en: "That didn't reach the server, try again" },
    joinLink: { ar: 'لينك الانضمام', en: 'Join link' },
    copy: { ar: 'انسخ اللينك', en: 'Copy link' },
    copied: { ar: 'اتنسخ', en: 'Copied' },
    joined: { ar: 'اللي دخلوا', en: 'Joined' },
    nobody: { ar: 'لسه محدش دخل. اعرض الـ QR على الشاشة.', en: 'Nobody yet. Show the QR on screen.' },
    start: { ar: 'ابدأ', en: 'Start' },
    needQuestions: { ar: 'ضيف سؤال الأول', en: 'Add a question first' },
    answeredOf: { ar: 'أجابوا', en: 'answered' },
    showResults: { ar: 'إظهار النتائج', en: 'Show results' },
    next: { ar: 'السؤال اللي بعده', en: 'Next question' },
    finish: { ar: 'النتيجة النهائية', en: 'Final results' },
    endQuiz: { ar: 'إنهاء', en: 'End quiz' },
    leaderboard: { ar: 'الترتيب', en: 'Leaderboard' },
    correctAnswer: { ar: 'الإجابة الصح', en: 'Correct answer' },
    majority: { ar: 'أغلب الناس اختاروا', en: 'Most people picked' },
    pointEarned: { ar: 'نقطة ليك', en: 'point for you' },
    newRound: { ar: 'جولة جديدة', en: 'New round' },
    question: { ar: 'سؤال', en: 'Question' },
    questions: { ar: 'الأسئلة', en: 'Questions' },
    of: { ar: 'من', en: 'of' },
    yourName: { ar: 'اكتب اسمك', en: 'Your name' },
    namePh: { ar: 'الاسم', en: 'Name' },
    enter: { ar: 'دخول', en: 'Join' },
    waitingHost: { ar: 'استنى الهوست يبدأ', en: 'Waiting for the host to start' },
    youAreIn: { ar: 'إنت داخل باسم', en: "You're in as" },
    pickOne: { ar: 'اختار إجابة', en: 'Pick an answer' },
    locked: { ar: 'تم. استنى باقي الناس.', en: 'Locked in. Waiting for the others.' },
    timeUp: { ar: 'انتهى الوقت!', en: "Time's up!" },
    waitingOthers: { ar: 'مستنيين باقي الناس…', en: 'Waiting for the rest…' },
    waitingResults: { ar: 'النتيجة هتظهر لما الهوست يضغط إظهار.', en: 'Results appear when the host presses Show.' },
    yourAnswer: { ar: 'إجابتك', en: 'Your answer' },
    yourAvatar: { ar: 'اختار الأفاتار بتاعك', en: 'Pick your avatar' },
    tapToChange: { ar: 'دوس على الأفاتار تغيّره', en: 'Tap the avatar to change it' },
    noOnePicked: { ar: 'محدش اختار ده', en: 'Nobody picked this' },
    didNotAnswer: { ar: 'مش جاوبت', en: "You didn't answer" },
    yourScore: { ar: 'نتيجتك', en: 'Your score' },
    thanks: { ar: 'شكرًا للمشاركة', en: 'Thanks for playing' },
    roomNotFound: { ar: 'الكود غلط أو الروم مش موجود', en: "That code doesn't match a room" },
    reconnecting: { ar: 'الاتصال قطع، بنحاول تاني…', en: 'Connection lost, retrying…' },
    needName: { ar: 'اكتب اسمك الأول', en: 'Type your name first' },
    uploadFailed: { ar: 'الصورة مش راضية تترفع', en: "The image didn't upload" },
    startHint: { ar: 'لما الكل يدخل، اضغط ابدأ.', en: 'When everyone is in, press start.' },
    officeRoundKicker: { ar: 'بروفايل جاهز', en: 'Ready profile' },
    officeRoundName: { ar: 'مين أكتر واحد', en: 'Most likely to' },
    officeRoundHint: { ar: 'دوسة واحدة تضيف ١٧ سؤال، والاختيارات أسماء الفريق. مفيش نقط في الجولة دي.', en: 'One tap adds 17 questions with the team names as choices. No points in this round.' },
    officeRoundBtn: { ar: 'أضف الأسئلة', en: 'Add questions' },
    officeAdded: { ar: 'اتضافت ١٧ سؤال', en: '17 questions added' },
    voteOptions: { ar: 'الاختيارات (أسماء ثابتة)', en: 'Choices (fixed names)' },
    voteFixed: { ar: 'سؤال تصويت: الكل يصوّت لواحد من الأسماء دي، ومفيش إجابة صح ولا غلط.', en: 'A vote: everyone picks one of these names, with no right or wrong answer.' },
    voteResult: { ar: 'نتيجة التصويت', en: 'Vote result' },
    votesLabel: { ar: 'صوت', en: 'votes' },
    canChange: { ar: 'تقدر تغيّر اختيارك لحد ما التايمر يخلص. اختيارك مش ظاهر لحد.', en: 'You can change your pick until the timer ends. Nobody can see it.' },
    hostPlays: { ar: 'أنت كمان بتلعب', en: 'You play too' },
    hostJoin: { ar: 'انضم كلاعب', en: 'Join as a player' },
    voteNoPoints: { ar: 'الجولة دي تصويت، مفيش نقط. شكرًا للمشاركة!', en: 'This round was a vote, so no points. Thanks for playing!' },
    allAnswered: { ar: 'الكل جاوب ✓', en: 'Everyone answered ✓' },
    soundOn: { ar: 'الصوت شغال', en: 'Sound on' },
    soundOff: { ar: 'الصوت مقفول', en: 'Sound off' },
    tapForSound: { ar: 'دوس في أي حتة عشان الصوت يشتغل', en: 'Tap anywhere to turn sound on' },
    sec: { ar: 'ث', en: 's' },
    score: { ar: 'نقطة', en: 'pts' },
    joinCode: { ar: 'كود الدخول', en: 'Join code' },
    loading: { ar: 'لحظة…', en: 'Loading…' },
    waitingPlayers: { ar: 'مستنيين الناس تدخل', en: 'Waiting for players' },
    lobby: { ar: 'الاستعداد', en: 'Lobby' },
    newGame: { ar: 'لعبة جديدة', en: 'New game' },
    quizName: { ar: 'كويز المكتب', en: 'Office quiz' },
    quizDesc: { ar: 'ارفع صورة وسؤال، حط الاختيارات، والروم يصوّت. المؤقت بيعد والنتيجة على ضغطتك.', en: 'Upload an image and a question, set the options, and the room votes. The clock runs, results on your press.' },
    drawName: { ar: 'ارسم وخمّن', en: 'Draw and guess' },
    drawDesc: { ar: 'اللي عليه الدور يختار كلمة من تلاتة ويرسمها، والباقي يخمنوا. اللي يخمن بدري ياخد نقط أكتر.', en: 'The drawer picks one of three words and draws it, everyone else guesses. Earlier guesses score more.' },
    pickGame: { ar: 'اختار اللعبة', en: 'Pick a game' },
    startGame: { ar: 'أنشئ غرفة', en: 'Create a room' },
    orJoin: { ar: 'أو ادخل بكود', en: 'or join with a code' },
    endConfirm: { ar: 'إنهاء الكويز وإظهار الترتيب؟', en: 'End the quiz and show the leaderboard?' },
  };

  var lang = 'ar';
  try { lang = localStorage.getItem('oq.lang') || 'ar'; } catch (e) {}

  function t(k) { var s = STR[k]; if (!s) return k; return s[lang] || s.ar; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('oq.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('oq.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  function uid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, '').slice(0, 10); } catch (e) {}
    return Math.random().toString(36).slice(2, 12);
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    paintConn();
  }

  var redraw = function () {};

  function setLang(l) {
    lang = l;
    try { localStorage.setItem('oq.lang', l); } catch (e) {}
    applyLang();
    redraw();
  }

  function soundButton() {
    var muted = PX.audio.isMuted();
    return '<button class="icon-btn" id="soundBtn" title="' + esc(muted ? t('soundOff') : t('soundOn')) + '" aria-label="' +
      esc(muted ? t('soundOff') : t('soundOn')) + '">' + (muted ? PX.art.soundOff : PX.art.soundOn) + '</button>';
  }

  function langButton() {
    return '<div class="lang-toggle">' +
      '<button data-lang="ar" class="' + (lang === 'ar' ? 'on' : '') + '">عربي</button>' +
      '<button data-lang="en" class="' + (lang === 'en' ? 'on' : '') + '">EN</button>' +
      '</div>';
  }

  function wireChrome(root) {
    root.querySelectorAll('[data-lang]').forEach(function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
    });
    var s = root.querySelector('#soundBtn');
    if (s) {
      s.addEventListener('click', function () {
        var m = PX.audio.toggle();
      try { window.dispatchEvent(new CustomEvent('oq-mute', { detail: PX.audio.isMuted() })); } catch (e) {}
        PX.audio.unlock();
        if (!m) PX.audio.tap();
        s.innerHTML = m ? PX.art.soundOff : PX.art.soundOn;
        s.title = m ? t('soundOff') : t('soundOn');
      });
    }
  }

  function topbar(code, extra) {
    return '<div class="topbar">' +
      '<div class="brand">' + PX.art.dice + '<span>' + esc(t('appName')) + '</span></div>' +
      (code ? '<span class="code-pill">' + esc(code) + '</span>' : '') +
      '<div class="spacer"></div>' +
      (extra || '') +
      soundButton() + langButton() +
      '</div>';
  }

  /* ---------- transport: WebSocket, falls back to polling ---------- */

  function connect(opts, onState, onEvent) {
    var mode = 'ws', stopped = false, ws = null, pollTimer = null, pollBusy = false;

    function handle(msg) {
      noteOk();
      if (msg.type === 'state') onState(msg.state);
      else if (onEvent) onEvent(msg);
    }

    function poll() {
      if (pollBusy || stopped || mode !== 'poll') return;
      pollBusy = true;
      var qs = '?role=' + encodeURIComponent(opts.role) +
        (opts.token ? '&t=' + encodeURIComponent(opts.token) : '') +
        (opts.playerId ? '&pid=' + encodeURIComponent(opts.playerId) : '') +
        (opts.name ? '&name=' + encodeURIComponent(opts.name) : '') +
        (opts.avatar ? '&avatar=' + encodeURIComponent(opts.avatar) : '');
      fetchJson('/api/room/' + opts.code + '/live' + qs, { cache: 'no-store' }, 5000)
        .then(function (d) {
          if (d && (d._status === 404 || d.error === 'not_found')) { if (onEvent) onEvent({ type: 'error', error: 'not_found' }); return null; }
          return d;
        })
        .then(function (d) { if (d && d.state) { noteOk(); onState(d.state); } })
        .catch(function () { if (onEvent) onEvent({ type: 'closed' }); })
        .then(function () { pollBusy = false; });
    }

    function startPolling() {
      if (mode === 'poll' || stopped) return;
      mode = 'poll';
      try { if (ws) ws.close(); } catch (e) {}
      poll();
      pollTimer = setInterval(poll, 1100);
    }

    function openWs() {
      var proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      try { ws = new WebSocket(proto + '//' + location.host + '/ws'); } catch (e) { startPolling(); return; }
      var guard = setTimeout(function () { if (mode === 'ws') startPolling(); }, 2500);
      var hb = null;
      ws.onopen = function () {
        clearTimeout(guard);
        if (mode !== 'ws') return;
        ws.send(JSON.stringify({ type: 'hello', code: opts.code, role: opts.role, token: opts.token, playerId: opts.playerId, name: opts.name, avatar: opts.avatar }));
        clearInterval(hb);
        hb = setInterval(function () {
          if (ws && ws.readyState === 1) { try { ws.send('{"type":"ping"}'); } catch (e) {} }
        }, 1500);
      };
      ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } handle(m); };
      ws.onclose = function () { clearTimeout(guard); clearInterval(hb); if (!stopped) startPolling(); };
      ws.onerror = function () {};
    }

    openWs();

    return {
      send: function (obj) {
        if (mode === 'ws' && ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch (e) {} return; }
        if (obj.type === 'answer' && opts.role === 'player') {
          fetch('/api/room/' + opts.code + '/answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pid: opts.playerId, optionId: obj.optionId })
          }).then(function () { poll(); }, function () {});
        }
      },
      refresh: function () { poll(); },
      close: function () { stopped = true; clearInterval(pollTimer); clearInterval(hb); try { if (ws) ws.close(); } catch (e) {} }
    };
  }

  /* ---------- fetch with a timeout, so a dead server never freezes the UI ---------- */

  function fetchJson(url, opts, ms) {
    var o = {}, k;
    for (k in (opts || {})) o[k] = opts[k];
    var ctrl = null;
    if (typeof AbortController !== 'undefined') { ctrl = new AbortController(); o.signal = ctrl.signal; }
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 7000);
    return fetch(url, o).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (b && typeof b === 'object' && !('_status' in b)) { try { b._status = r.status; } catch (e) {} }
        return b;
      });
    }, function (e) { clearTimeout(timer); throw e; });
  }

  function api(path, opts) { return fetchJson(path, opts, 9000); }

  function post(path, token, body) {
    var h = { 'Content-Type': 'application/json' };
    if (token) h['x-host-token'] = token;
    return fetchJson(path, { method: 'POST', headers: h, body: body ? JSON.stringify(body) : undefined }, 9000)
      .then(function (r) {
        if (r && r.error) { var e = new Error(r.error); e.payload = r; throw e; }
        return r;
      });
  }

  /* ---------- connection health banner ---------- */

  var connEl = null, connOk = true, lastOk = 0, connWatch = null;

  function paintConn() {
    if (!connEl) return;
    connEl.innerHTML = '<span class="conn-txt">' + esc(t('connLost')) + '</span>' +
      '<button class="btn danger small" id="reloadBtn">' + esc(t('reload')) + '</button>';
    var b = connEl.querySelector('#reloadBtn');
    if (b) b.addEventListener('click', function () { location.reload(); });
    connEl.style.display = connOk ? 'none' : 'flex';
  }

  function noteOk() {
    lastOk = Date.now();
    if (!connOk) { connOk = true; paintConn(); }
  }

  function connBanner(root) {
    if (!connEl || !document.body.contains(connEl)) {
      connEl = document.createElement('div');
      connEl.className = 'banner warn conn';
      connEl.style.display = 'none';
      var tb = root && root.querySelector('.topbar');
      if (tb && tb.parentNode) tb.parentNode.insertBefore(connEl, tb.nextSibling);
      else if (root) root.insertBefore(connEl, root.firstChild);
      connOk = true;
      paintConn();
    }
    if (!connWatch) {
      connWatch = setInterval(function () {
        if (!lastOk) return;
        var bad = (Date.now() - lastOk) > 5000;
        if (bad === connOk) { connOk = !bad; paintConn(); }
      }, 800);
    }
  }

  /* ---------- boot / routing ---------- */

  function landing(root) {
    root.innerHTML =
      topbar('', '') +
      '<div class="card hero">' +
        '<div class="hero-art">' + PX.art.ghost + PX.art.star + PX.art.spark + '</div>' +
        '<h1 class="h1">' + esc(t('appName')) + '</h1>' +
        '<p class="sub">' + esc(t('tagline')) + '</p>' +
        '<div class="game-picker">' +
          '<div class="game-card">' +
            '<div class="game-art">' + PX.art.dice + '</div>' +
            '<h2 class="h2">' + esc(t('quizName')) + '</h2>' +
            '<p class="game-sub">' + esc(t('quizDesc')) + '</p>' +
            '<button class="btn primary block" id="hostQuiz">' + esc(t('startGame')) + '</button>' +
          '</div>' +
          '<div class="game-card">' +
            '<div class="game-art">' + PX.art.star + PX.art.spark + '</div>' +
            '<h2 class="h2">' + esc(t('drawName')) + '</h2>' +
            '<p class="game-sub">' + esc(t('drawDesc')) + '</p>' +
            '<button class="btn primary block" id="hostDraw">' + esc(t('startGame')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="divider">' + esc(t('orJoin')) + '</div>' +
        '<div class="join-box">' +
          '<input id="codeIn" inputmode="latin" autocapitalize="characters" maxlength="8" placeholder="XXXXXX">' +
          '<button class="btn" id="joinBtn">' + esc(t('joinBtn')) + '</button>' +
        '</div>' +
        '<div class="err" id="err"></div>' +
      '</div>' +
      '<div class="foot-note">' + PX.art.heart + '<span>' + esc(t('tapForSound')) + '</span></div>';

    wireChrome(root);
    redraw = function () { landing(root); };

    var codeIn = document.getElementById('codeIn');
    codeIn.addEventListener('input', function () {
      codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    codeIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    document.getElementById('joinBtn').addEventListener('click', go);
    function go() {
      var c = codeIn.value.trim().toUpperCase();
      if (c.length < 4) { document.getElementById('err').textContent = t('roomNotFound'); return; }
      PX.audio.unlock();
      location.href = '/r/' + c;
    }
    function hostGame(game, btn) {
      PX.audio.unlock();
      PX.audio.tap();
      btn.disabled = true;
      api('/api/room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: game }) })
        .then(function (d) {
          if (!d.code) throw new Error('no code');
          store.set('token.' + d.code, d.hostToken);
          location.href = '/host/' + d.code + '?t=' + d.hostToken;
        })
        .catch(function () { btn.disabled = false; document.getElementById('err').textContent = t('saveFailed'); });
    }
    document.getElementById('hostQuiz').addEventListener('click', function () { hostGame('quiz', this); });
    document.getElementById('hostDraw').addEventListener('click', function () { hostGame('draw', this); });
  }

  function boot() {
    applyLang();
    var root = document.getElementById('app');
    document.addEventListener('pointerdown', function once() {
      PX.audio.unlock();
      document.removeEventListener('pointerdown', once);
    });
    var parts = location.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'r' || parts[0] === 'host') && parts[1]) {
      var code = parts[1].toUpperCase();
      // Which game this code belongs to comes from the server, never from the
      // URL, so a drawing code can never open the quiz and the other way round.
      api('/api/room/' + code).then(function (d) {
        var mod = d && d.game === 'draw' ? window.GAME_DRAW : window.GAME;
        if (!d || !d.code) {
          root.innerHTML = topbar('', '') + '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1></div>';
          return;
        }
        if (parts[0] === 'r') mod.mountPlayer(root, code);
        else mod.mountHost(root, code);
      }, function () {
        root.innerHTML = topbar('', '') + '<div class="card panel center"><h1 class="h1">' + esc(t('roomNotFound')) + '</h1></div>';
      });
    } else landing(root);
  }

  return {
    t: t, esc: esc, store: store, uid: uid, toast: toast, connect: connect, api: api,
    post: post, noteOk: noteOk, connBanner: connBanner,
    topbar: topbar, wireChrome: wireChrome, lang: function () { return lang; },
    setLang: setLang, boot: boot, setRedraw: function (fn) { redraw = fn; }, redraw: function () { redraw(); },
  };
})();
