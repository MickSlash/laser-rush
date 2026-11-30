const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function recapHTML(recap) {
  if (!recap) return '';
  const winner = recap.rows.find((p) => p.id === recap.infame);
  return (
    `<section class="recap"><h3>🏅 Infame del round · ${winner ? esc(winner.name) : 'nessuna medaglia'}</h3>` +
    `<table><thead><tr><th>Runner</th><th>Spinte<br>riuscite</th><th>Eliminazioni<br>provocate</th>` +
    `</tr></thead><tbody>${recap.rows.map((p) => `<tr><td>${esc(p.name)}${p.bot ? ' · BOT' : ''}</td><td>${p.shoves}</td><td>${p.kos}</td></tr>`).join('')}` +
    `</tbody>` +
    `</table><small>Medaglia: 3 punti per KO, 1 per spinta riuscita. I KO contano i respawn causati da spinte o sabotaggi; il tempo scaduto non assegna KO.</small>` +
    `</section>`
  );
}
