export const SHOVE_COOLDOWN = 7;
export const SHOVE_DURATION = 0.42;
export const SHOVE_REACH = 76;
export const CHARGE_SECONDS = 1;
export const shoveReach = (p) => SHOVE_REACH + 24 * (p.shovePower || 0);
const canFight = (p) => !p.spectator && !p.eliminated && !p.dead && p.finish === null;
function launch(p, power) {
  p.shovePower = Math.max(0, Math.min(1, power));
  p.shoveTime = SHOVE_DURATION;
  p.shoveCooldown = SHOVE_COOLDOWN;
  p.shoveFacing = p.input.right ? 1 : p.input.left ? -1 : p.facing;
  p.shoveResolved = false;
  p.charging = false;
  p.chargeTime = 0;
}
// Called by the shared player simulation, including prediction and command replay.
export function tickShove(p, dt) {
  p.shoveCooldown = Math.max(0, (p.shoveCooldown || 0) - dt);
  p.shoveTime = Math.max(0, (p.shoveTime || 0) - dt);
  p.pushShield = Math.max(0, (p.pushShield || 0) - dt);
  p.hitFlash = Math.max(0, (p.hitFlash || 0) - dt);
  p.knockLock = Math.max(0, (p.knockLock || 0) - dt);
  p.knockX = (p.knockX || 0) * Math.exp(-4.5 * dt);
  if (Math.abs(p.knockX) < 1) p.knockX = 0;
  const charge = !!p.input.charge;
  if (p.input.cancelCharge || !canFight(p) || p.knockLock > 0) {
    p.charging = false;
    p.chargeTime = 0;
  } else {
    if (charge && !p.chargeHeld && p.shoveCooldown <= 0) {
      p.charging = true;
      p.chargeTime = 0;
    }
    if (p.charging) {
      p.chargeTime = Math.min(CHARGE_SECONDS, (p.chargeTime || 0) + (charge ? dt : 0));
      if (!charge || p.chargeTime >= CHARGE_SECONDS) launch(p, p.chargeTime / CHARGE_SECONDS);
    }
  }
  p.chargeHeld = charge;
  const pressed = !!p.input.shove;
  if (
    canFight(p) &&
    pressed &&
    !p.shoveHeld &&
    p.shoveCooldown <= 0 &&
    p.knockLock <= 0 &&
    !p.input.cancelCharge
  )
    launch(p, 0);
  p.shoveHeld = pressed;
}
export function shoveTarget(attacker, players) {
  const facing = attacker.shoveFacing || attacker.facing;
  return players
    .filter((p) => p.id !== attacker.id && canFight(p) && !(p.pushShield > 0))
    .map((p) => ({ p, distance: (p.x + p.w / 2 - attacker.x - attacker.w / 2) * facing }))
    .filter(
      ({ p, distance }) =>
        distance > 0 &&
        distance < shoveReach(attacker) + attacker.w / 2 + p.w / 2 &&
        p.y + p.h > attacker.y + 4 &&
        p.y < attacker.y + attacker.h - 2,
    )
    .sort((a, b) => a.distance - b.distance || a.p.id.localeCompare(b.p.id))[0]?.p;
}
// All attacks are collected before applying impulses: simultaneous hits are order independent.
// Clients predict their own animation only. They cannot choose a victim or an impulse.
export function resolveShoves(players, time = 0) {
  const impacts = [];
  for (const p of players) {
    if (!canFight(p) || p.shoveResolved || !(p.shoveTime > 0 && p.shoveTime <= 0.21)) continue;
    p.shoveResolved = true;
    const victim = shoveTarget(p, players);
    if (victim) impacts.push({ p, victim, distance: Math.abs(p.x - victim.x) });
  }
  const hit = new Set();
  impacts.sort((a, b) => a.distance - b.distance || a.p.id.localeCompare(b.p.id));
  for (const { p, victim } of impacts) {
    if (hit.has(victim.id)) continue;
    hit.add(victim.id);
    victim.knockX = (p.shoveFacing || p.facing) * (620 + 300 * (p.shovePower || 0));
    victim.knockLock = 0.18 + 0.08 * (p.shovePower || 0);
    victim.vy = Math.min(victim.vy, -220 - 70 * (p.shovePower || 0));
    victim.ground = false;
    victim.coyote = 0;
    victim.charging = false;
    victim.chargeTime = 0;
    victim.dashTime = 0;
    victim.pushShield = 0.9;
    victim.hitFlash = 0.3;
    victim.shovedBy = p.id;
    victim.shoveHits = (victim.shoveHits || 0) + 1;
    p.shoveLanded = (p.shoveLanded || 0) + 1;
    p.roundShoves = (p.roundShoves || 0) + 1;
    victim.lastAggressor = p.id;
    victim.aggressionUntil = time + 1.75;
  }
}
export function botShove(p, players, time) {
  if (!canFight(p) || p.shoveCooldown > 0 || p.x < 430) return false;
  // Brief opportunities, offset by personality; bots never spam or target protected respawns.
  const window = p.difficulty === 'hard' ? 0.7 : p.difficulty === 'easy' ? 0.18 : 0.4;
  if ((time + (p.botIndex || 0) * 0.71) % 2.5 > window) return false;
  return !!shoveTarget({ ...p, shoveFacing: p.facing }, players);
}
