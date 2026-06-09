// ---- Rendering ----------------------------------------------------------------
"use strict";

const Renderer = (() => {
  let canvas, ctx;

  function init(cv) {
    canvas = cv;
    ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;
  }

  function drawTile(t, c, r, editorMode) {
    const x = c * TILE, y = r * TILE;
    switch (t) {
      case T.BRICK: ctx.drawImage(Sprites.brick, x, y); break;
      case T.SOLID: ctx.drawImage(Sprites.solid, x, y); break;
      case T.LADDER: ctx.drawImage(Sprites.ladder, x, y); break;
      case T.ROPE: ctx.drawImage(Sprites.rope, x, y); break;
      case T.GOLD: ctx.drawImage(Sprites.gold, x, y); break;
      case T.EXIT:
        if (Game.exitRevealed) {
          ctx.drawImage(Sprites.ladder, x, y);
        } else if (editorMode) {
          ctx.globalAlpha = 0.35;
          ctx.drawImage(Sprites.ladder, x, y);
          ctx.globalAlpha = 1;
        }
        break;
    }
  }

  function drawHole(h) {
    const x = h.c * TILE, y = h.r * TILE;
    // hole background
    ctx.fillStyle = "#000";
    ctx.fillRect(x, y, TILE, TILE);
    let cover = 0; // fraction of brick drawn (from bottom up for digging, top down for filling)
    if (h.phase === "digging") {
      cover = 1 - h.t / HOLE_DIG_TIME;
      const hgt = Math.floor(TILE * cover);
      if (hgt > 0) ctx.drawImage(Sprites.brick, 0, TILE - hgt, TILE, hgt, x, y + TILE - hgt, TILE, hgt);
    } else if (h.phase === "filling") {
      cover = h.t / HOLE_FILL_TIME;
      const hgt = Math.floor(TILE * cover);
      if (hgt > 0) ctx.drawImage(Sprites.brick, 0, 0, TILE, hgt, x, y, TILE, hgt);
    } else if (h.phase === "open") {
      // crumbling edge shimmer just before filling
      const remain = HOLE_OPEN_TIME - h.t;
      if (remain < 1.2 && Math.floor(remain * 8) % 2 === 0) {
        ctx.fillStyle = "rgba(216, 80, 47, 0.5)";
        ctx.fillRect(x, y, TILE, 4);
      }
    }
  }

  function pickFrame(set, e) {
    const f = Math.floor(e.animT * 8) % 2 === 0;
    switch (e.state) {
      case "run": return e.dir < 0 ? (f ? set.runA_L : set.runB_L) : (f ? set.runA : set.runB);
      case "climb": return f ? set.climbA : set.climbB;
      case "rope": return f ? set.hangA : set.hangB;
      case "fall": return set.fall;
      case "dig": return e.digDir < 0 ? set.digL : set.digR;
      case "trapped": return f ? set.climbA : set.climbB;
      case "climbout": return f ? set.climbA : set.climbB;
      default: return e.dir < 0 ? set.runA_L : set.runA;
    }
  }

  function drawEntity(e, set) {
    if (e.dead) return;
    const img = pickFrame(set, e);
    ctx.drawImage(img, Math.round(e.x), Math.round(e.y));
  }

  function render(editorMode, editorState) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const hole = Game.holeAt(c, r);
        if (hole) { drawHole(hole); continue; }
        drawTile(Game.grid[r][c], c, r, editorMode);
      }
    }

    if (!editorMode) {
      // entities
      for (const e of Game.enemies) {
        drawEntity(e, e.carrying ? Sprites.guardGold : Sprites.guard);
      }
      drawEntity(Game.player, Sprites.player);
    } else {
      // editor markers
      const es = editorState;
      if (es.player) {
        ctx.drawImage(Sprites.player.runA, es.player.c * TILE, es.player.r * TILE);
      }
      for (const en of es.enemies) {
        ctx.drawImage(Sprites.guard.runA, en.c * TILE, en.r * TILE);
      }
      // grid lines
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath(); ctx.moveTo(c * TILE + 0.5, 0); ctx.lineTo(c * TILE + 0.5, ROWS * TILE); ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath(); ctx.moveTo(0, r * TILE + 0.5); ctx.lineTo(COLS * TILE, r * TILE + 0.5); ctx.stroke();
      }
      // hovered cell highlight
      if (es.hover) {
        ctx.strokeStyle = "#ffd23f";
        ctx.lineWidth = 2;
        ctx.strokeRect(es.hover.c * TILE + 1, es.hover.r * TILE + 1, TILE - 2, TILE - 2);
      }
    }
  }

  return { init, render };
})();
