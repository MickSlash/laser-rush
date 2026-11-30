export const CRUMBLE_WARNING = 0.9,
  CRUMBLE_DOWN = 3,
  SABOTAGE_WARNING = 0.6,
  SABOTAGE_ACTIVE = 1.4,
  SABOTAGE_COOLDOWN = 10;
const alive = (p) => !p.dead && !p.eliminated && !p.spectator && p.finish === null;
const onTop = (p, b) => p.ground && Math.abs(p.y + p.h - b.y) < 3 && p.x + p.w > b.x && p.x < b.x + b.w;
export function addMischief(level) {
  const crumbles = [],
    switches = [],
    platforms = [];
  level.platforms.forEach((p, i) => {
    p = { ...p, sourceX: p.x, sourceIndex: i };
    if (i > 0 && i < level.platforms.length - 1 && i % 3 === 1) {
      const id = 'crumble-' + i;
      platforms.push(
        { ...p, w: 70 },
        { ...p, x: p.x + 70, w: 60, crumbleId: id },
        { ...p, x: p.x + 130, w: p.w - 130 },
      );
      crumbles.push({ id, x: p.x + 70, y: p.y, w: 60, fallAt: null, restoreAt: null });
    } else platforms.push(p);
    if (i > 0 && i < level.platforms.length - 1 && i % 4 === 2) {
      switches.push({
        id: 'switch-' + i,
        x: p.x + 30,
        y: p.y,
        w: 32,
        beam: { x: p.x + 235, y: p.y - 36, w: 60, h: 6 },
        activeAt: null,
        offAt: null,
        readyAt: 0,
        occupied: false,
      });
    }
  });
  level.platforms = platforms;
  level.mischief = { crumbles, switches };
  return level;
}
export function platformSolid(b, level, time) {
  if (!b.crumbleId) return true;
  const c = level.mischief?.crumbles.find((c) => c.id === b.crumbleId);
  return !c || c.fallAt === null || time < c.fallAt || time >= c.restoreAt;
}
export const sabotageActive = (s, time) => s.activeAt !== null && time >= s.activeAt && time < s.offAt;
export function sabotageSource(p, level, time) {
  return (level.mischief?.switches || []).find((s) => {
    const b = s.beam;
    return (
      sabotageActive(s, time) && p.x + p.w > b.x && p.x < b.x + b.w && p.y + p.h > b.y && p.y < b.y + b.h
    );
  });
}
export function hitsSabotage(p, level, time) {
  return !!sabotageSource(p, level, time);
}
// Only advance() on the server changes shared traps; player prediction and bot previews are read-only.
export function updateMischief(level, players, time) {
  const racers = players.filter(alive).sort((a, b) => a.id.localeCompare(b.id));
  for (const c of level.mischief?.crumbles || []) {
    if (c.restoreAt !== null && time >= c.restoreAt) {
      c.fallAt = null;
      c.restoreAt = null;
      c.by = null;
    }
    const first = racers.find((p) => onTop(p, c));
    if (c.fallAt === null && first) {
      c.fallAt = time + CRUMBLE_WARNING;
      c.restoreAt = c.fallAt + CRUMBLE_DOWN;
      c.by = first.id;
    }
  }
  for (const s of level.mischief?.switches || []) {
    const presser = racers.find((p) => onTop(p, s));
    if (presser && !s.occupied && time >= s.readyAt) {
      s.activeAt = time + SABOTAGE_WARNING;
      s.offAt = s.activeAt + SABOTAGE_ACTIVE;
      s.readyAt = time + SABOTAGE_COOLDOWN;
      s.by = presser.id;
      s.color = presser.color;
    }
    s.occupied = !!presser;
  }
}
export function walkPlatform(level, p, time) {
  const start = level.platforms.findIndex(
    (b) =>
      platformSolid(b, level, time) && p.x + p.w > b.x && p.x < b.x + b.w && Math.abs(p.y + p.h - b.y) < 4,
  );
  if (start < 0) return null;
  const surface = { ...level.platforms[start] };
  for (let i = start + 1; i < level.platforms.length; i++) {
    const b = level.platforms[i];
    if (b.x > surface.x + surface.w + 0.1 || b.y !== surface.y || !platformSolid(b, level, time)) break;
    surface.w = b.x + b.w - surface.x;
  }
  return surface;
}
