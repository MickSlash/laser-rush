export const EVENT_INTERVAL = 30,
  EVENT_WARNING = 3,
  EVENT_DURATION = 8;
const TYPES = ['gravity', 'wind', 'lasers'];
const LABELS = { gravity: 'GRAVITÀ RIDOTTA', wind: 'VENTO LATERALE', lasers: 'LASER ACCELERATI' };
// One shared timeline for server, prediction, bots and rendering. No client timers decide physics.
export function finaleEvent(round, time) {
  if (round !== 5 || time < 0 || time >= 180) return null;
  const slot = Math.floor((time + EVENT_WARNING) / EVENT_INTERVAL);
  if (slot < 1 || slot > 5) return null;
  const starts = slot * EVENT_INTERVAL,
    ends = starts + EVENT_DURATION;
  if (time >= ends) return null;
  const type = TYPES[(slot - 1) % 3],
    active = time >= starts;
  return { slot, type, label: LABELS[type], starts, ends, active, wind: slot % 2 === 0 ? 32 : -32 };
}
export function finalePhysics(round, time) {
  const e = finaleEvent(round, time);
  return {
    gravity: e?.active && e.type === 'gravity' ? 0.8 : 1,
    wind: e?.active && e.type === 'wind' ? e.wind : 0,
  };
}
// Integrating extra speed keeps beam angles continuous when the event starts/ends.
export function laserClock(round, time) {
  if (round !== 5) return time;
  let extra = 0;
  for (let slot = 3; slot <= 5; slot += 3)
    extra += Math.max(0, Math.min(EVENT_DURATION, time - slot * EVENT_INTERVAL)) * 0.7;
  return time + extra;
}
