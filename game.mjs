export const ROUND_SECONDS = 180;
export const DT = 1 / 60;
export const COLORS = ['#bafa47', '#ad95ff', '#ff966c', '#75d9ff', '#ff80b4', '#ffe076', '#70e0b2', '#e3edff'];
export const THEMES = [
  { name: 'La foresta elettrica', tag: 'FORESTA', sky: '#263e35', mist: '#536246', trees: ['#324c3b', '#2a4232', '#213728'], grass: '#8ba85e' },
  { name: 'La palude acida', tag: 'PALUDE', sky: '#253d3e', mist: '#44766c', trees: ['#335851', '#284c45', '#193b36'], grass: '#6ecfa0' },
  { name: 'La valle dei fulmini', tag: 'TEMPESTA', sky: '#302d4b', mist: '#626080', trees: ['#47405f', '#35324f', '#25253d'], grass: '#b3a3e9' },
  { name: 'Il canyon incandescente', tag: 'CANYON', sky: '#4d2c29', mist: '#886044', trees: ['#664839', '#50352d', '#382a26'], grass: '#e8ae75' },
  { name: 'La finale del caos', tag: 'FINALE', sky: '#362039', mist: '#71526b', trees: ['#513448', '#3d2a3e', '#292030'], grass: '#ef92bd' },
];
export function random(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function generate(seed, round) {
  const r = random(seed + round * 7919), platforms = [{ x: 0, y: 440, w: 420 }], hazards = [], pads = [];
  let end = 420, y = 440;
  // Landing zones separate obstacle jumps from gap jumps, including spring landings.
  for (let i = 0; i < 8 + round * 2; i++) {
    const gap = 65 + r() * (25 + round * 9), w = 450 + r() * 65;
    y = Math.max(340, Math.min(460, y + (r() - .5) * 75));
    const p = { x: end + gap, y, w }; platforms.push(p);
    hazards.push({ type: (i + round) % 3 === 0 ? 'acid' : 'lava', x: end, y: 530, w: gap, h: 100 });
    const type = ['spikes', 'laser', 'electric'][(i + round) % 3];
    hazards.push({ type, x: p.x + 230, y: y - (type === 'laser' ? 33 : type === 'electric' ? 52 : 24), w: type === 'laser' ? 70 : type === 'electric' ? 28 : 40, h: type === 'laser' ? 6 : type === 'electric' ? 52 : 24, phase: r() * 6 });
    if (i % 4 === 2) pads.push({ x: p.x + 140, y: y - 8, w: 40, h: 8 });
    end = p.x + w;
  }
  platforms.push({ x: end + 75, y, w: 420 });
  hazards.push({ type: 'lava', x: end, y: 530, w: 75, h: 100 });
  return { platforms, hazards, pads, finish: end + 380, width: end + 570, round, seed };
}
export function player(id, name, index) {
  const p = { id, name, color: COLORS[index % 8], w: 24, h: 34, deaths: 0, deathType: '', eliminated: false, score: 0, bot: false, spectator: false, ready: false, ack: 0 };
  reset(p); return p;
}
export function reset(p) {
  Object.assign(p, { x: 70, y: 390, vx: 0, vy: 0, ground: false, coyote: 0, jumpBuffer: 0, jumpHeld: false, dashHeld: false, dashTime: 0, dashCooldown: 0, facing: 1, dead: 0, finish: null, input: {} });
}
export function active(h, t, round) {
  return h.type === 'laser' ? Math.sin(t * (1.7 + round * .15) + h.phase) > .05 : h.type === 'electric' ? Math.sin(t * 2 + h.phase) > -.25 : true;
}
export function warning(h, t, round) { return !active(h, t, round) && active(h, t + .35, round); }
function overlaps(a, b) { return a.x + a.w > b.x && a.x < b.x + b.w && a.y + a.h > b.y && a.y < b.y + b.h; }
export function step(p, level, dt, time) {
  if (p.eliminated || p.spectator || p.finish !== null) return;
  if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) reset(p); return; }
  p.coyote = p.ground ? .1 : Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  const jump = !!p.input.jump, dash = !!p.input.dash;
  if (jump && !p.jumpHeld) p.jumpBuffer = .12;
  if (p.jumpBuffer > 0 && p.coyote > 0) { p.vy = -590; p.coyote = 0; p.ground = false; p.jumpBuffer = 0; }
  p.jumpHeld = jump;
  const direction = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
  if (direction) p.facing = direction;
  p.dashCooldown = Math.max(0, p.dashCooldown - dt); p.dashTime = Math.max(0, p.dashTime - dt);
  if (dash && !p.dashHeld && p.dashCooldown <= 0) { p.dashTime = .16; p.dashCooldown = 2.2; }
  p.dashHeld = dash; p.vx = p.dashTime > 0 ? p.facing * 530 : direction * 290;
  const oldBottom = p.y + p.h; p.x = Math.max(0, p.x + p.vx * dt);
  p.vy = Math.min(850, p.vy + 1550 * dt); p.y += p.vy * dt; p.ground = false;
  for (const b of level.platforms) {
    if (p.x + p.w > b.x && p.x < b.x + b.w && oldBottom <= b.y + 2 && p.y + p.h >= b.y && p.vy >= 0) { p.y = b.y - p.h; p.vy = 0; p.ground = true; }
  }
  for (const pad of level.pads) if (p.ground && overlaps(p, { ...pad, y: pad.y - 1, h: 12 })) { p.vy = -760; p.ground = false; p.coyote = 0; }
  let death = null;
  for (const h of level.hazards) if (active(h, time, level.round) && overlaps(p, h)) { death = h.type; break; }
  if (p.y > 650) death = 'fall';
  if (death) { p.deaths++; p.dead = .85; p.deathType = death; p.vx = 0; p.dashTime = 0; return; }
  if (p.x >= level.finish) p.finish = time;
}
// Bots inspect nearby geometry and use the same physics and death rules as humans.
export function botInput(p, level, time) {
  if (p.dead || p.finish !== null || p.eliminated) return {};
  const platform = level.platforms.find(b => p.x + p.w > b.x && p.x < b.x + b.w && Math.abs(p.y + p.h - b.y) < 4);
  const result = { right: true, jump: false };
  if (!p.ground || !platform) return result;
  const hazard = level.hazards.find(h => !['lava', 'acid'].includes(h.type) && h.x >= p.x + p.w - 5 && h.x < platform.x + platform.w);
  const edge = platform.x + platform.w - (p.x + p.w);
  const distance = hazard ? hazard.x - (p.x + p.w) : Infinity;
  let threshold = p.difficulty === 'easy' ? 39 : p.difficulty === 'hard' ? 58 : 49;
  const platformIndex = level.platforms.indexOf(platform);
  // Novices occasionally mistime a jump, then learn from their first death.
  const noviceMistake = p.difficulty === 'easy' && p.deaths < 1;
  const normalMistake = p.difficulty === 'normal' && level.round >= 3 && (p.botIndex || 0) % 2 === 1 && p.deaths < 1;
  if ((noviceMistake || normalMistake) && platformIndex === 2 + (p.botIndex || 0) % 3) threshold = 8;
  if (distance < threshold || edge < 20) result.jump = true;
  // Less experienced runners hesitate only on safe ground; movement speed is identical.
  const hesitation = p.difficulty === 'easy' ? .8 : p.difficulty === 'normal' ? .25 : 0;
  const cycle = (time + (p.botIndex || 0) * .61) % 5;
  if (cycle < hesitation && edge > 55 && distance > 90) result.right = false;
  return result;
}
export function advance(room, now) {
  if (room.phase !== 'race') return;
  const elapsed = (now - room.started) / 1000;
  // Check the deadline before movement: arriving on the next tick is too late.
  if (elapsed < ROUND_SECONDS) for (const p of room.players) {
    if (p.bot) p.input = botInput(p, room.level, elapsed);
    step(p, room.level, DT, elapsed);
  }
  const racers = room.players.filter(p => !p.eliminated && !p.spectator);
  if ((room.round === 5 && racers.some(p => p.finish !== null)) || elapsed >= ROUND_SECONDS || racers.every(p => p.finish !== null)) {
    const finishers = racers.filter(p => p.finish !== null).sort((a, b) => a.finish - b.finish);
    finishers.forEach((p, i) => p.score += Math.max(1, 10 - i * 2));
    for (const p of racers) if (p.finish === null) p.eliminated = true;
    room.phase = room.round === 5 || !finishers.length ? 'over' : 'results';
    room.winner = room.round === 5 ? finishers[0]?.id : null;
    room.ended = Math.min(elapsed, ROUND_SECONDS); room.nextAt = room.phase === 'results' ? now + 9000 : null;
  }
}
