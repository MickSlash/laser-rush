import { DT, step } from './game.mjs';

// Rebuild the local simulation from the server's acknowledgement, then replay unacknowledged inputs.
export function reconcile(authoritative, pending, level, time) {
  const p = { ...authoritative, input: {} };
  const rest = pending.filter((c) => c.seq > authoritative.ack);
  for (let i = 0; i < rest.length; i++) {
    p.input = rest[i].input;
    step(p, level, DT, time + (i + 1) * DT);
  }
  return { player: p, pending: rest };
}
export function interpolate(a, b, alpha) {
  if (!a || a.deaths !== b.deaths || !!a.dead !== !!b.dead || Math.abs(a.x - b.x) > 180) return { ...b };
  alpha = Math.max(0, Math.min(1, alpha));
  return { ...b, x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha };
}
