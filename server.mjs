import { appendChat } from './chat.mjs';
import { CREATURE_KEYS } from './bestiary.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { generate, player, reset, advance, DT } from './game.mjs';

const rooms = new Map(),
  sessions = new Map(),
  joins = new Map();
const uid = () => randomBytes(12).toString('hex');
const botNames = ['Pixel', 'Scintilla', 'Turbo', 'Glitch', 'Molla', 'Neon', 'Zip'];
export function snapshot(r, full = false) {
  const state = {
    code: r.code,
    host: r.host,
    phase: r.phase,
    round: r.round,
    started: r.started,
    now: Date.now(),
    simTime: r.simTime,
    ended: r.ended,
    nextAt: r.nextAt,
    recap: r.recap || null,
    winner: r.winner,
    levelId: r.levelId,
    mischief: r.level?.mischief,
    actors: r.level?.actors || [],
    fireballs: r.level?.fireballs || [],
    actorTime: r.level?.actorTime || 0,
    players: r.players.map(({ input, token, queue, ...p }) => p),
  };
  if (full) state.level = r.level;
  return state;
}
function send(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function push(s, full = false) {
  if (s.ws?.readyState !== WebSocket.OPEN || s.ws.bufferedAmount > 131072) return;
  const includeLevel = full || s.levelId !== s.room.levelId;
  s.ws.send(JSON.stringify({ type: 'state', state: snapshot(s.room, includeLevel) }));
  s.levelId = s.room.levelId;
}
function broadcast(r) {
  for (const s of sessions.values()) if (s.room === r) push(s);
}
async function body(req) {
  let size = 0,
    parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw Error('Richiesta troppo grande');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString() || '{}');
}
function startRound(r, now = Date.now()) {
  if (r.phase === 'results') r.round++;
  else {
    r.round = 1;
    r.seed = randomBytes(4).readUInt32BE();
    r.players.forEach((p) => {
      p.eliminated = false;
      p.score = 0;
      p.deaths = 0;
    });
  }
  r.players.forEach((p) => reset(p, true));
  for (const s of sessions.values()) if (s.room === r) s.queue = [];
  r.level = generate(r.seed, r.round);
  r.levelId = uid();
  r.phase = 'countdown';
  r.started = now + 3000;
  r.simTime = 0;
  r.ended = null;
  r.nextAt = null;
  r.winner = null;
  r.recap = null;
}
function setBots(r, count, difficulty) {
  r.players = r.players.filter((p) => !p.bot);
  count = Math.min(count, 8 - r.players.length);
  for (let i = 0; i < count; i++) {
    const p = player(uid(), botNames[i], r.players.length);
    Object.assign(p, { bot: true, botIndex: i, difficulty, ready: true });
    r.players.push(p);
  }
}
function removeSession(token) {
  const s = sessions.get(token);
  if (!s) return;
  sessions.delete(token);
  s.ws?.close(1000, 'Uscita dalla stanza');
  const r = s.room;
  r.players = r.players.filter((p) => p.id !== s.player.id);
  if (!r.players.some((p) => !p.bot)) {
    rooms.delete(r.code);
    return;
  }
  if (r.host === s.player.id) r.host = r.players.find((p) => !p.bot).id;
  broadcast(r);
}
function validOrigin(req) {
  if (!req.headers.origin) return true;
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}
export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!validOrigin(req)) return send(res, { error: 'Origine non consentita' }, 403);
    if (req.method === 'POST' && url.pathname === '/api/join') {
      const ip = req.socket.remoteAddress,
        now = Date.now();
      const rate = joins.get(ip) || { since: now, count: 0 };
      if (now - rate.since > 60000) {
        rate.since = now;
        rate.count = 0;
      }
      if (++rate.count > 20) return send(res, { error: 'Troppi ingressi. Riprova fra un minuto.' }, 429);
      joins.set(ip, rate);
      const b = await body(req);
      let r;
      if (b.code) {
        r = rooms.get(String(b.code).toUpperCase());
        if (!r) return send(res, { error: 'Stanza non trovata.' }, 404);
        if (r.phase !== 'lobby' && !b.spectator)
          return send(res, { error: 'Gara in corso. Puoi entrare come spettatore.' }, 409);
        // Humans joining a lobby replace one bot when all eight slots are occupied.
        if (r.players.length >= 8 && r.phase === 'lobby' && r.players.some((p) => p.bot))
          r.players.splice(
            r.players.findLastIndex((p) => p.bot),
            1,
          );
        if (r.players.length >= 8) return send(res, { error: 'La stanza è piena.' }, 409);
      } else {
        if (rooms.size >= 100) return send(res, { error: 'Server pieno, riprova più tardi.' }, 503);
        let code;
        do {
          code = randomBytes(3).toString('hex').toUpperCase();
        } while (rooms.has(code));
        r = {
          code,
          players: [],
          phase: 'lobby',
          round: 1,
          started: 0,
          simTime: 0,
          levelId: null,
          level: null,
        };
        rooms.set(code, r);
      }
      const p = player(
        uid(),
        String(b.name || 'Runner')
          .trim()
          .slice(0, 18) || 'Runner',
        r.players.length,
      );
      p.spectator = !!b.spectator;
      const token = randomBytes(32).toString('hex');
      r.players.push(p);
      r.host ??= p.id;
      sessions.set(token, { room: r, player: p, ws: null, last: now, lastInput: now, seq: 0, queue: [] });
      send(res, { id: p.id, token, room: snapshot(r, true) });
      broadcast(r);
      return;
    }
    const token = req.headers.authorization?.replace('Bearer ', ''),
      s = sessions.get(token);
    if (url.pathname === '/api/session' && req.method === 'GET') {
      if (!s) return send(res, { error: 'Sessione scaduta' }, 401);
      s.last = Date.now();
      send(res, { id: s.player.id, room: snapshot(s.room, true) });
      return;
    }
    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      if (!s) return send(res, { error: 'Sessione scaduta' }, 401);
      const b = await body(req),
        r = s.room,
        p = s.player;
      s.last = Date.now();
      if (url.pathname === '/api/leave') {
        removeSession(token);
        return send(res, { ok: true });
      }
      if (url.pathname === '/api/ready') {
        if (r.phase !== 'lobby') return send(res, { error: 'La gara è già iniziata' }, 409);
        p.ready = !!b.ready;
      } else if (url.pathname === '/api/bots') {
        if (r.host !== p.id) return send(res, { error: 'Solo il creatore può modificare i bot.' }, 403);
        if (!['lobby', 'over'].includes(r.phase))
          return send(res, { error: 'Modifica i bot prima della gara.' }, 409);
        if (
          !Number.isInteger(b.count) ||
          b.count < 0 ||
          b.count > 7 ||
          !['easy', 'normal', 'hard'].includes(b.difficulty)
        )
          return send(res, { error: 'Impostazioni bot non valide' }, 400);
        setBots(r, b.count, b.difficulty);
      } else if (url.pathname === '/api/start') {
        if (r.host !== p.id) return send(res, { error: 'Solo il creatore può avviare.' }, 403);
        if (!['lobby', 'results', 'over'].includes(r.phase))
          return send(res, { error: 'Round già in corso' }, 409);
        if (!r.players.some((p) => !p.spectator))
          return send(res, { error: 'Aggiungi un bot o un giocatore prima di avviare.' }, 409);
        if (
          r.phase === 'lobby' &&
          r.players.some((other) => other.id !== p.id && !other.bot && !other.spectator && !other.ready)
        )
          return send(res, { error: 'Attendi che tutti i giocatori siano pronti.' }, 409);
        startRound(r);
      } else return send(res, { error: 'Operazione sconosciuta' }, 404);
      send(res, { ok: true });
      broadcast(r);
      return;
    }
    const files = {
      '/mischief.mjs': 'mischief.mjs',
      '/mischief-art.mjs': 'mischief-art.mjs',
      ...Object.fromEntries(
        ['finale.mjs', 'round-stats.mjs', 'prism-art.mjs', 'obstacle-art.mjs', 'recap-ui.mjs'].map((f) => [
          '/' + f,
          f,
        ]),
      ),
      ...Object.fromEntries(
        ['flame-jet', 'emerald-shard', 'hanging-fang', 'toothed-ramp'].map((f) => [
          '/assets/' + f + '.png',
          'assets/' + f + '.png',
        ]),
      ),
      '/chat-ui.mjs': 'chat-ui.mjs',
      '/shove.mjs': 'shove.mjs',
      '/shove-art.mjs': 'shove-art.mjs',
      ...Object.fromEntries(CREATURE_KEYS.map((k) => ['/assets/' + k + '.png', 'assets/' + k + '.png'])),
      '/bestiary.mjs': 'bestiary.mjs',
      '/creature-art.mjs': 'creature-art.mjs',
      '/bestiary-ui.mjs': 'bestiary-ui.mjs',
      '/': 'index.html',
      '/style.css': 'style.css',
      '/client.mjs': 'client.mjs',
      '/game.mjs': 'game.mjs',
      '/netcode.mjs': 'netcode.mjs',
      '/enemies.mjs': 'enemies.mjs',
      '/assets/skull.png': 'assets/skull.png',
      '/assets/beast.png': 'assets/beast.png',
      '/assets/beast-actions.png': 'assets/beast-actions.png',
    };
    if (url.pathname === '/health') return send(res, { ok: true });
    const file = files[url.pathname];
    if (!file) {
      res.writeHead(404);
      res.end();
      return;
    }
    const data = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, {
      'Content-Type': file.endsWith('.png')
        ? 'image/png'
        : file.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : file.endsWith('.css')
            ? 'text/css'
            : 'text/javascript',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  } catch {
    if (!res.headersSent) send(res, { error: 'Richiesta non valida' }, 400);
    else res.end();
  }
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/ws' || !validOrigin(req)) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
});
wss.on('connection', (ws) => {
  let s,
    budget = 0,
    windowStart = Date.now();
  const deadline = setTimeout(() => {
    if (!s) ws.close(4001, 'Autenticazione richiesta');
  }, 5000);
  deadline.unref();
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    try {
      const now = Date.now();
      if (now - windowStart > 1000) {
        budget = 0;
        windowStart = now;
      }
      if (++budget > 150) {
        ws.close(4008, 'Troppi messaggi');
        return;
      }
      const b = JSON.parse(raw.toString());
      if (!s) {
        if (b.type !== 'auth' || !sessions.has(b.token)) {
          ws.close(4001, 'Sessione scaduta');
          return;
        }
        s = sessions.get(b.token);
        const previous = s.ws;
        s.ws = ws;
        previous?.close(4000, 'Sessione aperta altrove');
        s.last = now;
        s.lastInput = now;
        s.queue = [];
        s.seq = 0;
        s.player.ack = 0;
        s.player.input = { cancelCharge: true };
        clearTimeout(deadline);
        push(s, true);
        ws.send(JSON.stringify({ type: 'chat-history', messages: s.room.chat || [] }));
        return;
      }
      if (s.ws !== ws) return;
      s.last = now;
      if (b.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', sent: b.sent, now }));
        return;
      }
      if (b.type === 'chat') {
        s.chatRate ??= { since: 0, count: 0 };
        const result = appendChat(s.room, s.player, b.text, now, s.chatRate);
        if (result.error) {
          ws.send(JSON.stringify({ type: 'chat-error', error: result.error }));
          return;
        }
        const packet = JSON.stringify({ type: 'chat', message: result.message });
        for (const other of sessions.values())
          if (
            other.room === s.room &&
            other.ws?.readyState === WebSocket.OPEN &&
            other.ws.bufferedAmount < 131072
          )
            other.ws.send(packet);
        return;
      }
      if (
        b.type !== 'input' ||
        s.room.phase !== 'race' ||
        s.player.spectator ||
        s.player.eliminated ||
        s.player.finish !== null
      )
        return;
      if (!Number.isSafeInteger(b.seq) || b.seq <= s.seq || b.seq > s.seq + 240) return;
      s.seq = b.seq;
      s.lastInput = now;
      // Inputs contain one fixed simulation tick each. A bounded queue prevents speed hacks.
      if (s.queue.length >= 18) s.queue.shift();
      s.queue.push({
        seq: b.seq,
        input: {
          left: !!b.left,
          right: !!b.right,
          jump: !!b.jump,
          dash: !!b.dash,
          shove: !!b.shove,
          charge: !!b.charge,
          cancelCharge: !!b.cancelCharge,
        },
      });
    } catch {
      ws.close(4002, 'Messaggio non valido');
    }
  });
  ws.on('close', () => {
    clearTimeout(deadline);
    if (s?.ws === ws) {
      s.ws = null;
      s.last = Date.now();
      s.player.input = { cancelCharge: true };
      s.queue = [];
    }
  });
});

let lastTick = performance.now(),
  accumulator = 0,
  broadcastTime = 0;
const ticker = setInterval(() => {
  const stamp = performance.now(),
    now = Date.now();
  accumulator += Math.min(0.25, (stamp - lastTick) / 1000);
  lastTick = stamp;
  while (accumulator >= DT) {
    accumulator -= DT;
    for (const r of rooms.values()) {
      if (r.phase === 'results' && now >= r.nextAt) startRound(r, now);
      if (r.phase === 'countdown' && now >= r.started) r.phase = 'race';
      if (r.phase !== 'race') continue;
      r.simTime += DT;
      for (const s of sessions.values())
        if (s.room === r) {
          const command = s.queue.shift();
          if (command) {
            s.player.input = command.input;
            s.player.ack = command.seq;
          }
          if (now - s.lastInput > 300 || !s.ws) s.player.input = { cancelCharge: true };
        }
      advance(r, r.started + Math.max(r.simTime * 1000, now - r.started));
    }
  }
  if (stamp - broadcastTime >= 50) {
    broadcastTime = stamp;
    for (const r of rooms.values()) broadcast(r);
  }
}, 4);
ticker.unref();
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [token, s] of sessions) {
    if (s.ws && now - s.last > 15000) s.ws.terminate();
    if (!s.ws && now - s.last > 60000) removeSession(token);
  }
  for (const [ip, rate] of joins) if (now - rate.since > 60000) joins.delete(ip);
}, 1000);
cleanup.unref();
export function shutdown() {
  clearInterval(ticker);
  clearInterval(cleanup);
  for (const ws of wss.clients) ws.terminate();
  wss.close();
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => console.log(`LASER RUSH 2 pronto: http://127.0.0.1:${port}`));
}
