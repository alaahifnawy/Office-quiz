'use strict';
// Room + transport server. Game rules live in games/<id>.js.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const GAMES = { quiz: require('./games/quiz'), draw: require('./games/draw') };
const DEFAULT_GAME = 'quiz';

const PORT = Number(process.env.PORT || 3111);
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const IMGDIR = path.join(DATA, 'images');
try { fs.mkdirSync(IMGDIR, { recursive: true }); } catch (e) { console.error('cannot create ' + IMGDIR + ': ' + e.message); }

const STATE_FILE = path.join(DATA, 'state.json');
let db = { rooms: {} };
try {
  const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  if (raw && raw.rooms) db = raw;
} catch (e) { /* first run */ }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(STATE_FILE, JSON.stringify(db)); }
    catch (e) { console.error('save failed', e.message); }
  }, 120);
}

const timers = new Map();
const clients = new Map();

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// Codes are namespaced per game: a quiz room code starts with Q, a drawing room
// code starts with D. The two games therefore never share a code, and the code
// itself says which game it belongs to.
const CODE_PREFIX = { quiz: 'Q', draw: 'D' };
function newCode(game) {
  let c;
  const prefix = CODE_PREFIX[game] || '';
  do { c = prefix + Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); }
  while (db.rooms[c]);
  return c;
}
const newToken = () => crypto.randomBytes(18).toString('hex');
const newId = () => crypto.randomBytes(8).toString('hex');

function clean(text, max) {
  return String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 300);
}

function gameOf(room) { return GAMES[room.game] || GAMES[DEFAULT_GAME]; }

function buildState(room, viewer) {
  const g = gameOf(room);
  const state = g.publicState(room, viewer);
  state.participants = state.participants || [];
  return state;
}

function broadcast(code) {
  const room = db.rooms[code];
  const set = clients.get(code);
  if (!room || !set) return;
  for (const ws of set) {
    try { ws.send(JSON.stringify({ type: 'state', state: buildState(room, ws.viewer) })); }
    catch (e) { /* closed */ }
  }
}

function clearRoomTimer(code) {
  const t = timers.get(code);
  if (t) { clearTimeout(t); timers.delete(code); }
}

function armTimer(room) {
  clearRoomTimer(room.code);
  const g = room.g;
  if (!g.deadline) return;
  if (!gameOf(room).onDeadline) return;
  const ms = Math.max(0, g.deadline - Date.now());
  const handle = setTimeout(() => {
    const game = gameOf(room);
    game.onDeadline(room);
    clearBotTimers(room.code);
    room.updatedAt = Date.now();
    save();
    broadcast(room.code);
  }, ms + 40);
  timers.set(room.code, handle);
}

/* ---------- demo bots ----------
   A room created with demoBots:true gets seven bot players, and the SERVER itself
   casts their votes inside the room's own timers. Nothing external has to be alive,
   no browser, no loop on my machine. The flag is the only way in: a room created
   without it never gets an automatic vote, so a real office room is untouched. */
const DEMO_BOT_NAMES = ['Nancy', 'Osama', '3ala2', 'Sara', 'Norhan', 'Kamel', 'Hossam'];
const DEMO_BOT_AVATARS = ['cat:1', 'cat:2', 'cat:3', 'cat:4', 'cat:1', 'cat:2', 'cat:3'];
const botTimers = new Map();

function clearBotTimers(code) {
  const list = botTimers.get(code);
  if (list) { list.forEach((t) => clearTimeout(t)); botTimers.delete(code); }
}

function addDemoBots(room) {
  DEMO_BOT_NAMES.forEach((name, i) => {
    const pid = 'bot' + (i + 1);
    room.participants[pid] = {
      id: pid, name, avatar: DEMO_BOT_AVATARS[i], joinedAt: Date.now(), bot: true,
    };
  });
  room.demo = true;
}

// 2.5 to 8 seconds after a question opens, the way people actually answer.
function botDelay() { return 2500 + crypto.randomInt(5500); }

function armBots(room) {
  clearBotTimers(room.code);
  if (!room.demo) return;                       // real rooms never get automatic votes
  const g = room.g;
  if (!g || g.phase !== 'question') return;
  const game = gameOf(room);
  let state;
  try { state = game.publicState(room, { role: 'host' }); } catch (e) { return; }
  const options = (state && state.question && state.question.options) || [];
  if (!options.length) return;
  const index = g.index;
  const pids = Object.keys(room.participants).filter((pid) => room.participants[pid].bot);
  if (!pids.length) return;
  const pick = () => options[crypto.randomInt(options.length)].id;
  const stillOpen = () => room.g.phase === 'question' && room.g.index === index;
  const cast = (pid, optionId) => {
    if (!stillOpen()) return;
    const result = gameOf(room).submit(room, pid, optionId);
    if (process.env.BOT_DEBUG) console.log('[demo-bot]', room.code, pid, optionId, result && result.changed ? 'changed' : 'voted');
    if (result && result.ok) { room.updatedAt = Date.now(); save(); broadcast(room.code); }
  };
  const handles = [];
  pids.forEach((pid) => {
    handles.push(setTimeout(() => cast(pid, pick()), botDelay()));
  });
  // one bot changes its mind partway through, so the room sees a pick move
  const changer = pids[crypto.randomInt(pids.length)];
  const left = Math.max(1500, (g.deadline || Date.now() + 50000) - Date.now());
  handles.push(setTimeout(() => {
    if (!stillOpen()) return;
    const mine = (room.g.answers[index] || {})[changer];
    const others = options.filter((o) => o.id !== mine);
    if (others.length) cast(changer, others[crypto.randomInt(others.length)].id);
  }, Math.round(left * 0.6)));
  botTimers.set(room.code, handles);
}

/* ---------- http ---------- */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.zip': 'application/zip', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body == null ? '' : body), 'utf8');
  const h = Object.assign({ 'Cache-Control': 'no-store', 'Content-Length': buf.length }, headers || {});
  res.writeHead(status, h);
  res.end(buf);
}
function sendJson(res, status, obj) { send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' }); }

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function baseUrl(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? 'http' : 'https';
  return proto + '://' + host;
}

function hostAuth(req, room) {
  const token = req.headers['x-host-token'] || '';
  return !!room && typeof token === 'string' && token.length > 10 && token === room.hostToken;
}

function roomOf(res, code) {
  const room = db.rooms[String(code || '').toUpperCase()];
  if (!room) { sendJson(res, 404, { error: 'not_found' }); return null; }
  return room;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (pathname.startsWith('/api/')) {
      if (req.method === 'POST' && pathname === '/api/room') {
        const body = JSON.parse((await readBody(req, 20000)) || '{}');
        const gameId = GAMES[body.game] ? body.game : DEFAULT_GAME;
        const code = newCode(gameId);
        const game = GAMES[gameId];
        const room = {
          code,
          hostToken: newToken(),
          game: gameId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          participants: {},
          g: game.create(body.title),
        };
        if (body.demoBots === true) addDemoBots(room);
        db.rooms[code] = room;
        save();
        return sendJson(res, 200, {
          code,
          hostToken: room.hostToken,
          joinUrl: baseUrl(req) + '/r/' + code,
          hostUrl: baseUrl(req) + '/host/' + code + '?t=' + room.hostToken,
        });
      }

      if (req.method === 'POST' && pathname === '/api/upload') {
        const body = JSON.parse((await readBody(req, 12 * 1024 * 1024)) || '{}');
        const m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(body.dataUrl || '');
        if (!m) return sendJson(res, 400, { error: 'bad_image' });
        const buf = Buffer.from(m[3], 'base64');
        if (buf.length > 6 * 1024 * 1024) return sendJson(res, 413, { error: 'too_large' });
        const ext = m[2] === 'png' ? '.png' : m[2] === 'webp' ? '.webp' : '.jpg';
        const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24) + ext;
        fs.writeFileSync(path.join(IMGDIR, name), buf);
        return sendJson(res, 200, { url: '/img/' + name });
      }

      const m2 = /^\/api\/room\/([A-Za-z0-9]{4,10})(?:\/([a-z]+))?$/.exec(pathname);
      if (m2) {
        const room = roomOf(res, m2[1]);
        if (!room) return;
        const game = gameOf(room);
        const action = m2[2] || '';

        if (req.method === 'GET' && !action) {
          return sendJson(res, 200, {
            code: room.code, game: room.game, title: room.g.quiz ? room.g.quiz.title : (room.g.title || ''),
            phase: room.g.phase, total: (room.g.quiz && room.g.quiz.questions.length) || 0,
            playerCount: Object.keys(room.participants).length,
          });
        }

        // Polling transport (used when a tunnel refuses WebSocket upgrades).
        if (req.method === 'GET' && action === 'live') {
          const role = url.searchParams.get('role') === 'host' ? 'host' : 'player';
          if (role === 'host') {
            if (String(url.searchParams.get('t') || '') !== room.hostToken) return sendJson(res, 403, { error: 'forbidden' });
            return sendJson(res, 200, { state: buildState(room, { role: 'host' }) });
          }
          const pid = clean(url.searchParams.get('pid'), 40);
          const pname = clean(url.searchParams.get('name'), 40);
          const pav = clean(url.searchParams.get('avatar'), 12) || null;
          if (!pid || !pname) return sendJson(res, 400, { error: 'bad_player' });
          if (!room.participants[pid]) {
            room.participants[pid] = { id: pid, name: pname, avatar: pav, joinedAt: Date.now() };
            room.updatedAt = Date.now();
            save();
            broadcast(room.code);
          } else {
            let changed = false;
            if (room.participants[pid].name !== pname) { room.participants[pid].name = pname; changed = true; }
            if (pav && room.participants[pid].avatar !== pav) { room.participants[pid].avatar = pav; changed = true; }
            if (changed) { save(); broadcast(room.code); }
          }
          return sendJson(res, 200, { state: buildState(room, { role: 'player', playerId: pid }) });
        }

        // A player can change their avatar while the room is in the lobby.
        if (req.method === 'POST' && action === 'avatar') {
          const body = JSON.parse((await readBody(req, 2048)) || '{}');
          const pid = clean(body.pid, 40);
          const p = room.participants[pid];
          if (!p) return sendJson(res, 400, { error: 'bad_player' });
          p.avatar = clean(body.avatar, 12) || null;
          room.updatedAt = Date.now();
          save();
          broadcast(room.code);
          return sendJson(res, 200, { ok: true, avatar: p.avatar });
        }

        if (req.method === 'POST' && action === 'answer') {
          const body = JSON.parse((await readBody(req, 8192)) || '{}');
          const pid = clean(body.pid, 40);
          if (!room.participants[pid]) return sendJson(res, 400, { error: 'bad_player' });
          const result = game.submit(room, pid, clean(body.optionId, 24));
          if (result.error) return sendJson(res, result.error === 'closed' ? 409 : 400, result);
          room.updatedAt = Date.now();
          save();
          broadcast(room.code);
          return sendJson(res, 200, result);
        }

        // Player actions: things a player other than the host must be able to do
        // (the drawer picking a word, sending canvas strokes). Each game checks
        // who is allowed inside its own handler.
        if (req.method === 'POST' && action && game.playerActions && game.playerActions[action]) {
          const body = JSON.parse((await readBody(req, 400000)) || '{}');
          const result = game.playerActions[action](room, body) || {};
          if (result.error) return sendJson(res, result.error === 'closed' ? 409 : 400, result);
          room.updatedAt = Date.now();
          save();
          armTimer(room);
          broadcast(room.code);
          return sendJson(res, 200, { ok: true, phase: room.g.phase });
        }

        // Host actions are delegated to the game module.
        if (req.method === 'POST' && action) {
          const handler = game.actions[action];
          if (!handler) return sendJson(res, 404, { error: 'unknown_action' });
          if (!hostAuth(req, room)) return sendJson(res, 403, { error: 'forbidden' });
          const body = (action === 'quiz' || action === 'join')
            ? JSON.parse((await readBody(req, 500000)) || '{}') : {};
          const result = handler(room, body) || {};
          if (result.error) return sendJson(res, 409, result);
          room.updatedAt = Date.now();
          save();
          armTimer(room);
          armBots(room);
          broadcast(room.code);
          return sendJson(res, 200, { ok: true, phase: room.g.phase, index: room.g.index });
        }
      }

      if (req.method === 'GET' && pathname === '/api/qr') {
        const data = url.searchParams.get('d') || '';
        if (!data || data.length > 500) return sendJson(res, 400, { error: 'bad_data' });
        const png = await QRCode.toBuffer(data, { type: 'png', margin: 1, width: 460, errorCorrectionLevel: 'M' });
        return send(res, 200, png, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' });
      }

      return sendJson(res, 404, { error: 'not_found' });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      let file = null;
      if (pathname.startsWith('/img/')) {
        file = path.join(IMGDIR, path.basename(pathname));
      } else {
        const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const candidate = path.join(PUBLIC, rel);
        if (candidate.startsWith(PUBLIC) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) file = candidate;
        else file = path.join(PUBLIC, 'index.html');
      }
      if (file && fs.existsSync(file) && fs.statSync(file).isFile()) {
        const ext = path.extname(file).toLowerCase();
        return send(res, 200, fs.readFileSync(file), {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=600',
        });
      }
      return send(res, 404, 'not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    }

    return sendJson(res, 405, { error: 'method' });
  } catch (err) {
    console.error('request failed', req.method, pathname, err.message);
    if (!res.headersSent) sendJson(res, 500, { error: 'server_error' });
  }
});

/* ---------- websocket ---------- */

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'hello') {
      const code = String(msg.code || '').toUpperCase();
      const room = db.rooms[code];
      if (!room) { ws.send(JSON.stringify({ type: 'error', error: 'not_found' })); return; }
      if (ws.code && clients.get(ws.code)) clients.get(ws.code).delete(ws);
      ws.code = code;

      if (msg.role === 'host') {
        if (String(msg.token || '') !== room.hostToken) { ws.send(JSON.stringify({ type: 'error', error: 'forbidden' })); return; }
        ws.viewer = { role: 'host' };
      } else {
        const playerId = clean(msg.playerId, 40) || newId();
        const name = clean(msg.name, 40);
        const avatar = clean(msg.avatar, 12) || null;
        if (!name) { ws.send(JSON.stringify({ type: 'error', error: 'name_required' })); return; }
        if (!room.participants[playerId]) {
          room.participants[playerId] = { id: playerId, name, avatar, joinedAt: Date.now() };
          room.updatedAt = Date.now();
          save();
        } else {
          room.participants[playerId].name = name;
          if (avatar) room.participants[playerId].avatar = avatar;
        }
        ws.viewer = { role: 'player', playerId };
        ws.send(JSON.stringify({ type: 'joined', playerId }));
      }
      if (!clients.has(code)) clients.set(code, new Set());
      clients.get(code).add(ws);
      ws.send(JSON.stringify({ type: 'state', state: buildState(room, ws.viewer) }));
      broadcast(code);
      return;
    }

    if (msg.type === 'avatar') {
      const room = ws.code && db.rooms[ws.code];
      if (!room || !ws.viewer || ws.viewer.role !== 'player') return;
      const p = room.participants[ws.viewer.playerId];
      if (!p) return;
      p.avatar = clean(msg.avatar, 12) || null;
      room.updatedAt = Date.now();
      save();
      broadcast(room.code);
      return;
    }

    if (msg.type === 'answer') {
      const room = ws.code && db.rooms[ws.code];
      if (!room || !ws.viewer || ws.viewer.role !== 'player') return;
      const result = gameOf(room).submit(room, ws.viewer.playerId, String(msg.optionId || ''));
      if (result.error) return;
      room.updatedAt = Date.now();
      save();
      broadcast(room.code);
      return;
    }

    if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong', now: Date.now() }));
  });

  ws.on('close', () => {
    if (ws.code && clients.get(ws.code)) clients.get(ws.code).delete(ws);
    if (ws.code) broadcast(ws.code);
  });
  ws.on('error', () => {});
});

setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) { try { ws.terminate(); } catch (e) {} return; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) {}
  });
}, 25000).unref();

// Recover rooms that were mid-question when the process restarted.
Object.values(db.rooms).forEach((room) => {
  const g = room.g;
  if (!g) return;
  if (g.phase === 'question') {
    if (g.deadline <= Date.now()) { g.phase = 'locked'; g.deadline = 0; }
    else armTimer(room);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('quiz app on http://localhost:' + PORT + ' (rooms: ' + Object.keys(db.rooms).length + ')');
});
