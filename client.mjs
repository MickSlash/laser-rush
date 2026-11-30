import { finaleEvent } from './finale.mjs';
import { drawPrism, drawPrismPlatform } from './prism-art.mjs';
import { drawNewObstacle } from './obstacle-art.mjs';
import { recapHTML } from './recap-ui.mjs';
import { createChat } from './chat-ui.mjs';
import { drawMischief } from './mischief-art.mjs';
import { platformSolid } from './mischief.mjs';
import { drawShove, drawShoveImpact } from './shove-art.mjs';
import { preloadCreatures } from './creature-art.mjs';
import { CREATURES } from './bestiary.mjs';
import { drawMovingHazard, drawFireballs } from './enemies.mjs';
import { generate, active, warning, hazardBounds, THEMES, DT, step } from './game.mjs';
import { reconcile, interpolate } from './netcode.mjs';
const $ = (s) => document.querySelector(s),
  canvas = $('#game'),
  ctx = canvas.getContext('2d');
let room = null,
  id = null,
  token = null,
  socket = null,
  clockOffset = 0,
  ping = 0;
let lastPanel = '',
  cam = 0,
  muted = false,
  audioCtx,
  lastDeath = 0,
  lastFinish = null,
  followId = null;
let local = null,
  pending = [],
  seq = 0,
  accumulator = 0,
  visualOffset = { x: 0, y: 0 },
  history = [];
let reconnectTimer,
  reconnectAttempts = 0,
  intentionallyLeft = false,
  lastHud = 0,
  hudSignature = '';
const preview = generate(7521, 1),
  particles = [],
  pressed = {};
preloadCreatures(preview.hazards.map((h) => h.type));
const input = { left: false, right: false, jump: false, dash: false, shove: false, charge: false },
  held = new Set(),
  touch = new Map();
let mouseCharging = false;
const keyMap = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyX: 'dash',
};
const chat = createChat({
  send: (packet) => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(packet));
    return true;
  },
  getPlayerId: () => id,
  clearInput,
});
const STORE = 'laser-rush-v2-session';
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const me = () => room?.players.find((p) => p.id === id);
const watching = () => !!me() && (me().spectator || me().eliminated || me().finish !== null);
function save(value) {
  try {
    value ? sessionStorage.setItem(STORE, value) : sessionStorage.removeItem(STORE);
  } catch {}
}
function toast(s) {
  $('#toast').textContent = s;
  $('#toast').style.opacity = 1;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('#toast').style.opacity = 0), 2600);
}
async function api(path, data) {
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const b = await res.json();
  if (!res.ok) throw Error(b.error);
  return b;
}
function sound(freq, duration = 0.1) {
  if (muted) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    const o = audioCtx.createOscillator(),
      g = audioCtx.createGain();
    o.connect(g);
    g.connect(audioCtx.destination);
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.035, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    o.start();
    o.stop(audioCtx.currentTime + duration);
  } catch {}
}
function burst(p, color, count = 20) {
  for (let i = 0; i < count; i++)
    particles.push({
      x: p.x + 12,
      y: p.y + 18,
      vx: (Math.random() - 0.5) * 230,
      vy: -80 - Math.random() * 170,
      life: 0.5 + Math.random() * 0.5,
      color,
    });
  if (particles.length > 200) particles.splice(0, particles.length - 200);
}
function receive(state) {
  const changed = state.levelId !== room?.levelId;
  state.level ??= changed ? null : room?.level;
  if (state.level) {
    state.level = {
      ...state.level,
      mischief: state.mischief || state.level.mischief,
      actors: state.actors || [],
      fireballs: state.fireballs || [],
      actorTime: state.actorTime || 0,
    };
  }
  if (changed && state.level) preloadCreatures(state.level.hazards.map((h) => h.type));
  const old = me();
  room = state;
  chat.setRoom(room.code, socket?.readyState === WebSocket.OPEN);
  if (!history.length) clockOffset = room.now - Date.now();
  if (changed) {
    local = null;
    pending = [];
    history = [];
    accumulator = 0;
    visualOffset = { x: 0, y: 0 };
    lastFinish = null;
    lastDeath = me()?.deaths || 0;
    particles.length = 0;
    cam = 0;
  }
  const p = me();
  if (p && room.level) {
    const prior = local;
    const corrected = reconcile(p, pending, room.level, Math.max(0, (room.now - room.started) / 1000));
    pending = corrected.pending;
    local = corrected.player;
    if (
      prior &&
      old &&
      p.deaths === old.deaths &&
      !!p.dead === !!old.dead &&
      Math.abs(prior.x - local.x) < 100
    ) {
      visualOffset.x += prior.x - local.x;
      visualOffset.y += prior.y - local.y;
      visualOffset.x = Math.max(-45, Math.min(45, visualOffset.x));
      visualOffset.y = Math.max(-45, Math.min(45, visualOffset.y));
    } else visualOffset = { x: 0, y: 0 };
  }
  history.push({ time: room.now, players: room.players, actors: room.actors || [] });
  if (history.length > 12) history.shift();
  if (p && p.deaths > lastDeath) {
    lastDeath = p.deaths;
    sound(100, 0.25);
    burst(p, p.deathType === 'lava' ? '#ff9862' : p.color);
    toast(
      ({
        flameJet: 'Arrostito dalla fiammata!',
        emerald: 'Colpito dal cristallo!',
        fallingFang: 'Schiacciato dalle zanne!',
        toothedRamp: 'Preso dalla rampa dentata!',
        sabotage: 'Preso dal laser del sabotaggio!',
        fireball: 'Colpito da una palla di fuoco!',
        vertical: 'Tagliato dal laser verticale!',
        rotor: 'Tagliato dal laser rotante!',
        saw: 'La motosega ti ha preso!',
        skull: 'Preso dal Teschioragno!',
        beast: 'Preso dalla Belva!',
        laser: 'Tagliato a metà!',
        lava: 'Sciolto nella lava!',
        acid: 'Dissolto nell’acido!',
        electric: 'Elettrizzato!',
        spikes: 'Occhio agli spuntoni!',
        fall: 'Salto troppo corto…',
      }[p.deathType] ||
        (CREATURES[p.deathType]
          ? 'Preso da ' + CREATURES[p.deathType].name + '!'
          : 'Colpito da un attacco!')) + ' · Si riparte!',
    );
  }
  if (p?.finish !== null && p?.finish !== undefined && lastFinish === null) {
    lastFinish = p.finish;
    burst(p, '#dcff85', 70);
    sound(880, 0.3);
    toast('Traguardo! Ora puoi seguire gli altri runner.');
  }
  show();
}
function connect() {
  clearTimeout(reconnectTimer);
  if (!token || intentionallyLeft) return;
  const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws');
  socket = ws;
  ws.onopen = () => {
    if (socket !== ws) return;
    pending = [];
    seq = 0;
    ws.send(JSON.stringify({ type: 'auth', token }));
  };
  ws.onmessage = (e) => {
    if (socket !== ws) return;
    const b = JSON.parse(e.data);
    chat.receive(b);
    if (b.type === 'state') {
      reconnectAttempts = 0;
      receive(b.state);
    }
    if (b.type === 'pong') {
      ping = Math.max(0, Date.now() - b.sent);
      const offset = b.now - (Date.now() + b.sent) / 2;
      clockOffset += (offset - clockOffset) * 0.5;
    }
  };
  ws.onclose = (e) => {
    if (socket !== ws || intentionallyLeft) return;
    clearInput();
    chat.setRoom(room?.code, false);
    pending = [];
    local = null;
    $('#connection').textContent = 'RICONNESSIONE…';
    if (e.code === 4001 || e.code === 4000) {
      save(null);
      token = null;
      room = null;
      id = null;
      lastPanel = '';
      show();
      toast(
        e.code === 4000
          ? 'Sessione aperta in un’altra pagina.'
          : 'Sessione scaduta. Crea o raggiungi una stanza.',
      );
      return;
    }
    reconnectTimer = setTimeout(connect, Math.min(5000, 600 * 2 ** Math.min(3, reconnectAttempts++)));
  };
  ws.onerror = () => {};
}
setInterval(() => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping', sent: Date.now() }));
}, 2000);
async function join(code) {
  if (code === '') {
    toast('Inserisci il codice della stanza.');
    return;
  }
  const button = code ? $('#join') : $('#create');
  button.disabled = true;
  try {
    const spectator = $('#joinSpectator').checked;
    const data = await api('join', { name: $('#nickname').value, code, spectator });
    id = data.id;
    token = data.token;
    save(token);
    intentionallyLeft = false;
    receive(data.room);
    connect();
    window.history.replaceState({}, '', '?room=' + room.code);
    sound(660);
  } catch (e) {
    $('#error').textContent = e.message;
    button.disabled = false;
  }
}
async function invite() {
  if (!room) return toast('Crea una stanza per invitare i tuoi amici.');
  try {
    await navigator.clipboard.writeText(location.origin + '/?room=' + room.code);
    toast('Invito copiato · Stanza ' + room.code);
  } catch {
    toast('Codice stanza: ' + room.code);
  }
}
async function leave() {
  intentionallyLeft = true;
  clearTimeout(reconnectTimer);
  clearInput();
  try {
    await api('leave', {});
  } catch {}
  socket?.close();
  socket = null;
  token = null;
  id = null;
  room = null;
  local = null;
  pending = [];
  history = [];
  save(null);
  lastPanel = '';
  cam = 0;
  window.history.replaceState({}, '', '/');
  show();
  updateHud();
}
function botControls() {
  if (room.host !== id) return '';
  const bots = room.players.filter((p) => p.bot),
    capacity = 8 - room.players.filter((p) => !p.bot).length;
  return `<div class="bot-settings"><label for="botCount">AVVERSARI BOT</label><div class="bot-row"><select id="botCount" aria-label="Numero di bot">${Array.from({ length: capacity + 1 }, (_, i) => `<option value="${i}" ${i === bots.length ? 'selected' : ''}>${i} bot</option>`).join('')}</select><select id="botDifficulty" aria-label="Difficoltà bot">${[
    ['easy', 'Facile'],
    ['normal', 'Normale'],
    ['hard', 'Esperto'],
  ]
    .map(
      ([v, label]) =>
        `<option value="${v}" ${v === (bots[0]?.difficulty || 'normal') ? 'selected' : ''}>${label}</option>`,
    )
    .join(
      '',
    )}</select><button id="applyBots" class="secondary">Applica</button></div><small>Stesse trappole, stessi salti, nessun teletrasporto.</small></div>`;
}
function show() {
  const phase = room?.phase || 'home',
    p = me();
  const key = [
    phase,
    room?.round,
    room?.host,
    p?.eliminated,
    p?.ready,
    room?.players.map((p) => `${p.id}:${p.ready}:${p.difficulty}`).join(','),
  ].join('|');
  $('#overlay').classList.toggle('hidden', phase === 'race');
  if (key === lastPanel) return;
  lastPanel = key;
  const panel = $('#panel');
  if (!room) {
    panel.innerHTML =
      `<span class="badge">5 ROUND · 3 MINUTI · UMANI + BOT</span><h2>Entra nella corsa.</h2>` +
      `<p>Sfida gli amici, allena i tuoi riflessi<br>o segui la gara da spettatore.</p>` +
      `<label for="nickname">IL TUO NOME</label><input id="nickname" maxlength="18" placeholder="Come ti chiami?" value="Runner">` +
      `<label class="check"><input type="checkbox" id="joinSpectator"> Entra come spettatore</label>` +
      `<button class="primary" id="create">Crea una stanza ↗</button><label for="code">HAI UN INVITO?</label>` +
      `<div class="bot-row"><input id="code" maxlength="6" placeholder="Codice stanza" value="` +
      `${esc(new URLSearchParams(location.search).get('room') || '')}` +
      `">` +
      `<button class="secondary" id="join">Entra</button></div><p class="error" id="error"></p>`;
    $('#create').onclick = () => join();
    $('#join').onclick = () => join($('#code').value.trim());
    return;
  }
  if (phase === 'lobby') {
    panel.innerHTML =
      `<span class="badge">STANZA ${room.code} · ${room.players.length}/8</span><h2>Raduna i runner.</h2>` +
      `<p>${p?.spectator ? 'Sei in modalità spettatore.' : 'Aggiungi bot oppure invita i tuoi amici.'}` +
      `<br>Shift / X: scatto · Tieni clic sinistro: carica la spinta · Invio: chat.<br>` +
      `Pedane crepate: salta! Pulsanti arancioni: calpesta per sabotare.</p>` +
      `${botControls()}<button class="secondary" id="copy">Copia invito ↗</button>` +
      `${room.host === id ? '<button class="primary" id="start">Avvia la gara →</button>' : p?.spectator ? '<p>In attesa del creatore…</p>' : `<button class="primary" id="ready">${p.ready ? 'Pronto ✓ — annulla' : 'Sono pronto ✓'}</button>`}` +
      ``;
    $('#copy').onclick = invite;
    if ($('#ready'))
      $('#ready').onclick = () => api('ready', { ready: !p.ready }).catch((e) => toast(e.message));
  }
  if (phase === 'countdown')
    panel.innerHTML =
      `<span class="badge">ROUND ${room.round} · ${THEMES[room.round - 1].tag}</span><h2 id="countdown">3</h2>` +
      `<p>A/D o frecce: muoviti · Spazio: salta<br>Shift / X: scatto · Tieni clic sinistro: carica · Rilascia: spingi · Invio: chat.</p>`;
  if (phase === 'results' || phase === 'over') {
    const winner = room.players.find((p) => p.id === room.winner),
      finished = room.players.filter((p) => p.finish !== null).sort((a, b) => a.finish - b.finish);
    panel.innerHTML =
      `<span class="badge">${phase === 'over' ? 'FINE GARA' : 'ROUND ' + room.round + ' COMPLETATO'}</span>` +
      `<h2>${winner ? esc(winner.name) + ' vince!' : phase === 'over' ? 'Nessun superstite.' : p?.eliminated ? 'Sei eliminato.' : 'Round superato!'}</h2>` +
      `<p>${phase === 'over' ? 'Una nuova gara, un nuovo percorso.' : p?.eliminated || p?.spectator ? 'Scegli chi seguire nel prossimo round.' : 'La difficoltà sale. Pronto a ripartire?'}` +
      `</p>` +
      `<div class="podium">${finished.map((p, i) => `<div><b>${['🥇', '🥈', '🥉'][i] || i + 1}</b><span>${esc(p.name)}${p.bot ? ' · BOT' : ''}</span><strong>${p.finish.toFixed(2)} s</strong></div>`).join('')}` +
      `</div>${recapHTML(room.recap)}${phase === 'results' ? '<p id="nextRound">Prossimo round tra 9 secondi…</p>' : botControls()}` +
      `${room.host === id ? `<button class="primary" id="start">${phase === 'over' ? 'Gioca ancora ↗' : 'Prossimo round subito →'}</button>` : ''}` +
      ``;
  }
  if ($('#applyBots'))
    $('#applyBots').onclick = async () => {
      try {
        await api('bots', { count: Number($('#botCount').value), difficulty: $('#botDifficulty').value });
        toast('Bot aggiornati.');
      } catch (e) {
        toast(e.message);
      }
    };
  if ($('#start'))
    $('#start').onclick = async () => {
      try {
        await api('start', {});
        sound(440);
      } catch (e) {
        toast(e.message);
      }
    };
}
function candidates() {
  return room?.players.filter((p) => !p.spectator && !p.eliminated) || [];
}
function updateSpectator() {
  const options = candidates();
  if (!options.some((p) => p.id === followId))
    followId = (options.find((p) => p.finish === null) || options[0])?.id || null;
  $('#spectator').hidden = !watching() || !['race', 'countdown'].includes(room?.phase);
  const signature = options.map((p) => `${p.id}:${p.name}`).join('|');
  if ($('#follow').dataset.signature !== signature) {
    $('#follow').innerHTML = options
      .map((p) => `<option value="${p.id}">${esc(p.name)}${p.bot ? ' · BOT' : ''}</option>`)
      .join('');
    $('#follow').dataset.signature = signature;
  }
  $('#follow').value = followId || '';
}
function cycleFollow(direction) {
  const options = candidates();
  if (!options.length) return;
  followId =
    options[
      (Math.max(
        0,
        options.findIndex((p) => p.id === followId),
      ) +
        direction +
        options.length) %
        options.length
    ].id;
  $('#follow').value = followId;
  cam = Math.max(0, (room.players.find((p) => p.id === followId)?.x || 0) - 250);
}
function updateHud() {
  $('#leave').hidden = !room;
  chat.setRoom(room?.code, socket?.readyState === WebSocket.OPEN);
  if (!room) {
    $('#players').innerHTML = '<div class="empty">Crea una stanza e aggiungi bot o amici.</div>';
    $('#playerCount').textContent = '0 / 8 RUNNER';
    $('#spectator').hidden = true;
    $('#connection').textContent = 'PRONTO A PARTIRE';
    $('#roundTitle').textContent = THEMES[0].name;
    $('#worldLabel').textContent = 'FORESTA / ROUND 01';
    $('#seed').textContent = 'PERCORSO PROCEDURALE';
    $('#timer').textContent = '03:00';
    $('.timer').classList.remove('urgent');
    $('#respawns').textContent = 'Ogni errore è un nuovo inizio';
    if (hudSignature !== 'home') {
      hudSignature = 'home';
      $('#rounds').innerHTML = '<b class="active">1</b><b>2</b><b>3</b><b>4</b><b>♛</b>';
    }
    return;
  }
  const p = me(),
    theme = THEMES[room.round - 1];
  $('#connection').textContent =
    socket?.readyState === WebSocket.OPEN ? `STANZA ${room.code} · ${ping} MS` : 'RICONNESSIONE…';
  $('#roundTitle').textContent = theme.name;
  const sig = room.round;
  if (hudSignature !== sig) {
    hudSignature = sig;
    $('#rounds').innerHTML = Array.from(
      { length: 5 },
      (_, i) =>
        `<b class="${i + 1 === room.round ? 'active' : i + 1 < room.round ? 'done' : ''}">${i === 4 ? '♛' : i + 1}</b>`,
    ).join('');
  }
  $('#worldLabel').textContent = theme.tag + ' / ROUND 0' + room.round;
  $('#seed').textContent = 'SEED ' + (room.level?.seed || room.code);
  $('#playerCount').textContent =
    room.players.length + ' / 8 · ' + room.players.filter((p) => p.bot).length + ' BOT';
  $('#respawns').textContent =
    p?.spectator || p?.eliminated
      ? 'Spettatore · scegli chi seguire'
      : p?.finish !== null
        ? 'Qualificato · segui gli altri'
        : (p?.deaths || 0) + ' respawn · Inizio';
  $('#players').innerHTML = [...room.players]
    .sort(
      (a, b) =>
        a.spectator - b.spectator ||
        a.eliminated - b.eliminated ||
        (a.finish ?? Infinity) - (b.finish ?? Infinity) ||
        b.x - a.x,
    )
    .map(
      (p, i) =>
        `<div class="runner ${p.id === id ? 'self' : ''}"><span class="rank">${i + 1}</span><span class="avatar" style="background:${p.color}">` +
        `</span><span class="name">${esc(p.name)} <span class="bot-tag">${p.bot ? 'BOT' : p.id === id ? 'TU' : ''}</span>` +
        `</span><span class="bar"><i style="width:${Math.min(100, (100 * p.x) / (room.level?.finish || 7000))}%;background:${p.color}">` +
        `</i></span><small>${p.spectator ? 'SPETTATORE' : p.eliminated ? 'ELIMINATO' : room.phase === 'lobby' ? (p.bot || p.ready || room.host === p.id ? 'PRONTO' : 'ATTESA') : p.finish !== null ? p.finish.toFixed(1) + ' s' : Math.floor((100 * p.x) / (room.level?.finish || 7000)) + '%'}` +
        `</small>` +
        `</div>`,
    )
    .join('');
  updateSpectator();
}
function syncKeys() {
  for (const action of Object.keys(input))
    input[action] = [...held].some((k) => keyMap[k] === action) || [...touch.values()].includes(action);
  input.charge ||= mouseCharging;
}
function clearInput() {
  mouseCharging = false;
  held.clear();
  touch.clear();
  for (const k of Object.keys(input)) {
    input[k] = false;
    pressed[k] = false;
  }
  pressed.cancelCharge = true;
}
addEventListener('keydown', (e) => {
  if (document.querySelector('#bestiary').open) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;
  if (e.code === 'Enter' && room) {
    e.preventDefault();
    chat.focus();
    return;
  }
  if (watching() && ['KeyQ', 'KeyE'].includes(e.code)) {
    cycleFollow(e.code === 'KeyQ' ? -1 : 1);
    return;
  }
  if (keyMap[e.code]) {
    e.preventDefault();
    if (!e.repeat) pressed[keyMap[e.code]] = true;
    held.add(e.code);
    syncKeys();
  }
});
canvas.addEventListener('pointerdown', (e) => {
  if (
    e.pointerType !== 'mouse' ||
    e.button !== 0 ||
    room?.phase !== 'race' ||
    watching() ||
    $('#bestiary').open
  )
    return;
  e.preventDefault();
  document.activeElement?.blur();
  canvas.setPointerCapture(e.pointerId);
  mouseCharging = true;
  pressed.cancelCharge = false;
  pressed.charge = true;
  syncKeys();
});
canvas.addEventListener('pointerup', (e) => {
  if (e.button === 0) {
    mouseCharging = false;
    syncKeys();
  }
});
canvas.addEventListener('pointercancel', clearInput);
canvas.addEventListener('lostpointercapture', () => {
  if (mouseCharging) clearInput();
});
document.addEventListener('focusin', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) clearInput();
});
addEventListener('keyup', (e) => {
  held.delete(e.code);
  syncKeys();
});
addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInput();
});
document.querySelectorAll('[data-key]').forEach((b) => {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, b.dataset.key);
    pressed[b.dataset.key] = true;
    if (b.dataset.key === 'charge') pressed.cancelCharge = false;
    syncKeys();
  };
  b.onpointerup = b.onlostpointercapture = (e) => {
    touch.delete(e.pointerId);
    syncKeys();
  };
  b.onpointercancel = clearInput;
});
$('#openBestiary').addEventListener('click', clearInput);
$('#invite').onclick = invite;
$('#leave').onclick = leave;
$('#follow').onchange = () => {
  followId = $('#follow').value;
  cam = Math.max(0, (room.players.find((p) => p.id === followId)?.x || 0) - 250);
};
$('#prevRunner').onclick = () => cycleFollow(-1);
$('#nextRunner').onclick = () => cycleFollow(1);
$('#sound').onclick = () => {
  muted = !muted;
  $('#sound').textContent = muted ? '♩' : '♫';
  toast(muted ? 'Audio disattivato' : 'Audio attivato');
};
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('.arena').requestFullscreen();
  } catch {
    toast('Schermo intero non disponibile.');
  }
};
function simulate(dt) {
  if (
    !room?.level ||
    room.phase !== 'race' ||
    !local ||
    watching() ||
    socket?.readyState !== WebSocket.OPEN
  ) {
    accumulator = 0;
    return;
  }
  accumulator += dt;
  while (accumulator >= DT) {
    accumulator -= DT;
    const command = {
      ...input,
      jump: input.jump || !!pressed.jump,
      dash: input.dash || !!pressed.dash,
      shove: input.shove || !!pressed.shove,
      charge: input.charge || !!pressed.charge,
      cancelCharge: !!pressed.cancelCharge,
    };
    pressed.jump = false;
    pressed.dash = false;
    pressed.shove = false;
    pressed.charge = false;
    pressed.cancelCharge = false;
    const packet = { seq: ++seq, input: command };
    pending.push(packet);
    if (pending.length > 120) {
      socket.close();
      return;
    }
    socket.send(JSON.stringify({ type: 'input', seq, ...command }));
    local.input = command;
    const previousDash = local.dashTime;
    step(local, room.level, DT, Math.max(0, (Date.now() + clockOffset - room.started) / 1000));
    if (local.dashTime > previousDash) {
      sound(500, 0.07);
      burst(local, local.color, 7);
    }
  }
  visualOffset.x *= Math.exp(-18 * dt);
  visualOffset.y *= Math.exp(-18 * dt);
}
function renderPlayers() {
  if (!room?.level)
    return [
      { x: 190, y: 406, color: '#c2f66b', name: 'TU', ground: true },
      { x: 262, y: 406, color: '#ae98e8', name: 'BOT PIXEL', bot: true, ground: true },
    ];
  const time = Date.now() + clockOffset - 100;
  let a = history[0],
    b = history.at(-1);
  for (let i = 1; i < history.length; i++)
    if (history[i].time >= time) {
      a = history[i - 1];
      b = history[i];
      break;
    }
  const alpha = a && b && b.time > a.time ? (time - a.time) / (b.time - a.time) : 1;
  return room.players
    .filter((p) => !p.spectator)
    .map((p) => {
      if (p.id === id && local && !watching())
        return { ...local, x: local.x + visualOffset.x, y: local.y + visualOffset.y };
      return interpolate(
        a?.players.find((x) => x.id === p.id),
        b?.players.find((x) => x.id === p.id) || p,
        alpha,
      );
    });
}
function observedLevel(level, t) {
  if (!watching() || history.length < 2) return level;
  const stamp = Date.now() + clockOffset - 100;
  let a = history[0],
    b = history.at(-1);
  for (let i = 1; i < history.length; i++)
    if (history[i].time >= stamp) {
      a = history[i - 1];
      b = history[i];
      break;
    }
  const alpha = b.time > a.time ? (stamp - a.time) / (b.time - a.time) : 1;
  return {
    ...level,
    actorTime: Math.max(0, t - 0.1),
    actors: b.actors.map((actor) =>
      interpolate(
        a.actors.find((old) => old.id === actor.id),
        actor,
        alpha,
      ),
    ),
  };
}
async function restore() {
  try {
    token = sessionStorage.getItem(STORE);
  } catch {}
  if (token) {
    try {
      const data = await api('session');
      id = data.id;
      receive(data.room);
      connect();
      window.history.replaceState({}, '', '?room=' + room.code);
      return;
    } catch {
      token = null;
      save(null);
    }
  }
  show();
}

function rect(x, y, w, h, c, r = 0) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
function tree(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 5 * size, y - 50 * size, 10 * size, 70 * size);
  ctx.beginPath();
  ctx.moveTo(x, y - 190 * size);
  for (let j = 0; j < 4; j++) {
    ctx.lineTo(x + (30 + j * 12) * size, y - (145 - j * 37) * size);
    ctx.lineTo(x + (17 + j * 10) * size, y - (150 - j * 37) * size);
  }
  ctx.lineTo(x - 67 * size, y - 30 * size);
  for (let j = 3; j >= 0; j--) {
    ctx.lineTo(x - (17 + j * 10) * size, y - (150 - j * 37) * size);
    ctx.lineTo(x - (30 + j * 12) * size, y - (145 - j * 37) * size);
  }
  ctx.closePath();
  ctx.fill();
}
function runner(p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const c = p.color;
  if (p.dashTime > 0) {
    ctx.globalAlpha = 0.2;
    rect(-p.facing * 30, 3, 24, 27, c, 5);
    ctx.globalAlpha = 0.4;
    rect(-p.facing * 15, 1, 24, 30, c, 5);
    ctx.globalAlpha = 1;
  }
  let a = p.dead > 0 ? 1 - p.dead / 0.85 : 0;
  if (p.dead > 0 && (p.deathType === 'lava' || p.deathType === 'acid' || p.deathType === 'flameJet')) {
    ctx.translate(0, 34 * a);
    ctx.scale(1 + a, Math.max(0.05, 1 - a));
    ctx.globalAlpha = 1 - a;
  }
  if (p.dead > 0 && ['laser', 'vertical', 'rotor', 'saw', 'sabotage'].includes(p.deathType)) {
    ctx.save();
    ctx.translate(-a * 35, -a * 12);
    ctx.rotate(-a);
    rect(0, 0, 24, 17, c, 5);
    rect(5, 7, 15, 7, '#233b29', 3);
    ctx.restore();
    ctx.translate(a * 30, a * 20);
    ctx.rotate(a);
    rect(0, 17, 24, 17, c, 3);
  } else {
    if (p.dead > 0) {
      ctx.globalAlpha = 1 - a;
      ctx.rotate(a * 5);
    }
    rect(0, 0, 24, 29, c, 6);
    rect(5, 7, 16, 9, '#243b2c', 3);
    rect(8, 9, 4, 3, '#e4faca', 1);
    rect(15, 9, 3, 3, '#e4faca', 1);
    const walk = p.ground && p.vx ? Math.sin(t * 22) * 3 : 0;
    rect(3, 27, 6, 7 + walk, c, 2);
    rect(16, 27, 6, 7 - walk, c, 2);
    rect(-4, 13, 5, 12, c, 2);
  }
  ctx.restore();
  if (!p.dead) {
    ctx.font = '10px "DM Sans",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.id === id ? '#e7ffd1' : '#bfcca9';
    ctx.fillText(p.name + (p.bot ? ' · BOT' : p.id === id ? ' · TU' : ''), p.x + 12, p.y - 13);
    if (p.id === id) {
      ctx.fillStyle = '#c2f66b';
      ctx.beginPath();
      ctx.moveTo(p.x + 8, p.y - 9);
      ctx.lineTo(p.x + 16, p.y - 9);
      ctx.lineTo(p.x + 12, p.y - 4);
      ctx.fill();
    }
  }
}
let last = performance.now();
function draw(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  simulate(dt);
  if (now - lastHud > 200) {
    updateHud();
    lastHud = now;
  }
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = H / 600,
    vw = W / scale;
  const theme = THEMES[(room?.round || 1) - 1],
    t =
      room?.ended ??
      (room?.started ? Math.max(0, (Date.now() + clockOffset - room.started) / 1000) : now / 1000),
    level = observedLevel(room?.level || preview, t);
  const ps = renderPlayers(),
    target = watching() ? ps.find((p) => p.id === followId) : ps.find((p) => p.id === id),
    desired = Math.max(0, Math.min((target?.x || 280) - vw * 0.27, Math.max(0, level.width - vw)));
  cam += (desired - cam) * (1 - Math.exp(-10 * dt));
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, theme.sky);
  grad.addColorStop(1, theme.mist);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.scale(scale, scale);
  if (level.biome === 'amber-prism') drawPrism(ctx, vw, t, cam);
  else {
    ctx.fillStyle = '#d6e4ad';
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(vw * 0.72, 120, 53, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    for (let layer = 0; layer < 3; layer++) {
      let spacing = 130 + layer * 60;
      for (let i = -2; i < Math.ceil(vw / spacing) + 3; i++) {
        let x = i * spacing - ((cam * (0.12 + layer * 0.14)) % spacing);
        tree(x, 450 + layer * 35, 1.1 + layer * 0.3, theme.trees[layer]);
      }
    }
    for (let i = 0; i < 25; i++) {
      ctx.fillStyle = '#d0e49a55';
      ctx.beginPath();
      ctx.arc(
        (i * 113.7 + Math.sin(t * 0.3 + i) * 20) % vw,
        70 + ((i * 67) % 400) + Math.cos(t + i) * 8,
        1.4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.translate(-cam, 0);
  for (const p of level.platforms) {
    if (p.crumbleId || !platformSolid(p, level, t) || p.x + p.w < cam || p.x > cam + vw) continue;
    if (level.biome === 'amber-prism') {
      drawPrismPlatform(ctx, p);
      continue;
    }
    rect(p.x, p.y, p.w, 660 - p.y, '#1a281e', 4);
    rect(p.x, p.y, p.w, 9, theme.grass, 3);
    rect(p.x, p.y + 8, p.w, 9, '#405832');
    for (let x = p.x + 12; x < p.x + p.w; x += 23) {
      ctx.strokeStyle = '#34422a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, p.y + 25);
      ctx.lineTo(x + 6, p.y + 33);
      ctx.lineTo(x + 3, p.y + 44);
      ctx.stroke();
    }
    for (let x = p.x + 4; x < p.x + p.w; x += 17) {
      ctx.strokeStyle = '#99ae64';
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(x - 2, p.y - 5 - (x % 5));
      ctx.stroke();
    }
  }
  for (const h of level.hazards) {
    const bounds = hazardBounds(h, level);
    if (bounds.x + bounds.w + 50 < cam || bounds.x - 50 > cam + vw) continue;
    const hazardTime = watching() ? Math.max(0, t - 0.1) : t,
      on = active(h, hazardTime, level.round),
      warn = warning(h, hazardTime, level.round);
    drawMovingHazard(ctx, h, hazardTime, level);
    drawNewObstacle(ctx, h, hazardTime, level);
    if (h.type === 'lava' || h.type === 'acid') {
      const acid = h.type === 'acid';
      rect(h.x, h.y, h.w, h.h, acid ? '#639a38' : '#d65b32');
      ctx.fillStyle = acid ? '#c0ee68' : '#ffb65d';
      ctx.beginPath();
      ctx.moveTo(h.x, h.y + 5);
      for (let x = 0; x <= h.w; x += 4) ctx.lineTo(h.x + x, h.y + Math.sin(x * 0.07 + t * 3) * 3);
      ctx.lineTo(h.x + h.w, h.y + 11);
      ctx.lineTo(h.x, h.y + 11);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(h.x + 10 + ((i * 31) % (h.w - 10)), h.y + 14 + ((i * 13 + t * 10) % 35), 3, 0, Math.PI * 2);
        ctx.strokeStyle = acid ? '#b8e768' : '#ffab54';
        ctx.stroke();
      }
    }
    if (h.type === 'spikes') {
      ctx.fillStyle = '#bec7b0';
      for (let x = h.x; x < h.x + h.w; x += 13) {
        ctx.beginPath();
        ctx.moveTo(x, h.y + h.h);
        ctx.lineTo(x + 6.5, h.y);
        ctx.lineTo(x + 13, h.y + h.h);
        ctx.fill();
        ctx.fillStyle = '#83977c';
      }
    }
    if (h.type === 'vertical') {
      rect(h.x - 6, h.y - 8, 19, 10, '#303d35', 3);
      rect(h.x - 6, h.y + h.h - 3, 19, 10, '#303d35', 3);
      ctx.globalAlpha = on ? 1 : warn ? 0.6 : 0.12;
      ctx.shadowColor = '#ff644d';
      ctx.shadowBlur = on ? 16 : 0;
      rect(h.x, h.y, h.w, h.h, '#ff7763', 2);
      rect(h.x + 2, h.y, 2, h.h, '#ffe6bb');
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    if (h.type === 'laser') {
      rect(h.x - 10, h.y - 13, 14, 31, '#28302b', 3);
      rect(h.x - 6, h.y - 6, 7, 18, on ? '#ff8a76' : '#7b6552', 2);
      ctx.globalAlpha = on ? 1 : warn ? 0.65 : 0.16;
      ctx.shadowColor = '#ff644d';
      ctx.shadowBlur = on ? 18 : 0;
      rect(h.x, h.y, h.w, h.h, '#ff7763', 2);
      rect(h.x, h.y + 2, h.w, 2, '#ffe1b3');
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    if (h.type === 'electric') {
      rect(h.x - 5, h.y + h.h - 4, 38, 9, '#4a5333', 3);
      ctx.globalAlpha = on ? 1 : warn ? 0.65 : 0.18;
      ctx.strokeStyle = '#e8ed88';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#d9f17f';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(h.x + 19, h.y);
      ctx.lineTo(h.x + 6, h.y + 22);
      ctx.lineTo(h.x + 22, h.y + 22);
      ctx.lineTo(h.x + 8, h.y + 48);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }
  drawMischief(ctx, level, t, cam, vw);
  drawFireballs(ctx, level, watching() ? Math.max(0, t - 0.1) : t);
  for (const p of level.pads) {
    rect(p.x, p.y, p.w, 8, '#c0f274', 3);
    ctx.strokeStyle = '#afdb7d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x + 20, p.y - 18, 12, 0, Math.PI * 2);
    ctx.moveTo(p.x + 20, p.y - 10);
    ctx.lineTo(p.x + 20, p.y - 25);
    ctx.moveTo(p.x + 14, p.y - 19);
    ctx.lineTo(p.x + 20, p.y - 25);
    ctx.lineTo(p.x + 26, p.y - 19);
    ctx.stroke();
  }
  const f = level.platforms.at(-1);
  rect(level.finish, f.y - 115, 5, 115, '#d4e2b8');
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 3; b++)
      rect(level.finish + 5 + a * 10, f.y - 115 + b * 10, 10, 10, (a + b) % 2 ? '#233421' : '#d9f4a4');
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#c3da9a';
  ctx.textAlign = 'left';
  ctx.fillText('TRAGUARDO', level.finish - 25, f.y - 130);
  rect(50, 410, 6, 30, '#97b264');
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#c3da9a';
  ctx.fillText('PARTENZA →', 50, 485);
  for (const p of ps) if (!p.eliminated) runner(p, t);
  for (const p of ps)
    if (!p.eliminated && !p.spectator) {
      drawShove(ctx, p);
      drawShoveImpact(ctx, p);
    }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    rect(p.x, p.y, 4, 4, p.color, 1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (room) {
    let remaining = Math.max(0, 180 - (room.ended ?? t));
    if (['lobby', 'countdown'].includes(room.phase)) remaining = 180;
    $('#timer').textContent =
      String(Math.floor(remaining / 60)).padStart(2, '0') +
      ':' +
      String(Math.floor(remaining % 60)).padStart(2, '0');
    $('.timer').classList.toggle('urgent', remaining < 30);
    if (room.phase === 'countdown' && $('#countdown'))
      $('#countdown').textContent = Math.max(1, Math.ceil((room.started - Date.now() - clockOffset) / 1000));
  }
  if ($('#nextRound') && room?.nextAt)
    $('#nextRound').textContent =
      'Prossimo round tra ' +
      Math.max(0, Math.ceil((room.nextAt - Date.now() - clockOffset) / 1000)) +
      ' secondi…';
  const event = room?.phase === 'race' ? finaleEvent(room.round, t) : null,
    banner = $('#finaleEvent');
  banner.hidden = !event;
  if (event) {
    const text =
      (event.active ? '' : 'TRA ' + Math.ceil(event.starts - t) + 's · ') +
      event.label +
      (event.active ? ' · ' + Math.ceil(event.ends - t) + 's' : '') +
      (event.type === 'wind' ? (event.wind > 0 ? ' →' : ' ←') : '');
    if (banner.textContent !== text) banner.textContent = text;
    banner.classList.toggle('active', event.active);
  }
  const cooldown = local?.dashCooldown || 0;
  $('#dashStatus').textContent = watching()
    ? 'Q / E · cambia runner'
    : cooldown > 0.05
      ? 'SCATTO ' + cooldown.toFixed(1) + 's'
      : 'SCATTO PRONTO · SHIFT / X';
  $('#dashStatus').classList.toggle('ready', cooldown <= 0.05);
  const shoveCooldown = local?.shoveCooldown || 0;
  $('#shoveStatus').hidden = watching();
  $('#shoveStatus').textContent = local?.charging
    ? 'CARICA ' + Math.round(local.chargeTime * 100) + '% · RILASCIA!'
    : shoveCooldown > 0.05
      ? 'SPINTA ' + shoveCooldown.toFixed(1) + 's'
      : 'TIENI CLIC SX · CARICA SPINTA';
  $('#shoveStatus').classList.toggle('ready', shoveCooldown <= 0.05);
  $('#shoveTouch').textContent = local?.charging
    ? Math.round(local.chargeTime * 100) + '%'
    : shoveCooldown > 0.05
      ? Math.ceil(shoveCooldown) + 's'
      : 'SPINGI';
  requestAnimationFrame(draw);
}
restore();
requestAnimationFrame(draw);
