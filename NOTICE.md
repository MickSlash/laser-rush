# Artwork and third-party notices

The source code is released under the MIT licence (see `LICENSE`).

## Artwork in `assets/`

The enemy and obstacle sprites come from original drawings by the author (MickSlash), made for this game. Some are copied unchanged, others
were cut out from their background or redrawn as game sprites with an image-generation tool; the prompts and the
source of each file are listed in `assets/README.md` and `assets/obstacles-prompts.md`. The saw, the shove hands and
the final "prism" stage are drawn in code with Canvas (`enemies.mjs`, `shove-art.mjs`, `prism-art.mjs`).

The artwork is © 2026 MickSlash and is **not** covered by the MIT licence: you may run and modify the game, but do
not reuse the drawings in other projects without permission.

## Fonts

The page loads display fonts from Google Fonts when they are reachable (they are distributed by Google under their
own open licences); otherwise it falls back to the system fonts. No font file is included in this repository.

## Libraries

[`ws`](https://github.com/websockets/ws) (MIT) at run time and [Prettier](https://prettier.io) (MIT) for
formatting; exact versions in `package-lock.json`.
