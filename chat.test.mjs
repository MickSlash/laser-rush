import test from 'node:test';
import assert from 'node:assert/strict';
import { appendChat } from './chat.mjs';
import { player } from './game.mjs';
test('chat: identità autentica, testo normalizzato, limiti e cronologia separata', () => {
  const room = {},
    other = {},
    p = player('a', 'Alice', 0),
    rate = {};
  const result = appendChat(room, p, '  Ciao\nrunner!  ', 1000, rate);
  assert.equal(result.message.text, 'Ciao runner!');
  assert.equal(result.message.playerId, 'a');
  assert.equal(result.message.name, 'Alice');
  assert.equal(other.chat, undefined);
  assert.ok(appendChat(room, p, ' ', 1001, rate).error);
  assert.ok(appendChat(room, p, 'a'.repeat(241), 1002, rate).error);
  assert.ok(appendChat(room, p, {}, 1003, rate).error);
  for (let i = 0; i < 3; i++) assert.ok(appendChat(room, p, 'ciao', 1100 + i, rate).message);
  assert.ok(appendChat(room, p, 'spam', 1200, rate).error);
  assert.ok(appendChat(room, p, 'riprendo', 6100, rate).message);
  for (let i = 0; i < 60; i++) appendChat(room, p, 'messaggio ' + i, 12000 + i * 5001, rate);
  assert.equal(room.chat.length, 50);
  assert.equal(room.chat.at(-1).text, 'messaggio 59');
});
