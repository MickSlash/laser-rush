import { randomBytes } from 'node:crypto';
export const CHAT_LIMIT = 50;
// Identity comes exclusively from the authenticated session, never from a message payload.
export function appendChat(room, player, text, now, rate) {
  if (typeof text !== 'string') return { error: 'Scrivi un messaggio.' };
  text = text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
  if (!text) return { error: 'Scrivi un messaggio.' };
  if ([...text].length > 240) return { error: 'Massimo 240 caratteri per messaggio.' };
  if (!rate.since || now - rate.since >= 5000) {
    rate.since = now;
    rate.count = 0;
  }
  if (rate.count >= 4) return { error: 'Troppi messaggi: aspetta qualche secondo.' };
  rate.count++;
  const message = {
    id: randomBytes(8).toString('hex'),
    playerId: player.id,
    name: player.name,
    color: player.color,
    spectator: player.spectator,
    text,
    at: now,
  };
  room.chat ??= [];
  room.chat.push(message);
  if (room.chat.length > CHAT_LIMIT) room.chat.shift();
  return { message };
}
