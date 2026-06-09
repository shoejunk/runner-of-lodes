# Runner of Lodes

A complete, browser-based homage to the classic 1980s "dig-and-run" arcade puzzle genre,
built entirely with HTML5 Canvas and vanilla JavaScript. No build step, no dependencies.

## Play

Open `index.html` in any modern browser, or serve the folder:

```
python -m http.server 8000
```

then visit http://localhost:8000.

## How to play

- **Move:** Arrow keys or WASD (up/down climbs ladders, down releases from ropes)
- **Dig left / right:** `Z` / `X` — digs through diggable brick diagonally below you
- Collect **all gold**. When the last piece is taken, a hidden **exit ladder** appears —
  climb it to the very top of the screen to win.
- **Guards** chase you. If one touches you, you lose a life (5 per game).
- Dig holes to trap guards. A trapped guard **drops any gold it carries** on the edge
  of the hole. You can safely **walk across a trapped guard's head**.
- Holes **refill after a few seconds**. A guard buried by a refilling hole dies and
  respawns at the top of the screen. If *you* are buried — you die.
- Guards may **pick up one piece of gold** as they walk over it; trap them to get it back.
- **Brick** is diggable; **stone slabs** are not. You can't dig when a brick, ladder
  or gold sits directly on top of the target brick.

## Level editor

Click **EDIT** in the top bar:

- Pick a tool from the palette (brick, solid stone, ladder, rope, hidden exit ladder,
  gold, player start, guard, erase) and click/drag on the grid to paint.
  Right-click erases.
- **SAVE** stores the level in your browser (localStorage) — it loads automatically next time.
- **TEST PLAY** saves and immediately plays the level.
- **CLEAR** empties the board (keeps a solid floor), **RESET TO DEFAULT** restores the
  built-in level.
- **EXPORT / IMPORT** moves levels around as JSON text (copied to your clipboard).

A valid level needs a player start, at least one gold piece, and at least one
exit-ladder tile.

## Files

- `index.html` / `style.css` — page shell and UI
- `js/levels.js` — tile constants, default level, storage helpers
- `js/sprites.js` — procedurally drawn pixel-art sprites and tiles
- `js/audio.js` — WebAudio sound effects
- `js/game.js` — core state, physics, digging/holes, player logic
- `js/enemies.js` — guard AI (BFS pathfinding, traps, gold carrying)
- `js/render.js` — canvas renderer
- `js/editor.js` — level editor
- `js/main.js` — game loop, input, UI wiring
