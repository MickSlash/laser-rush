import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, player, step, DT, advance } from './game.mjs';
import { updateMischief, platformSolid, hitsSabotage, SABOTAGE_COOLDOWN } from './mischief.mjs';
import { reconcile } from './netcode.mjs';
const stand = (id, x, y) => Object.assign(player(id, id, 0), { x, y: y - 34, ground: true, pushShield: 0 });
test('pedana: primo passaggio, preavviso condiviso, caduta, ricomparsa e spettatori esclusi', () => {
  const l = generate(4, 1),
    c = l.mischief.crumbles[0],
    b = l.platforms.find((b) => b.crumbleId === c.id),
    p = stand('a', c.x + 10, c.y);
  p.spectator = true;
  updateMischief(l, [p], 1);
  assert.equal(c.fallAt, null);
  p.spectator = false;
  updateMischief(l, [p], 2);
  assert.equal(c.fallAt, 2.9);
  updateMischief(l, [p], 2.5);
  assert.equal(c.fallAt, 2.9);
  assert.ok(platformSolid(b, l, 2.8));
  assert.ok(!platformSolid(b, l, 3));
  step(p, l, DT, 3);
  assert.equal(p.ground, false);
  assert.ok(p.vy > 0);
  updateMischief(l, [], 6);
  assert.ok(platformSolid(b, l, 6));
  assert.equal(c.fallAt, null);
});
test('sabotaggio: preavviso non letale, laser condiviso anche contro il proprietario e cooldown', () => {
  const l = generate(4, 1),
    s = l.mischief.switches[0],
    p = stand('a', s.x, s.y);
  l.hazards = [];
  updateMischief(l, [p], 1);
  assert.equal(s.by, p.id);
  assert.equal(s.activeAt, 1.6);
  assert.equal(s.readyAt, 1 + SABOTAGE_COOLDOWN);
  const victim = stand('b', s.beam.x, s.y);
  victim.y = s.beam.y;
  assert.ok(!hitsSabotage(victim, l, 1.3));
  assert.ok(hitsSabotage(victim, l, 2));
  assert.ok(!hitsSabotage(victim, l, 3.1));
  p.x = s.beam.x;
  p.y = s.beam.y;
  step(p, l, DT, 2);
  assert.equal(p.deathType, 'sabotage');
  const q = stand('q', s.x, s.y);
  updateMischief(l, [], 4);
  updateMischief(l, [q], 5);
  assert.equal(s.by, 'a');
  updateMischief(l, [q], 12);
  assert.equal(s.by, 'a', 'restare sul pulsante non ripete');
  updateMischief(l, [], 12.1);
  updateMischief(l, [q], 12.2);
  assert.equal(s.by, 'q');
});
test('nessuna mutazione di trappole durante predizione; round nuovi puliti e scadenza rispettata', () => {
  const l = generate(3, 5),
    c = l.mischief.crumbles[0],
    p = stand('a', c.x, c.y),
    before = JSON.stringify(l.mischief);
  reconcile(p, [{ seq: 1, input: { right: true } }], l, 0);
  assert.equal(JSON.stringify(l.mischief), before);
  advance({ phase: 'race', round: 5, started: 0, players: [p], level: l }, 180000);
  assert.equal(JSON.stringify(l.mischief), before);
  const fresh = generate(3, 5);
  assert.deepEqual(fresh.mischief, l.mischief);
  assert.ok(fresh.mischief.crumbles.length > generate(3, 1).mischief.crumbles.length);
});
