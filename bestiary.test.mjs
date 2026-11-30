import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATURES,
  CREATURE_KEYS,
  ROUND_CREATURES,
  projectilePose,
  projectileLife,
  creatureHitbox,
} from './bestiary.mjs';
import { generate, updateEnemies, player, step, DT } from './game.mjs';
const arena = (type) => ({
  round: 5,
  hazards: [{ id: 1, type, x: 400, y: 394, w: 40, h: 46, minX: 150, maxX: 700, phase: 0 }],
  platforms: [{ x: 0, y: 440, w: 900 }],
  pads: [],
  finish: 890,
});
test('tutti i sedici disegni compaiono in ogni torneo, con Fenditura riservata alla finale', () => {
  for (let seed = 0; seed < 100; seed++) {
    const seen = new Set();
    for (let round = 1; round <= 5; round++) {
      const level = generate(seed, round);
      for (const h of level.hazards) {
        if (CREATURES[h.type]) {
          seen.add(h.type);
          assert.ok(ROUND_CREATURES[round - 1].includes(h.type));
        }
      }
      assert.equal(
        new Set(level.hazards.filter((h) => h.id !== undefined).map((h) => h.id)).size,
        level.hazards.filter((h) => h.id !== undefined).length,
      );
    }
    assert.equal(seen.size, 16);
  }
});
test('ogni nemico prepara, attacca e recupera; proiettili e portata corrispondono al tipo', () => {
  const motions = new Set(),
    attacks = new Set();
  for (const type of CREATURE_KEYS) {
    const l = arena(type),
      p = player('runner', 'A', 0),
      d = CREATURES[type];
    p.x = 330;
    p.y = 406;
    updateEnemies(l, [p], DT, 0);
    const a = l.actors[0];
    assert.equal(a.mode, 'windup', type);
    assert.equal(l.fireballs.length, 0);
    updateEnemies(l, [p], DT, d.windup - 0.05);
    assert.equal(a.mode, 'windup', type);
    assert.equal(l.fireballs.length, 0);
    updateEnemies(l, [p], DT, d.windup + 0.01);
    assert.equal(a.mode, 'attack', type);
    if (d.reach) assert.ok(creatureHitbox(l.hazards[0], a).w > l.hazards[0].w);
    else {
      assert.ok(l.fireballs.length > 0, type);
      for (const b of l.fireballs) {
        assert.equal(b.kind, d.attack);
        assert.ok(Number.isFinite(projectilePose(b, 1).x));
      }
    }
    updateEnemies(l, [p], DT, d.windup + 1);
    assert.equal(a.mode, 'recover', type);
    updateEnemies(l, [], DT, d.windup + 2);
    assert.equal(a.mode, 'patrol', type);
    for (let i = 0; i < 600; i++) updateEnemies(l, [], DT, 5 + i * DT);
    assert.ok(a.x >= 150 && a.x + 40 <= 700);
    assert.ok(Number.isFinite(a.y));
    motions.add(d.motion);
    attacks.add(d.attack);
  }
  assert.equal(motions.size, 16);
  assert.equal(attacks.size, 16);
});
test('i nuovi nemici ignorano spettatori, eliminati, morti e giocatori arrivati', () => {
  for (const type of CREATURE_KEYS)
    for (const flag of ['spectator', 'eliminated', 'dead', 'finish']) {
      const l = arena(type),
        p = player('s', 'S', 0);
      p.x = 330;
      p.y = 406;
      p[flag] = flag === 'finish' ? 1 : true;
      for (let i = 0; i < 180; i++) updateEnemies(l, [p], DT, i * DT);
      assert.equal(l.fireballs.length, 0, type);
      assert.equal(l.actors[0].mode, 'patrol', type);
    }
});
test('raffiche future, gravità, collisioni e scadenza dei nuovi proiettili', () => {
  const l = arena('turret'),
    p = player('p', 'P', 0);
  p.x = 330;
  p.y = 406;
  updateEnemies(l, [p], DT, 0);
  updateEnemies(l, [p], DT, 1.1);
  assert.equal(l.fireballs.length, 3);
  assert.ok(l.fireballs[2].born > l.fireballs[0].born);
  const b = {
    id: 'test',
    kind: 'shell',
    x: 70,
    y: 400,
    vx: 0,
    vy: 0,
    gravity: 200,
    born: 1,
    radius: 10,
    ttl: 1,
  };
  assert.equal(projectilePose(b, 1.5).y, 425);
  assert.equal(projectileLife(b), 1);
  const world = { round: 1, hazards: [], platforms: [], pads: [], fireballs: [b], finish: 1000 };
  p.x = 60;
  p.y = 385;
  p.input = {};
  step(p, world, DT, 0.9);
  assert.equal(p.deaths, 0, 'nessuna collisione prima dello sparo');
  p.y = 400;
  step(p, world, DT, 1.5);
  assert.equal(p.deathType, 'shell');
  updateEnemies(l, [], DT, 10);
  assert.equal(l.fireballs.length, 0);
});
test('tiro accelerato: sfere del fantasma a 144 unità/s e almeno cinque colpi in dieci secondi', () => {
  const l = arena('ghost'),
    p = player('p', 'P', 0),
    seen = new Set();
  p.x = 330;
  p.y = 406;
  for (let i = 0; i < 600; i++) {
    updateEnemies(l, [p], DT, i * DT);
    for (const shot of l.fireballs) {
      seen.add(shot.id);
      assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 144) < 1e-8);
    }
  }
  assert.ok(seen.size >= 5);
});
