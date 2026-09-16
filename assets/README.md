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
