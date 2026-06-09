// ---- Level editor -------------------------------------------------------------
"use strict";

const Editor = (() => {
  const state = {
    active: false,
    tool: "brick",
    grid: null,        // ROWS x COLS of T.*
    player: null,      // {c,r}
    enemies: [],       // [{c,r}]
    hover: null,
    painting: false,
    erase: false,
  };

  const TOOLS = [
    { id: "brick",  label: "BRICK",  tile: T.BRICK },
    { id: "solid",  label: "SOLID",  tile: T.SOLID },
    { id: "ladder", label: "LADDER", tile: T.LADDER },
    { id: "rope",   label: "ROPE",   tile: T.ROPE },
    { id: "exit",   label: "EXIT LADDER", tile: T.EXIT },
    { id: "gold",   label: "GOLD",   tile: T.GOLD },
    { id: "player", label: "PLAYER", tile: null },
    { id: "enemy",  label: "GUARD",  tile: null },
    { id: "erase",  label: "ERASE",  tile: T.EMPTY },
  ];

  let statusEl;

  function loadFrom(rows) {
    const { grid, player, enemies } = parseLevel(rows);
    state.grid = grid;
    state.player = player;
    state.enemies = enemies;
  }

  function toRows() {
    return levelToStrings(state.grid, state.player, state.enemies);
  }

  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.className = isError ? "error" : "";
  }

  function validate() {
    if (!state.player) return "Place a PLAYER start position.";
    let gold = 0, exit = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r][c] === T.GOLD) gold++;
        if (state.grid[r][c] === T.EXIT) exit++;
      }
    if (gold === 0) return "Add at least one GOLD piece.";
    if (exit === 0) return "Add an EXIT LADDER (appears after all gold is collected).";
    return null;
  }

  function applyTool(c, r, erase) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    if (erase) {
      state.grid[r][c] = T.EMPTY;
      if (state.player && state.player.c === c && state.player.r === r) state.player = null;
      state.enemies = state.enemies.filter(e => !(e.c === c && e.r === r));
      return;
    }
    switch (state.tool) {
      case "player":
        state.grid[r][c] = T.EMPTY;
        state.enemies = state.enemies.filter(e => !(e.c === c && e.r === r));
        state.player = { c, r };
        break;
      case "enemy":
        state.grid[r][c] = T.EMPTY;
        if (state.player && state.player.c === c && state.player.r === r) state.player = null;
        if (!state.enemies.some(e => e.c === c && e.r === r)) state.enemies.push({ c, r });
        break;
      case "erase":
        applyTool(c, r, true);
        break;
      default: {
        const tool = TOOLS.find(t => t.id === state.tool);
        if (tool && tool.tile !== null) {
          state.grid[r][c] = tool.tile;
          if (state.player && state.player.c === c && state.player.r === r) state.player = null;
          state.enemies = state.enemies.filter(e => !(e.c === c && e.r === r));
        }
      }
    }
  }

  function buildPalette() {
    const pal = document.getElementById("palette");
    pal.innerHTML = "";
    for (const tool of TOOLS) {
      const btn = document.createElement("div");
      btn.className = "pal-btn" + (tool.id === state.tool ? " selected" : "");
      btn.dataset.tool = tool.id;
      const cv = document.createElement("canvas");
      cv.width = TILE; cv.height = TILE;
      const c2 = cv.getContext("2d");
      c2.imageSmoothingEnabled = false;
      switch (tool.id) {
        case "brick": c2.drawImage(Sprites.brick, 0, 0); break;
        case "solid": c2.drawImage(Sprites.solid, 0, 0); break;
        case "ladder": c2.drawImage(Sprites.ladder, 0, 0); break;
        case "rope": c2.drawImage(Sprites.rope, 0, 0); break;
        case "exit":
          c2.globalAlpha = 0.45; c2.drawImage(Sprites.ladder, 0, 0); c2.globalAlpha = 1;
          break;
        case "gold": c2.drawImage(Sprites.gold, 0, 0); break;
        case "player": c2.drawImage(Sprites.player.runA, 0, 0); break;
        case "enemy": c2.drawImage(Sprites.guard.runA, 0, 0); break;
        case "erase":
          c2.strokeStyle = "#ff5a5a"; c2.lineWidth = 3;
          c2.beginPath(); c2.moveTo(7, 7); c2.lineTo(25, 25);
          c2.moveTo(25, 7); c2.lineTo(7, 25); c2.stroke();
          break;
      }
      const lab = document.createElement("span");
      lab.textContent = tool.label;
      btn.appendChild(cv);
      btn.appendChild(lab);
      btn.addEventListener("click", () => {
        state.tool = tool.id;
        document.querySelectorAll(".pal-btn").forEach(b => b.classList.toggle("selected", b.dataset.tool === tool.id));
      });
      pal.appendChild(btn);
    }
  }

  function cellFromEvent(ev, canvas) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width, sy = canvas.height / rect.height;
    const x = (ev.clientX - rect.left) * sx;
    const y = (ev.clientY - rect.top) * sy;
    return { c: Math.floor(x / TILE), r: Math.floor(y / TILE) };
  }

  function init(canvas, callbacks) {
    statusEl = document.getElementById("editor-status");
    buildPalette();

    canvas.addEventListener("mousedown", ev => {
      if (!state.active) return;
      ev.preventDefault();
      state.painting = true;
      state.erase = ev.button === 2;
      const { c, r } = cellFromEvent(ev, canvas);
      applyTool(c, r, state.erase);
    });
    canvas.addEventListener("mousemove", ev => {
      if (!state.active) return;
      const cell = cellFromEvent(ev, canvas);
      state.hover = cell;
      if (state.painting) applyTool(cell.c, cell.r, state.erase);
    });
    canvas.addEventListener("mouseleave", () => { state.hover = null; state.painting = false; });
    window.addEventListener("mouseup", () => { state.painting = false; });
    canvas.addEventListener("contextmenu", ev => { if (state.active) ev.preventDefault(); });

    document.getElementById("btn-ed-save").addEventListener("click", () => {
      const err = validate();
      if (err) { setStatus(err, true); return; }
      saveStoredLevel(toRows());
      setStatus("Level saved! It will load every time you play.");
    });

    document.getElementById("btn-ed-test").addEventListener("click", () => {
      const err = validate();
      if (err) { setStatus(err, true); return; }
      saveStoredLevel(toRows());
      callbacks.onTestPlay(toRows());
    });

    document.getElementById("btn-ed-clear").addEventListener("click", () => {
      const rows = Array.from({ length: ROWS }, (_, r) =>
        r === ROWS - 1 ? "@".repeat(COLS) : ".".repeat(COLS));
      loadFrom(rows);
      setStatus("Cleared. Bottom row kept solid.");
    });

    document.getElementById("btn-ed-default").addEventListener("click", () => {
      loadFrom(DEFAULT_LEVEL);
      saveStoredLevel(toRows());
      setStatus("Reset to the default level.");
    });

    document.getElementById("btn-ed-export").addEventListener("click", () => {
      const data = JSON.stringify(toRows());
      if (navigator.clipboard) navigator.clipboard.writeText(data);
      window.prompt("Level data (copied to clipboard):", data);
    });

    document.getElementById("btn-ed-import").addEventListener("click", () => {
      const raw = window.prompt("Paste level data (JSON array of " + ROWS + " strings):");
      if (!raw) return;
      try {
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr) || arr.length !== ROWS) throw new Error("bad format");
        loadFrom(arr);
        setStatus("Level imported. Don't forget to SAVE.");
      } catch (e) {
        setStatus("Import failed: invalid level data.", true);
      }
    });
  }

  function enter(rows) {
    state.active = true;
    loadFrom(rows);
    setStatus("Click/drag to paint. Right-click erases. Pick a tool below.");
  }

  function exit() {
    state.active = false;
  }

  return { state, init, enter, exit, toRows, validate };
})();
