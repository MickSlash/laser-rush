import { CREATURES, CREATURE_KEYS } from './bestiary.mjs';
const images = {};
export function preloadCreatures(types) {
  for (const k of types) {
    if (CREATURES[k] && !images[k]) {
      const i = new Image();
      i.src = '/assets/' + k + '.png';
      images[k] = i;
    }
  }
}
// Rectangles partition each drawing; pivots belong to its anatomy, not to a generic sprite.
function part(c, img, b, dx = 0, dy = 0, angle = 0, sx = 1, sy = 1, pivot = [0.5, 0.5], crop = [0, 0, 1, 1]) {
  const [x, y, w, h] = b,
    [cx, cy, cw, ch] = crop;
  c.save();
  c.translate(x + w * pivot[0] + dx, y + h * pivot[1] + dy);
  c.rotate(angle);
  c.scale(sx, sy);
  c.drawImage(
    img,
    (cx + x * cw) * img.width,
    (cy + y * ch) * img.height,
    w * cw * img.width,
    h * ch * img.height,
    -w * pivot[0],
    -h * pivot[1],
    w,
    h,
  );
  c.restore();
}
export function drawCreature(c, h, a, t) {
  const d = CREATURES[h.type];
  if (!d) return false;
  preloadCreatures([h.type]);
  const img = images[h.type];
  const move = ['patrol', 'chase'].includes(a.mode),
    charge = a.mode === 'windup',
    strike = a.mode === 'attack';
  const s = Math.sin(t * (a.mode === 'chase' ? 13 : 5) + (h.phase || 0)),
    pulse = (1 + Math.sin(t * 15)) * 0.5;
  const power = charge ? Math.max(0, Math.min(1, 1 - (a.until - t) / d.windup)) : strike ? 1 : 0;
  const facing = a.facing || -1,
    x = a.x + h.w / 2,
    floor = a.y + h.h;
  c.save();
  c.fillStyle = '#0b111850';
  c.beginPath();
  c.ellipse(x, h.y + h.h + 3, 26, 4, 0, 0, Math.PI * 2);
  c.fill();
  if (charge) {
    c.strokeStyle = d.color;
    c.lineWidth = 2;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(x, a.y + h.h * 0.45);
    if (d.reach) c.lineTo(x + facing * (h.w / 2 + d.reach + 30), a.y + h.h * 0.45);
    else
      c.lineTo(
        x + Math.cos(Math.atan2(a.aimY - (a.y + h.h * 0.45), a.aimX - x)) * 95,
        a.y + h.h * 0.45 + Math.sin(Math.atan2(a.aimY - (a.y + h.h * 0.45), a.aimX - x)) * 95,
      );
    c.stroke();
    c.setLineDash([]);
    c.font = 'bold 18px sans-serif';
    c.textAlign = 'center';
    c.fillStyle = d.color;
    c.fillText('!', x, a.y - 30);
    c.beginPath();
    c.arc(x, a.y - 37, 14, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
    c.stroke();
  }
  if (strike && d.reach) {
    c.strokeStyle = d.color;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(x + facing * (h.w / 2 + d.reach * 0.6), a.y + h.h * 0.45, d.reach + 5, 17, 0, -1.2, 1.2);
    c.stroke();
  }
  const w = h.type === 'crown' ? 94 : 82,
    height = h.type === 'crown' ? 65 : 84;
  c.translate(x, floor);
  c.scale((['crown', 'turret'].includes(h.type) ? facing : -facing) * w, height);
  c.translate(-0.5, -1);
  if (!img.complete || !img.naturalWidth) {
    c.fillStyle = d.color;
    c.fillRect(0.25, 0.45, 0.5, 0.55);
    c.restore();
    return true;
  }
  const p = (b, dx = 0, dy = 0, angle = 0, sx = 1, sy = 1, pivot = [0.5, 0.5]) =>
    part(
      c,
      img,
      b,
      dx,
      dy,
      angle,
      sx,
      sy,
      pivot,
      h.type === 'crown' ? [0.025, 0.2, 0.94, 0.59] : [0, 0, 1, 1],
    );
  switch (h.type) {
    case 'crown':
      p([0, 0, 0.46, 1], strike ? -0.1 : 0, 0, s * 0.035, strike ? 1.3 : 1, 1 + s * 0.04, [1, 0.5]);
      p([0.46, 0, 0.54, 1], 0, 0, charge ? -0.08 : 0);
      break;
    case 'ghost':
      p([0.72, 0, 0.28, 1], s * 0.025, 0, s * 0.07, 1, 1, [0, 0.5]);
      p([0, 0, 0.72, 0.6]);
      p([0, 0.6, 0.72, 0.4], s * 0.025, power * 0.045, s * 0.04, 1, 1, [0.6, 0]);
      break;
    case 'shark':
      p([0, 0, 1, 0.36], 0, charge ? -0.02 : 0, strike ? -0.08 : 0, 1, 1, [0.65, 0.9]);
      p([0, 0.36, 1, 0.2], 0, power * 0.035, power * 0.08, 1, 1, [0.75, 0]);
      p([0, 0.56, 1, 0.24], 0, 0, charge ? 0.035 : 0);
      p([0, 0.8, 0.5, 0.2], 0, move ? s * 0.025 : 0, move ? s * 0.1 : 0, 1, 1, [0.7, 0]);
      p([0.5, 0.8, 0.5, 0.2], 0, move ? -s * 0.025 : 0, move ? -s * 0.1 : 0, 1, 1, [0.3, 0]);
      break;
    case 'ember':
      p([0, 0, 1, 0.2], 0, -power * 0.025, s * 0.06, 1, 1 + pulse * 0.12, [0.5, 1]);
      p([0, 0.2, 1, 0.34], s * 0.018, 0, s * 0.055);
      p([0, 0.54, 1, 0.25]);
      p([0, 0.79, 1, 0.21], 0, power * 0.08, 0, 1, 1 + pulse * 0.15, [0.5, 0]);
      break;
    case 'battery':
      p([0, 0, 0.34, 0.62], 0, 0, s * 0.18, 1 - 0.15 * pulse, 1, [1, 0.55]);
      p([0.66, 0, 0.34, 0.62], 0, 0, -s * 0.18, 1 - 0.15 * pulse, 1, [0, 0.55]);
      p([0.34, 0, 0.32, 0.62], 0, 0, 0, 1 + power * 0.04, 1);
      p([0, 0.62, 1, 0.38], 0, s * 0.018, -s * 0.025);
      break;
    case 'cannon':
      p([0.35, 0, 0.65, 1]);
      p([0, 0, 0.35, 1], strike ? -0.36 : power * 0.045, 0, 0, strike ? 1.5 : 1, 1, [1, 0.5]);
      break;
    case 'mech':
      p([0, 0, 0.35, 0.72], strike ? 0.04 : 0, 0, -power * 0.13, 1, 1, [1, 0.4]);
      p([0.7, 0, 0.3, 0.72], 0, s * 0.008, s * 0.03, 1, 1, [0, 0.4]);
      p([0.35, 0, 0.35, 0.72]);
      p([0, 0.72, 0.5, 0.28], 0, move ? s * 0.015 : 0, s * 0.04, 1, 1, [0.8, 0]);
      p([0.5, 0.72, 0.5, 0.28], 0, move ? -s * 0.015 : 0, -s * 0.04, 1, 1, [0.2, 0]);
      break;
    case 'octopus':
      p([0, 0, 1, 0.62], 0, -power * 0.018, 0, 1 + power * 0.035, 1);
      p([0, 0.62, 1, 0.2], 0, 0, 0, 1 + power * 0.08, 1 - power * 0.07);
      for (let i = 0; i < 3; i++)
        p(
          [i / 3, 0.82, 1 / 3, 0.18],
          0,
          Math.sin(t * 8 + i) * 0.025,
          Math.sin(t * 8 + i) * 0.13,
          1,
          1,
          [0.5, 0],
        );
      break;
    case 'fur':
      p([0, 0, 1, 0.44], charge ? s * 0.012 : 0, -power * 0.025, 0, 1, 1 + power * 0.03);
      p([0, 0.44, 1, 0.4], 0, power * 0.035, 0, 1 + power * 0.03, 1);
      p([0, 0.84, 0.5, 0.16], 0, s * 0.04, s * 0.1);
      p([0.5, 0.84, 0.5, 0.16], 0, -s * 0.04, -s * 0.1);
      break;
    case 'stilts':
      p([0, 0, 1, 0.66], 0, Math.abs(s) * -0.018, s * 0.02);
      p(
        [0, 0.66, 0.5, 0.34],
        strike ? -0.12 : 0,
        -Math.max(0, s) * 0.045,
        strike ? 0.25 : s * 0.11,
        1,
        1,
        [0.8, 0],
      );
      p([0.5, 0.66, 0.5, 0.34], 0, -Math.max(0, -s) * 0.045, -s * 0.11, 1, 1, [0.2, 0]);
      break;
    case 'turret':
      p([0, 0.36, 1, 0.64]);
      p([0, 0, 1, 0.36], strike ? -0.045 * (1 + pulse) : 0, 0, charge ? -0.04 : 0, 1, 1, [0.45, 0.9]);
      break;
    case 'fly':
      p([0, 0, 1, 0.2], 0, -pulse * 0.015, s * 0.04);
      p([0, 0.2, 0.38, 0.38], strike ? -0.055 : 0, 0, 0, 1 + power * 0.13, 1, [1, 0.5]);
      p([0.38, 0.2, 0.62, 0.38]);
      for (let i = 0; i < 4; i++)
        p(
          [i / 4, 0.58, 0.25, 0.42],
          Math.sin(t * 7 + i) * 0.02,
          0,
          Math.sin(t * 7 + i) * 0.06,
          1,
          1,
          [0.5, 0],
        );
      break;
    case 'cyclops':
      p([0, 0, 0.3, 0.85], 0, -power * 0.08, strike ? 0.2 : -power * 0.4, 1, 1, [1, 0.5]);
      p([0.3, 0, 0.7, 0.85], 0, strike ? 0.03 : 0);
      p([0, 0.85, 0.5, 0.15], 0, s * 0.014);
      p([0.5, 0.85, 0.5, 0.15], 0, -s * 0.014);
      break;
    case 'pirate':
      p([0, 0, 1, 0.5], 0, charge ? -0.025 : 0, charge ? -0.025 : 0);
      p([0, 0.5, 1, 0.38], strike ? -0.035 : 0, power * 0.04);
      p([0, 0.88, 0.5, 0.12], s * 0.015, 0, s * 0.08);
      p([0.5, 0.88, 0.5, 0.12], -s * 0.015, 0, -s * 0.08);
      break;
    case 'eye':
      p([0, 0, 1, 0.62], 0, 0, s * 0.025, 1 - power * 0.055, 1 - power * 0.055);
      p([0, 0.62, 1, 0.38], 0, 0, -s * 0.06, 1, 1, [0.5, 0]);
      c.strokeStyle = d.color;
      c.lineWidth = 0.018;
      c.globalAlpha = 0.3 + power * 0.6;
      c.beginPath();
      c.arc(0.5, 0.36, 0.12 + power * 0.06, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      break;
    case 'rift':
      p([0, 0, 0.28, 0.29], s * 0.035, -s * 0.025, t * 0.25, 1, 1, [0.5, 0.5]);
      p([0.28, 0, 0.72, 0.29]);
      p([0, 0.29, 0.77, 0.36], 0, 0, -power * 0.018);
      p([0.77, 0.29, 0.23, 0.36], -s * 0.025, s * 0.03, -t * 0.3);
      p([0, 0.65, 0.21, 0.35], s * 0.03, s * 0.03, t * 0.2);
      p([0.21, 0.65, 0.79, 0.35], 0, power * 0.025, power * 0.025);
      break;
  }
  c.restore();
  return true;
}
