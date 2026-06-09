// ---- Core game state & player logic -----------------------------------------
"use strict";

const HOLE_DIG_TIME = 0.4;   // digging animation
const HOLE_OPEN_TIME = 7.0;  // stays open
const HOLE_FILL_TIME = 0.55; // refill animation
const TRAP_TIME = 3.2;       // guard stuck in hole before climbing out
const PLAYER_SPEED = 150;    // px/s
const ENEMY_SPEED = 105;     // px/s
const FALL_SPEED = 230;      // px/s
const DIG_LOCK = 0.42;       // player frozen while digging

const Game = {
  grid: [],            // current tiles
  holes: new Map(),    // "c,r" -> {c, r, phase, t}
  player: null,
  enemies: [],
  spawn: null,
  enemySpawns: [],
  score: 0,
  lives: 5,
  goldTotal: 0,
  exitRevealed: false,
  status: "playing",   // playing | dead-pause | won | gameover
  statusTimer: 0,
  input: { left: false, right: false, up: false, down: false, digL: false, digR: false },
  levelRows: null,
  time: 0,

  // ---------------------------------------------------------------- setup
  loadLevel(rows, fresh) {
    this.levelRows = rows;
    const { grid, player, enemies } = parseLevel(rows);
    this.grid = grid;
    this.holes.clear();
    this.exitRevealed = false;
    this.spawn = player || { c: 0, r: 0 };
    this.enemySpawns = enemies;
    this.player = this.makeEntity(this.spawn.c, this.spawn.r, PLAYER_SPEED);
    this.enemies = enemies.map((s, i) => {
      const e = this.makeEntity(s.c, s.r, ENEMY_SPEED);
      e.id = i;
      e.carrying = false;
      e.trapTimer = 0;
      e.replan = Math.random() * 0.3;
      e.target = null;
      return e;
    });
    this.goldTotal = this.countGold();
    this.status = "playing";
    this.statusTimer = 0;
    if (fresh) { this.score = 0; this.lives = 5; }
  },

  makeEntity(c, r, speed) {
    return {
      x: c * TILE, y: r * TILE,
      speed, dir: 1,
      falling: false,
      state: "stand",   // stand|run|climb|rope|fall|dig|trapped|climbout
      animT: 0,
      digTimer: 0, digDir: 1,
      dead: false,
    };
  },

  countGold() {
    let n = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (this.grid[r][c] === T.GOLD) n++;
    for (const e of this.enemies) if (e.carrying) n++;
    return n;
  },

  // ---------------------------------------------------------------- queries
  cellAt(c, r) {
    if (c < 0 || c >= COLS) return T.SOLID;
    if (r < 0) return T.EMPTY;
    if (r >= ROWS) return T.SOLID;
    return this.grid[r][c];
  },

  holeAt(c, r) { return this.holes.get(c + "," + r); },

  // a tile blocks movement?
  isBlocked(c, r) {
    const t = this.cellAt(c, r);
    if (t === T.BRICK) {
      const h = this.holeAt(c, r);
      if (h && h.phase !== "filled") return false; // dug open
      return true;
    }
    return t === T.SOLID;
  },

  isLadderAt(c, r) {
    const t = this.cellAt(c, r);
    return t === T.LADDER || (t === T.EXIT && this.exitRevealed);
  },

  isRopeAt(c, r) { return this.cellAt(c, r) === T.ROPE; },

  trappedEnemyAt(c, r, self) {
    for (const e of this.enemies) {
      if (e === self || e.dead) continue;
      if ((e.state === "trapped" || e.state === "climbout") &&
          Math.round(e.x / TILE) === c && Math.round(e.y / TILE) === r) return e;
    }
    return null;
  },

  // can an entity stand at (c,r)? i.e. supported from below
  hasSupport(c, r, self) {
    if (this.isBlocked(c, r + 1)) return true;
    if (this.isLadderAt(c, r + 1)) return true;
    if (this.isLadderAt(c, r)) return true;
    if (this.isRopeAt(c, r)) return true;
    if (this.trappedEnemyAt(c, r + 1, self)) return true;
    return false;
  },

  // ---------------------------------------------------------------- digging
  tryDig(dir) {
    const p = this.player;
    const c = Math.round(p.x / TILE), r = Math.round(p.y / TILE);
    if (p.falling || this.isRopeAt(c, r)) return false;
    const tc = c + dir, tr = r + 1;
    if (this.cellAt(tc, tr) !== T.BRICK) return false;
    if (this.holeAt(tc, tr)) return false;
    if (this.cellAt(tc, r) !== T.EMPTY) return false; // blocked above target
    // an enemy standing on (or falling through) the spot above the brick blocks the dig
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.round(e.x / TILE) === tc && Math.round(e.y / TILE) === tr - 1) return false;
    }
    this.holes.set(tc + "," + tr, { c: tc, r: tr, phase: "digging", t: 0 });
    p.x = c * TILE; // snap to tile while digging
    p.y = r * TILE;
    p.digTimer = DIG_LOCK;
    p.digDir = dir;
    p.dir = dir;
    Sound.dig();
    return true;
  },

  updateHoles(dt) {
    for (const [key, h] of [...this.holes]) {
      h.t += dt;
      if (h.phase === "digging" && h.t >= HOLE_DIG_TIME) {
        h.phase = "open"; h.t = 0;
      } else if (h.phase === "open" && h.t >= HOLE_OPEN_TIME) {
        h.phase = "filling"; h.t = 0;
        Sound.fill();
      } else if (h.phase === "filling" && h.t >= HOLE_FILL_TIME) {
        this.holes.delete(key);
        // crush anything standing in the restored brick
        const p = this.player;
        if (!p.dead && Math.round(p.x / TILE) === h.c && Math.round(p.y / TILE) === h.r) {
          this.killPlayer();
        }
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.round(e.x / TILE) === h.c && Math.round(e.y / TILE) === h.r) {
            this.killEnemy(e);
          }
        }
      }
    }
  },

  // ---------------------------------------------------------------- gold / exit
  collectGoldAt(c, r) {
    if (this.cellAt(c, r) === T.GOLD) {
      this.grid[r][c] = T.EMPTY;
      this.score += 250;
      Sound.gold();
      this.checkExit();
      return true;
    }
    return false;
  },

  checkExit() {
    if (!this.exitRevealed && this.countGold() === 0) {
      this.exitRevealed = true;
      Sound.exit();
    }
  },

  // ---------------------------------------------------------------- deaths
  killPlayer() {
    if (this.player.dead || this.status !== "playing") return;
    this.player.dead = true;
    this.lives--;
    Sound.die();
    this.status = this.lives > 0 ? "dead-pause" : "gameover";
    this.statusTimer = 0;
  },

  killEnemy(e) {
    // guard dies (gold already dropped when falling into hole), respawns at top
    this.score += 75;
    Sound.enemyDie();
    const cols = [];
    for (let c = 0; c < COLS; c++) {
      if (!this.isBlocked(c, 0) && this.cellAt(c, 0) !== T.GOLD) cols.push(c);
    }
    const pc = Math.round(this.player.x / TILE);
    const pick = cols.filter(c => Math.abs(c - pc) > 4);
    const list = pick.length ? pick : cols;
    const c = list[(Math.random() * list.length) | 0] || 0;
    e.x = c * TILE; e.y = -TILE;
    e.state = "fall"; e.falling = true;
    e.trapTimer = 0; e.target = null; e.replan = 0;
  },

  // ---------------------------------------------------------------- update
  update(dt) {
    this.time += dt;
    if (this.status === "dead-pause") {
      this.statusTimer += dt;
      if (this.statusTimer > 1.2) {
        this.loadLevel(this.levelRows, false); // full board reset, keep score/lives
      }
      return;
    }
    if (this.status !== "playing") return;

    this.updateHoles(dt);
    this.updatePlayer(dt);
    for (const e of this.enemies) updateEnemy(this, e, dt);
    this.checkCollisions();
  },

  checkCollisions() {
    const p = this.player;
    if (p.dead) return;
    for (const e of this.enemies) {
      if (e.dead || e.state === "trapped" || e.state === "climbout") continue;
      if (Math.abs(e.x - p.x) < TILE * 0.55 && Math.abs(e.y - p.y) < TILE * 0.55) {
        this.killPlayer();
        return;
      }
    }
    // win check: on revealed exit ladder at top row
    const r = Math.round(p.y / TILE);
    if (this.exitRevealed && r <= 0 && !p.falling) {
      this.score += 1500;
      this.status = "won";
      Sound.win();
    }
  },

  // ---------------------------------------------------------------- player
  updatePlayer(dt) {
    const p = this.player;
    if (p.dead) return;
    const inp = this.input;

    if (p.digTimer > 0) {
      p.digTimer -= dt;
      p.state = "dig";
      return;
    }

    let c = Math.round(p.x / TILE), r = Math.round(p.y / TILE);

    // gold pickup at current cell
    this.collectGoldAt(c, r);

    // squashed inside a refilled brick handled in updateHoles; also solid pushed
    // --- falling ---
    const alignedY = Math.abs(p.y - r * TILE) < 0.5;
    const onLadder = this.isLadderAt(c, r);
    const onRope = this.isRopeAt(c, r) && alignedY;

    if (!p.falling && alignedY && !onLadder && !onRope && !this.hasSupport(c, r, p)) {
      p.falling = true;
      Sound.fall();
    }

    if (p.falling) {
      this.applyFall(p, dt);
      p.state = "fall";
      return;
    }

    // --- digging ---
    if (inp.digL && this.tryDig(-1)) return;
    if (inp.digR && this.tryDig(1)) return;

    // --- decide movement ---
    let moved = false;
    const wantUp = inp.up, wantDown = inp.down;
    const wantH = inp.left ? -1 : inp.right ? 1 : 0;

    // vertical movement on ladders
    if (wantUp && onLadder) {
      moved = this.moveVert(p, -1, dt);
      if (moved) { p.state = "climb"; p.animT += dt; }
    } else if (wantDown) {
      if (onRope) {
        // release rope
        p.falling = true;
        p.y += 2;
        p.state = "fall";
        return;
      }
      if (onLadder || this.isLadderAt(c, r + 1) || (!this.isBlocked(c, r + 1) && !this.hasSupport(c, r, p))) {
        moved = this.moveVert(p, 1, dt);
        if (moved) { p.state = "climb"; p.animT += dt; }
      }
    }

    if (!moved && wantH !== 0) {
      moved = this.moveHoriz(p, wantH, dt);
      p.dir = wantH;
      if (moved) {
        p.state = this.isRopeAt(Math.round(p.x / TILE), r) ? "rope" : "run";
        p.animT += dt;
      }
    }

    if (!moved) {
      p.state = onRope ? "rope" : onLadder ? "climb" : "stand";
    }

    // re-check fall after horizontal move (walked off ledge)
    c = Math.round(p.x / TILE); r = Math.round(p.y / TILE);
    if (Math.abs(p.y - r * TILE) < 0.5 && !this.isLadderAt(c, r) && !this.isRopeAt(c, r) &&
        !this.hasSupport(c, r, p) && !p.falling) {
      p.falling = true;
    }
  },

  // shared by player & enemies ------------------------------------------------
  applyFall(ent, dt) {
    const c = Math.round(ent.x / TILE);
    // align x while falling
    const tx = c * TILE;
    if (Math.abs(ent.x - tx) > 0.5) {
      const dx = Math.sign(tx - ent.x) * Math.min(Math.abs(tx - ent.x), ent.speed * dt);
      ent.x += dx;
    } else ent.x = tx;

    let ny = ent.y + FALL_SPEED * dt;
    // step through row boundaries
    let landed = false;
    let rowBound = Math.floor(ent.y / TILE) + 1;
    while (rowBound * TILE <= ny + 0.001) {
      const r = rowBound; // entity aligned at row r when y == r*TILE
      // collect gold while passing
      if (ent === Game.player) Game.collectGoldAt(c, r);
      const hole = Game.holeAt(c, r);
      // guards get caught in any open dug hole (the player falls straight through)
      if (ent !== Game.player && hole && hole.phase !== "filling") {
        ent.y = r * TILE;
        enemyFellInHole(Game, ent, c, r);
        return;
      }
      const support = Game.hasSupport(c, r, ent) || Game.isLadderAt(c, r) || Game.isRopeAt(c, r);
      if (support) {
        ent.y = r * TILE;
        landed = true;
        break;
      }
      rowBound++;
    }
    if (!landed) {
      ent.y = ny;
    } else {
      ent.falling = false;
      ent.state = "stand";
    }
  },

  moveHoriz(ent, dir, dt) {
    const r = Math.round(ent.y / TILE);
    // cornering assist: align y first
    if (Math.abs(ent.y - r * TILE) > 0.5) {
      const ty = r * TILE;
      ent.y += Math.sign(ty - ent.y) * Math.min(Math.abs(ty - ent.y), ent.speed * dt);
      return true;
    }
    ent.y = r * TILE;
    let nx = ent.x + dir * ent.speed * dt;
    // clamp against blocked cells
    if (dir > 0) {
      const lead = Math.floor((nx + TILE - 0.01) / TILE);
      if (this.isBlocked(lead, r)) nx = lead * TILE - TILE;
    } else {
      const lead = Math.floor((nx + 0.01) / TILE);
      if (this.isBlocked(lead, r)) nx = (lead + 1) * TILE;
    }
    nx = Math.max(0, Math.min((COLS - 1) * TILE, nx));
    const movedAmt = nx - ent.x;
    ent.x = nx;
    const c = Math.round(ent.x / TILE);
    if (ent === this.player) this.collectGoldAt(c, r);
    return Math.abs(movedAmt) > 0.01;
  },

  moveVert(ent, dir, dt) {
    const c = Math.round(ent.x / TILE);
    const r = Math.round(ent.y / TILE);
    // cornering assist: align x first (only if the move will be possible)
    if (Math.abs(ent.x - c * TILE) > 0.5) {
      if (dir < 0 && !this.isLadderAt(c, r)) return false;
      if (dir > 0 && this.isBlocked(c, r + 1) && !this.isLadderAt(c, r)) return false;
      const tx = c * TILE;
      ent.x += Math.sign(tx - ent.x) * Math.min(Math.abs(tx - ent.x), ent.speed * dt);
      return true;
    }
    ent.x = c * TILE;
    // climbing rules
    if (dir < 0) {
      // can only climb up while in a ladder cell
      if (!this.isLadderAt(c, Math.floor((ent.y + TILE - 1) / TILE)) && !this.isLadderAt(c, r)) return false;
    }
    let ny = ent.y + dir * ent.speed * 0.85 * dt;
    if (dir > 0) {
      const lead = Math.floor((ny + TILE - 0.01) / TILE);
      if (this.isBlocked(c, lead)) ny = lead * TILE - TILE;
    } else {
      const lead = Math.floor((ny + 0.01) / TILE);
      if (this.isBlocked(c, lead)) ny = (lead + 1) * TILE;
      // can't climb higher than one cell above the topmost ladder cell
      if (!this.isLadderAt(c, lead) && !this.isLadderAt(c, lead + 1)) ny = Math.max(ny, lead * TILE);
    }
    ny = Math.max(-TILE, Math.min((ROWS - 1) * TILE, ny));
    const moved = ny - ent.y;
    ent.y = ny;
    const nr = Math.round(ent.y / TILE);
    if (ent === this.player) this.collectGoldAt(c, nr);
    return Math.abs(moved) > 0.01;
  },
};
