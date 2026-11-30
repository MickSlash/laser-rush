import { CREATURE_KEYS, isCreature } from './bestiary.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { server, shutdown } from './server.mjs';

test('multiplayer WebSocket: credenziali, bot, spettatori, comandi e riconnessione', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port,
    connections = [];
  async function request(path, b, token) {
    const res = await fetch(base + '/api/' + path, {
      method: b === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      ...(b === undefined ? {} : { body: JSON.stringify(b) }),
    });
    return { status: res.status, body: await res.json() };
  }
  function connect(token) {
    const ws = new WebSocket(base.replace('http', 'ws') + '/ws'),
      messages = [],
      listeners = [];
    connections.push(ws);
    ws.on('open', () => ws.send(JSON.stringify({ type: 'auth', token })));
    ws.on('message', (raw) => {
      const data = JSON.parse(raw);
      messages.push(data);
      listeners.forEach((fn) => fn(data));
    });
    return {
      ws,
      messages,
      wait(predicate, timeout = 5500) {
        const found = messages.find(predicate);
        if (found) return Promise.resolve(found);
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('Timeout messaggio WebSocket')), timeout);
          listeners.push((data) => {
            if (predicate(data)) {
              clearTimeout(timer);
              resolve(data);
            }
          });
        });
      },
    };
  }
  try {
    for (const path of [
      '/assets/skull.png',
      '/assets/beast.png',
      '/assets/beast-actions.png',
      ...['flame-jet', 'emerald-shard', 'hanging-fang', 'toothed-ramp', ...CREATURE_KEYS].map(
        (k) => '/assets/' + k + '.png',
      ),
    ]) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/png');
      const png = Buffer.from(await response.arrayBuffer());
      assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
      assert.equal(png[25], 6, 'gli sprite devono avere un canale alpha');
    }
    assert.equal((await fetch(base + '/enemies.mjs')).status, 200);
    for (const file of ['finale', 'round-stats', 'prism-art', 'obstacle-art', 'recap-ui'])
      assert.equal((await fetch(base + '/' + file + '.mjs')).status, 200);
    assert.equal((await fetch(base + '/assets/README.md')).status, 404);
    const a = (await request('join', { name: 'Host' })).body;
    const b = (await request('join', { name: 'Ospite', code: a.room.code })).body;
    assert.notEqual(a.id, a.token);
    assert.equal(
      (await request('session', undefined, a.id)).status,
      401,
      'ID pubblico inutilizzabile come credenziale',
    );
    assert.equal((await request('bots', { count: 2, difficulty: 'hard' }, b.token)).status, 403);
    assert.equal((await request('bots', { count: 2, difficulty: 'hard' }, a.token)).status, 200);
    assert.equal((await request('start', {}, a.token)).status, 409, 'attende giocatori pronti');
    assert.equal((await request('ready', { ready: true }, b.token)).status, 200);
    const s = (await request('join', { name: 'Osservatore', code: a.room.code, spectator: true })).body;
    const ca = connect(a.token),
      cb = connect(b.token),
      cs = connect(s.token);
    await ca.wait((m) => m.type === 'state');
    await cb.wait((m) => m.type === 'state');
    await cs.wait((m) => m.type === 'state');
    const outsider = (await request('join', { name: 'Altra stanza' })).body,
      co = connect(outsider.token);
    await co.wait((m) => m.type === 'chat-history');
    ca.ws.send(
      JSON.stringify({
        type: 'chat',
        text: '<img src=x onerror=alert(1)> ciao',
        name: 'Falso',
        playerId: b.id,
      }),
    );
    const message = (await cb.wait((m) => m.type === 'chat')).message;
    assert.equal(message.name, 'Host');
    assert.equal(message.playerId, a.id);
    assert.equal(message.text, '<img src=x onerror=alert(1)> ciao');
    await cs.wait((m) => m.type === 'chat' && m.message.id === message.id);
    for (let i = 0; i < 4; i++) ca.ws.send(JSON.stringify({ type: 'chat', text: 'test ' + i }));
    await ca.wait((m) => m.type === 'chat-error');
    co.ws.send(JSON.stringify({ type: 'ping', sent: 123 }));
    await co.wait((m) => m.type === 'pong' && m.sent === 123);
    assert.equal(co.messages.filter((m) => m.type === 'chat').length, 0);
    await request('leave', {}, outsider.token);
    assert.equal((await request('start', {}, b.token)).status, 403);
    assert.equal((await request('start', {}, a.token)).status, 200);
    const first = await ca.wait((m) => m.state?.phase === 'countdown');
    assert.ok(first.state.level.platforms.length > 10);
    assert.equal(first.state.players.filter((p) => p.bot).length, 2);
    const text = JSON.stringify(first);
    for (const credential of [a.token, b.token, s.token]) assert.ok(!text.includes(credential));
    const next = await ca.wait((m) => m.state?.phase === 'countdown' && !Object.hasOwn(m.state, 'level'));
    assert.ok(JSON.stringify(next).length < text.length);
    const running = await ca.wait((m) => m.state?.phase === 'race');
    assert.ok(running.state.actors.some((a) => a.type === 'beast'));
    assert.ok(running.state.actors.some((a) => isCreature(a.type)));
    for (const module of [
      'bestiary',
      'creature-art',
      'bestiary-ui',
      'shove',
      'shove-art',
      'chat-ui',
      'mischief',
      'mischief-art',
    ])
      assert.equal((await fetch(base + '/' + module + '.mjs')).status, 200);
    assert.ok(running.state.mischief.crumbles.length >= 3);
    assert.ok(running.state.mischief.switches.length >= 2);
    assert.ok(running.state.actors.some((a) => a.type === 'skull'));
    assert.ok(Array.isArray(running.state.fireballs));
    assert.ok(
      !Object.hasOwn(running.state, 'level'),
      'i nemici mobili viaggiano senza reinviare il percorso',
    );
    const initial = running.state.players.find((p) => p.id === a.id).x;
    ca.ws.send(JSON.stringify({ type: 'input', seq: 1, right: true, x: 999999, finish: 0 }));
    const moved = await ca.wait((m) =>
      m.state?.players.some((p) => p.id === a.id && p.ack === 1 && p.x > initial),
    );
    assert.ok(moved.state.players.find((p) => p.id === a.id).x < 200);
    cs.ws.send(JSON.stringify({ type: 'input', seq: 1, right: true }));
    const botMoved = await ca.wait((m) => m.state?.players.some((p) => p.bot && p.x > 160));
    const spec = botMoved.state.players.find((p) => p.id === s.id);
    assert.equal(spec.x, 70);
    assert.equal(spec.ack, 0);
    await ca.wait(
      (m) => m.state?.phase === 'race' && m.state.players.find((p) => p.id === a.id)?.pushShield === 0,
    );
    ca.ws.send(JSON.stringify({ type: 'input', seq: 2, left: true }));
    ca.ws.send(
      JSON.stringify({ type: 'input', seq: 3, shove: true, knockX: 99999, shoveCooldown: 0, target: b.id }),
    );
    const shoved = await cb.wait((m) => m.state?.players.some((p) => p.id === b.id && p.shoveHits === 1));
    const attacker = shoved.state.players.find((p) => p.id === a.id),
      victim = shoved.state.players.find((p) => p.id === b.id);
    assert.ok(attacker.shoveCooldown > 6 && attacker.shoveCooldown <= 7);
    assert.ok(victim.knockX < 0 && victim.knockX >= -620);
    assert.equal(victim.shovedBy, a.id);
    await cb.wait((m) =>
      m.state?.players.some((p) => p.id === b.id && p.shoveHits === 1 && p.knockLock === 0),
    );
    let chargeSeq = 0;
    const chargeTimer = setInterval(
      () => cb.ws.send(JSON.stringify({ type: 'input', seq: ++chargeSeq, charge: true, shovePower: 99 })),
      17,
    );
    let charged;
    try {
      charged = await cb.wait((m) => m.state?.players.some((p) => p.id === b.id && p.chargeTime >= 0.45));
    } finally {
      clearInterval(chargeTimer);
    }
    assert.ok(charged.state.players.find((p) => p.id === b.id).chargeTime < 0.7);
    cb.ws.send(JSON.stringify({ type: 'input', seq: ++chargeSeq, charge: false, shovePower: 99 }));
    const released = await cb.wait((m) =>
      m.state?.players.some((p) => p.id === b.id && p.shoveCooldown > 6 && p.shovePower > 0.4),
    );
    const chargePlayer = released.state.players.find((p) => p.id === b.id);
    assert.ok(chargePlayer.shovePower < 0.8);
    assert.equal(chargePlayer.charging, false);
    assert.equal((await request('join', { code: a.room.code })).status, 409);
    assert.equal((await request('join', { code: a.room.code, spectator: true })).status, 200);
    const disconnected = new Promise((r) => ca.ws.once('close', r));
    ca.ws.close();
    await disconnected;
    const restored = (await request('session', undefined, a.token)).body;
    assert.equal(restored.id, a.id);
    assert.equal(restored.room.code, a.room.code);
    const replacement = connect(a.token);
    assert.equal((await replacement.wait((m) => m.type === 'state')).state.phase, 'race');
    const saved = await replacement.wait((m) => m.type === 'chat-history');
    assert.ok(saved.messages.some((m) => m.text.includes('onerror')));
    assert.equal((await request('leave', {}, a.token)).status, 200);
    assert.equal((await request('session', undefined, a.token)).status, 401);
    const hostTransfer = await cb.wait((m) => m.state?.host === b.id);
    assert.equal(hostTransfer.state.host, b.id);
  } finally {
    for (const ws of connections) ws.terminate();
    await shutdown();
  }
});
