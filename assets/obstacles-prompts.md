# Sprite degli ostacoli

Creati con il tool imagegen integrato, usando come riferimento il disegno dell'autore il disegno originale degli ostacoli. Quattro generazioni separate. PNG originali RGBA 1254×1254 con trasparenza reale; il renderer seleziona il rettangolo utile e li ridimensiona senza modificare i file.

| File | Variante e comportamento |
|---|---|
| flame-jet.png | Fiamma rossa con ugello in mattoni, accensione intermittente e preavviso |
| emerald-shard.png | Scheggia verde sfaccettata, oscillazione orizzontale e verticale; è pericolosa |
| hanging-fang.png | Mattone con due zanne grigie diverse, caduta annunciata e risalita |
| toothed-ramp.png | Cuneo in mattoni con quattro punte chiare, ostacolo da saltare |

## Prompt comune

Use case: stylized-concept. Asset type: production-ready 2D platform game sprite. Reference image role: original user's obstacle drawing for shapes and palette only. Create a NEW adapted variant of **[subject]**. Keep the handmade thick nearly black outlines, ochre brick joints and lightly grainy flat cartoon shading from the reference. Clean readable silhouette at 64 pixels. Frame tightly with a small transparent margin; entire object visible, centered. Actual TRANSPARENT alpha background, no beige paper, no glow, no ground, no shadows outside object, no checkerboard, no text, no watermarks, no extra objects. Square image. Preserve its recognizable original design while making it suitable for a fast side-scrolling game.

## Soggetti dei quattro prompt

1. a single RED FLAME emerging from a squat brown brick nozzle, four long organic tongues of red fire, dark burgundy inner fire. Isolated side-view game hazard, NOT a sheet, one object.
2. a single long sharp GREEN EMERALD SHARD, tilted slightly to the right, faceted green triangles inside a dark thick outline, dangerous flying crystal. Isolated side-view game hazard, one object.
3. a single BROWN RECTANGULAR BRICK BLOCK with TWO GREY DOWNWARD POINTING TRIANGULAR FANGS attached underneath, one fang longer than the other, like the top left of the reference. Isolated side-view game ceiling crusher, one object.
4. a single low BROWN BRICK WEDGE, ramp slopes UP to the RIGHT, with FOUR CREAM TRIANGULAR SPIKES along the slope, like the bottom right of the reference. Isolated side-view game trap, one object.

La nuova finale è disegnata via Canvas in prism-art.mjs, ispirata alla foto un disegno originale: vetro ambrato, montagne argentate, sfere e vortice. Non utilizza una copia fotografica come sfondo.
