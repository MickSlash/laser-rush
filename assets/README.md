# Sprite dei nemici

Creati con lo strumento integrato Imagegen il 16 settembre 2026 a partire dalle immagini fornite dall'utente. Output PNG con alpha reale, copiati nel progetto senza alterare i file originali. Animazione procedurale per parti in enemies.mjs.

- skull.png: riferimento «Generated Image September 16, 2026 - 3_15PM.jpg».
- beast.png: riferimento «Generated Image September 16, 2026 - 3_14PM.jpg».
- Motosega: disegno Canvas in enemies.mjs basato sullo schizzo a penna blu; non usa un asset raster generato.

# Prompt utilizzati

## beast-actions.png

Atlante con sei pose di corsa e attacco, generato con Imagegen integrato a partire da beast.png. I rettangoli dei fotogrammi sono definiti in enemies.mjs; la posa di attacco ha una cella più larga per includere l'artigliata.

Create a game animation atlas from the reference monster. Six small pixel-art poses arranged in 3 columns and 2 rows on a TRANSPARENT PNG canvas. Canvas 1536x1024, cells 512x512. Each pose maximum 360px wide and 380px tall, perfectly contained inside its cell, with large empty transparent margins. Top row running frames 1, 2, 3. Bottom row attack ready, attack slash, attack recovery. Face right. Keep exactly this rat-cat monster, tan skin, pale eyes, necklace, ragged gray pants and brown tail. Six complete isolated cutouts with actual alpha transparency. No scenery. No background texture. No shadows. No text.

## skull.png

Use case: background-extraction. Input image is the edit target. Create a game-ready PNG cutout of this exact olive skull with spiral eye sockets, six round forehead eyes, long teeth, root crown and six side legs. Preserve its pixel art design, palette, proportions and distinctive details faithfully. Remove the entire baked checkerboard background, including between limbs, and use REAL alpha transparency, no checkerboard or solid backdrop. One full-body front-facing monster centered, fully contained with 4 percent transparent padding, no text, no shadows outside silhouette. Complete any cropped extremities faithfully. This is a sprite for a 2D platform game. Do not redesign.

## beast.png

Use case: background-extraction. Input image is the edit target. Create a game-ready PNG cutout of this exact tan humanoid rat-cat monster, pale eyes, whiskers, fangs, necklace, ragged gray pants, long brown tail. Preserve its pixel art design, palette, proportions and distinctive details faithfully. Remove the entire baked checkerboard background, including between limbs, and use REAL alpha transparency, no checkerboard or solid backdrop. One full-body front-facing monster centered, fully contained with 4 percent transparent padding, no text, no shadows outside silhouette. Complete any cropped extremities faithfully. This is a sprite for a 2D platform game. Do not redesign.

## Collezione di 16 disegni — 16 settembre 2026

I disegni sono forniti dall’utente. Undici PNG sono copiati senza alterazioni; cinque hanno lo sfondo estratto con lo strumento integrato imagegen (modalità edit, background-extraction). Alpha verificato nei file risultanti. Tutti i file finali sono salvati in `C:/Codice/LASER_GAME/assets/`. Le animazioni sono rig per parti Canvas in `creature-art.mjs`, non fotogrammi raster generati.

| Nemico | File finale | Originale su H:/ | Preparazione |
|---|---|---|---|
| Corona Cometa | crown.png | 9C2A3AF1-396C-4795-80CB-AF7FAEEEA9BB.png | imagegen: ritaglio trasparente |
| Spettro Urlante | ghost.png | B75F69A1-A1F3-47E7-9804-362EF2CDCCB2.png | imagegen: ritaglio trasparente |
| Squalomorfo | shark.png | B2C91C8B-E146-444D-8024-81118C1D9670.png | imagegen: ritaglio trasparente |
| Braciere Volante | ember.png | IMG_0617.PNG | imagegen: ritaglio trasparente |
| Batterpipistrello | battery.png | 78EC9F2F-5855-4BF3-B8E8-400D0B31777D.png | PNG originale |
| Canniblocco | cannon.png | 6952E3BA-42F9-4E2F-8BB8-38E9D5C9FF30.png | PNG originale |
| Titanomech | mech.png | 8D04F9A5-FE13-495A-ACF3-893F1021DB1B.png | PNG originale |
| Polpociclope | octopus.png | 82CAB5D6-117A-4728-9354-A0A827F3FB4E.png | PNG originale |
| Mordipelo | fur.png | 216629AD-3873-48F1-943D-82CB7A1F4136.png | PNG originale |
| Trampoliere | stilts.png | C9EC68E9-9D99-4679-B97A-6A5D3CAE7E0A.png | PNG originale |
| Sentinella | turret.png | 3D8D4067-8916-4650-9300-43FCE4F5E5A2.png | PNG originale |
| Moscaocchio | fly.png | 77845A55-25B3-448D-BE53-03B299585E0B.png | PNG originale |
| Ciclopugno | cyclops.png | E3B0C8CB-685D-44D2-8A57-9808CB6F8043.png | PNG originale |
| Pirata Zannuto | pirate.png | BC1A2E0D-6216-47B3-B59F-CF5B67AC1352.png | PNG originale |
| Occhio Arcano | eye.png | 49618198-2F1F-4B47-BB61-BDEF094C6679.png | PNG originale |
| Fenditura | rift.png | 2CDE1880-25B8-4475-8ADF-DC4F5776642E.png | imagegen: ritaglio trasparente |

Prompt identico per ognuno dei cinque ritagli, con il rispettivo originale come edit target:

> Use case: background-extraction. Edit target: the supplied drawing. Create a game-ready cutout of this EXACT character on a genuinely transparent RGBA background. Remove only the backdrop and ground shadow. Preserve original colors, thick outlines, texture, anatomy, all details, pose and proportions. Keep the whole character including flames, tails or floating shards. Center within frame with small transparent margins. No checkerboard painted into image, no replacement background, no text, no new details.

## Nuovi ostacoli
Quattro sprite RGBA generati dal disegno dell'utente: flame-jet.png, emerald-shard.png, hanging-fang.png e toothed-ramp.png. Prompt e provenienza in [obstacles-prompts.md](obstacles-prompts.md).
