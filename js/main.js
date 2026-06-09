// ---- Main loop, input, UI wiring ------------------------------------------------
"use strict";

(() => {
  const canvas = document.getElementById("game");
  Renderer.init(canvas);

  let mode = "play"; // play | edit
  let currentRows = loadStoredLevel() || DEFAULT_LEVEL.slice();

  Game.loadLevel(currentRows, true);

  // ---------------- input ----------------
  const keyMap = {
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right",
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down",
    z: "digL", Z: "digL",
    x: "digR", X: "digR",
  };

  window.addEventListener("keydown", ev => {
    Sound.unlock();
    if (mode === "edit") return;
    const k = keyMap[ev.key];
    if (k) { Game.input[k] = true; ev.preventDefault(); }
    if (ev.key === "Enter") {
      if (Game.status === "won" || Game.status === "gameover") {
        Game.loadLevel(currentRows, true);
        hideOverlay();
      }
    }
  });

  window.addEventListener("keyup", ev => {
    const k = keyMap[ev.key];
    if (k) { Game.input[k] = false; ev.preventDefault(); }
  });

  // ---------------- HUD / overlay ----------------
  const hudScore = document.getElementById("hud-score");
  const hudGold = document.getElementById("hud-gold");
  const hudLives = document.getElementById("hud-lives");
  const overlay = document.getElementById("overlay");
  const overlayText = document.getElementById("overlay-text");
  const overlaySub = document.getElementById("overlay-sub");

  function hideOverlay() { overlay.classList.add("hidden"); }

  function updateHud() {
    hudScore.textContent = Game.score;
    hudGold.textContent = Game.countGold();
    hudLives.textContent = Game.lives;

    if (Game.status === "won") {
      overlayText.textContent = "LEVEL COMPLETE!";
      overlayText.style.color = "#ffd23f";
      overlaySub.textContent = "Score: " + Game.score + " — Press ENTER to play again";
      overlay.classList.remove("hidden");
    } else if (Game.status === "gameover") {
      overlayText.textContent = "GAME OVER";
      overlayText.style.color = "#ff5a36";
      overlaySub.textContent = "Press ENTER to try again";
      overlay.classList.remove("hidden");
    }
  }

  // ---------------- mode buttons ----------------
  const btnPlay = document.getElementById("btn-play");
  const btnEdit = document.getElementById("btn-edit");
  const btnRestart = document.getElementById("btn-restart");
  const btnSound = document.getElementById("btn-sound");
  const editorPanel = document.getElementById("editor-panel");

  function setMode(m) {
    mode = m;
    btnPlay.classList.toggle("active", m === "play");
    btnEdit.classList.toggle("active", m === "edit");
    editorPanel.classList.toggle("hidden", m !== "edit");
    canvas.classList.toggle("editing", m === "edit");
    hideOverlay();
    if (m === "edit") {
      Editor.enter(currentRows);
    } else {
      Editor.exit();
    }
  }

  btnPlay.addEventListener("click", () => {
    if (mode === "edit") {
      currentRows = Editor.toRows();
      Game.loadLevel(currentRows, true);
    }
    setMode("play");
  });

  btnEdit.addEventListener("click", () => setMode("edit"));

  btnRestart.addEventListener("click", () => {
    if (mode === "edit") return;
    Game.loadLevel(currentRows, true);
    hideOverlay();
  });

  btnSound.addEventListener("click", () => {
    const on = Sound.toggle();
    btnSound.textContent = on ? "SOUND: ON" : "SOUND: OFF";
  });

  Editor.init(canvas, {
    onTestPlay(rows) {
      currentRows = rows;
      Game.loadLevel(currentRows, true);
      setMode("play");
    },
  });

  // ---------------- game loop ----------------
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05; // clamp tab-switch spikes

    if (mode === "play") {
      Game.update(dt);
      Renderer.render(false, null);
    } else {
      // live-preview the editor grid through Game's renderer state
      Renderer.render(true, Editor.state);
    }
    updateHud();
    requestAnimationFrame(frame);
  }

  // renderer reads Game.grid; in edit mode swap in the editor's grid
  const origRender = Renderer.render;
  Renderer.render = function (editorMode, editorState) {
    if (editorMode) {
      const saved = Game.grid;
      const savedExit = Game.exitRevealed;
      Game.grid = Editor.state.grid;
      Game.exitRevealed = false;
      origRender(editorMode, editorState);
      Game.grid = saved;
      Game.exitRevealed = savedExit;
    } else {
      origRender(editorMode, editorState);
    }
  };

  requestAnimationFrame(frame);
})();
