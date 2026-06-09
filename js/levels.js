// ---- Tile constants & level data -------------------------------------------
"use strict";

const COLS = 28;
const ROWS = 16;
const TILE = 32;

const T = {
  EMPTY: 0,
  BRICK: 1,   // diggable
  SOLID: 2,   // undiggable
  LADDER: 3,
  ROPE: 4,
  EXIT: 5,    // hidden ladder, appears when all gold collected
  GOLD: 6,
};

// chars used in level strings / editor storage
const CHAR2TILE = {
  ".": T.EMPTY,
  "#": T.BRICK,
  "@": T.SOLID,
  "H": T.LADDER,
  "-": T.ROPE,
  "S": T.EXIT,
  "$": T.GOLD,
};
const TILE2CHAR = {};
for (const [c, t] of Object.entries(CHAR2TILE)) TILE2CHAR[t] = c;

// "P" = player spawn, "E" = enemy spawn (stored in grid chars, extracted on load)

// Original level: "Gold Rush Gulch" — 28 x 16
const DEFAULT_LEVEL = [
  "..........................S.",
  "..........................S.",
  "....E..$...---------.$....S.",
  "...##H#####.........########",
  ".....H......................",
  ".....H......................",
  "$....H...$...$...E......$...",
  "########H#..#######H########",
  "........H..........H........",
  "........H..........H........",
  "..$.....H..$.......H$..E.$..",
  "..##H#########H...####H#####",
  "....H....#$#..H.......H.....",
  "....H....#.#..H.......H.....",
  ".$..H..P.....$H.......H...$.",
  "@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
];

function parseLevel(rows) {
  const grid = [];
  let player = null;
  const enemies = [];
  for (let r = 0; r < ROWS; r++) {
    const line = rows[r] || "";
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const ch = line[c] || ".";
      if (ch === "P") {
        player = { c, r };
        row.push(T.EMPTY);
      } else if (ch === "E") {
        enemies.push({ c, r });
        row.push(T.EMPTY);
      } else {
        row.push(CHAR2TILE[ch] !== undefined ? CHAR2TILE[ch] : T.EMPTY);
      }
    }
    grid.push(row);
  }
  return { grid, player, enemies };
}

function levelToStrings(grid, player, enemies) {
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    for (let c = 0; c < COLS; c++) {
      let ch = TILE2CHAR[grid[r][c]] || ".";
      if (player && player.c === c && player.r === r) ch = "P";
      for (const e of enemies) if (e.c === c && e.r === r) ch = "E";
      line += ch;
    }
    out.push(line);
  }
  return out;
}

const LEVEL_STORAGE_KEY = "runner_of_lodes_level_v1";

function loadStoredLevel() {
  try {
    const raw = localStorage.getItem(LEVEL_STORAGE_KEY);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length === ROWS) return arr;
  } catch (e) { /* ignore */ }
  return null;
}

function saveStoredLevel(rows) {
  try { localStorage.setItem(LEVEL_STORAGE_KEY, JSON.stringify(rows)); } catch (e) { /* ignore */ }
}
