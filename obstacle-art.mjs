import { hazardPose, active, warning } from './game.mjs';
const paths = {
  flameJet: 'flame-jet',
  emerald: 'emerald-shard',
  fallingFang: 'hanging-fang',
  toothedRamp: 'toothed-ramp',
};
const images = {};
const crops = {
  flameJet: [354, 52, 594, 1156],
  emerald: [362, 98, 596, 1062],
  fallingFang: [148, 208, 958, 834],
  toothedRamp: [38, 278, 1186, 802],
};
export function drawNewObstacle(c, h, time, level) {
  if (!paths[h.type]) return;
  if (!images[h.type]) {
    const image = new Image();
    image.src = '/assets/' + paths[h.type] + '.png';
    images[h.type] = image;
  }
  const image = images[h.type],
    q = hazardPose(h, time, level);
  c.save();
  if (h.type === 'fallingFang') {
    c.strokeStyle = '#847775';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(h.x + 9, h.y - 12);
    c.lineTo(h.x + 9, q.y);
    c.moveTo(h.x + h.w - 9, h.y - 12);
    c.lineTo(h.x + h.w - 9, q.y);
    c.stroke();
    const phase = (((time + h.phase) % 4.2) + 4.2) % 4.2;
    if (phase >= 1.8 && phase < 2.55) {
      c.fillStyle = '#ffd98c';
      c.font = 'bold 16px sans-serif';
      c.textAlign = 'center';
      c.fillText('!', h.x + h.w / 2, h.y - 20);
      c.globalAlpha = 0.22;
      c.fillRect(h.x, h.y + h.h, h.w, 85);
      c.globalAlpha = 1;
    }
  }
  if (image.complete && image.naturalWidth) {
    const [sx, sy, sw, sh] = crops[h.type];
    if (h.type === 'flameJet' && !active(h, time, level.round)) {
      c.drawImage(image, sx, sy + sh * 0.8, sw, sh * 0.2, h.x, h.y + h.h * 0.8, h.w, h.h * 0.2);
      if (warning(h, time, level.round)) {
        c.fillStyle = '#ffd166';
        c.beginPath();
        c.arc(h.x + h.w / 2, h.y + h.h - 14, 4, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      const stretch = h.type === 'flameJet' ? 1 + Math.sin(time * 19) * 0.035 : 1;
      c.drawImage(image, sx, sy, sw, sh, q.x, q.y + h.h * (1 - stretch), h.w, h.h * stretch);
    }
  } else {
    c.fillStyle = h.type === 'emerald' ? '#7dd7a0' : '#d79b63';
    c.fillRect(q.x, q.y, h.w, h.h);
  }
  c.restore();
}
