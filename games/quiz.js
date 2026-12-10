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

// Uploaded pictures live under /img/, pictures shipped with the repo under /art/.
function safeImage(v) {
  const s = typeof v === 'string' ? v : '';
  if (!/^\/(?:img|art)\/[A-Za-z0-9._/-]+$/.test(s) || s.indexOf('..') !== -1) return null;
  return s;
}

function normQuestion(q) {
  const options = (Array.isArray(q && q.options) ? q.options : [])
    .map((o) => ({ id: clean(o && o.id, 24) || 'o' + newId().slice(0, 6), text: clean(o && o.text, 160) }))
    .filter((o) => o.text)
    .slice(0, 16);
  // 'vote' questions have no fixed options: the candidates are the people in the
  // room, filled in when the question opens.
  const type = q && q.type === 'vote' ? 'vote' : 'choice';
  return {
    id: clean(q && q.id, 24) || 'q' + newId().slice(0, 6),
    type,
    text: clean(q && q.text, 400),
    image: safeImage(q && q.image),
    options,
    timer: Math.min(300, Math.max(5, Number(q && q.timer) || 20)),
  };
}

// The options in play for question i. For a vote that is whoever was in the room
// when the question opened, kept so the results stay stable while it runs.
function optionsOf(g, i) {
  const q = g.quiz.questions[i];
  if (!q) return [];
  // A vote that carries its own names (the office round does) uses them; one that
  // does not falls back to the people in the room, fixed when the question opened.
  if (q.type === 'vote' && !q.options.length) {
    const r = g.resolved && g.resolved[i];
    return (r && r.options) || [];
  }
  return q.options;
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
  const out = {};
  const opts = optionsOf(g, g.index);
  if (!opts.length) return out;
  opts.forEach((o) => { out[o.id] = 0; });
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
  optionsOf(g, i).forEach((o) => { c[o.id] = 0; });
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
    // A vote has no right answer, so it neither scores nor takes part in the ranking.
    if (q.type === 'vote') return;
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

function setQuestion(room, i) {
  const g = room.g;
  const q = g.quiz.questions[i];
  g.index = i;
  g.phase = 'question';
  g.startedAt = Date.now();
  g.starts = g.starts || {};
  g.starts[i] = g.startedAt;
  if (q && q.type === 'vote' && !q.options.length) {
    // A vote that brings no names of its own falls back to the people in the room,
    // listed in the order they joined.
    g.resolved = g.resolved || {};
    const people = Object.keys(room.participants || {})
      .map((pid) => ({ pid, p: room.participants[pid] }))
      .sort((a, b) => (a.p.joinedAt || 0) - (b.p.joinedAt || 0));
    g.resolved[i] = {
      options: people.map((x) => ({ id: x.pid, text: clean(x.p.name, 60), avatar: x.p.avatar || null })),
    };
  }
  g.deadline = g.startedAt + (q ? q.timer : 20) * 1000;
}

const actions = {
  start(room) {
    if (!room.g.quiz.questions.length) return { error: 'empty' };
    room.g.answers = {};
    room.g.answerAt = {};
    setQuestion(room, 0);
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
      setQuestion(room, n);
    }
    return {};
  },
  end(room) {
    room.g.phase = 'ended';
    room.g.deadline = 0;
    return {};
  },
  // The host plays too: this registers them as an ordinary participant, so their
  // answers, points and podium place come from the same code as everyone else's.
  join(room, body) {
    const name = clean(body && body.name, 40);
    if (!name) return { error: 'bad_name' };
    const pid = clean(body && body.pid, 40) || 'h' + newId().slice(0, 8);
    room.participants[pid] = {
      id: pid, name, avatar: clean(body && body.avatar, 12) || null,
      joinedAt: Date.now(), host: true,
    };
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
    room.g.resolved = {};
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
  if (!q || !optionsOf(g, g.index).some((o) => o.id === optionId)) return { error: 'bad_option' };
  if (!g.answers[g.index]) g.answers[g.index] = {};
  // Changing your mind is allowed for as long as the question runs: the newest pick
  // replaces the old one, so only one answer per person is ever counted.
  const changed = g.answers[g.index][pid] !== undefined;
  g.answers[g.index][pid] = optionId;
  if (!g.answerAt) g.answerAt = {};
  if (!g.answerAt[g.index]) g.answerAt[g.index] = {};
  g.answerAt[g.index][pid] = Date.now();
  return { ok: true, changed };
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
      type: q.type,
      text: q.text,
      image: q.image,
      options: optionsOf(g, g.index).map((o) => ({ id: o.id, text: o.text, avatar: o.avatar || null })),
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
      optionsOf(g, g.index).forEach((o) => { voters[o.id] = []; });
      Object.keys(answers).forEach((pid) => {
        const p = room.participants[pid];
        const opt = answers[pid];
        if (!p || !voters[opt]) return;
        voters[opt].push({ name: p.name, avatar: p.avatar || null });
      });
      state.voters = voters;
    }
  }
  const hostPid = Object.keys(room.participants || {}).find((pid) => room.participants[pid].host);
  if (hostPid) state.hostPid = hostPid;
  if (!isHost && viewer && viewer.playerId) {
    state.yourAnswer = (g.answers[g.index] || {})[viewer.playerId] || null;
  } else if (isHost && hostPid) {
    // the host's own pick, so their screen shows what they answered
    state.yourAnswer = (g.answers[g.index] || {})[hostPid] || null;
  }
  if (g.phase === 'ended') {
    const s = scores(Object.assign({ participants: room.participants }, g));
    state.leaderboard = s.rows.slice(0, 20);
    state.scoredQuestions = s.scored;
    // Votes are counted separately: how many each name collected across the round.
    const tally = new Map();
    g.quiz.questions.forEach((qq, i) => {
      if (qq.type !== 'vote') return;
      const opts = optionsOf(g, i);
      const answers = g.answers[i] || {};
      Object.keys(answers).forEach((pid) => {
        const o = opts.find((x) => x.id === answers[pid]);
        if (o) tally.set(o.text, (tally.get(o.text) || 0) + 1);
      });
    });
    state.voteTally = Array.from(tally.entries())
      .map(([name, votes]) => ({ name, votes }))
      .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name))
      .slice(0, 20);
    // A round with only votes has nothing to rank, so the end screen shows the votes.
    state.voteRound = s.scored === 0 && state.voteTally.length > 0;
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
