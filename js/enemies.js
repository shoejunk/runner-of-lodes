// ---- Guard AI ---------------------------------------------------------------
"use strict";

// Called when a guard lands inside an open dug hole
function enemyFellInHole(game, e, c, r) {
  e.falling = false;
  e.state = "trapped";
  e.trapTimer = 0;
  e.target = null;
  game.score += 150;
  Sound.trap();
  // drop carried gold on the tile above the hole
  if (e.carrying) {
    e.carrying = false;
    const dr = r - 1, dc = c;
    if (game.cellAt(dc, dr) === T.EMPTY) {
      game.grid[dr][dc] = T.GOLD;
    } else {
      // find nearest empty neighbour
      const opts = [[dc - 1, dr], [dc + 1, dr], [dc, dr - 1]];
      for (const [oc, or] of opts) {
        if (or >= 0 && oc >= 0 && oc < COLS && game.cellAt(oc, or) === T.EMPTY) {
          game.grid[or][oc] = T.GOLD;
          break;
        }
      }
    }
  }
}

// BFS over the movement graph (respects gravity) to find next step toward player.
// IMPORTANT: guards plan as if dug holes do not exist (classic behaviour) — so they
// blindly walk over holes and fall in.
function planPath(game, e) {
  const sc = Math.round(e.x / TILE), sr = Math.round(e.y / TILE);
  const pc = Math.round(game.player.x / TILE), pr = Math.round(game.player.y / TILE);
  if (sc === pc && sr === pr) return null;

  // hole-blind solidity
  function blockedPlan(c, r) {
    if (c < 0 || c >= COLS) return true;
    if (r < 0) return false;
    if (r >= ROWS) return true;
    const t = game.grid[r][c];
    return t === T.BRICK || t === T.SOLID;
  }
  function supportedPlan(c, r) {
    if (blockedPlan(c, r + 1)) return true;
    if (game.isLadderAt(c, r + 1) || game.isLadderAt(c, r)) return true;
    if (game.isRopeAt(c, r)) return true;
    return false;
  }
  // where does a guard end up if placed at (c,r)? (hole-blind gravity)
  function settle(c, r) {
    let rr = r;
    while (rr < ROWS - 1) {
      if (game.isLadderAt(c, rr) || game.isRopeAt(c, rr)) break;
      if (blockedPlan(c, rr + 1)) break;
      if (game.isLadderAt(c, rr + 1)) break;
      rr++;
    }
    return rr;
  }

  const key = (c, r) => r * COLS + c;
  const prev = new Map();
  const start = key(sc, sr);
  prev.set(start, -1);
  const queue = [[sc, sr]];
  let found = null;
  let iter = 0;

  while (queue.length && iter < 900) {
    iter++;
    const [c, r] = queue.shift();
    if (c === pc && r === pr) { found = key(c, r); break; }

    const moves = [];
    const onLadder = game.isLadderAt(c, r);
    const onRope = game.isRopeAt(c, r);
    const supported = supportedPlan(c, r) || onLadder || onRope;

    if (!supported) {
      // forced fall
      moves.push([c, settle(c, r)]);
    } else {
      // left / right
      for (const d of [-1, 1]) {
        const nc = c + d;
        if (nc < 0 || nc >= COLS) continue;
        if (blockedPlan(nc, r)) continue;
        moves.push([nc, settle(nc, r)]);
      }
      // up
      if (onLadder && !blockedPlan(c, r - 1) && r > 0) moves.push([c, r - 1]);
      // down (climb down ladder or drop from rope/edge)
      if (!blockedPlan(c, r + 1) && r < ROWS - 1) moves.push([c, settle(c, r + 1)]);
    }

    for (const [nc, nr] of moves) {
      const k = key(nc, nr);
      if (!prev.has(k)) {
        prev.set(k, key(c, r));
        queue.push([nc, nr]);
      }
    }
  }

  if (found === null) {
    // fallback: nothing reachable — wander toward player horizontally
    return null;
  }
  // reconstruct first step
  let cur = found;
  while (prev.get(cur) !== start && prev.get(cur) !== -1) cur = prev.get(cur);
  if (prev.get(cur) === -1) return null;
  return { c: cur % COLS, r: Math.floor(cur / COLS) };
}

function updateEnemy(game, e, dt) {
  if (e.dead) return;
  e.animT += dt;

  const c = Math.round(e.x / TILE), r = Math.round(e.y / TILE);

  // --- trapped in a hole ---
  if (e.state === "trapped") {
    e.trapTimer += dt;
    const h = game.holeAt(c, r);
    if (!h) {
      // hole vanished without crushing (shouldn't happen) — climb out fast
      e.state = "stand";
      return;
    }
    if (e.trapTimer >= TRAP_TIME) {
      // pick the side to hop out to (prefer toward player, must be passable)
      const prefer = game.player.x > e.x ? 1 : -1;
      let outDir = 0;
      for (const d of [prefer, -prefer]) {
        if (!game.isBlocked(c + d, r - 1)) { outDir = d; break; }
      }
      e.state = "climbout";
      e.outC = c + (outDir || 0);
      e.outR = r - 1;
      e.trapTimer = 0;
    }
    return;
  }

  // --- climbing out of a hole (diagonal hop to the neighbouring tile) ---
  if (e.state === "climbout") {
    const tx = e.outC * TILE, ty = e.outR * TILE;
    const sp = ENEMY_SPEED * 0.8 * dt;
    if (e.y > ty) e.y = Math.max(ty, e.y - sp);
    else if (e.x !== tx) {
      const d = Math.sign(tx - e.x);
      e.x += d * sp;
      if ((d > 0 && e.x >= tx) || (d < 0 && e.x <= tx)) e.x = tx;
    }
    if (e.y === ty && e.x === tx) {
      e.state = "stand";
      e.target = null;
      e.replan = 0.4; // brief pause before chasing again
      e.dir = game.player.x > e.x ? 1 : -1;
    }
    return;
  }

  // --- gold pickup (one piece max, chance on entering a gold cell) ---
  const alignedX = Math.abs(e.x - c * TILE) < 1;
  const alignedY = Math.abs(e.y - r * TILE) < 1;
  if (alignedX && alignedY && !e.carrying && game.cellAt(c, r) === T.GOLD) {
    if (e.lastGoldCell !== c + "," + r) {
      e.lastGoldCell = c + "," + r;
      if (Math.random() < 0.3) {
        e.carrying = true;
        game.grid[r][c] = T.EMPTY;
      }
    }
  } else if (e.lastGoldCell && (Math.abs(e.x - c * TILE) > 2 || game.cellAt(c, r) !== T.GOLD)) {
    e.lastGoldCell = null;
  }

  // --- falling ---
  const onLadder = game.isLadderAt(c, r);
  const onRope = game.isRopeAt(c, r) && alignedY;
  if (!e.falling && alignedY && !onLadder && !onRope && !game.hasSupport(c, r, e)) {
    e.falling = true;
  }
  if (e.falling) {
    game.applyFall(e, dt);
    if (e.state !== "trapped") e.state = e.falling ? "fall" : "stand";
    return;
  }

  // --- plan & follow path ---
  e.replan -= dt;
  if (e.replan <= 0 || !e.target) {
    e.replan = 0.35 + Math.random() * 0.2;
    e.target = planPath(game, e);
  }

  let tdx = 0, tdy = 0;
  if (e.target) {
    tdx = e.target.c - c;
    tdy = e.target.r - r;
    if (tdx === 0 && tdy === 0) {
      e.target = null;
    }
  }
  if (!e.target) {
    // simple pursuit fallback
    const pc = Math.round(game.player.x / TILE);
    tdx = pc === c ? 0 : (pc > c ? 1 : -1);
    tdy = 0;
  }

  // avoid stacking: don't walk into another guard
  const blockByGuard = (nc, nr) => {
    for (const o of game.enemies) {
      if (o === e || o.dead) continue;
      const oc = Math.round(o.x / TILE), orr = Math.round(o.y / TILE);
      if (oc === nc && orr === nr && o.state !== "trapped") return true;
    }
    return false;
  };

  let moved = false;
  if (tdy < 0) {
    if (!blockByGuard(c, r - 1)) {
      moved = game.moveVert(e, -1, dt);
      if (moved) e.state = "climb";
    }
  } else if (tdy > 0) {
    if (!blockByGuard(c, r + 1)) {
      moved = game.moveVert(e, 1, dt);
      if (moved) e.state = "climb";
    }
  } else if (tdx !== 0) {
    const dir = tdx > 0 ? 1 : -1;
    if (!blockByGuard(c + dir, r)) {
      moved = game.moveHoriz(e, dir, dt);
      e.dir = dir;
      if (moved) e.state = onRope ? "rope" : "run";
    }
  }

  if (!moved) {
    e.state = onRope ? "rope" : onLadder ? "climb" : "stand";
    // path is stale (blocked) — force replan soon
    e.replan = Math.min(e.replan, 0.15);
  }

  // walked off a ledge?
  const nc = Math.round(e.x / TILE), nr = Math.round(e.y / TILE);
  if (Math.abs(e.y - nr * TILE) < 0.5 &&
      !game.isLadderAt(nc, nr) && !game.isRopeAt(nc, nr) && !game.hasSupport(nc, nr, e) && !e.falling) {
    e.falling = true;
  }
}
