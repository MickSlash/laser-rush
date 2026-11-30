export function resetRoundStats(p, fresh) {
  if (fresh || p.roundShoves === undefined) {
    p.roundShoves = 0;
    p.roundKOs = 0;
  }
  p.lastAggressor = null;
  p.aggressionUntil = 0;
  p.fallBlame = null;
  p.fallBlameUntil = 0;
  p.deathCredit = null;
}
export function creditDeath(players, victim) {
  const attacker = players.find((p) => p.id === victim.deathCredit && p.id !== victim.id && !p.spectator);
  if (attacker) attacker.roundKOs = (attacker.roundKOs || 0) + 1;
  victim.deathCredit = null;
}
export function roundRecap(players, round) {
  const rows = players
    .filter((p) => !p.spectator && !p.eliminated)
    .map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      bot: p.bot,
      shoves: p.roundShoves || 0,
      kos: p.roundKOs || 0,
    }));
  rows.sort(
    (a, b) =>
      b.kos * 3 + b.shoves - (a.kos * 3 + a.shoves) ||
      b.kos - a.kos ||
      b.shoves - a.shoves ||
      a.id.localeCompare(b.id),
  );
  const winner = rows[0];
  return { round, rows, infame: winner && (winner.shoves || winner.kos) ? winner.id : null };
}
