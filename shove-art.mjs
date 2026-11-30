import { SHOVE_DURATION, shoveReach } from './shove.mjs';
// Two long arms and three rounded fingers, traced from IMG_2717.jpg.
// Canvas-native art keeps the hands in the runner's exact color at every frame.
export function drawShove(c, p) {
  if (p.dead) return;
  if (p.charging) {
    c.save();
    c.translate(p.x + p.w / 2, p.y + 16);
    c.strokeStyle = p.color;
    c.fillStyle = p.color;
    c.lineWidth = 3;
    for (const y of [-5, 7]) {
      const x = p.facing * (-8 - (p.chargeTime || 0) * 7);
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(x, y);
      c.stroke();
      c.strokeRect(x - 4, y - 4, 8, 8);
    }
    c.globalAlpha = 0.3;
    c.fillRect(-18, -45, 36, 4);
    c.globalAlpha = 1;
    c.fillRect(-18, -45, 36 * (p.chargeTime || 0), 4);
    c.restore();
    return;
  }
  if (!(p.shoveTime > 0)) return;
  const reach = shoveReach(p);
  const elapsed = SHOVE_DURATION - p.shoveTime;
  const extension =
    elapsed < 0.12
      ? 7 - (4 * elapsed) / 0.12
      : elapsed < 0.21
        ? 3 + (reach - 3) * Math.sin((((elapsed - 0.12) / 0.09) * Math.PI) / 2)
        : reach * Math.max(0, 1 - (elapsed - 0.21) / 0.21);
  c.save();
  c.translate(p.x + p.w / 2, p.y + 10);
  c.scale(p.shoveFacing || p.facing, 1);
  c.strokeStyle = p.color;
  c.fillStyle = p.color;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const y = i * 13,
      tip = extension + 7 - i * 4;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(5, y + 7);
    c.lineTo(tip - 9, y + 7);
    c.stroke();
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(tip - 9, y + 7);
    c.lineTo(tip - 9, y - 5);
    c.bezierCurveTo(tip - 4, y - 7, tip + 10, y - 8, tip + 10, y - 3);
    c.bezierCurveTo(tip + 10, y, tip + 3, y, tip + 3, y);
    c.bezierCurveTo(tip + 13, y + 1, tip + 12, y + 4, tip + 3, y + 4);
    c.bezierCurveTo(tip + 12, y + 5, tip + 11, y + 9, tip - 9, y + 7);
    c.stroke();
    if (elapsed >= 0.12 && elapsed < 0.23) {
      c.globalAlpha = 0.45;
      c.lineWidth = 1.5;
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        c.moveTo(12 + j * 13, y - 4);
        c.lineTo(tip - 18, y - 4);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }
  c.restore();
}
export function drawShoveImpact(c, p) {
  if (!(p.hitFlash > 0) || p.dead) return;
  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h / 2);
  c.strokeStyle = p.color;
  c.globalAlpha = Math.min(1, p.hitFlash * 4);
  c.lineWidth = 2;
  const r = 18 + (1 - p.hitFlash / 0.3) * 16;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.beginPath();
    c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    c.lineTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7));
    c.stroke();
  }
  c.restore();
}
