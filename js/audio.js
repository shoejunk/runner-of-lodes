// ---- WebAudio sound effects -------------------------------------------------
"use strict";

const Sound = (() => {
  let ctx = null;
  let enabled = true;

  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slide) {
    if (!enabled) return;
    const a = ac();
    if (!a) return;
    const t0 = a.currentTime;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; return enabled; },
    unlock() { ac(); },
    step()    { tone(220, 0.04, "square", 0.02); },
    dig()     { tone(160, 0.15, "sawtooth", 0.07, -100); },
    gold()    { tone(880, 0.09, "square", 0.06); setTimeout(() => tone(1320, 0.12, "square", 0.06), 70); },
    fall()    { tone(500, 0.2, "triangle", 0.04, -300); },
    trap()    { tone(120, 0.2, "sawtooth", 0.07, -60); },
    die()     { tone(400, 0.5, "sawtooth", 0.09, -350); },
    enemyDie(){ tone(300, 0.3, "square", 0.06, -200); },
    exit()    { tone(523, 0.12, "square", 0.06); setTimeout(() => tone(659, 0.12, "square", 0.06), 110); setTimeout(() => tone(784, 0.2, "square", 0.06), 220); },
    win()     { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.15, "square", 0.07), i * 130)); },
    fill()    { tone(90, 0.18, "sawtooth", 0.05, 40); },
  };
})();
