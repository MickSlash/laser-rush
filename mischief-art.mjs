import { sabotageActive } from './mischief.mjs';
export function drawMischief(c, level, time, cam, width) {
  c.save();
  c.font = 'bold 9px sans-serif';
  c.textAlign = 'center';
  for (const b of level.mischief?.crumbles || []) {
    if (b.x + b.w < cam || b.x > cam + width) continue;
    const falling = b.fallAt !== null && time >= b.fallAt && time < b.restoreAt;
    const cracking = b.fallAt !== null && time < b.fallAt;
    if (falling) {
      const age = time - b.fallAt;
      c.globalAlpha = Math.max(0, 1 - age * 2);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = '#d3a365';
        c.fillRect(b.x + i * 15, b.y + age * age * 400 + i * age * 15, 13, 12);
      }
      c.globalAlpha = 1;
      c.strokeStyle = '#d3a36566';
      c.setLineDash([3, 4]);
      c.strokeRect(b.x, b.y, b.w, 15);
      c.setLineDash([]);
      continue;
    }
    c.fillStyle = cracking ? '#ffb063' : '#bd955f';
    c.fillRect(b.x, b.y, b.w, 16);
    c.strokeStyle = '#554330';
    c.lineWidth = 2;
    for (let x = b.x + 12; x < b.x + b.w; x += 16) {
      c.beginPath();
      c.moveTo(x, b.y);
      c.lineTo(x - 4, b.y + 7);
      c.lineTo(x + 3, b.y + 10);
      c.lineTo(x, b.y + 16);
      c.stroke();
    }
    if (cracking) {
      c.fillStyle = '#ffe6a5';
      c.fillText('CEDE!', b.x + b.w / 2, b.y - 13);
      c.fillRect(b.x, b.y - 5, b.w * Math.max(0, (b.fallAt - time) / 0.9), 3);
    }
  }
  for (const s of level.mischief?.switches || []) {
    if (s.beam.x + s.beam.w < cam || s.x > cam + width) continue;
    const on = sabotageActive(s, time),
      warn = s.activeAt !== null && time < s.activeAt,
      ready = time >= s.readyAt;
    c.strokeStyle = on ? '#ff8463' : warn ? '#ffe08c' : '#796848';
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(s.x + 16, s.y + 24);
    c.lineTo(s.beam.x - 6, s.y + 24);
    c.lineTo(s.beam.x - 6, s.beam.y);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#40392f';
    c.fillRect(s.x - 3, s.y - 6, s.w + 6, 6);
    c.fillStyle = ready ? '#ffc263' : s.color || '#b5a48b';
    c.fillRect(s.x, s.y - (s.occupied ? 6 : 10), s.w, s.occupied ? 3 : 7);
    c.fillStyle = ready ? '#ffdc9b' : '#bdab91';
    c.fillText(ready ? 'SABOTA →' : Math.ceil(Math.max(0, s.readyAt - time)) + 's', s.x + s.w / 2, s.y - 20);
    const b = s.beam;
    c.fillStyle = '#544539';
    c.fillRect(b.x - 9, b.y - 9, 10, 24);
    c.globalAlpha = on ? 1 : warn ? 0.5 + 0.25 * Math.sin(time * 30) : 0.15;
    c.fillStyle = on ? '#ff684e' : '#ffd38b';
    c.fillRect(b.x, b.y, b.w, b.h);
    c.fillStyle = '#fff0cf';
    c.fillRect(b.x, b.y + 2, b.w, 2);
    c.globalAlpha = 1;
    if (warn || on) {
      c.fillStyle = '#ffe1a0';
      c.fillText(warn ? '! ATTENZIONE' : 'SABOTAGGIO', b.x + b.w / 2, b.y - 18);
    }
  }
  c.restore();
}
