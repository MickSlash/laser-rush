# Laser Rush

A browser platform racer for up to eight players — humans, bots and spectators — with an authoritative
real-time server, client-side prediction and five procedurally generated rounds.

**Play it: <https://laser-rush.onrender.com>** (free hosting: the first load after a quiet period can take
20–60 seconds while the server wakes up). [Italiano](README.it.md)

![A round with seven bots](docs/media/gameplay.gif)

## What it does

- **Multiplayer rooms.** Create a room, share the invite code, fill the empty seats with bots of three skill
  levels, or join as a spectator and follow any runner.
- **Five rounds, one tournament.** Each round is generated from a shared seed: three minutes to reach the flag,
  qualify or be eliminated, then a longer final with timed events (low gravity, side wind, faster lasers).
- **Things that want you dead.** Rotating and fixed lasers, a saw on a rail, crumbling platforms, player-triggered
  sabotage lasers and 16 animated enemies that chase, charge or shoot.
- **Players against players.** A charged shove can knock rivals into traps; the end-of-round recap counts shoves
  and knock-outs and awards a medal.
- **Room chat** for players and spectators, and touch controls on phones.

| Lobby | Race |
|---|---|
| ![Room with bots](docs/media/room.jpg) | ![Race in the electric forest](docs/media/race.jpg) |

## How the netcode works

```mermaid
sequenceDiagram
  participant C as Browser (each player)
  participant S as Node server (authoritative)
  C->>S: inputs over WebSocket, 60 Hz
  Note over S: fixed-step simulation at 60 Hz<br/>(players, bots, enemies, traps)
  S-->>C: room state, 20 Hz
  Note over C: local runner predicted immediately,<br/>unconfirmed inputs replayed after each update
  Note over C: other runners interpolated<br/>with a 100 ms buffer
```

- **The server decides.** It runs the simulation at a fixed 60 Hz step and never accepts positions from a
  client: clients only send inputs. Shove strength and cooldowns are computed on the server too.
- **The client feels instant.** The local runner moves on input; when an authoritative update arrives the client
  replays the inputs that are still unconfirmed and smooths any correction. Other runners are drawn 100 ms in the
  past and interpolated, so they move smoothly despite the 20 Hz updates.
- **Same rules for everyone.** Levels, physics and traps are deterministic from the round seed and shared by server
  and browser; enemies chase the nearest runner, so only the server simulates them. Bots use the same movement and
  collisions as humans, with deterministic reaction mistakes that depend on their skill level.
- **Sessions survive hiccups.** Each player gets a secret session token separate from the public id; after a page
  reload or a short disconnection the player has 60 seconds to come back to the same seat.
- **Abuse limits.** Origin check on HTTP and WebSocket requests, limits on message rate, room creation, payload
  size and input queues, chat shown as literal text (4 messages every 5 seconds, 240 characters each).

## Tech stack

Node.js 22 (ES modules) and the [`ws`](https://github.com/websockets/ws) library on the server — its only runtime
dependency. Plain HTML, CSS and Canvas 2D in the browser, no framework and no build step. Tests use the built-in
`node:test` runner. Deployed on Render (`render.yaml` blueprint, health check on `/health`).

## Run it locally

```bash
npm ci
npm start        # http://127.0.0.1:3000
```

Create a room, choose how many bots and how good they are, press **Applica**, then **Avvia la gara**.
Controls: A/D or arrows to move, Space/W/↑ to jump, Shift/X to dash, hold the left mouse button to charge a
shove, Enter for chat. Other devices on the same network can join at `http://<your-pc-ip>:3000`.

The full rules and mechanics are documented (in Italian) in [docs/REGOLE.md](docs/REGOLE.md).

## Tests

```bash
npm test
```

38 tests, all passing on 30/11/2026 (about 1–2 minutes). They include:

- 500 generated tracks and 1,500 races with bots and active enemies, checking that at least 90% of sampled tracks
  are completed at every bot level;
- physics and rules: collisions, respawn, dash, jump tolerance, deadlines, the five rounds, spectators;
- netcode: interpolation and replay of unconfirmed inputs;
- one end-to-end scenario with real WebSocket clients that checks authentication, host permissions, bots, ready state, spectators,
  reconnection, host handover, a real shove between two clients and rejection of client-sent shove values.

`npm run format:check` verifies the code style (Prettier).

## Status and limits

Playable online since September 2026. Rooms live in memory on a single instance: a restart of the free host clears
them, and scaling to several servers would need room assignment between instances. Online smoothness depends on
ping and on the free plan; the tests are not a capacity benchmark.

## How it was built

Designed and directed by me — game rules, monsters, traps and the art direction — and developed with AI coding
agents, which wrote most of the code under my specifications and reviews; I checked the results in the browser. The enemy and obstacle sprites come from my own drawings, cut out or adapted with an
image-generation tool; sources and prompts are listed in [assets/README.md](assets/README.md) and
[assets/obstacles-prompts.md](assets/obstacles-prompts.md).

## Licence

Code: [MIT](LICENSE). Artwork in `assets/`: see [NOTICE.md](NOTICE.md).
