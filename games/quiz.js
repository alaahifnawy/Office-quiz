'use strict';
// Quiz game. Everything specific to "image + question + options + timer" lives here.
// The server only knows about rooms, participants and transport, so another game
// can be added by writing a module with the same shape and registering it.

const crypto = require('crypto');
const { rank } = require('./rank');
const newId = () => crypto.randomBytes(6).toString('hex');

function clean(text, max) {
  return String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 300);
}

function normQuestion(q) {
  const options = (Array.isArray(q && q.options) ? q.options : [])
    .map((o) => ({ id: clean(o && o.id, 24) || 'o' + newId().slice(0, 6), text: clean(o && o.text, 160) }))
    .filter((o) => o.text)
    .slice(0, 8);
  return {
    id: clean(q && q.id, 24) || 'q' + newId().slice(0, 6),
    text: clean(q && q.text, 400),
    image: typeof (q && q.image) === 'string' && /^\/img\/[A-Za-z0-9._-]+$/.test(q.image) ? q.image : null,
    options,
    timer: Math.min(300, Math.max(5, Number(q && q.timer) || 20)),
  };
}

function normalize(input) {
  const questions = (Array.isArray(input && input.questions) ? input.questions : []).slice(0, 60).map(normQuestion);
  return { title: clean(input && input.title, 120) || 'كويز المكتب', questions };
}

function create(title) {
  return {
    quiz: normalize({ title, questions: [] }),
    phase: 'lobby',   // lobby | question | locked | reveal | ended
    index: -1,
    startedAt: 0,
    deadline: 0,
    answers: {},      // { [questionIndex]: { [participantId]: optionId } }
    answerAt: {},     // { [questionIndex]: { [participantId]: timestamp } }
    starts: {},       // { [questionIndex]: timestamp } the question opened
  };
}

function currentQuestion(g) {
  if (g.phase === 'question' || g.phase === 'locked' || g.phase === 'reveal') return g.quiz.questions[g.index] || null;
  return null;
}

function counts(g) {
  const q = currentQuestion(g);
  const out = {};
  if (!q) return out;
  q.options.forEach((o) => { out[o.id] = 0; });
  const answers = g.answers[g.index] || {};
  Object.keys(answers).forEach((pid) => {
    if (out[answers[pid]] !== undefined) out[answers[pid]] += 1;
  });
  return out;
}

// Majority vote, not right-or-wrong: on each question the option(s) with the most
// votes win, and everyone who picked one of the winners scores a point.
function winnersOf(g, i) {
  const q = g.quiz.questions[i];
  if (!q) return { ids: [], top: 0 };
  const c = {};
  q.options.forEach((o) => { c[o.id] = 0; });
  const answers = g.answers[i] || {};
  Object.keys(answers).forEach((pid) => { if (c[answers[pid]] !== undefined) c[answers[pid]] += 1; });
  let top = 0;
  Object.keys(c).forEach((k) => { if (c[k] > top) top = c[k]; });
  return { ids: top > 0 ? Object.keys(c).filter((k) => c[k] === top) : [], top };
}

function scores(g) {
  const rows = Object.keys(g.participants || {}).map((pid) => ({
    id: pid, name: g.participants[pid].name, avatar: g.participants[pid].avatar || null,
    points: 0, answered: 0, ms: 0, joinedAt: g.participants[pid].joinedAt || 0,
  }));
  const byId = {};
  rows.forEach((r) => { byId[r.id] = r; });
  let scored = 0;
  g.quiz.questions.forEach((q, i) => {
    const answers = g.answers[i] || {};
    const w = winnersOf(g, i);
    if (w.top > 0) scored += 1;
    const openedAt = (g.starts && g.starts[i]) || g.startedAt || 0;
    const at = (g.answerAt && g.answerAt[i]) || {};
    Object.keys(answers).forEach((pid) => {
      const row = byId[pid];
      if (!row) return;
      row.answered += 1;
      if (w.ids.indexOf(answers[pid]) !== -1) {
        row.points += 1;
        // total response time over the answers that actually scored
        const when = at[pid] || openedAt;
        row.ms += Math.max(0, when - openedAt);
      }
    });
  });
  rows.forEach((r) => { if (!r.points) r.ms = -1; });   // no scoring answer: no time to compare
  return { rows: rank(rows), scored };
}

function setQuestion(g, i) {
  g.index = i;
  g.phase = 'question';
  g.startedAt = Date.now();
  g.starts = g.starts || {};
  g.starts[i] = g.startedAt;
  g.deadline = g.startedAt + g.quiz.questions[i].timer * 1000;
}

const actions = {
  start(room) {
    if (!room.g.quiz.questions.length) return { error: 'empty' };
    room.g.answers = {};
    room.g.answerAt = {};
    setQuestion(room.g, 0);
    return {};
  },
  // Time ran out or the host cut it short: answers close, nothing is shown yet.
  lock(room) {
    if (room.g.phase !== 'question') return { error: 'phase' };
    room.g.phase = 'locked';
    room.g.deadline = 0;
    return {};
  },
  // Only the host showing results moves the room on.
  reveal(room) {
    if (room.g.phase !== 'question' && room.g.phase !== 'locked') return { error: 'phase' };
    room.g.phase = 'reveal';
    room.g.deadline = 0;
    return {};
  },
  next(room) {
    if (room.g.phase !== 'reveal') return { error: 'phase' };
    const n = room.g.index + 1;
    if (n >= room.g.quiz.questions.length) {
      room.g.phase = 'ended';
      room.g.deadline = 0;
    } else {
      setQuestion(room.g, n);
    }
    return {};
  },
  end(room) {
    room.g.phase = 'ended';
    room.g.deadline = 0;
    return {};
  },
  reset(room) {
    room.g.phase = 'lobby';
    room.g.index = -1;
    room.g.startedAt = 0;
    room.g.deadline = 0;
    room.g.answers = {};
    room.g.answerAt = {};
    room.g.starts = {};
    room.participants = {};
    return {};
  },
  quiz(room, body) {
    if (room.g.phase !== 'lobby' && room.g.phase !== 'ended') return { error: 'locked' };
    room.g.quiz = normalize(body);
    return {};
  },
};

// Called when the per-question timer expires. Never reveals results.
function onDeadline(room) {
  if (room.g.phase === 'question') {
    room.g.phase = 'locked';
    room.g.deadline = 0;
  }
}

function submit(room, pid, optionId) {
  const g = room.g;
  if (g.phase !== 'question') return { error: 'closed' };
  if (Date.now() > g.deadline) return { error: 'closed' };
  const q = g.quiz.questions[g.index];
  if (!q || !q.options.some((o) => o.id === optionId)) return { error: 'bad_option' };
  if (!g.answers[g.index]) g.answers[g.index] = {};
  if (g.answers[g.index][pid] !== undefined) return { ok: true, already: true };
  g.answers[g.index][pid] = optionId;
  if (!g.answerAt) g.answerAt = {};
  if (!g.answerAt[g.index]) g.answerAt[g.index] = {};
  g.answerAt[g.index][pid] = Date.now();
  return { ok: true };
}

function publicState(room, viewer) {
  const g = room.g;
  const isHost = !!(viewer && viewer.role === 'host');
  const q = currentQuestion(g);
  const participants = Object.keys(room.participants).map((pid) => ({
    id: pid,
    name: room.participants[pid].name,
    avatar: room.participants[pid].avatar || null,
    answered: !!(g.answers[g.index] && g.answers[g.index][pid] !== undefined),
  }));
  const state = {
    game: 'quiz',
    code: room.code,
    title: g.quiz.title,
    phase: g.phase,
    index: g.index,
    total: g.quiz.questions.length,
    serverNow: Date.now(),
    deadline: g.phase === 'question' ? g.deadline : 0,
    startedAt: g.phase === 'question' ? g.startedAt : 0,
    participants: isHost ? participants : participants.map((p) => ({ name: p.name, avatar: p.avatar })),
    playerCount: participants.length,
    answeredCount: Object.keys(g.answers[g.index] || {}).length,
    host: isHost,
  };
  if (isHost) state.quiz = g.quiz;
  if (q) {
    state.question = {
      id: q.id,
      text: q.text,
      image: q.image,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
      timer: q.timer,
    };
    if (g.phase === 'reveal') {
      state.counts = counts(g);
      const w = winnersOf(g, g.index);
      state.winners = w.ids;
      state.topVotes = w.top;
      state.voterCount = Object.keys(g.answers[g.index] || {}).length;
      // Who picked what, by name, for the host and for the players.
      const answers = g.answers[g.index] || {};
      const voters = {};
      q.options.forEach((o) => { voters[o.id] = []; });
      Object.keys(answers).forEach((pid) => {
        const p = room.participants[pid];
        const opt = answers[pid];
        if (!p || !voters[opt]) return;
        voters[opt].push({ name: p.name, avatar: p.avatar || null });
      });
      state.voters = voters;
    }
  }
  if (!isHost && viewer && viewer.playerId) {
    state.yourAnswer = (g.answers[g.index] || {})[viewer.playerId] || null;
  }
  if (g.phase === 'ended') {
    const s = scores(Object.assign({ participants: room.participants }, g));
    state.leaderboard = s.rows.slice(0, 20);
    state.scoredQuestions = s.scored;
    if (!isHost && viewer && viewer.playerId) {
      const me = s.rows.find((r) => r.id === viewer.playerId);
      state.yourScore = me ? { points: me.points, answered: me.answered } : { points: 0, answered: 0 };
    }
  }
  return state;
}

module.exports = {
  id: 'quiz',
  create, normalize, actions, onDeadline, submit, publicState,
};
