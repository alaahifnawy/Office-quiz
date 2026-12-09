'use strict';
// End-to-end check: host + two players, and the rule that results only appear
// when the host asks for them.
const WebSocket = require('ws');
const BASE = process.env.BASE || 'http://localhost:3111';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAJUlEQVR42mNk+M9QzzCKRsEoGgWjYBQMfTAKBgYGBgYGBgYGBgYGAF8bAwGvzZ1dAAAAAElFTkSuQmCC';

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('PASS  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(path, body, headers) {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}

function client(code, hello) {
  const ws = new WebSocket(BASE.replace('https', 'wss').replace('http', 'ws') + '/ws');
  const c = { ws, state: null, events: [] };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.type === 'state') c.state = m.state; else c.events.push(m);
  });
  c.ready = new Promise((res) => ws.on('open', () => { ws.send(JSON.stringify(Object.assign({ type: 'hello', code }, hello))); res(); }));
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}

(async () => {
  const room = await post('/api/room', {});
  check('room created', room.status === 200 && !!room.json.code, room);
  const code = room.json.code, token = room.json.hostToken;
  const H = { 'x-host-token': token };

  const up = await post('/api/upload', { dataUrl: PNG });
  check('image upload', up.status === 200 && /^\/img\//.test(up.json.url || ''), up);

  const saved = await post('/api/room/' + code + '/quiz', {
    title: 'كويز تجريبي',
    questions: [
      { id: 'q1', text: 'سؤال أول', image: up.json.url, timer: 5,
        options: [{ id: 'o1a', text: 'أ' }, { id: 'o1b', text: 'ب' }, { id: 'o1c', text: 'ج' }] },
      { id: 'q2', text: 'سؤال تاني', image: null, timer: 5,
        options: [{ id: 'o2a', text: '١' }, { id: 'o2b', text: '٢' }] },
    ],
  }, H);
  check('quiz saved', saved.status === 200, saved);
  check('bad token rejected', (await post('/api/room/' + code + '/quiz', {}, { 'x-host-token': 'nope' })).status === 403);

  const host = client(code, { role: 'host', token });
  const a = client(code, { role: 'player', playerId: 'pa', name: 'سارة' });
  const b = client(code, { role: 'player', playerId: 'pb', name: 'Omar' });
  await Promise.all([host.ready, a.ready, b.ready]);
  await sleep(300);

  check('host got the quiz', !!(host.state.quiz && host.state.quiz.questions.length === 2));
  check('host sees both players', host.state.playerCount === 2, host.state.playerCount);
  check('player never receives the quiz', a.state.quiz === undefined);

  check('start works', (await post('/api/room/' + code + '/start', null, H)).json.phase === 'question');
  await sleep(250);
  check('player is on question 1', a.state.phase === 'question' && a.state.index === 0);
  check('image reaches the player', a.state.question.image === up.json.url);
  check('deadline is in the future', a.state.deadline > Date.now());

  a.send({ type: 'answer', optionId: 'o1b' });
  await sleep(150);
  b.send({ type: 'answer', optionId: 'o1a' });
  await sleep(400);
  check('host sees 2 answers', host.state.answeredCount === 2, host.state.answeredCount);
  check('answering does NOT reveal results', host.state.phase === 'question', host.state.phase);
  check('host sees no counts yet', host.state.counts === undefined);

  await sleep(5400);
  check('timer expiry locks the room', host.state.phase === 'locked', host.state.phase);
  check('player sees the lock, no results', a.state.phase === 'locked' && a.state.counts === undefined);
  a.send({ type: 'answer', optionId: 'o1c' });
  await sleep(200);
  check('late answer refused after lock', a.state.yourAnswer === 'o1b', a.state.yourAnswer);

  const rev = await post('/api/room/' + code + '/reveal', null, H);
  check('host reveal moves to reveal', rev.json.phase === 'reveal', rev.json);
  await sleep(300);
  check('counts now visible', host.state.counts && host.state.counts.o1a === 1 && host.state.counts.o1b === 1, host.state.counts);
  check('no correct answer in play', host.state.correctId === undefined, host.state.correctId);
  check('majority winners flagged', Array.isArray(host.state.winners) && host.state.winners.length === 2 &&
    host.state.winners.indexOf('o1a') !== -1 && host.state.winners.indexOf('o1b') !== -1, host.state.winners);
  check('voters listed per option', host.state.voters && host.state.voters.o1a.length === 1 && host.state.voters.o1b.length === 1 &&
    host.state.voters.o1c.length === 0, host.state.voters);
  check('player sees own answer', a.state.yourAnswer === 'o1b');

  check('next moves on', (await post('/api/room/' + code + '/next', null, H)).json.index === 1);
  await sleep(250);
  check('player answer reset', a.state.yourAnswer === null);

  await sleep(5400);
  check('second question locks too', host.state.phase === 'locked', host.state.phase);
  await post('/api/room/' + code + '/reveal', null, H);
  await sleep(200);
  const fin = await post('/api/room/' + code + '/next', null, H);
  check('finish ends the quiz', fin.json.phase === 'ended', fin.json);
  await sleep(300);
  check('leaderboard present', Array.isArray(host.state.leaderboard) && host.state.leaderboard.length === 2);
  const sara = host.state.leaderboard.find((p) => p.name === 'سارة');
  check('majority vote scores a point', sara && sara.points === 1, sara);
  const omar = host.state.leaderboard.find((p) => p.name === 'Omar');
  check('tie counts everyone on the tied options', omar && omar.points === 1, omar);
  check('player sees own score', a.state.yourScore && a.state.yourScore.points === 1, a.state.yourScore);

  // end button from any phase
  await post('/api/room/' + code + '/reset', null, H);
  await post('/api/room/' + code + '/start', null, H);
  const ended = await post('/api/room/' + code + '/end', null, H);
  check('end works mid-question', ended.json.phase === 'ended', ended.json);

  // late joiner mid-question
  await post('/api/room/' + code + '/reset', null, H);
  await post('/api/room/' + code + '/start', null, H);
  await sleep(200);
  const c2 = client(code, { role: 'player', playerId: 'pc', name: 'Late' });
  await c2.ready; await sleep(250);
  check('late joiner lands mid-question', c2.state.phase === 'question' && !!c2.state.question);

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : '\n' + failures + ' CHECK(S) FAILED');
  [host, a, b, c2].forEach((c) => c.ws.close());
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('ERROR', e); process.exit(2); });
