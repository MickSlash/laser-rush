import test from 'node:test';
import assert from 'node:assert/strict';
import { finaleEvent, finalePhysics, laserClock } from './finale.mjs';
import { generate, player, reset, step, advance, hazardPose, hitsHazard, DT } from './game.mjs';
import { resolveShoves } from './shove.mjs';
import { creditDeath, roundRecap } from './round-stats.mjs';
import { recapHTML } from './recap-ui.mjs';
import { addMischief, updateMischief } from './mischief.mjs';
test('finale: preavviso, cinque eventi di otto secondi e laser senza salti di fase', () => {
  assert.equal(finaleEvent(4, 30), null);
  assert.equal(finaleEvent(5, 26.9), null);
  for (let slot = 1; slot <= 5; slot++) {
    assert.equal(finaleEvent(5, slot * 30 - 3).active, false);
    assert.equal(finaleEvent(5, slot * 30).active, true);
    assert.equal(finaleEvent(5, slot * 30 + 8), null);
  }
  assert.equal(finaleEvent(5, 180), null);
  assert.equal(finalePhysics(5, 30).gravity, 0.8);
  assert.ok(finalePhysics(5, 60).wind > 0);
  assert.ok(finalePhysics(5, 150).wind < 0);
  assert.ok(Math.abs(laserClock(5, 91) - laserClock(5, 90) - 1.7) < 1e-8);
  for (const t of [90, 98]) assert.ok(laserClock(5, t + 0.0001) - laserClock(5, t - 0.0001) < 0.0004);
  const p = player('a', 'A', 0),
    q = player('b', 'B', 1),
    l = { round: 5, platforms: [], pads: [], hazards: [], finish: 9999 };
  step(p, l, DT, 30);
  step(q, { ...l, round: 4 }, DT, 30);
  assert.ok(p.vy < q.vy);
});
test('quattro ostacoli in finale: geometria mobile, fiammata intermittente e rampa inclinata', () => {
  const l = generate(42, 5);
  assert.equal(l.biome, 'amber-prism');
  for (const type of ['flameJet', 'emerald', 'fallingFang', 'toothedRamp'])
    assert.ok(l.hazards.some((h) => h.type === type));
  const h = { type: 'fallingFang', x: 100, y: 100, w: 64, h: 60, phase: 0 };
  assert.equal(hazardPose(h, 1, l).y, 100);
  assert.equal(hazardPose(h, 2.8, l).y, 185);
  assert.equal(hazardPose(h, 4, l).y, 100);
  assert.ok(hitsHazard({ x: 110, y: 190, w: 24, h: 34 }, h, 2.8, 5, l));
  assert.ok(!hitsHazard({ x: 110, y: 190, w: 24, h: 34 }, h, 1, 5, l));
  const fire = { type: 'flameJet', x: 100, y: 100, w: 35, h: 68, phase: 0 },
    p = { x: 110, y: 110, w: 24, h: 34 };
  assert.ok(hitsHazard(p, fire, 0.5, 5, l));
  assert.ok(!hitsHazard(p, fire, 2, 5, l));
  const ramp = { type: 'toothedRamp', x: 100, y: 100, w: 60, h: 36 };
  assert.ok(!hitsHazard({ x: 100, y: 98, w: 5, h: 5 }, ramp, 0, 5, l));
  assert.ok(hitsHazard({ x: 150, y: 98, w: 5, h: 10 }, ramp, 0, 5, l));
});
test('spinte e KO autoritativi, niente doppio credito, reset al nuovo round', () => {
  const a = player('a', '<A>', 0),
    b = player('b', 'B', 1);
  a.x = 100;
  b.x = 145;
  Object.assign(a, { shoveTime: 0.2, shoveResolved: false });
  b.pushShield = 0;
  resolveShoves([a, b], 10);
  assert.equal(a.roundShoves, 1);
  const l = {
    round: 1,
    platforms: [],
    pads: [],
    hazards: [{ type: 'lava', x: 130, y: 350, w: 500, h: 300 }],
    finish: 9999,
  };
  step(b, l, DT, 10.1);
  assert.equal(b.deathCredit, a.id);
  creditDeath([a, b], b);
  creditDeath([a, b], b);
  assert.equal(a.roundKOs, 1);
  reset(b);
  assert.equal(b.lastAggressor, null);
  reset(a);
  assert.equal(a.roundKOs, 1);
  const recap = roundRecap([a, b], 1);
  assert.equal(recap.infame, a.id);
  assert.ok(recapHTML(recap).includes('&lt;A&gt;'));
  reset(a, true);
  assert.equal(a.roundKOs, 0);
  assert.equal(a.roundShoves, 0);
  assert.equal(roundRecap([a, b], 2).infame, null);
  b.deathCredit = b.id;
  creditDeath([a, b], b);
  assert.equal(b.roundKOs, 0);
});
test('credito scaduto e timeout non assegnano eliminazioni; riepilogo include chi perde ora', () => {
  const a = player('a', 'A', 0),
    b = player('b', 'B', 1);
  b.lastAggressor = 'a';
  b.aggressionUntil = 2;
  const l = {
    round: 1,
    platforms: [],
    pads: [],
    hazards: [{ type: 'lava', x: 0, y: 0, w: 999, h: 999 }],
    finish: 9999,
  };
  step(b, l, DT, 3);
  assert.equal(b.deathCredit, null);
  const r = { round: 1, phase: 'race', started: 0, players: [a, b], level: l };
  advance(r, 180000);
  assert.equal(r.recap.rows.length, 2);
  assert.equal(r.recap.infame, null);
  assert.ok(a.eliminated);
});
test('sabotaggi attribuiti al proprietario e pedana: credito solo finché la caduta resta causale', () => {
  const a = player('a', 'A', 0),
    b = player('b', 'B', 1);
  const level = addMischief({
    round: 1,
    platforms: [
      { x: 0, y: 440, w: 400 },
      { x: 500, y: 440, w: 450 },
      { x: 1100, y: 440, w: 450 },
      { x: 1700, y: 440, w: 450 },
    ],
    hazards: [],
    pads: [],
    finish: 2000,
  });
  const s = level.mischief.switches[0];
  a.x = s.x;
  a.y = 406;
  a.ground = true;
  updateMischief(level, [a], 0);
  b.x = s.beam.x;
  b.y = 406;
  step(b, level, DT, 1);
  assert.equal(b.deathCredit, 'a');
  creditDeath([a, b], b);
  assert.equal(a.roundKOs, 1);
  reset(b);
  const c = level.mischief.crumbles[0];
  a.x = c.x;
  a.ground = true;
  a.y = 406;
  updateMischief(level, [a], 2);
  b.x = c.x + 10;
  b.y = 406;
  for (let i = 0; i < 90 && !b.dead; i++) step(b, level, DT, 3 + i * DT);
  assert.ok(b.dead);
  assert.equal(b.deathCredit, 'a');
  creditDeath([a, b], b);
  assert.equal(a.roundKOs, 2);
  a.spectator = true;
  assert.ok(!roundRecap([a, b], 1).rows.some((p) => p.id === 'a'));
});
