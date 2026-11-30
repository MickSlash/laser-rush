import { tickShove, resolveShoves, botShove } from './shove.mjs';
import { addMischief, platformSolid, sabotageSource, updateMischief, walkPlatform } from './mischief.mjs';
import { finalePhysics, laserClock } from './finale.mjs';
import { resetRoundStats, creditDeath, roundRecap } from './round-stats.mjs';
import {
  CREATURES,
  ROUND_CREATURES,
  isCreature,
  tickCreature,
  creatureHitbox,
  projectileLife,
  projectilePose,
} from './bestiary.mjs';
export const ROUND_SECONDS = 180;
export const DT = 1 / 60;
export const COLORS = [
  '#bafa47',
  '#ad95ff',
  '#ff966c',
  '#75d9ff',
  '#ff80b4',
  '#ffe076',
  '#70e0b2',
  '#e3edff',
];
export const THEMES = [
  {
    name: 'La foresta elettrica',
    tag: 'FORESTA',
    sky: '#263e35',
    mist: '#536246',
    trees: ['#324c3b', '#2a4232', '#213728'],
    grass: '#8ba85e',
  },
  {
    name: 'La palude acida',
    tag: 'PALUDE',
    sky: '#253d3e',
    mist: '#44766c',
    trees: ['#335851', '#284c45', '#193b36'],
    grass: '#6ecfa0',
  },
  {
    name: 'La valle dei fulmini',
    tag: 'TEMPESTA',
    sky: '#302d4b',
    mist: '#626080',
    trees: ['#47405f', '#35324f', '#25253d'],
    grass: '#b3a3e9',
  },
  {
    name: 'Il canyon incandescente',
    tag: 'CANYON',
    sky: '#4d2c29',
    mist: '#886044',
    trees: ['#664839', '#50352d', '#382a26'],
    grass: '#e8ae75',
  },
  {
    name: 'Il prisma incandescente',
    tag: 'PRISMA / FINALE',
    sky: '#692b20',
    mist: '#efa058',
    trees: ['#a94c30', '#753123', '#402021'],
    grass: '#f2dbca',
  },
];
export function random(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function generate(seed, round) {
  const r = random(seed + round * 7919),
    platforms = [{ x: 0, y: 440, w: 420 }],
    hazards = [],
    pads = [];
  let end = 420,
    y = 440;
  // Landing zones separate obstacle jumps from gap jumps, including spring landings.
  for (let i = 0; i < 8 + round * 2 + (round === 5 ? 0 : 1); i++) {
    const gap = 65 + r() * (25 + round * 9),
      w = 450 + r() * 65;
    y = Math.max(340, Math.min(460, y + (r() - 0.5) * 75));
    const p = { x: end + gap, y, w };
    platforms.push(p);
    hazards.push({ type: (i + round) % 3 === 0 ? 'acid' : 'lava', x: end, y: 530, w: gap, h: 100 });
    const group = ROUND_CREATURES[round - 1];
    const type =
      i >= (round === 5 ? 14 : 8 + round * 2)
        ? ['flameJet', 'toothedRamp', 'emerald', 'fallingFang'][
            (i - (round === 5 ? 14 : 8 + round * 2) + round - 1) % 4
          ]
        : i >= 7 && i < 7 + group.length
          ? group[(i - 7 + (((seed % group.length) + group.length) % group.length)) % group.length]
          : ['laser', 'saw', 'skull', 'rotor', 'beast', 'electric', 'spikes'][
              (i >= 7 + group.length ? i - group.length : i) % 7
            ];
    const h = {
      id: i,
      type,
      x: p.x + 215,
      y: y - 33,
      w: 70,
      h: 6,
      phase: r() * 6,
      minX: p.x + 165,
      maxX: p.x + w - 80,
    };
    if (type === 'spikes') Object.assign(h, { y: y - 24, w: 40, h: 24 });
    if (type === 'electric') Object.assign(h, { y: y - 52, w: 28, h: 52 });
    if (type === 'rotor')
      Object.assign(h, {
        x: p.x + 255,
        y: y - 30,
        w: 0,
        h: 0,
        radius: 49 + round * 2,
        speed: 0.65 + round * 0.16,
        arms: round === 5 ? 2 : 1,
      });
    if (type === 'saw')
      Object.assign(h, {
        x: p.x + 245,
        y: y - 24,
        w: 0,
        h: 0,
        radius: 24,
        range: 48,
        speed: 1.3 + round * 0.2,
      });
    if (type === 'skull' || type === 'beast')
      Object.assign(h, {
        x: p.x + 215,
        y: y - 59,
        w: 43,
        h: 59,
        range: 24 + round * 2,
        speed: 0.8 + round * 0.12,
      });
    if (isCreature(type)) Object.assign(h, { y: y - 46, w: 40, h: 46, range: 0 });
    if (type === 'flameJet') Object.assign(h, { y: y - 68, w: 35, h: 68 });
    if (type === 'emerald') Object.assign(h, { y: y - 52, w: 25, h: 44, range: 20 });
    if (type === 'fallingFang') Object.assign(h, { y: y - 145, w: 64, h: 60 });
    if (type === 'toothedRamp') Object.assign(h, { y: y - 36, w: 60, h: 36 });
    hazards.push(h);
    // Paired beams form one jumpable obstacle, with ample landing space afterwards.
    if (type === 'laser' && round >= 2)
      hazards.push({ type: 'laser', x: h.x + 40, y: y - 57, w: 64, h: 6, phase: h.phase + 0.65 });
    if (type === 'laser' && round === 5)
      hazards.push({ type: 'laser', x: h.x + 70, y: y - 20, w: 50, h: 6, phase: h.phase + 1.2 });
    if (type === 'electric')
      hazards.push({
        type: 'vertical',
        x: p.x + 285,
        y: y - 150,
        w: 7,
        h: 150,
        phase: h.phase,
        period: 3.8 - round * 0.15,
      });
    if (i % 4 === 2) pads.push({ x: p.x + 140, y: y - 8, w: 40, h: 8 });
    end = p.x + w;
  }
  platforms.push({ x: end + 75, y, w: 420 });
  hazards.push({ type: 'lava', x: end, y: 530, w: 75, h: 100 });
  return addMischief({
    platforms,
    hazards,
    pads,
    finish: end + 380,
    width: end + 570,
    round,
    seed,
    biome: round === 5 ? 'amber-prism' : 'forest',
  });
}
export function player(id, name, index) {
  const p = {
    id,
    name,
    color: COLORS[index % 8],
    w: 24,
    h: 34,
    deaths: 0,
    deathType: '',
    eliminated: false,
    score: 0,
    bot: false,
    spectator: false,
    ready: false,
    ack: 0,
  };
  reset(p);
  return p;
}
export function reset(p, freshRound = false) {
  resetRoundStats(p, freshRound);
  Object.assign(p, {
    shoveCooldown: freshRound ? 0 : p.shoveCooldown || 0,
    shoveTime: 0,
    shoveHeld: false,
    shoveResolved: true,
    shoveFacing: 1,
    charging: false,
    chargeTime: 0,
    chargeHeld: false,
    shovePower: 0,
    knockX: 0,
    knockLock: 0,
    pushShield: 1.2,
    hitFlash: 0,
  });
  Object.assign(p, {
    x: 70,
    y: 390,
    vx: 0,
    vy: 0,
    ground: false,
    coyote: 0,
    jumpBuffer: 0,
    jumpHeld: false,
    dashHeld: false,
    dashTime: 0,
    dashCooldown: 0,
    facing: 1,
    dead: 0,
    finish: null,
    input: {},
  });
}
export function active(h, t, round) {
  if (h.type === 'laser' || h.type === 'vertical') t = laserClock(round, t);
  if (h.type === 'flameJet') return (((t + h.phase) % 3.6) + 3.6) % 3.6 < 1.3;
  if (h.type === 'vertical') return (((t + h.phase) % h.period) + h.period) % h.period < h.period * 0.48;
  return h.type === 'laser'
    ? Math.sin(t * (1.7 + round * 0.15) + h.phase) > 0.05
    : h.type === 'electric'
      ? Math.sin(t * 2 + h.phase) > -0.25
      : true;
}
export function warning(h, t, round) {
  return !active(h, t, round) && active(h, t + 0.35, round);
}
function overlaps(a, b) {
  return a.x + a.w > b.x && a.x < b.x + b.w && a.y + a.h > b.y && a.y < b.y + b.h;
}
// Geometry is shared by server, prediction and drawing; moving hazards never trust client positions.
export function hazardPose(h, t, level) {
  const actor = level?.actors?.find((a) => a.id === h.id && a.type === h.type);
  if (actor) {
    const lead = Math.max(0, Math.min(0.1, t - (level.actorTime || 0)));
    return { ...actor, x: actor.x + actor.vx * lead, stride: t * (actor.mode === 'chase' ? 15 : 5) };
  }
  const phase = (h.type === 'rotor' ? laserClock(level?.round, t) : t) * (h.speed || 1) + (h.phase || 0);
  if (h.type === 'emerald')
    return { ...h, x: h.x + Math.sin(phase) * 20, y: h.y + Math.sin(phase * 1.4) * 9 };
  if (h.type === 'fallingFang') {
    const cycle = (((t + h.phase) % 4.2) + 4.2) % 4.2;
    const drop =
      cycle < 2.25
        ? 0
        : cycle < 2.55
          ? (cycle - 2.25) / 0.3
          : cycle < 3.05
            ? 1
            : cycle < 3.85
              ? 1 - (cycle - 3.05) / 0.8
              : 0;
    return { ...h, y: h.y + 85 * drop };
  }
  if (h.type === 'rotor') return { x: h.x, y: h.y, angle: phase };
  if (h.type === 'saw') return { x: h.x + Math.sin(phase) * h.range, y: h.y, angle: t * 9 };
  if (h.type === 'skull' || h.type === 'beast')
    return {
      x: h.x + Math.sin(phase) * h.range,
      y: h.y - (h.type === 'skull' ? (1 + Math.sin(phase * 2)) * 3 : 0),
      facing: Math.cos(phase) >= 0 ? 1 : -1,
      stride: phase * 6,
    };
  return h;
}
export function hazardBounds(h, level) {
  if (h.type === 'fallingFang') return { ...h, h: h.h + 85 };
  if (h.type === 'emerald') return { x: h.x - 20, y: h.y - 9, w: h.w + 40, h: h.h + 18 };
  const actor = level?.actors?.find((a) => a.id === h.id && a.type === h.type);
  if (actor) return { x: actor.x, y: actor.y, w: h.w, h: h.h };
  const extent = h.type === 'rotor' ? h.radius : h.type === 'saw' ? h.radius + h.range : h.range || 0;
  return { x: h.x - extent, y: h.y - (h.radius || 0), w: h.w + extent * 2, h: h.h + (h.radius || 0) * 2 };
}
function segmentBox(ax, ay, bx, by, box) {
  let lo = 0,
    hi = 1;
  for (const [a, d, min, max] of [
    [ax, bx - ax, box.x - 3, box.x + box.w + 3],
    [ay, by - ay, box.y - 3, box.y + box.h + 3],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (a < min || a > max) return false;
    } else {
      const s = (min - a) / d,
        e = (max - a) / d;
      lo = Math.max(lo, Math.min(s, e));
      hi = Math.min(hi, Math.max(s, e));
      if (lo > hi) return false;
    }
  }
  return true;
}
export function hitsHazard(p, h, t, round, level) {
  if (!active(h, t, round)) return false;
  const q = hazardPose(h, t, level);
  if (h.type === 'rotor') {
    for (let arm = 0; arm < h.arms; arm++) {
      const a = q.angle + (arm * Math.PI) / 2,
        dx = Math.cos(a) * h.radius,
        dy = Math.sin(a) * h.radius;
      if (segmentBox(q.x - dx, q.y - dy, q.x + dx, q.y + dy, p)) return true;
    }
    return false;
  }
  if (h.type === 'saw') {
    const dx = q.x - Math.max(p.x, Math.min(q.x, p.x + p.w)),
      dy = q.y - Math.max(p.y, Math.min(q.y, p.y + p.h));
    return dx * dx + dy * dy < h.radius ** 2;
  }
  if (h.type === 'toothedRamp') {
    const right = Math.min(h.x + h.w, p.x + p.w);
    return overlaps(p, h) && p.y + p.h > h.y + h.h * (1 - (right - h.x) / h.w);
  }
  if (h.type === 'emerald') return overlaps(p, { x: q.x + 5, y: q.y + 5, w: h.w - 10, h: h.h - 10 });
  if (isCreature(h.type)) return overlaps(p, creatureHitbox(h, q));
  if (h.type === 'beast' && q.mode === 'attack')
    return overlaps(p, { x: q.x + (q.facing < 0 ? -27 : 0), y: q.y + 10, w: h.w + 27, h: h.h - 10 });
  return overlaps(p, { ...h, x: q.x, y: q.y });
}
export const fireballPose = projectilePose;
export function updateEnemies(level, players, dt, time) {
  level.actors ??= level.hazards
    .filter((h) => h.type === 'beast' || h.type === 'skull' || isCreature(h.type))
    .map((h) => ({
      id: h.id,
      type: h.type,
      x: h.x,
      y: h.y,
      vx: 0,
      facing: -1,
      mode: 'patrol',
      until: 0,
      cooldown: 0,
    }));
  level.fireballs ??= [];
  level.fireballs = level.fireballs.filter((b) => time - b.born < projectileLife(b));
  level.actorTime = time;
  const alive = players.filter((p) => !p.spectator && !p.eliminated && !p.dead && p.finish === null);
  for (const a of level.actors) {
    const h = level.hazards.find((h) => h.id === a.id && h.type === a.type);
    // Enemies see runners on their platform and ignore spectators, corpses and finishers.
    const targets = alive.filter(
      (p) => p.x + p.w > h.minX - 45 && p.x < h.maxX + 45 && Math.abs(p.y + p.h - (h.y + h.h)) < 145,
    );
    const target = targets.sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
    if (isCreature(a.type)) {
      tickCreature(level, a, h, target, dt, time);
      continue;
    }
    a.vx = 0;
    if (a.mode === 'windup' && time >= a.until) {
      if (a.type === 'beast') {
        a.mode = 'attack';
        a.until = time + 0.24;
      } else {
        const dx = a.aimX - (a.x + h.w / 2),
          dy = a.aimY - (a.y + 27),
          length = Math.hypot(dx, dy) || 1,
          speed = (145 + level.round * 12) * 1.2;
        if (level.fireballs.length < 24)
          level.fireballs.push({
            id: a.id + ':' + time.toFixed(3),
            x: a.x + h.w / 2,
            y: a.y + 27,
            vx: (dx / length) * speed,
            vy: (dy / length) * speed,
            born: time,
            radius: 9,
          });
        a.mode = 'recover';
        a.until = time + 0.6;
        a.cooldown = time + 1.55 - level.round * 0.12;
      }
    }
    if (a.mode === 'attack' && time >= a.until) {
      a.mode = 'recover';
      a.until = time + 0.65;
      a.cooldown = time + 1.1;
    }
    if (a.mode === 'recover' && time >= a.until) a.mode = 'patrol';
    if (a.mode === 'attack') a.vx = a.facing * 215;
    else if (!['windup', 'recover'].includes(a.mode)) {
      if (target) {
        a.facing = target.x + target.w / 2 < a.x + h.w / 2 ? -1 : 1;
        const distance = Math.abs(target.x - a.x);
        if (time >= a.cooldown && (a.type === 'skull' || distance < 88)) {
          a.mode = 'windup';
          a.until = time + (a.type === 'skull' ? 0.8 : 0.45);
          a.aimX = target.x + target.w / 2;
          a.aimY = target.y + target.h / 2;
        } else if (a.type === 'beast') {
          a.mode = 'chase';
          a.vx = a.facing * (155 + level.round * 14);
        } else a.mode = 'patrol';
      } else {
        a.mode = 'patrol';
        a.vx = a.facing * 32;
      }
    }
    a.x = Math.max(h.minX, Math.min(h.maxX - h.w, a.x + a.vx * dt));
    if (!target && (a.x <= h.minX || a.x >= h.maxX - h.w)) a.facing *= -1;
  }
}
export function step(p, level, dt, time) {
  if (p.eliminated || p.spectator || p.finish !== null) return;
  tickShove(p, dt);
  if (p.dead > 0) {
    p.dead -= dt;
    if (p.dead <= 0) reset(p);
    return;
  }
  p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  const jump = !!p.input.jump,
    dash = !!p.input.dash;
  if (jump && !p.jumpHeld) p.jumpBuffer = 0.12;
  if (p.jumpBuffer > 0 && p.coyote > 0) {
    p.vy = -590;
    p.coyote = 0;
    p.ground = false;
    p.jumpBuffer = 0;
  }
  p.jumpHeld = jump;
  const direction = p.knockLock > 0 ? 0 : (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
  if (direction) p.facing = direction;
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.dashTime = Math.max(0, p.dashTime - dt);
  if (dash && !p.dashHeld && p.dashCooldown <= 0 && p.knockLock <= 0 && !p.charging) {
    p.dashTime = 0.16;
    p.dashCooldown = 2.2;
  }
  if (p.charging) p.dashTime = 0;
  const weather = finalePhysics(level.round, time);
  p.dashHeld = dash;
  p.vx =
    (p.dashTime > 0 ? p.facing * 530 : direction * 290 * (p.charging ? 0.55 : 1)) + p.knockX + weather.wind;
  const oldBottom = p.y + p.h;
  p.x = Math.max(0, p.x + p.vx * dt);
  p.vy = Math.min(850, p.vy + 1550 * weather.gravity * dt);
  p.y += p.vy * dt;
  p.ground = false;
  for (const b of level.platforms) {
    if (!platformSolid(b, level, time)) {
      if (p.x + p.w > b.x && p.x < b.x + b.w && oldBottom <= b.y + 2 && p.y + p.h >= b.y && p.vy >= 0) {
        p.fallBlame = level.mischief?.crumbles.find((c) => c.id === b.crumbleId)?.by;
        p.fallBlameUntil = time + 2;
      }
      continue;
    }
    if (p.x + p.w > b.x && p.x < b.x + b.w && oldBottom <= b.y + 2 && p.y + p.h >= b.y && p.vy >= 0) {
      p.y = b.y - p.h;
      p.vy = 0;
      p.ground = true;
    }
  }
  if (p.ground) {
    p.fallBlame = null;
    p.fallBlameUntil = 0;
  }
  for (const pad of level.pads)
    if (p.ground && overlaps(p, { ...pad, y: pad.y - 1, h: 12 })) {
      p.vy = -760 * weather.gravity;
      p.ground = false;
      p.coyote = 0;
    }
  const sabotage = sabotageSource(p, level, time);
  let death = sabotage ? 'sabotage' : null;
  for (const h of level.hazards)
    if (hitsHazard(p, h, time, level.round, level)) {
      death = h.type;
      break;
    }
  for (const b of level.fireballs || []) {
    const q = fireballPose(b, time),
      dx = q.x - Math.max(p.x, Math.min(q.x, p.x + p.w)),
      dy = q.y - Math.max(p.y, Math.min(q.y, p.y + p.h));
    if (time >= b.born && time - b.born < projectileLife(b) && dx * dx + dy * dy < b.radius ** 2) {
      death = b.kind || 'fireball';
      break;
    }
  }
  if (p.y > 650) death = 'fall';
  if (death) {
    p.deathCredit =
      p.lastAggressor && time <= p.aggressionUntil
        ? p.lastAggressor
        : sabotage?.by || (p.fallBlame && time <= p.fallBlameUntil ? p.fallBlame : null);
    p.deaths++;
    p.dead = 0.85;
    p.deathType = death;
    p.vx = 0;
    p.dashTime = 0;
    return;
  }
  if (p.x >= level.finish) p.finish = time;
}
const botPlans = new WeakMap(),
  botAttempts = new WeakMap();
// A short jump preview lets bots wait for moving obstacles. Decisions are cached, not run every tick.
function safeJump(p, level, time) {
  const copy = { ...p, input: { right: true, jump: true } };
  const nearby = {
    ...level,
    hazards: level.hazards.filter((h) => {
      const b = hazardBounds(h, level);
      return b.x + b.w > p.x - 20 && b.x < p.x + 300;
    }),
  };
  if (level.actors) {
    nearby.actors = level.actors
      .filter((a) => nearby.hazards.some((h) => h.id === a.id && h.type === a.type))
      .map((a) => ({ ...a }));
    nearby.fireballs = [...(level.fireballs || [])];
  }
  for (let i = 1; i <= 52; i++) {
    if (nearby.actors) updateEnemies(nearby, [copy], DT, time + i * DT);
    step(copy, nearby, DT, time + i * DT);
    copy.input.jump = false;
    if (copy.dead) return false;
  }
  return true;
}
export function botInput(p, level, time) {
  if (p.dead || p.finish !== null || p.eliminated) return {};
  const platform = walkPlatform(level, p, time);
  const result = { right: true, jump: false };
  if (!p.ground || !platform) return result;
  const obstacles = [
    ...level.hazards,
    ...(level.mischief?.switches || [])
      .filter((s) => s.activeAt !== null && time + 0.5 >= s.activeAt && time < s.offAt)
      .map((s) => ({ ...s.beam, type: 'laser' })),
  ];
  const hazard = obstacles.find((h) => {
    const b = hazardBounds(h, level);
    return (
      !['lava', 'acid'].includes(h.type) &&
      !(h.type === 'laser' && h.x + h.w <= p.x + p.w && h.y + h.h < p.y) &&
      (level.actors && (['beast', 'skull'].includes(h.type) || isCreature(h.type)) ? b.x + b.w : h.x + h.w) >
        p.x + 3 &&
      b.x < platform.x + platform.w &&
      b.x >= (platform.sourceX ?? platform.x)
    );
  });
  const edge = platform.x + platform.w - (p.x + p.w);
  const distance = hazard ? hazardBounds(hazard, level).x - (p.x + p.w) : Infinity;
  let threshold = hazard?.type === 'rotor' ? 43 : 60;
  const platformIndex = platform.sourceIndex ?? level.platforms.findIndex((b) => b.x === platform.x);
  // Deterministic reaction errors vary by runner, seed and attempt, then diminish after failures.
  let attempts = botAttempts.get(p);
  if (!attempts || attempts.level !== level) {
    attempts = { level, initialDeaths: p.deaths };
    botAttempts.set(p, attempts);
  }
  const roundDeaths = p.deaths - attempts.initialDeaths;
  const errorBudget =
    p.difficulty === 'easy'
      ? 3
      : p.difficulty === 'hard'
        ? (level.seed + (p.botIndex || 0)) % 5 === 0
          ? 1
          : 0
        : 2;
  const mistake =
    roundDeaths < errorBudget && platformIndex === 1 + (((p.botIndex || 0) + level.seed + roundDeaths) % 3);
  if (mistake) threshold = -25;
  if ((hazard?.type === 'beast' || isCreature(hazard?.type)) && !mistake) threshold = 95;
  if (hazard?.type === 'fallingFang' && distance < 85) {
    const crossing = Math.max(0, (hazard.x + hazard.w - p.x) / (290 + finalePhysics(level.round, time).wind));
    result.right = [0, 0.25, 0.5, 0.75, 1].every(
      (f) => hazardPose(hazard, time + f * crossing, level).y + hazard.h < p.y - 5,
    );
    return result;
  }
  if (hazard?.type === 'vertical') {
    if (distance < 60) {
      result.right = !active(hazard, time, level.round) && !active(hazard, time + 0.45, level.round);
      return result;
    }
  }
  if (distance < threshold) {
    let plan = botPlans.get(p);
    if (!plan || time >= plan.until || plan.hazard !== hazard || plan.deaths !== p.deaths) {
      plan = { until: time + 0.12, hazard, deaths: p.deaths, jump: mistake || safeJump(p, level, time) };
      botPlans.set(p, plan);
    }
    result.jump = plan.jump;
    result.right = plan.jump;
  }
  if (edge < 20) result.jump = true;
  if (
    (level.mischief?.crumbles || []).some(
      (c) =>
        c.fallAt !== null &&
        time >= c.fallAt - 0.35 &&
        time < c.restoreAt &&
        c.x - p.x - p.w < 45 &&
        c.x + c.w > p.x &&
        Math.abs(c.y - p.y - p.h) < 4,
    )
  )
    result.jump = true;
  if (
    !mistake &&
    (level.fireballs || []).some((b) => {
      const q = fireballPose(b, time);
      return Math.abs(q.x - (p.x + 12)) < 110 && Math.abs(q.y - (p.y + 20)) < 30 && (q.x - p.x) * b.vx < 0;
    })
  )
    result.jump = true;
  // Less experienced runners hesitate only on safe ground; movement speed is identical.
  const hesitation = p.difficulty === 'easy' ? 0.8 : p.difficulty === 'normal' ? 0.25 : 0;
  const cycle = (time + (p.botIndex || 0) * 0.61) % 5;
  const fragile = (level.mischief?.crumbles || []).some(
    (c) => c.x < p.x + p.w + 20 && c.x + c.w > p.x && Math.abs(c.y - p.y - p.h) < 4,
  );
  if (cycle < hesitation && edge > 55 && distance > 90 && !fragile) result.right = false;
  return result;
}
export function advance(room, now) {
  if (room.phase !== 'race') return;
  const elapsed = (now - room.started) / 1000;
  if (elapsed < ROUND_SECONDS) updateEnemies(room.level, room.players, DT, elapsed);
  // Check the deadline before movement: arriving on the next tick is too late.
  if (elapsed < ROUND_SECONDS)
    for (const p of room.players) {
      if (p.bot) p.input = { ...botInput(p, room.level, elapsed), shove: botShove(p, room.players, elapsed) };
      const deaths = p.deaths;
      step(p, room.level, DT, elapsed);
      if (p.deaths > deaths) creditDeath(room.players, p);
    }
  if (elapsed < ROUND_SECONDS) {
    resolveShoves(room.players, elapsed);
    updateMischief(room.level, room.players, elapsed);
  }
  const racers = room.players.filter((p) => !p.eliminated && !p.spectator);
  if (
    (room.round === 5 && racers.some((p) => p.finish !== null)) ||
    elapsed >= ROUND_SECONDS ||
    racers.every((p) => p.finish !== null)
  ) {
    const finishers = racers.filter((p) => p.finish !== null).sort((a, b) => a.finish - b.finish);
    finishers.forEach((p, i) => (p.score += Math.max(1, 10 - i * 2)));
    room.recap = roundRecap(room.players, room.round);
    for (const p of racers) if (p.finish === null) p.eliminated = true;
    room.phase = room.round === 5 || !finishers.length ? 'over' : 'results';
    room.winner = room.round === 5 ? finishers[0]?.id : null;
    room.ended = Math.min(elapsed, ROUND_SECONDS);
    room.nextAt = room.phase === 'results' ? now + 9000 : null;
  }
}
