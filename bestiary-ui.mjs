import { CREATURES, CREATURE_KEYS, ROUND_CREATURES } from './bestiary.mjs';
import { updateEnemies, player, DT } from './game.mjs';
import { drawMovingHazard, drawFireballs } from './enemies.mjs';
const dialog = document.querySelector('#bestiary'),
  grid = document.querySelector('#creatureGrid');
let cards = [],
  frame = 0,
  last = 0,
  elapsed = 0,
  accumulator = 0;
function makeCard(type) {
  const d = CREATURES[type],
    article = document.createElement('article');
  article.className = 'creature-card';
  const rounds = ROUND_CREATURES.map((r, i) => (r.includes(type) ? i + 1 : null)).filter(Boolean);
  article.innerHTML =
    `<div class="creature-info"><span>ROUND ${rounds.join(' · ')}</span><h3>${d.name}</h3></div>` +
    `<canvas width="340" height="210" aria-label="Animazione di ${d.name}"></canvas><p>${d.description}</p>` +
    `<span class="creature-state"></span>`;
  grid.append(article);
  const h = {
    id: 1,
    type,
    x: 170,
    y: 125,
    w: 40,
    h: 46,
    minX: 125,
    maxX: 255,
    phase: CREATURE_KEYS.indexOf(type) * 0.43,
  };
  const target = player('demo', 'Bersaglio', 0);
  target.x = 108;
  target.y = 137;
  return {
    ctx: article.querySelector('canvas').getContext('2d'),
    status: article.querySelector('.creature-state'),
    target,
    level: { round: 5, hazards: [h], fireballs: [] },
  };
}
function animate(now) {
  if (!dialog.open) return;
  accumulator += Math.min(0.05, (now - last) / 1000);
  last = now;
  while (accumulator >= DT) {
    elapsed += DT;
    for (const card of cards) updateEnemies(card.level, elapsed % 7 > 1 ? [card.target] : [], DT, elapsed);
    accumulator -= DT;
  }
  for (const { ctx: c, status, level, target } of cards) {
    c.clearRect(0, 0, 340, 210);
    c.fillStyle = '#192a28';
    c.fillRect(0, 0, 340, 210);
    c.strokeStyle = '#557454';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(15, 174);
    c.lineTo(325, 174);
    c.stroke();
    c.save();
    c.translate(-80, -90);
    c.scale(1.5, 1.5);
    c.fillStyle = '#bafa4770';
    c.fillRect(target.x, target.y, target.w, target.h);
    c.fillStyle = '#d9e3cf';
    c.font = '10px sans-serif';
    c.fillText('BERSAGLIO', target.x - 13, 192);
    drawMovingHazard(c, level.hazards[0], elapsed, level);
    drawFireballs(c, level, elapsed);
    c.restore();
    const mode = level.actors[0].mode;
    status.textContent = {
      patrol: 'Pattuglia',
      chase: 'Bersaglio avvistato',
      windup: 'Prepara il colpo',
      attack: 'Attacco!',
      recover: 'Recupera',
    }[mode];
    status.style.color = CREATURES[level.hazards[0].type].color;
  }
  frame = requestAnimationFrame(animate);
}
document.querySelector('#openBestiary').addEventListener('click', () => {
  if (!cards.length) cards = CREATURE_KEYS.map(makeCard);
  for (const card of cards) updateEnemies(card.level, [], 0, elapsed);
  dialog.showModal();
  last = performance.now();
  frame = requestAnimationFrame(animate);
});
document.querySelector('#closeBestiary').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  cancelAnimationFrame(frame);
  document.querySelector('#openBestiary').focus();
});
