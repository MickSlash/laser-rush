import { isCreature, projectileLife } from './bestiary.mjs';
import { drawCreature } from './creature-art.mjs';
import { hazardPose, fireballPose } from './game.mjs';

const sprites = Object.fromEntries(
  ['skull', 'beast'].map((type) => {
    const img = new Image();
    img.src = '/assets/' + type + '.png';
    return [type, img];
  }),
);
const beastActions = new Image();
beastActions.src = '/assets/beast-actions.png';
// Wider attack cell preserves the extended claws without cropping the adjacent pose.
const frames = [
  [0, 0, 512, 512, 330, 490],
  [512, 0, 512, 512, 315, 490],
  [1024, 0, 512, 512, 320, 490],
  [0, 512, 512, 512, 290, 450],
  [512, 512, 600, 512, 320, 450],
  [1112, 512, 424, 512, 253, 450],
];
export function drawFireballs(ctx, level, time) {
  for (const b of level.fireballs || []) {
    if (time < b.born || time - b.born >= projectileLife(b)) continue;
    const q = fireballPose(b, time);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    if (['pulse', 'shards', 'beam', 'slam'].includes(b.kind)) {
      ctx.fillStyle = b.color;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (b.kind === 'beam') {
        ctx.moveTo(-19, 0);
        ctx.lineTo(9, 0);
        ctx.stroke();
      } else if (b.kind === 'slam') {
        ctx.arc(0, 0, 11, Math.PI, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'shards') {
        ctx.moveTo(11, 0);
        ctx.lineTo(-3, -6);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-3, 6);
        ctx.closePath();
        ctx.fill();
      } else {
        for (let i = 0; i < 12; i++) {
          const r = i % 2 ? 4 : 10;
          ctx.lineTo(Math.cos((i * Math.PI) / 6) * r, Math.sin((i * Math.PI) / 6) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    for (let i = 3; i >= 0; i--) {
      ctx.globalAlpha = 1 - i * 0.22;
      ctx.fillStyle = b.color || (i ? '#ff6f29' : '#ffdb69');
      ctx.beginPath();
      ctx.arc(-i * 6, 0, b.radius - i * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3bd';
    ctx.beginPath();
    ctx.arc(1, -1, b.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Animate regions of the original cutouts: no frame downloads or per-frame allocations.
function piece(ctx, img, box, dx = 0, dy = 0, angle = 0, pivot = [0.5, 0.5]) {
  const [x, y, w, h] = box;
  ctx.save();
  ctx.translate(x + w * pivot[0] + dx, y + h * pivot[1] + dy);
  ctx.rotate(angle);
  ctx.drawImage(
    img,
    x * img.width,
    y * img.height,
    w * img.width,
    h * img.height,
    -w * pivot[0],
    -h * pivot[1],
    w,
    h,
  );
  ctx.restore();
}
export function drawMovingHazard(ctx, h, time, level) {
  const q = hazardPose(h, time, level);
  if (isCreature(h.type)) {
    drawCreature(ctx, h, q, time);
    return;
  }
  ctx.save();
  if (h.type === 'rotor') {
    // A faint full sweep shows the danger envelope even when the beam is vertical.
    ctx.strokeStyle = '#ff9d8640';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(q.x, q.y, h.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);
    for (let i = 0; i < h.arms; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.shadowColor = '#ff503e';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#ff6657';
      ctx.fillRect(-h.radius, -3, h.radius * 2, 6);
      ctx.fillStyle = '#ffeaca';
      ctx.fillRect(-h.radius, -1, h.radius * 2, 2);
      ctx.restore();
    }
    ctx.fillStyle = '#293631';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffab7a';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (h.type === 'saw') {
    // Blue ink, uneven hand-drawn rail, asymmetrical teeth and spiral from the user's sketch.
    ctx.strokeStyle = '#527cdc';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const start = h.x - h.range - 78,
      end = h.x + h.range;
    ctx.beginPath();
    ctx.moveTo(start, h.y + 2);
    ctx.lineTo(start + 38, h.y - 1);
    ctx.lineTo(end, h.y);
    ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(start + 4, h.y + 5);
    ctx.lineTo(end, h.y - 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);
    ctx.fillStyle = '#d9e1d5';
    ctx.strokeStyle = '#244d91';
    ctx.lineWidth = 2;
    const teeth = [1, 0.92, 1.04, 0.9, 1, 0.95, 1.03, 0.89, 1.01];
    ctx.beginPath();
    for (let i = 0; i < teeth.length; i++) {
      const a = (i / teeth.length) * Math.PI * 2,
        radius = h.radius * teeth[i];
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.lineTo(Math.cos(a + 0.25) * radius, Math.sin(a + 0.25) * radius);
      ctx.lineTo(Math.cos(a + 0.52) * 15, Math.sin(a + 0.52) * 15);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 13, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let a = 0; a < 11; a += 0.18) {
      const r = 1 + a * 0.75;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
  } else if (sprites[h.type]) {
    const img = sprites[h.type];
    // Art includes decorative limbs; the solid torso is the contact area.
    const skull = h.type === 'skull',
      w = skull ? 83 : 88,
      height = skull ? 90 : 86;
    ctx.fillStyle = '#101c2470';
    ctx.beginPath();
    ctx.ellipse(q.x + h.w / 2, h.y + h.h + 2, 28, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (q.mode === 'windup') {
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd479';
      ctx.fillText('!', q.x + h.w / 2, q.y - 32);
      if (skull) {
        ctx.fillStyle = '#ff8d35';
        ctx.shadowColor = '#ff632b';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(q.x + h.w / 2, q.y + 27, 4 + Math.max(0, 0.8 - (q.until - time)) * 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    if (!skull && beastActions.complete && beastActions.naturalWidth && q.mode && q.mode !== 'patrol') {
      const index =
        q.mode === 'windup'
          ? 3
          : q.mode === 'attack'
            ? 4
            : q.mode === 'recover'
              ? 5
              : Math.floor(time * 11) % 3;
      const [sx, sy, sw, sh, ax, ay] = frames[index];
      ctx.translate(q.x + h.w / 2, q.y + h.h);
      ctx.scale(q.facing * 0.2, 0.2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(beastActions, sx, sy, sw, sh, -ax, -ay, sw, sh);
      ctx.restore();
      return;
    }
    ctx.translate(q.x + h.w / 2, q.y + h.h);
    ctx.scale(q.facing * w, height);
    ctx.translate(-0.5, -1);
    ctx.imageSmoothingEnabled = false;
    if (img.complete && img.naturalWidth) {
      const s = Math.sin(q.stride);
      if (skull) {
        piece(ctx, img, [0, 0, 0.25, 1], 0, s * 0.014, s * 0.035, [1, 0.55]);
        piece(ctx, img, [0.75, 0, 0.25, 1], 0, -s * 0.014, -s * 0.035, [0, 0.55]);
        piece(ctx, img, [0.25, 0, 0.5, 0.73]);
        piece(
          ctx,
          img,
          [0.25, 0.73, 0.5, 0.27],
          0,
          q.mode === 'windup' ? 0.07 : (1 + Math.sin(q.stride * 0.65)) * 0.02,
        );
      } else {
        piece(ctx, img, [0, 0, 0.35, 0.6], 0, 0, s * 0.045, [1, 0.4]);
        piece(ctx, img, [0.65, 0, 0.35, 0.6], 0, 0, -s * 0.045, [0, 0.4]);
        piece(ctx, img, [0.35, 0, 0.3, 0.6], 0, Math.abs(s) * -0.009);
        piece(ctx, img, [0, 0.6, 0.36, 0.4], 0, s * 0.025, s * 0.05, [1, 0]);
        piece(ctx, img, [0.36, 0.6, 0.14, 0.4], 0, Math.max(0, s) * -0.025, s * 0.07, [0.5, 0]);
        piece(ctx, img, [0.5, 0.6, 0.5, 0.4], 0, Math.max(0, -s) * -0.025, -s * 0.04, [0.2, 0]);
      }
    } else {
      // Keep the contact area visible if an asset is still loading or cannot be downloaded.
      ctx.fillStyle = '#8b6654';
      ctx.fillRect(0.26, 0.32, 0.48, 0.68);
      ctx.fillStyle = '#ffe7a2';
      ctx.fillRect(0.34, 0.43, 0.1, 0.08);
      ctx.fillRect(0.56, 0.43, 0.1, 0.08);
    }
  }
  ctx.restore();
}
