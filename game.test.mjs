import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generate,
  player,
  step,
  advance,
  active,
  warning,
  botInput,
  hazardPose,
  hazardBounds,
  hitsHazard,
  updateEnemies,
  fireballPose,
  DT,
} from './game.mjs';
import { reconcile, interpolate } from './netcode.mjs';
import { updateMischief } from './mischief.mjs';

test('500 percorsi riproducibili con salti raggiungibili', () => {
  for (let seed = 0; seed < 100; seed++)
    for (let r = 1; r <= 5; r++) {
      const l = generate(seed, r);
      assert.deepEqual(l, generate(seed, r));
      for (let i = 1; i < l.platforms.length; i++) {
        const a = l.platforms[i - 1],
          b = l.platforms[i],
          dy = b.y - a.y;
        const flight = (590 + Math.sqrt(590 ** 2 + 2 * 1550 * dy)) / 1550;
        assert.ok(b.x - (a.x + a.w) < 290 * flight - 35);
      }
    }
  assert.notDeepEqual(generate(1, 1), generate(2, 1));
  assert.ok(generate(1, 5).hazards.length > generate(1, 1).hazards.length);
});
test('1500 gare bot con nemici attivi: completamento, errori e difficoltà diverse', () => {
  const totals = {};
  for (const difficulty of ['easy', 'normal', 'hard']) {
    let time = 0,
      deaths = 0,
      finishers = 0;
    for (let seed = 0; seed < 100; seed++)
      for (let round = 1; round <= 5; round++) {
        const l = generate(seed, round),
          p = player('bot', 'Bot', 0);
        p.difficulty = difficulty;
        p.botIndex = seed % 7;
        for (let i = 0; i < 10800 && p.finish === null; i++) {
          updateEnemies(l, [p], DT, i * DT);
          p.input = botInput(p, l, i * DT);
          step(p, l, DT, i * DT);
          updateMischief(l, [p], i * DT);
        }
        if (p.finish !== null) {
          assert.ok(p.x >= l.finish);
          finishers++;
        }
        time += p.finish ?? 180;
        deaths += p.deaths;
      }
    assert.ok(finishers >= 450, `${difficulty}: ${finishers}/500 gare completate con nemici attivi`);
    totals[difficulty] = { time, deaths, finishers };
  }
  assert.ok(totals.easy.time > totals.normal.time);
  assert.ok(totals.normal.time > totals.hard.time);
  assert.ok(totals.easy.deaths > totals.normal.deaths);
  assert.ok(totals.normal.deaths > totals.hard.deaths);
  assert.ok(totals.hard.deaths > 0, 'anche gli esperti possono sbagliare');
});
const enemyArena = (type) => ({
  round: 3,
  platforms: [{ x: 0, y: 440, w: 900 }],
  pads: [],
  finish: 890,
  hazards: [
    { id: 1, type, x: 400, y: 381, w: 43, h: 59, minX: 100, maxX: 800, range: 30, speed: 1, phase: 0 },
  ],
});
test('la Belva avvista, insegue, prepara il colpo, attacca e recupera', () => {
  const l = enemyArena('beast'),
    p = player('a', 'A', 0);
  p.x = 180;
  p.y = 406;
  updateEnemies(l, [p], DT, 0);
  const a = l.actors[0];
  assert.equal(a.mode, 'chase');
  assert.ok(a.vx < -150);
  assert.equal(a.facing, -1);
  p.x = a.x - 50;
  updateEnemies(l, [p], DT, 0.1);
  assert.equal(a.mode, 'windup');
  updateEnemies(l, [p], DT, 0.3);
  assert.equal(a.mode, 'windup');
  updateEnemies(l, [p], DT, 0.6);
  assert.equal(a.mode, 'attack');
  assert.ok(hitsHazard({ x: a.x - 20, y: a.y + 20, w: 10, h: 10 }, l.hazards[0], 0.6, 3, l));
  updateEnemies(l, [p], DT, 0.9);
  assert.equal(a.mode, 'recover');
  p.spectator = true;
  updateEnemies(l, [p], DT, 2);
  assert.equal(a.mode, 'patrol');
  assert.ok(Math.abs(a.vx) <= 32);
  for (let i = 0; i < 1000; i++) updateEnemies(l, [], DT, 3 + i * DT);
  assert.ok(a.x >= 100 && a.x + 43 <= 800, 'la Belva resta sulla piattaforma');
});
test('il Teschioragno carica, spara verso il bersaglio e limita vita e numero dei proiettili', () => {
  const l = enemyArena('skull'),
    p = player('a', 'A', 0);
  p.x = 200;
  p.y = 406;
  updateEnemies(l, [p], DT, 0);
  assert.equal(l.actors[0].mode, 'windup');
  assert.equal(l.fireballs.length, 0);
  updateEnemies(l, [p], DT, 0.5);
  assert.equal(l.fireballs.length, 0);
  updateEnemies(l, [p], DT, 0.81);
  assert.equal(l.fireballs.length, 1);
  const b = l.fireballs[0];
  assert.ok(b.vx < 0);
  const q = fireballPose(b, 1);
  p.x = q.x - 12;
  p.y = q.y - 17;
  step(p, l, DT, 1);
  assert.equal(p.deathType, 'fireball');
  assert.equal(p.deaths, 1);
  updateEnemies(l, [], DT, 4);
  assert.equal(l.fireballs.length, 0);
  for (const flag of ['spectator', 'eliminated']) {
    const world = enemyArena('skull');
    p.dead = 0;
    p[flag] = true;
    updateEnemies(world, [p], DT, 0);
    assert.equal(world.actors[0].mode, 'patrol');
    p[flag] = false;
  }
});
test('laser verticali con intervalli attraversabili, preavviso e collisione lungo il fascio', () => {
  const h = generate(22, 5).hazards.find((h) => h.type === 'vertical');
  assert.ok(h.h >= 150 && h.w < 10);
  let warned = false,
    off = false;
  for (let t = 0; t < 8; t += 0.02) {
    const p = { x: h.x - 2, y: h.y + 15, w: 24, h: 34 };
    assert.equal(hitsHazard(p, h, t, 5), active(h, t, 5));
    off ||= !active(h, t, 5) && !active(h, t + 0.6, 5);
    warned ||= warning(h, t, 5);
  }
  assert.ok(off && warned);
});
test('laser rotanti: collisione sul fascio, spazio libero agli angoli e croce finale', () => {
  const h = { type: 'rotor', x: 100, y: 100, w: 0, h: 0, radius: 60, speed: 1, phase: 0, arms: 1 };
  const p = { x: 145, y: 94, w: 10, h: 10 };
  assert.ok(hitsHazard(p, h, 0, 1));
  assert.ok(!hitsHazard(p, h, Math.PI / 2, 1));
  assert.ok(!hitsHazard({ x: 140, y: 140, w: 10, h: 10 }, h, 0, 1));
  assert.ok(hitsHazard(p, { ...h, arms: 2 }, Math.PI / 2, 5));
});
test('motosega e mostri pattugliano entro i limiti, collisioni e respawn condivisi', () => {
  for (const type of ['saw', 'skull', 'beast', 'rotor']) {
    const h = generate(7, 5).hazards.find((h) => h.type === type),
      b = hazardBounds(h);
    for (let t = 0; t < 12; t += 0.1) {
      const q = hazardPose(h, t);
      assert.ok(q.x >= b.x && q.x <= b.x + b.w);
    }
    assert.notDeepEqual(hazardPose(h, 0), hazardPose(h, 1));
    const q = hazardPose(h, 0),
      p = player('a', 'A', 0);
    p.x = q.x;
    p.y = q.y;
    const level = { round: 5, platforms: [], pads: [], hazards: [h], finish: 20000 };
    step(p, level, DT, 0);
    assert.equal(p.deathType, type);
    assert.equal(p.deaths, 1);
    for (let i = 0; i < 52; i++) step(p, level, DT, 0);
    assert.equal(p.x, 70);
  }
  const saw = { type: 'saw', x: 100, y: 100, radius: 24, range: 40, phase: 0, speed: 1 };
  assert.ok(
    !hitsHazard({ x: 120, y: 120, w: 5, h: 5 }, saw, 0, 1),
    'gli angoli esterni al disco sono sicuri',
  );
});
test('difficoltà crescente: più fasci e rotazione più rapida, finale con laser incrociati', () => {
  let previous = 0;
  for (let r = 1; r <= 5; r++) {
    const level = generate(9, r),
      rotors = level.hazards.filter((h) => h.type === 'rotor');
    const beams =
      level.hazards.filter((h) => h.type === 'laser').length + rotors.reduce((n, h) => n + h.arms, 0);
    assert.ok(beams >= previous);
    previous = beams;
    assert.equal(rotors[0].arms, r === 5 ? 2 : 1);
    if (r > 1) assert.ok(rotors[0].speed > generate(9, r - 1).hazards.find((h) => h.type === 'rotor').speed);
  }
});
test('tutte le trappole causano morte e respawn iniziale', () => {
  for (const type of ['laser', 'lava', 'acid', 'spikes', 'electric']) {
    const p = player('a', 'A', 0);
    p.x = 500;
    p.y = 400;
    const h = { x: 480, y: 380, w: 100, h: 100, type, phase: 1 };
    const l = { round: 1, platforms: [], pads: [], hazards: [h], finish: 1000 };
    assert.ok(active(h, 0, 1));
    step(p, l, DT, 0);
    assert.equal(p.deaths, 1);
    assert.equal(p.deathType, type);
    for (let i = 0; i < 52; i++) step(p, l, DT, 0);
    assert.equal(p.x, 70);
    assert.equal(p.deaths, 1);
  }
});
const flat = () => ({
  round: 1,
  platforms: [{ x: 0, y: 440, w: 3000 }],
  pads: [],
  hazards: [],
  finish: 2900,
});
test('salto anticipato e tolleranza al bordo', () => {
  const p = player('a', 'A', 0),
    l = flat();
  p.y = 403;
  p.vy = 100;
  p.input.jump = true;
  for (let i = 0; i < 4; i++) step(p, l, DT, 0);
  assert.ok(p.vy < 0, 'il salto premuto prima di atterrare deve partire');
  p.y = 406;
  p.vy = 0;
  p.ground = false;
  p.coyote = 0.07;
  p.jumpHeld = false;
  step(p, l, DT, 0);
  assert.ok(p.vy < 0);
});
test('scatto con cooldown e collisioni attive', () => {
  const p = player('a', 'A', 0),
    l = flat();
  p.input = { right: true, dash: true };
  step(p, l, DT, 0);
  assert.equal(p.vx, 530);
  assert.ok(p.dashCooldown > 2);
  for (let i = 0; i < 20; i++) step(p, l, DT, 0);
  assert.equal(p.vx, 290);
  const cooldown = p.dashCooldown;
  p.input.dash = false;
  step(p, l, DT, 0);
  p.input.dash = true;
  step(p, l, DT, 0);
  assert.ok(p.dashCooldown < cooldown);
  l.hazards = [{ type: 'spikes', x: p.x + 2, y: p.y, w: 40, h: 50 }];
  step(p, l, DT, 0);
  assert.equal(p.deaths, 1);
});
test('preavviso prima di laser e fulmini', () => {
  for (const type of ['laser', 'electric']) {
    const h = { type, phase: 0 };
    let warned = false;
    for (let t = 0; t < 10; t += 0.05)
      if (warning(h, t, 5)) {
        assert.equal(active(h, t, 5), false);
        assert.equal(active(h, t + 0.35, 5), true);
        warned = true;
      }
    assert.ok(warned);
  }
});
test('180 secondi: nessun arrivo tardivo, spettatori esclusi dalla gara', () => {
  const a = player('a', 'A', 0),
    b = player('b', 'B', 1),
    s = player('s', 'S', 2);
  a.finish = 20;
  b.x = 2899;
  b.y = 406;
  b.input.right = true;
  s.spectator = true;
  const r = { phase: 'race', round: 1, started: 0, players: [a, b, s], level: flat() };
  advance(r, 180001);
  assert.equal(r.phase, 'results');
  assert.ok(b.eliminated);
  assert.equal(b.finish, null);
  assert.ok(!s.eliminated);
  assert.equal(r.ended, 180);
  assert.ok(r.nextAt > 180001);
});
test('cinque round, eliminazione persistente e primo arrivato in finale', () => {
  const a = player('a', 'A', 0),
    b = player('b', 'B', 1);
  b.eliminated = true;
  for (let round = 1; round <= 5; round++) {
    a.finish = 40;
    const r = { phase: 'race', round, started: 0, players: [a, b], level: flat() };
    advance(r, 41000);
    assert.equal(r.phase, round === 5 ? 'over' : 'results');
    assert.ok(b.eliminated);
    if (round === 5) assert.equal(r.winner, 'a');
  }
});
test('predizione e riconciliazione con 120 ms di comandi non confermati', () => {
  const l = flat(),
    authoritative = player('a', 'A', 0);
  authoritative.y = 406;
  authoritative.ground = true;
  const expected = structuredClone(authoritative),
    commands = [];
  for (let i = 1; i <= 12; i++) {
    const input = { right: true, jump: i === 3, dash: i === 6 };
    commands.push({ seq: i, input });
    expected.input = input;
    step(expected, l, DT, i * DT);
    if (i <= 5) {
      authoritative.input = input;
      step(authoritative, l, DT, i * DT);
      authoritative.ack = i;
    }
  }
  const result = reconcile(authoritative, commands, l, 5 * DT);
  assert.equal(result.pending.length, 7);
  assert.equal(result.player.x, expected.x);
  assert.equal(result.player.y, expected.y);
});
test('interpolazione fluida senza attraversare un respawn', () => {
  const a = { x: 100, y: 100, deaths: 0, dead: 0 },
    b = { ...a, x: 115, y: 106 };
  assert.equal(interpolate(a, b, 1 / 3).x, 105);
  assert.equal(interpolate(a, { ...b, x: 70, deaths: 1 }, 0.2).x, 70);
});
