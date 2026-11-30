import test from 'node:test';
import assert from 'node:assert/strict';
import { player, step, reset, advance, DT } from './game.mjs';
import { SHOVE_COOLDOWN, resolveShoves, shoveTarget, botShove } from './shove.mjs';
import { reconcile } from './netcode.mjs';
const flat = () => ({ round: 1, platforms: [{ x: 0, y: 440, w: 1000 }], hazards: [], pads: [], finish: 990 });
function pair() {
  const a = player('a', 'A', 0),
    b = player('b', 'B', 1);
  for (const p of [a, b]) {
    p.y = 406;
    p.ground = true;
    p.pushShield = 0;
  }
  a.x = 200;
  b.x = 250;
  return [a, b];
}
function tick(ps, l, n = 1) {
  for (let i = 0; i < n; i++) {
    for (const p of ps) step(p, l, DT, i * DT);
    resolveShoves(ps);
  }
}
test('spinta: preparazione, singolo impatto, rinculo e cooldown di sette secondi', () => {
  const ps = pair(),
    [a, b] = ps,
    l = flat();
  a.input.shove = true;
  tick(ps, l, 7);
  assert.equal(b.shoveHits, undefined);
  assert.equal(b.knockX, 0);
  tick(ps, l, 7);
  assert.equal(b.shoveHits, 1);
  assert.ok(b.knockX > 500);
  assert.ok(b.vy < 0);
  assert.equal(a.shoveLanded, 1);
  const before = b.x;
  tick(ps, l, 40);
  assert.ok(b.x > before + 65);
  assert.equal(b.shoveHits, 1);
  assert.ok(a.shoveCooldown > 6 - 0.1);
  // A held quick-shove input cannot repeat automatically, even after seven seconds.
  tick(ps, l, 440);
  assert.equal(a.shoveTime, 0);
  assert.equal(a.shoveCooldown, 0);
  a.input.shove = false;
  tick(ps, l);
  a.input.shove = true;
  tick(ps, l);
  assert.equal(a.shoveCooldown, SHOVE_COOLDOWN);
});
test('carica: rallentamento, rilascio, potenza massima e nessuna ripetizione mantenendo premuto', () => {
  const ps = pair(),
    [a, b] = ps,
    l = flat();
  a.input = { charge: true, right: true, dash: true };
  step(a, l, DT, 0);
  assert.equal(a.charging, true);
  assert.equal(a.shoveCooldown, 0);
  assert.equal(a.vx, 290 * 0.55);
  assert.equal(a.dashTime, 0);
  a.input = { charge: true };
  tick(ps, l, 29);
  assert.ok(a.chargeTime > 0.49 && a.chargeTime < 0.51);
  a.input = {};
  tick(ps, l);
  assert.equal(a.charging, false);
  assert.equal(a.shoveCooldown, 7);
  assert.ok(a.shovePower > 0.49);
  tick(ps, l, 13);
  assert.equal(b.shoveHits, 1);
  assert.ok(b.knockX > 650);
  const [c, d] = pair();
  c.input = { charge: true };
  tick([c, d], l, 60);
  assert.equal(c.shovePower, 1);
  assert.equal(c.charging, false);
  assert.equal(c.shoveCooldown, 7);
  tick([c, d], l, 500);
  assert.equal(c.shoveCooldown, 0);
  assert.equal(c.charging, false);
  assert.equal(c.shoveTime, 0);
});
test('carica annullata da chat, colpo o morte; predizione riproducibile', () => {
  const [a, b] = pair(),
    l = flat();
  a.input = { charge: true };
  tick([a, b], l, 20);
  a.input = { cancelCharge: true };
  tick([a, b], l);
  assert.equal(a.charging, false);
  assert.equal(a.shoveCooldown, 0);
  a.input = { charge: true };
  tick([a, b], l, 20);
  a.knockLock = 0.2;
  tick([a, b], l);
  assert.equal(a.charging, false);
  reset(a, true);
  const commands = Array.from({ length: 31 }, (_, i) => ({ seq: i + 1, input: { charge: i < 30 } }));
  const result = reconcile(a, commands, l, 0);
  assert.ok(result.player.shovePower > 0.49);
  assert.equal(result.player.shoveCooldown, 7);
  assert.equal(a.charging, false);
  a.charging = true;
  a.chargeTime = 0.6;
  a.dead = 0.01;
  step(a, l, DT, 0);
  assert.equal(a.charging, false);
  assert.equal(a.chargeTime, 0);
});
test('solo il più vicino davanti, portata e altezza limitate, direzione bloccata', () => {
  const [a, b] = pair(),
    c = player('c', 'C', 2);
  c.x = 275;
  c.y = 406;
  c.pushShield = 0;
  assert.equal(shoveTarget(a, [a, b, c]), b);
  b.x = 150;
  assert.equal(shoveTarget(a, [a, b]), undefined);
  a.shoveFacing = -1;
  assert.equal(shoveTarget(a, [a, b]), b);
  b.y = 300;
  assert.equal(shoveTarget(a, [a, b]), undefined);
  b.y = 406;
  b.x = 50;
  assert.equal(shoveTarget(a, [a, b]), undefined);
  a.shoveFacing = 1;
  a.input.shove = true;
  step(a, flat(), DT, 0);
  a.facing = -1;
  assert.equal(a.shoveFacing, 1);
});
test('protezione da concatenazioni, respawn e cooldown non azzerato dalla morte', () => {
  const [a, b] = pair();
  a.shoveTime = 0.2;
  a.shoveResolved = false;
  resolveShoves([a, b]);
  const c = { ...a, id: 'c', shoveResolved: false };
  resolveShoves([c, b]);
  assert.equal(b.shoveHits, 1);
  b.shoveCooldown = 5;
  b.dead = 0.01;
  step(b, flat(), DT, 0);
  assert.ok(b.shoveCooldown > 4.9);
  assert.equal(b.pushShield, 1.2);
  assert.equal(b.knockX, 0);
  reset(b, true);
  assert.equal(b.shoveCooldown, 0);
  for (const field of ['spectator', 'eliminated', 'dead', 'finish']) {
    const [p, q] = pair();
    q[field] = field === 'finish' ? 0 : true;
    assert.equal(shoveTarget(p, [p, q]), undefined);
    p[field] = field === 'finish' ? 0 : true;
    p.shoveTime = 0.2;
    p.shoveResolved = false;
    resolveShoves([p, q]);
    assert.equal(q.shoveHits, undefined);
  }
});
test('colpi simultanei indipendenti dall’ordine e bot soggetti alle stesse regole', () => {
  function duel(reverse) {
    const ps = pair();
    ps[1].shoveFacing = -1;
    for (const p of ps) {
      p.shoveTime = 0.2;
      p.shoveResolved = false;
    }
    resolveShoves(reverse ? [...ps].reverse() : ps);
    return ps.map((p) => [p.knockX, p.shoveHits]);
  }
  assert.deepEqual(duel(false), duel(true));
  assert.ok(duel(false).every((p) => p[1] === 1));
  const [a, b] = pair();
  a.x = 500;
  b.x = 550;
  a.bot = true;
  a.difficulty = 'hard';
  assert.ok(botShove(a, [a, b], 0));
  a.shoveCooldown = 1;
  assert.ok(!botShove(a, [a, b], 0));
});
test('predizione del gesto senza modificare avversari; nessuna spinta dopo la scadenza', () => {
  const [a, b] = pair();
  const commands = [{ seq: 1, input: { shove: true } }],
    result = reconcile(a, commands, flat(), 0);
  assert.equal(result.player.shoveCooldown, 7);
  assert.equal(a.shoveCooldown, 0);
  assert.equal(b.knockX, 0);
  a.shoveTime = 0.2;
  a.shoveResolved = false;
  advance({ phase: 'race', round: 1, started: 0, players: [a, b], level: flat() }, 180000);
  assert.equal(b.knockX, 0);
});
