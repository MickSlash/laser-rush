// Shared, deterministic enemy catalogue. Artwork is supplied by the player.
export const CREATURES = {
  crown: {
    name: 'Corona Cometa',
    motion: 'glide',
    attack: 'rush',
    speed: 100,
    burst: 245,
    windup: 0.8,
    duration: 0.38,
    reach: 12,
    color: '#ffae35',
    description: 'Ondeggia, si inclina e scatta in avanti con una scia di fuoco.',
  },
  ghost: {
    name: 'Spettro Urlante',
    motion: 'wave',
    attack: 'wisp',
    speed: 35,
    windup: 1,
    color: '#d8e6a8',
    description: 'Fluttua a serpentina e sputa una sfera spettrale ondulante.',
  },
  shark: {
    name: 'Squalomorfo',
    motion: 'stalk',
    attack: 'leap',
    speed: 100,
    burst: 150,
    windup: 0.85,
    duration: 0.6,
    reach: 16,
    color: '#ae96c7',
    description: 'Ti insegue, si accuccia e balza con le fauci aperte.',
  },
  ember: {
    name: 'Braciere Volante',
    motion: 'hover',
    attack: 'drop',
    speed: 40,
    windup: 1,
    color: '#ff823a',
    description: 'La testa dondola sopra il braciere: lascia cadere tre gocce incandescenti.',
  },
  battery: {
    name: 'Batterpipistrello',
    motion: 'flutter',
    attack: 'pulse',
    speed: 55,
    windup: 1.15,
    color: '#ffe961',
    description: 'Batte le ali e si carica prima di scaricare quattro scintille.',
  },
  cannon: {
    name: 'Canniblocco',
    motion: 'recoil',
    attack: 'punch',
    speed: 0,
    windup: 0.95,
    duration: 0.32,
    reach: 58,
    color: '#f2c58b',
    description: 'Ritrae il tubo e lo estende in un pugno telescopico.',
  },
  mech: {
    name: 'Titanomech',
    motion: 'heavy',
    attack: 'shell',
    speed: 26,
    windup: 1.1,
    color: '#ff6350',
    description: 'Cammina pesantemente, solleva il cannone e spara un colpo ad arco.',
  },
  octopus: {
    name: 'Polpociclope',
    motion: 'hop',
    attack: 'fan',
    speed: 45,
    windup: 0.95,
    color: '#ffa65b',
    description: 'Saltella sui tentacoli e soffia tre bolle a ventaglio.',
  },
  fur: {
    name: 'Mordipelo',
    motion: 'scurry',
    attack: 'bite',
    speed: 135,
    burst: 190,
    windup: 0.65,
    duration: 0.25,
    reach: 20,
    color: '#c599f7',
    description: 'Corre a piccoli passi, freme e azzanna con uno scatto breve.',
  },
  stilts: {
    name: 'Trampoliere',
    motion: 'stride',
    attack: 'stab',
    speed: 65,
    burst: 55,
    windup: 0.9,
    duration: 0.45,
    reach: 30,
    color: '#ff987d',
    description: 'Avanza sollevando le lunghe zampe e affonda una punta davanti a sé.',
  },
  turret: {
    name: 'Sentinella',
    motion: 'sentry',
    attack: 'burst',
    speed: 0,
    windup: 1.05,
    color: '#80caff',
    description: 'Orienta il cannone e spara tre colpi consecutivi sulla direzione annunciata.',
  },
  fly: {
    name: 'Moscaocchio',
    motion: 'zigzag',
    attack: 'acid',
    speed: 60,
    windup: 0.85,
    color: '#afe573',
    description: 'Vola a zig-zag, muove le antenne e sputa acido in parabola.',
  },
  cyclops: {
    name: 'Ciclopugno',
    motion: 'lumber',
    attack: 'slam',
    speed: 40,
    windup: 1.2,
    color: '#edb888',
    description: 'Alza il braccio e colpisce il terreno: salta le due onde d’urto.',
  },
  pirate: {
    name: 'Pirata Zannuto',
    motion: 'sidestep',
    attack: 'feint',
    speed: 75,
    burst: 200,
    windup: 0.9,
    duration: 0.33,
    reach: 24,
    color: '#edce84',
    description: 'Si avvicina di lato, arretra durante la preparazione e affonda il morso.',
  },
  eye: {
    name: 'Occhio Arcano',
    motion: 'orbit',
    attack: 'beam',
    speed: 30,
    windup: 1.2,
    color: '#68eeff',
    description: 'Levita in piccoli cerchi; la pupilla si contrae prima del dardo veloce.',
  },
  rift: {
    name: 'Fenditura',
    motion: 'rift',
    attack: 'shards',
    speed: 20,
    windup: 1.3,
    color: '#59d4a5',
    description: 'Ruota le schegge intorno all’occhio e le scaglia in cinque direzioni.',
  },
};
export const CREATURE_KEYS = Object.keys(CREATURES);
export const ROUND_CREATURES = [
  ['crown', 'ghost', 'shark'],
  ['ember', 'battery', 'cannon'],
  ['mech', 'octopus', 'fur', 'stilts'],
  ['turret', 'fly', 'cyclops', 'pirate'],
  ['eye', 'rift', 'shark', 'mech'],
];
export const isCreature = (type) => Object.hasOwn(CREATURES, type);
export const projectileLife = (b) => b.ttl ?? 2.5;
export function projectilePose(b, time) {
  const t = Math.max(0, time - b.born),
    wave = b.kind === 'wisp' ? Math.sin(t * 8) * 12 : 0;
  return { x: b.x + b.vx * t, y: b.y + b.vy * t + ((b.gravity || 0) * t * t) / 2 + wave };
}
export function creatureHitbox(h, a) {
  const d = CREATURES[h.type],
    reach = a.mode === 'attack' ? d.reach || 0 : 0;
  return { x: a.x - (a.facing < 0 ? reach : 0), y: a.y, w: h.w + reach, h: h.h };
}
function shoot(level, a, h, d, time) {
  const x = a.x + h.w / 2,
    y = a.y + h.h * 0.45,
    angle = Math.atan2(a.aimY - y, a.aimX - x);
  const add = (offset = 0, speed = 150, extra = {}) => {
    if (level.fireballs.length >= 64) return;
    const shot = {
      id: `${a.id}:${time.toFixed(3)}:${level.fireballs.length}`,
      x,
      y,
      vx: Math.cos(angle + offset) * speed,
      vy: Math.sin(angle + offset) * speed,
      born: time,
      radius: 7,
      ttl: 2.3,
      kind: d.attack,
      color: d.color,
      ...extra,
    };
    shot.vx *= 1.2;
    shot.vy *= 1.2;
    level.fireballs.push(shot);
  };
  switch (d.attack) {
    case 'wisp':
      add(0, 120);
      break;
    case 'drop':
      for (let i = -1; i <= 1; i++)
        add(0, 0, { x: x + i * 19, y: a.y + h.h, vx: i * 22, vy: 45, gravity: 200, ttl: 1.4 });
      break;
    case 'pulse':
      for (let i = 0; i < 4; i++) add((i * Math.PI) / 2, 115);
      break;
    case 'shell':
      add(0, 135, { vy: -140, gravity: 330, radius: 10 });
      break;
    case 'fan':
      for (const i of [-0.3, 0, 0.3]) add(i, 130);
      break;
    case 'burst':
      for (let i = 0; i < 3; i++) add(0, 180, { born: time + i * 0.12, ttl: 1.8 });
      break;
    case 'acid':
      add(0, 140, { vy: -90, gravity: 240 });
      break;
    case 'slam':
      for (const dir of [-1, 1]) add(0, 0, { y: h.y + h.h - 7, vx: dir * 160, vy: 0, ttl: 1.1, radius: 7 });
      break;
    case 'beam':
      add(0, 270, { radius: 6, ttl: 1.2 });
      break;
    case 'shards':
      for (const i of [-0.6, -0.3, 0, 0.3, 0.6]) add(i, 160, { radius: 6, ttl: 1.8 });
      break;
  }
}
export function tickCreature(level, a, h, target, dt, time) {
  const d = CREATURES[a.type],
    phase = time * (d.speed > 80 ? 7 : 3) + (h.phase || 0);
  a.vx = 0;
  if (a.mode === 'windup' && time >= a.until) {
    a.mode = 'attack';
    a.attackAt = time;
    a.until = time + (d.duration || 0.28);
    shoot(level, a, h, d, time);
  }
  if (a.mode === 'attack' && time >= a.until) {
    a.mode = 'recover';
    a.until = time + 0.65;
    a.cooldown = time + (d.reach ? 1.5 : 0.85);
  }
  if (a.mode === 'recover' && time >= a.until) a.mode = 'patrol';
  if (!['windup', 'attack', 'recover'].includes(a.mode)) {
    if (target) {
      a.facing = target.x + target.w / 2 < a.x + h.w / 2 ? -1 : 1;
      const ranged = !d.reach;
      if (time >= a.cooldown && Math.abs(target.x - a.x) < (ranged ? 245 : 110)) {
        a.mode = 'windup';
        a.until = time + d.windup;
        a.aimX = target.x + target.w / 2;
        a.aimY = target.y + target.h / 2;
      } else {
        a.mode = 'chase';
        a.vx = a.facing * d.speed;
      }
    } else {
      a.mode = 'patrol';
      a.vx = a.facing * d.speed * 0.35;
    }
  }
  if (a.mode === 'attack') a.vx = a.facing * (d.burst || 0);
  if (a.mode === 'windup' && d.attack === 'feint') a.vx = -a.facing * 35;
  a.x = Math.max(h.minX, Math.min(h.maxX - h.w, a.x + a.vx * dt));
  if (!target && (a.x <= h.minX || a.x >= h.maxX - h.w)) a.facing *= -1;
  let lift = 0;
  switch (d.motion) {
    case 'glide':
      lift = 6 + Math.sin(phase) * 5;
      break;
    case 'wave':
      lift = 12 + Math.sin(phase) * 12;
      break;
    case 'hover':
      lift = 22 + Math.sin(phase * 0.7) * 6;
      break;
    case 'flutter':
      lift = 18 + Math.sin(phase * 1.7) * 8;
      break;
    case 'hop':
      lift = Math.abs(Math.sin(phase)) * 18;
      break;
    case 'stride':
      lift = Math.abs(Math.sin(phase)) * 5;
      break;
    case 'zigzag':
      lift = 14 + Math.sin(phase) * 10 + Math.sin(phase * 2) * 4;
      break;
    case 'orbit':
      lift = 16 + Math.cos(phase) * 10;
      break;
    case 'rift':
      lift = 10 + Math.sin(phase * 0.6) * 6;
      break;
  }
  if (d.attack === 'leap' && a.mode === 'attack')
    lift += Math.sin(Math.min(1, (time - a.attackAt) / d.duration) * Math.PI) * 45;
  a.y = h.y - lift;
}
