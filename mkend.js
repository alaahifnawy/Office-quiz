// Builds a room that is sitting on the final winners scene with three players.
const WebSocket = require('ws');
const BASE = process.env.BASE || 'http://localhost:3111';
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
  const ws = new WebSocket(BASE.replace('http', 'ws') + '/ws');
  const c = { ws, state: null };
  ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); if (m.type === 'state') c.state = m.state; });
  c.ready = new Promise((res) => ws.on('open', () => { ws.send(JSON.stringify(Object.assign({ type: 'hello', code }, hello))); setTimeout(res, 250); }));
  return c;
}

(async () => {
  const room = (await post('/api/room', {})).json;
  const H = { 'x-host-token': room.hostToken };
  const quiz = {
    title: 'كويز المكتب — تصويت الأغلبية',
    questions: [
      { id: 'q1', text: 'مين أكتر واحد مش بيهمه حد؟', timer: 5,
        options: [{ id: 'a1', text: 'محمد عثمان' }, { id: 'a2', text: 'سيد رحيم' }, { id: 'a3', text: 'أحمد' }] },
      { id: 'q2', text: 'أحلى حاجة في المكتب؟', timer: 5,
        options: [{ id: 'b1', text: 'القهوة' }, { id: 'b2', text: 'الأكل يوم الخميس' }, { id: 'b3', text: 'قعدة الضحك' }] },
    ],
  };
  await post('/api/room/' + room.code + '/quiz', quiz, H);
  const names = [['محمد', 'av3'], ['سارة', 'av14'], ['Omar', 'av7']];
  const cs = names.map(([n, a], i) => client(room.code, { role: 'player', playerId: 'p' + i, name: n, avatar: a }));
  await Promise.all(cs.map((c) => c.ready));
  await post('/api/room/' + room.code + '/start', null, H);
  await sleep(400);
  cs[0].ws.send(JSON.stringify({ type: 'answer', optionId: 'a1' }));
  cs[1].ws.send(JSON.stringify({ type: 'answer', optionId: 'a1' }));
  cs[2].ws.send(JSON.stringify({ type: 'answer', optionId: 'a3' }));
  await sleep(300);
  await post('/api/room/' + room.code + '/reveal', null, H);
  await sleep(200);
  await post('/api/room/' + room.code + '/next', null, H);
  await sleep(400);
  cs[0].ws.send(JSON.stringify({ type: 'answer', optionId: 'b1' }));
  cs[1].ws.send(JSON.stringify({ type: 'answer', optionId: 'b3' }));
  cs[2].ws.send(JSON.stringify({ type: 'answer', optionId: 'b1' }));
  await sleep(300);
  await post('/api/room/' + room.code + '/reveal', null, H);
  await sleep(200);
  const fin = await post('/api/room/' + room.code + '/next', null, H);
  await sleep(300);
  console.log(JSON.stringify({
    code: room.code, token: room.hostToken, phase: fin.json && fin.json.phase,
    board: (cs[0].state.leaderboard || []).map((p) => p.name + ':' + p.points),
  }, null, 1));
  cs.forEach((c) => c.ws.close());
  process.exit(0);
})();
