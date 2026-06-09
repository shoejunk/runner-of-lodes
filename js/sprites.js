// ---- Procedural pixel-art sprites & tiles ----------------------------------
"use strict";

const Sprites = (() => {
  // Each sprite is a 16x16 pixel map. Characters map to palette colors.
  // All artwork here is original, drawn in a retro 8-bit style.

  function makeCanvas(w, h) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    return cv;
  }

  function renderMap(map, palette, scale) {
    const h = map.length, w = map[0].length;
    const cv = makeCanvas(w * scale, h * scale);
    const ctx = cv.getContext("2d");
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = map[y][x];
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return cv;
  }

  // ---- Character frames (16 wide x 16 tall) --------------------------------
  // legend: b=body, s=skin/head, l=limb-accent, .=transparent

  const RUN_A = [
    "................",
    "......ssss......",
    "......ssss......",
    "......ssss......",
    ".......bb.......",
    ".....bbbbbb.....",
    "....b.bbbb.b....",
    "...bb.bbbb.bb...",
    "...b..bbbb..b...",
    "......bbbb......",
    "......b..b......",
    ".....bb..bb.....",
    "....bb....bb....",
    "...bb......bb...",
    "...ll......ll...",
    "................",
  ];

  const RUN_B = [
    "................",
    "......ssss......",
    "......ssss......",
    "......ssss......",
    ".......bb.......",
    ".....bbbbbb.....",
    "....bbbbbbbb....",
    "....b.bbbb.b....",
    "....b.bbbb.b....",
    "......bbbb......",
    "......b..b......",
    "......b..b......",
    "......b..b......",
    "......b..b......",
    "......ll.ll.....",
    "................",
  ];

  const CLIMB_A = [
    "................",
    "...l..ssss......",
    "...b..ssss......",
    "...b..ssss......",
    "...bbbbbb.......",
    "......bbbb......",
    "......bbbb..b...",
    "......bbbbbbb...",
    "......bbbb..l...",
    "......bbbb......",
    "......b..b......",
    "......b..bb.....",
    ".....bb...b.....",
    ".....b....b.....",
    ".....l....l.....",
    "................",
  ];

  const CLIMB_B = [
    "................",
    "......ssss..l...",
    "......ssss..b...",
    "......ssss..b...",
    ".......bbbbbb...",
    "......bbbb......",
    "...b..bbbb......",
    "...bbbbbbb......",
    "...l..bbbb......",
    "......bbbb......",
    "......b..b......",
    ".....bb..b......",
    ".....b...bb.....",
    ".....b....b.....",
    ".....l....l.....",
    "................",
  ];

  const HANG_A = [
    "................",
    "...bb......bb...",
    "....bb....bb....",
    ".....bb..bb.....",
    "......bbbb......",
    "......ssss......",
    "......ssss......",
    "......ssss......",
    "......bbbb......",
    ".....bbbbbb.....",
    "......bbbb......",
    "......b..b......",
    ".....bb..bb.....",
    ".....b....b.....",
    ".....l....l.....",
    "................",
  ];

  const HANG_B = [
    "................",
    "....b......b....",
    "....bb....bb....",
    ".....bb..bb.....",
    "......bbbb......",
    "......ssss......",
    "......ssss......",
    "......ssss......",
    "......bbbb......",
    ".....bbbbbb.....",
    "......bbbb......",
    "......b..b......",
    "......b..b......",
    ".....bb..bb.....",
    ".....l....l.....",
    "................",
  ];

  const FALL = [
    "................",
    "..b...ssss...b..",
    "..bb..ssss..bb..",
    "...bb.ssss.bb...",
    "....bbbbbbbb....",
    "......bbbb......",
    "......bbbb......",
    "......bbbb......",
    "......bbbb......",
    "......b..b......",
    ".....b....b.....",
    "....bb....bb....",
    "....b......b....",
    "....l......l....",
    "................",
    "................",
  ];

  const DIG_R = [
    "................",
    "....ssss........",
    "....ssss........",
    "....ssss........",
    ".....bb.........",
    "....bbbb........",
    "....bbbbbbb.....",
    "....bbbb...bb...",
    "....bbbb....ll..",
    "....bbbb........",
    "....b..b........",
    "....b..bb.......",
    "...bb...bb......",
    "...b.....b......",
    "...l.....l......",
    "................",
  ];

  // ---- Palettes -------------------------------------------------------------
  const PLAYER_PAL = { b: "#e8f4ff", s: "#ffd9a0", l: "#46c8ff" };
  const GUARD_PAL  = { b: "#ff5a36", s: "#ffd9a0", l: "#a02810" };
  const GUARD_GOLD_PAL = { b: "#ff5a36", s: "#ffd9a0", l: "#ffd23f" };

  function flipH(map) {
    return map.map(row => row.split("").reverse().join(""));
  }

  const SCALE = 2; // 16px maps -> 32px sprites

  function buildSet(pal) {
    return {
      runA: renderMap(RUN_A, pal, SCALE),
      runB: renderMap(RUN_B, pal, SCALE),
      runA_L: renderMap(flipH(RUN_A), pal, SCALE),
      runB_L: renderMap(flipH(RUN_B), pal, SCALE),
      climbA: renderMap(CLIMB_A, pal, SCALE),
      climbB: renderMap(CLIMB_B, pal, SCALE),
      hangA: renderMap(HANG_A, pal, SCALE),
      hangB: renderMap(HANG_B, pal, SCALE),
      fall: renderMap(FALL, pal, SCALE),
      digR: renderMap(DIG_R, pal, SCALE),
      digL: renderMap(flipH(DIG_R), pal, SCALE),
    };
  }

  const player = buildSet(PLAYER_PAL);
  const guard = buildSet(GUARD_PAL);
  const guardGold = buildSet(GUARD_GOLD_PAL);

  // ---- Tiles (32x32) --------------------------------------------------------
  function tileCanvas(draw) {
    const cv = makeCanvas(TILE, TILE);
    draw(cv.getContext("2d"));
    return cv;
  }

  const brick = tileCanvas(ctx => {
    ctx.fillStyle = "#b5341c";
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = "#d8502f";
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillStyle = "#7e1f0e";
    // mortar lines: two brick rows
    ctx.fillRect(0, 14, 32, 3);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(15, 0, 3, 14);
    ctx.fillRect(5, 17, 3, 13);
    ctx.fillRect(24, 17, 3, 13);
  });

  const solid = tileCanvas(ctx => {
    ctx.fillStyle = "#8e9296";
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = "#b9bdc2";
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillStyle = "#5a5e63";
    ctx.fillRect(0, 29, 32, 3);
    ctx.fillRect(29, 0, 3, 32);
    ctx.fillStyle = "#75797e";
    ctx.fillRect(8, 8, 16, 16);
  });

  const ladder = tileCanvas(ctx => {
    ctx.fillStyle = "#2ee6e6";
    ctx.fillRect(4, 0, 4, 32);
    ctx.fillRect(24, 0, 4, 32);
    ctx.fillRect(4, 5, 24, 4);
    ctx.fillRect(4, 21, 24, 4);
  });

  const rope = tileCanvas(ctx => {
    ctx.fillStyle = "#e8e8e8";
    ctx.fillRect(0, 2, 32, 3);
  });

  const gold = tileCanvas(ctx => {
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(8, 18, 16, 10);
    ctx.fillStyle = "#ffeea0";
    ctx.fillRect(8, 18, 16, 3);
    ctx.fillRect(10, 14, 12, 4);
    ctx.fillStyle = "#b8860b";
    ctx.fillRect(8, 26, 16, 2);
    ctx.fillStyle = "#fff8d0";
    ctx.fillRect(12, 20, 3, 3);
  });

  // partially dug / refilling brick: returns slice height factor at runtime
  return {
    player, guard, guardGold,
    brick, solid, ladder, rope, gold,
  };
})();
