'use strict';
// Drawing game ("ارسم وخمّن"), skribbl-style. Same module shape as games/quiz.js:
// create / publicState / submit / actions / onDeadline, plus playerActions for
// the drawer's word pick and the live canvas strokes (those are not host-only).

const crypto = require('crypto');

function clean(text, max) {
  return String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 300);
}

// ---------- word bank: فصحى, bucketed by length ----------
// One flat list; the buckets are derived from the letter count so the three
// choices the drawer sees are always short / medium / long.
const WORDS = [
  // short, 3-4 letters
  'قلم', 'شمس', 'قمر', 'باب', 'نهر', 'جبل', 'بحر', 'سمك', 'خبز', 'عين', 'بيت', 'ورد',
  'موز', 'عنب', 'أرز', 'ملح', 'سكر', 'عسل', 'بيض', 'لبن', 'جبن', 'أسد', 'نمر', 'ذئب',
  'قرد', 'فيل', 'جمل', 'نسر', 'صقر', 'بطة', 'ديك', 'كوب', 'صحن', 'درج', 'سلم', 'قطة',
  'كلب', 'حصان', 'بقرة', 'خروف', 'ماعز', 'غزال', 'ضفدع', 'نحلة', 'نملة', 'بومة', 'ثعلب',
  'جدار', 'سرير', 'كرسي', 'دفتر', 'مقص', 'شباك', 'سقف', 'مفتاح', 'ساعة', 'قلب', 'نجم',
  'سهم', 'قوس', 'خيط', 'خاتم', 'تاج', 'علم', 'قفل', 'زهرة',
  // medium, 5-7 letters
  'مدرسة', 'سيارة', 'ملعقة', 'هاتف', 'مكتبة', 'شجرة', 'طائرة', 'سحابة', 'نافذة', 'حقيبة',
  'فراشة', 'خنفساء', 'سلحفاة', 'تمساح', 'ثعبان', 'عقرب', 'عنكبوت', 'بعوضة', 'حمامة',
  'عصفور', 'دجاجة', 'محفظة', 'طاولة', 'بطانية', 'ستارة', 'وسادة', 'سجادة', 'مروحة',
  'مكنسة', 'غلاية', 'ثلاجة', 'إبريق', 'فنجان', 'ليمون', 'تفاح', 'فراولة', 'طماطم',
  'خيار', 'باذنجان', 'قرنبيط', 'ملفوف', 'سبانخ', 'حديقة', 'مسبح', 'صحراء', 'مزرعة',
  'مصباح', 'مطبعة', 'مستوصف', 'سنجاب', 'دراجة', 'سحلية', 'أرجوحة', 'كهرباء', 'مستقبل',
  'عاصفة', 'مطرقة', 'منشار', 'سلسلة', 'خريطة', 'رسالة', 'صحيفة', 'مفتاح', 'مرآة',
  'مظلة', 'مقلاة', 'باخرة', 'سفينة', 'قطار', 'زرافة',
  // long, 8+ letters (the definite article is normal فصحى and gives the length)
  'المستشفى', 'المدرسة', 'الجامعة', 'الأهرامات', 'السيارة', 'الطائرة', 'المفتاح',
  'الحديقة', 'الملعقة', 'الحاسوب', 'المكتبة', 'النافذة', 'السجادة', 'الباخرة',
  'الكهرباء', 'المستقبل', 'العاصفة', 'الخريطة', 'الرسالة', 'الصحيفة', 'السلسلة',
  'المطرقة', 'المنشار', 'السلحفاة', 'العنكبوت', 'الخنفساء', 'الأرجوحة', 'الثلاجة',
  'الغلاية', 'البطانية', 'الستارة', 'الوسادة', 'الطاولة', 'المحفظة', 'الفنجان',
  'الإبريق', 'الليمون', 'الفراولة', 'الطماطم', 'الباذنجان', 'القرنبيط', 'الملفوف',
  'السبانخ', 'المصباح', 'المستوصف', 'السنجاب', 'الدراجة', 'المزرعة', 'الصحراء',
  'الفراشة', 'التمساح', 'الثعبان', 'العقرب', 'الحمامة', 'العصفور', 'الدجاجة',
];

const BUCKETS = (function () {
  const short = [], med = [], long = [];
  const seen = {};
  for (const w of WORDS) {
    const n = w.replace(/\s/g, '').length;
    if (seen[w]) continue;
    seen[w] = 1;
    if (n <= 4) short.push(w);
    else if (n <= 7) med.push(w);
    else long.push(w);
  }
  return { short, med, long };
})();

function pick3(used) {
  const usedSet = {};
  (used || []).forEach((w) => { usedSet[w] = 1; });
  const take = (list) => {
    const fresh = list.filter((w) => !usedSet[w]);
    const pool = fresh.length ? fresh : list;
    return pool[crypto.randomInt(pool.length)];
  };
  const out = [take(BUCKETS.short), take(BUCKETS.med), take(BUCKETS.long)];
  // never offer the same word twice
  for (let i = 1; i < out.length; i++) {
    if (out[i] === out[0] || out[i] === out[i - 1]) {
      const swap = BUCKETS[i === 1 ? 'med' : 'long'].find((w) => out.indexOf(w) < 0);
      if (swap) out[i] = swap;
    }
  }
  return out;
}

// ---------- text normalisation for guesses ----------
function normGuess(s) {
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')   // diacritics, tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function maskWord(w) {
  return String(w || '').split('').map((ch) => (ch === ' ' ? '  ' : '_')).join(' ');
}

// ---------- timing ----------
const CHOOSE_MS = 25 * 1000;
const TURN_MS = 80 * 1000;
const GAP_MS = 6 * 1000;

function create(title) {
  return {
    title: clean(title, 80) || 'ارسم وخمّن',
    phase: 'lobby',      // lobby | choosing | drawing | turnEnd | ended
    order: [],           // participant ids in the order they will draw
    turn: 0,
    drawer: null,
    word: null,
    choices: [],
    deadline: 0,
    startedAt: 0,
    strokes: [],         // [ [x,y,x,y,...], ... ] normalised 0..1000
    feed: [],            // { name, text, correct, at }
    scores: {},
    solved: [],          // pids that guessed this word
    used: [],            // words already played
    round: 1,
  };
}

function alive(room, pid) {
  return !!(pid && room.participants[pid]);
}

function beginTurn(room, turnIndex) {
  const g = room.g;
  g.turn = turnIndex;
  g.solved = [];
  g.strokes = [];
  g.word = null;
  g.choices = [];
  if (turnIndex >= g.order.length) {
    g.phase = 'ended';
    g.deadline = 0;
    g.drawer = null;
    return;
  }
  g.drawer = g.order[turnIndex];
  g.choices = pick3(g.used);
  g.phase = 'choosing';
  g.startedAt = Date.now();
  g.deadline = g.startedAt + CHOOSE_MS;
  g.feed.push({ name: '', text: '', correct: false, at: Date.now(), sys: 'choosing', who: (room.participants[g.drawer] || {}).name || '' });
  if (g.feed.length > 80) g.feed.splice(0, g.feed.length - 80);
}

function finishTurn(room, why) {
  const g = room.g;
  if (g.phase !== 'drawing' && g.phase !== 'choosing') return;
  if (g.phase === 'drawing' && g.drawer && g.solved.length) {
    g.scores[g.drawer] = (g.scores[g.drawer] || 0) + 15 * g.solved.length;
  }
  g.phase = 'turnEnd';
  g.deadline = Date.now() + GAP_MS;
  g.feed.push({ name: '', text: '', correct: false, at: Date.now(), sys: 'turnEnd', word: g.word || '', why: why || '' });
  if (g.feed.length > 80) g.feed.splice(0, g.feed.length - 80);
}

const actions = {
  start(room) {
    const g = room.g;
    const pids = Object.keys(room.participants);
    if (!pids.length) return { error: 'empty' };
    if (g.phase !== 'lobby' && g.phase !== 'ended') return { error: 'phase' };
    g.order = pids.slice().sort((a, b) => (room.participants[a].joinedAt || 0) - (room.participants[b].joinedAt || 0));
    g.scores = {};
    g.order.forEach((p) => { g.scores[p] = 0; });
    g.feed = [];
    g.used = [];
    g.round = 1;
    beginTurn(room, 0);
    return {};
  },
  // host can end the current turn early
  skip(room) {
    const g = room.g;
    if (g.phase !== 'drawing' && g.phase !== 'choosing') return { error: 'phase' };
    finishTurn(room, 'skip');
    return {};
  },
  // host moves on from the turnEnd card
  next(room) {
    const g = room.g;
    if (g.phase !== 'turnEnd') return { error: 'phase' };
    beginTurn(room, g.turn + 1);
    return {};
  },
  end(room) {
    const g = room.g;
    g.phase = 'ended';
    g.deadline = 0;
    return {};
  },
  reset(room) {
    const g = room.g;
    g.phase = 'lobby';
    g.order = [];
    g.turn = 0;
    g.drawer = null;
    g.word = null;
    g.choices = [];
    g.deadline = 0;
    g.strokes = [];
    g.feed = [];
    g.scores = {};
    g.solved = [];
    room.participants = {};
    return {};
  },
};

// Player actions: not host-gated, checked inside.
const playerActions = {
  // the drawer picks one of the three words
  pick(room, body) {
    const g = room.g;
    const pid = clean(body && body.pid, 40);
    if (g.phase !== 'choosing') return { error: 'phase' };
    if (pid !== g.drawer) return { error: 'not_drawer' };
    const word = clean(body && body.word, 60);
    if (g.choices.indexOf(word) < 0) return { error: 'bad_word' };
    g.word = word;
    g.used.push(word);
    g.phase = 'drawing';
    g.startedAt = Date.now();
    g.deadline = g.startedAt + TURN_MS;
    g.strokes = [];
    g.feed.push({ name: '', text: '', correct: false, at: Date.now(), sys: 'drawing', who: (room.participants[pid] || {}).name || '' });
    return {};
  },
  // one stroke from the drawer: { pid, points:[x,y,x,y,...] } in 0..1000
  stroke(room, body) {
    const g = room.g;
    const pid = clean(body && body.pid, 40);
    if (g.phase !== 'drawing') return { error: 'phase' };
    if (pid !== g.drawer) return { error: 'not_drawer' };
    const raw = Array.isArray(body && body.points) ? body.points : [];
    const pts = [];
    for (let i = 0; i + 1 < raw.length && pts.length < 400; i += 2) {
      const x = Math.max(0, Math.min(1000, Math.round(Number(raw[i]) || 0)));
      const y = Math.max(0, Math.min(1000, Math.round(Number(raw[i + 1]) || 0)));
      pts.push(x, y);
    }
    if (pts.length < 2) return { error: 'bad_points' };
    g.strokes.push(pts);
    let total = 0;
    for (const s of g.strokes) total += s.length / 2;
    while (total > 9000 && g.strokes.length > 1) {
      total -= g.strokes[0].length / 2;
      g.strokes.shift();
    }
    return {};
  },
  clear(room, body) {
    const g = room.g;
    const pid = clean(body && body.pid, 40);
    if (g.phase !== 'drawing' || pid !== g.drawer) return { error: 'phase' };
    g.strokes = [];
    return {};
  },
  // drawer can end their own turn once everyone has guessed
  done(room, body) {
    const g = room.g;
    const pid = clean(body && body.pid, 40);
    if (g.phase !== 'drawing' || pid !== g.drawer) return { error: 'phase' };
    finishTurn(room, 'done');
    return {};
  },
};

// A guess comes in through the shared answer route.
function submit(room, pid, text) {
  const g = room.g;
  if (g.phase !== 'drawing') return { error: 'closed' };
  if (!alive(room, pid)) return { error: 'bad_player' };
  if (pid === g.drawer) return { ok: true, ignored: true };
  if (g.solved.indexOf(pid) >= 0) return { ok: true, already: true };
  const guess = clean(text, 60);
  if (!guess) return { error: 'empty' };
  const name = room.participants[pid].name || '';
  const correct = normGuess(guess) === normGuess(g.word);
  if (correct) {
    const remaining = Math.max(0, g.deadline - Date.now());
    let pts = Math.round(40 + 60 * (remaining / TURN_MS));
    if (!g.solved.length) pts += 20;          // first to solve
    g.solved.push(pid);
    g.scores[pid] = (g.scores[pid] || 0) + pts;
    g.feed.push({ name, text: '', correct: true, at: Date.now(), points: pts });
    if (g.solved.length >= Math.max(1, Object.keys(room.participants).length - 1)) {
      // everyone else has it: give the drawer a moment, then close the turn
      finishTurn(room, 'all');
    }
  } else {
    g.feed.push({ name, text: guess, correct: false, at: Date.now() });
  }
  if (g.feed.length > 80) g.feed.splice(0, g.feed.length - 80);
  return { ok: true, correct };
}

function onDeadline(room) {
  const g = room.g;
  if (g.phase === 'choosing') {
    // auto-pick for a drawer who is not there
    const word = g.choices[0];
    if (!word) { finishTurn(room, 'timeout'); return; }
    g.word = word;
    g.used.push(word);
    g.phase = 'drawing';
    g.startedAt = Date.now();
    g.deadline = g.startedAt + TURN_MS;
    g.strokes = [];
  } else if (g.phase === 'drawing') {
    finishTurn(room, 'timeout');
  } else if (g.phase === 'turnEnd') {
    beginTurn(room, g.turn + 1);
  }
}

function publicState(room, viewer) {
  const g = room.g;
  const isHost = !!(viewer && viewer.role === 'host');
  const myId = viewer && viewer.playerId;
  const me = myId ? room.participants[myId] : null;
  const participants = Object.keys(room.participants).map((pid) => {
    const p = room.participants[pid];
    const idx = g.order.indexOf(pid);
    return {
      id: pid,
      name: p.name,
      avatar: p.avatar || null,
      score: g.scores[pid] || 0,
      solved: g.solved.indexOf(pid) >= 0,
      drawn: g.order.length ? (idx >= 0 && idx < g.turn) : false,
      isDrawer: pid === g.drawer,
    };
  });
  const iAmDrawer = !!(myId && myId === g.drawer);
  const showWord = isHost || iAmDrawer || g.phase === 'turnEnd' || g.phase === 'ended';
  const state = {
    game: 'draw',
    code: room.code,
    title: g.title,
    phase: g.phase,
    serverNow: Date.now(),
    deadline: g.deadline || 0,
    turn: g.turn,
    total: g.order.length,
    round: g.round,
    playerCount: participants.length,
    host: isHost,
    me: myId || null,
    iAmDrawer,
    drawerName: g.drawer && room.participants[g.drawer] ? room.participants[g.drawer].name : '',
    word: showWord ? g.word : null,
    mask: g.word && !showWord ? maskWord(g.word) : null,
    wordLen: g.word ? g.word.length : 0,
    choices: iAmDrawer && g.phase === 'choosing' ? g.choices : null,
    strokes: g.strokes,
    feed: g.feed.slice(-40),
    solvedCount: g.solved.length,
    participants: participants,
    players: participants.map((p) => ({ name: p.name, avatar: p.avatar, score: p.score, id: p.id })),
  };
  if (me && !isHost) state.meName = me.name;
  return state;
}

module.exports = { create, publicState, submit, actions, playerActions, onDeadline, WORDS, BUCKETS };
