// Canvas scenery inspired by IMG_0600.JPG: molten amber glass, silver peaks and suspended spheres.
export function drawPrism(c, width, time, cam) {
  c.save();
  const sky = c.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#f6d9a5');
  sky.addColorStop(0.42, '#de6b30');
  sky.addColorStop(1, '#421b25');
  c.fillStyle = sky;
  c.fillRect(0, 0, width, 600);
  const glow = c.createRadialGradient(width * 0.57, 200, 5, width * 0.57, 210, 430);
  glow.addColorStop(0, '#fff5bfaa');
  glow.addColorStop(1, '#ff742100');
  c.fillStyle = glow;
  c.fillRect(0, 0, width, 600);
  // Huge translucent chambers slide more slowly than the playable platforms.
  for (let i = -1; i < Math.ceil(width / 850) + 1; i++) {
    const x = i * 850 - ((cam * 0.12) % 850);
    c.fillStyle = '#ff9e481c';
    c.strokeStyle = '#77232b';
    c.lineWidth = 15;
    c.beginPath();
    c.roundRect(x + 20, 133, 810, 402, 28);
    c.fill();
    c.stroke();
    c.strokeStyle = '#ffbe7baa';
    c.lineWidth = 3;
    c.strokeRect(x + 33, 146, 782, 370);
    c.fillStyle = '#ffdbad22';
    c.beginPath();
    c.moveTo(x + 34, 148);
    c.lineTo(x + 210, 148);
    c.lineTo(x + 85, 515);
    c.lineTo(x + 34, 515);
    c.fill();
  }
  for (let layer = 0; layer < 2; layer++) {
    const spacing = 220,
      offset = (cam * (0.16 + layer * 0.09)) % spacing;
    for (let i = -2; i < width / spacing + 2; i++) {
      const x = i * spacing - offset,
        y = 445 + layer * 38,
        peak = 140 + (((i + 20) * 47) % 95);
      c.fillStyle = layer ? '#6b6269' : '#b9a7a5';
      c.beginPath();
      c.moveTo(x - 140, y);
      c.quadraticCurveTo(x - 35, y - 22, x + 18, y - peak);
      c.quadraticCurveTo(x + 53, y - 42, x + 190, y);
      c.fill();
      c.fillStyle = layer ? '#e2d8d4' : '#fff0dc';
      c.beginPath();
      c.moveTo(x - 120, y);
      c.quadraticCurveTo(x - 15, y - 42, x + 18, y - peak);
      c.lineTo(x + 35, y - peak + 55);
      c.quadraticCurveTo(x + 3, y - 32, x - 20, y);
      c.fill();
      c.strokeStyle = '#f4e7da66';
      c.lineWidth = 2;
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.moveTo(x + 18 + j * 4, y - peak + 28 + j * 17);
        c.quadraticCurveTo(x + 20 + j * 12, y - 30, x + 75 + j * 20, y);
        c.stroke();
      }
      c.globalAlpha = 0.12;
      c.fillStyle = '#ffe9d2';
      c.beginPath();
      c.moveTo(x - 100, y + 6);
      c.lineTo(x + 18, y + peak * 0.3);
      c.lineTo(x + 170, y + 6);
      c.fill();
      c.globalAlpha = 1;
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = ((((i * 173 - cam * 0.2) % (width + 180)) + (width + 180)) % (width + 180)) - 90,
      y = 90 + ((i * 79) % 330) + Math.sin(time * 0.65 + i) * 12,
      r = 5 + ((i * 7) % 19);
    const g = c.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, '#fff2c5');
    g.addColorStop(0.48, '#ffb846');
    g.addColorStop(1, '#dd3a19');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff8d9aa';
    c.beginPath();
    c.ellipse(x - r * 0.3, y - r * 0.45, r * 0.3, r * 0.12, -0.3, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#fff0c788';
  c.lineWidth = 3;
  const center = width * 0.62 - Math.sin(cam * 0.0002) * 80;
  for (let j = 0; j < 8; j++) {
    c.beginPath();
    c.ellipse(center + Math.sin(time * 0.4 + j * 0.3) * 6, 50 + j * 8, 100 - j * 11, 8, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}
export function drawPrismPlatform(c, p) {
  c.save();
  const body = c.createLinearGradient(p.x, p.y, p.x, 650);
  body.addColorStop(0, '#c75729');
  body.addColorStop(0.35, '#773027');
  body.addColorStop(1, '#281c28');
  c.fillStyle = body;
  c.fillRect(p.x, p.y, p.w, 660 - p.y);
  c.strokeStyle = '#ffc07b66';
  c.lineWidth = 2;
  c.strokeRect(p.x + 3, p.y + 4, p.w - 6, 650 - p.y);
  c.fillStyle = '#eadfdb';
  c.fillRect(p.x, p.y, p.w, 8);
  c.fillStyle = '#a9a2aa';
  c.fillRect(p.x, p.y + 8, p.w, 7);
  for (let x = p.x + 10; x < p.x + p.w - 15; x += 57) {
    c.strokeStyle = '#ffb67055';
    c.beginPath();
    c.moveTo(x, p.y + 21);
    c.lineTo(x + 15, p.y + 51);
    c.lineTo(x + 5, p.y + 86);
    c.stroke();
    c.fillStyle = '#fff1d866';
    c.fillRect(x, p.y + 2, 25, 2);
  }
  c.restore();
}
