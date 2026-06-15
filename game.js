/* =========================================================================
   Flight of the Realm — a medieval flappy-bird adventure
   - Pick a beast (dragon, griffin, phoenix, wyvern), each with a perk
   - Dodge crumbling castle ruins instead of pipes
   - Survive fireballs hurled toward you by hidden catapults
   All art is drawn procedurally on the canvas, so there are no assets to load.
   ========================================================================= */

(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 480
  const H = canvas.height;  // 720

  // ---- DOM ----------------------------------------------------------------
  const menuEl = document.getElementById("menu");
  const gameoverEl = document.getElementById("gameover");
  const hudEl = document.getElementById("hud");
  const charGrid = document.getElementById("char-grid");
  const startBtn = document.getElementById("start-btn");
  const retryBtn = document.getElementById("retry-btn");
  const menuBtn = document.getElementById("menu-btn");
  const liveScoreEl = document.getElementById("live-score");
  const finalScoreEl = document.getElementById("final-score");
  const bestScoreEl = document.getElementById("best-score");

  // ---- Characters ---------------------------------------------------------
  // Each beast tweaks the feel of the game with a small perk.
  const CHARACTERS = [
    {
      id: "dragon", name: "Dragon", perk: "Heavy & strong",
      body: "#3c7a3c", belly: "#cfe8a0", wing: "#2e5e2e", accent: "#9b1b1b",
      gravity: 0.52, flap: -8.4, size: 1.15,
    },
    {
      id: "griffin", name: "Griffin", perk: "Light & nimble",
      body: "#c89b4a", belly: "#f3e3b0", wing: "#8c6a2e", accent: "#e0e0e0",
      gravity: 0.40, flap: -7.2, size: 1.0,
    },
    {
      id: "phoenix", name: "Phoenix", perk: "Fireproof flames",
      body: "#e0521a", belly: "#ffd166", wing: "#b8350c", accent: "#fff1a8",
      gravity: 0.46, flap: -7.8, size: 1.0, fireResist: true,
    },
    {
      id: "wyvern", name: "Wyvern", perk: "Floaty wings",
      body: "#4a4a8c", belly: "#bcbce0", wing: "#33335f", accent: "#7adcff",
      gravity: 0.36, flap: -7.0, size: 1.05,
    },
  ];

  let selectedChar = CHARACTERS[0];

  // ---- Game state ---------------------------------------------------------
  const STATE = { MENU: 0, PLAYING: 1, DEAD: 2 };
  let state = STATE.MENU;

  let bird, obstacles, fireballs, particles, clouds, hills;
  let score, best, frame, scrollX, spawnTimer, fireTimer, shake;

  best = parseInt(localStorage.getItem("realm_best") || "0", 10);

  // ---- Tuning -------------------------------------------------------------
  const GAP = 200;            // vertical gap through the ruins
  const OBST_W = 78;          // ruin width
  const SPEED = 2.6;          // world scroll speed
  const SPAWN_EVERY = 110;    // frames between ruins
  const FIRE_EVERY = 150;     // frames between fireball volleys

  // =========================================================================
  // Setup / reset
  // =========================================================================
  function reset() {
    bird = {
      x: 130, y: H / 2, vy: 0,
      r: 18 * selectedChar.size,
      rot: 0, flapAnim: 0, alive: true,
    };
    obstacles = [];
    fireballs = [];
    particles = [];
    score = 0;
    frame = 0;
    scrollX = 0;
    spawnTimer = 40;
    fireTimer = FIRE_EVERY;
    shake = 0;
    if (!clouds) initBackground();
  }

  function initBackground() {
    clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({
        x: Math.random() * W, y: 40 + Math.random() * 220,
        s: 0.4 + Math.random() * 0.7, scale: 0.6 + Math.random() * 0.8,
      });
    }
    hills = [];
    for (let i = 0; i < 6; i++) {
      hills.push({ x: i * 110, h: 80 + Math.random() * 90 });
    }
  }

  // =========================================================================
  // Input
  // =========================================================================
  function flap() {
    if (state !== STATE.PLAYING) return;
    bird.vy = selectedChar.flap;
    bird.flapAnim = 1;
    for (let i = 0; i < 4; i++) {
      particles.push({
        x: bird.x - bird.r, y: bird.y + 6,
        vx: -1 - Math.random() * 1.5, vy: (Math.random() - 0.5) * 2,
        life: 18, max: 18, color: "#ffffff", r: 2 + Math.random() * 2,
      });
    }
  }

  function onPress(e) {
    if (e) e.preventDefault();
    if (state === STATE.PLAYING) flap();
  }

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") onPress(e);
  });
  canvas.addEventListener("mousedown", onPress);
  canvas.addEventListener("touchstart", onPress, { passive: false });

  // =========================================================================
  // Spawning
  // =========================================================================
  function spawnObstacle() {
    const margin = 90;
    const gapY = margin + Math.random() * (H - GAP - margin * 2);
    obstacles.push({ x: W + 40, gapY, passed: false, sway: Math.random() * Math.PI * 2 });
  }

  function launchFireball() {
    // A catapult off-screen lobs a fireball that arcs toward the bird's lane.
    const fromTop = Math.random() < 0.5;
    const startY = fromTop ? -20 : H + 20;
    const fb = {
      x: W + 30,
      y: startY,
      r: 14,
      // aim toward the bird's current position
      vx: -3.4,
      vy: ((bird.y - startY) / 90) + (Math.random() - 0.5),
      life: 220,
      trail: [],
    };
    fireballs.push(fb);
  }

  // =========================================================================
  // Update
  // =========================================================================
  function update() {
    if (state !== STATE.PLAYING) return;
    frame++;
    scrollX += SPEED;
    if (shake > 0) shake *= 0.85;

    // Bird physics
    bird.vy += selectedChar.gravity;
    bird.y += bird.vy;
    bird.rot = Math.max(-0.5, Math.min(1.2, bird.vy * 0.06));
    if (bird.flapAnim > 0) bird.flapAnim -= 0.12;

    // Ceiling / floor
    if (bird.y - bird.r < 0) { bird.y = bird.r; bird.vy = 0; }
    if (bird.y + bird.r > H - GROUND_H) { die(); }

    // Spawn ruins
    if (--spawnTimer <= 0) { spawnObstacle(); spawnTimer = SPAWN_EVERY; }

    // Spawn fireballs (ramp up difficulty with score)
    const fireInterval = Math.max(70, FIRE_EVERY - score * 3);
    if (--fireTimer <= 0) { launchFireball(); fireTimer = fireInterval; }

    // Move obstacles + collision + scoring
    for (const o of obstacles) {
      o.x -= SPEED;
      if (!o.passed && o.x + OBST_W < bird.x) {
        o.passed = true;
        score++;
        liveScoreEl.textContent = score;
        for (let i = 0; i < 8; i++) {
          particles.push({
            x: bird.x, y: bird.y, vx: (Math.random() - 0.5) * 3,
            vy: (Math.random() - 0.5) * 3, life: 24, max: 24,
            color: "#d4af37", r: 2 + Math.random() * 2,
          });
        }
      }
      if (hitsObstacle(o)) die();
    }
    obstacles = obstacles.filter((o) => o.x + OBST_W > -10);

    // Move fireballs
    for (const f of fireballs) {
      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 8) f.trail.shift();
      f.x += f.vx;
      f.y += f.vy;
      f.vy += 0.04; // slight gravity arc
      f.life--;
      const dx = f.x - bird.x, dy = f.y - bird.y;
      if (Math.hypot(dx, dy) < f.r + bird.r * 0.8) {
        if (selectedChar.fireResist) {
          f.life = 0; // phoenix shrugs it off
          burst(f.x, f.y, "#ffcf66", 10);
        } else {
          die();
        }
      }
    }
    fireballs = fireballs.filter((f) => f.life > 0 && f.x > -30);

    // Particles
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.life--;
      p.vy += 0.05;
    }
    particles = particles.filter((p) => p.life > 0);

    // Background parallax
    for (const c of clouds) {
      c.x -= c.s;
      if (c.x < -70) { c.x = W + 40; c.y = 40 + Math.random() * 220; }
    }
  }

  const GROUND_H = 70;

  function hitsObstacle(o) {
    const bx = bird.x, by = bird.y, br = bird.r * 0.82;
    if (bx + br < o.x || bx - br > o.x + OBST_W) return false;
    const topH = o.gapY;
    const botY = o.gapY + GAP;
    if (by - br < topH) return true;
    if (by + br > botY) return true;
    return false;
  }

  function die() {
    if (state !== STATE.PLAYING) return;
    state = STATE.DEAD;
    bird.alive = false;
    shake = 14;
    burst(bird.x, bird.y, selectedChar.accent, 24);
    if (score > best) {
      best = score;
      localStorage.setItem("realm_best", String(best));
    }
    setTimeout(showGameOver, 600);
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 4;
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 30, max: 30, color, r: 2 + Math.random() * 3,
      });
    }
  }

  // =========================================================================
  // Drawing
  // =========================================================================
  function draw() {
    ctx.save();
    if (shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawSky();
    drawClouds();
    drawHills();
    drawObstacles();
    drawGround();
    drawFireballs();
    drawParticles();
    if (state !== STATE.MENU) drawBird(bird.x, bird.y, bird.rot, selectedChar, bird.flapAnim);

    ctx.restore();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#8fb8d8");
    g.addColorStop(0.6, "#bcd6e6");
    g.addColorStop(1, "#e8dcc0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Distant castle silhouette
    ctx.fillStyle = "rgba(80, 92, 110, 0.35)";
    const baseY = H - GROUND_H - 60;
    drawCastleSilhouette(40, baseY, 0.9);
    drawCastleSilhouette(300, baseY + 14, 1.1);
  }

  function drawCastleSilhouette(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillRect(0, 0, 120, 80);
    // towers
    ctx.fillRect(-14, -30, 26, 110);
    ctx.fillRect(108, -30, 26, 110);
    // crenellations
    for (let i = 0; i < 5; i++) ctx.fillRect(i * 26, -12, 14, 14);
    ctx.restore();
  }

  function drawClouds() {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      puff(0, 0, 22); puff(20, 6, 18); puff(-20, 6, 16); puff(6, -10, 16);
      ctx.restore();
    }
  }
  function puff(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

  function drawHills() {
    ctx.fillStyle = "#7faa5e";
    const off = (scrollX * 0.3) % 110;
    ctx.beginPath();
    ctx.moveTo(-off - 50, H - GROUND_H);
    for (let i = 0; i < hills.length; i++) {
      const hx = i * 110 - off;
      ctx.quadraticCurveTo(hx + 55, H - GROUND_H - hills[i].h, hx + 110, H - GROUND_H);
    }
    ctx.lineTo(W + 50, H);
    ctx.lineTo(-off - 50, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    const y = H - GROUND_H;
    ctx.fillStyle = "#6b5536";
    ctx.fillRect(0, y, W, GROUND_H);
    ctx.fillStyle = "#7faa5e";
    ctx.fillRect(0, y, W, 12);
    // cobble texture scrolling
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    const off = (scrollX) % 32;
    for (let x = -off; x < W; x += 32) {
      ctx.fillRect(x, y + 20, 16, 8);
      ctx.fillRect(x + 16, y + 38, 16, 8);
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      drawRuin(o.x, 0, o.gapY, true);                       // top ruin (hangs down)
      drawRuin(o.x, o.gapY + GAP, H - GROUND_H - (o.gapY + GAP), false); // bottom ruin
    }
  }

  // A stone castle column with crenellated cap, used like a flappy pipe.
  function drawRuin(x, y, h, isTop) {
    if (h <= 0) return;
    ctx.save();
    // body gradient
    const g = ctx.createLinearGradient(x, 0, x + OBST_W, 0);
    g.addColorStop(0, "#8a8073");
    g.addColorStop(0.5, "#b3a892");
    g.addColorStop(1, "#74695a");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, OBST_W, h);

    // brick lines
    ctx.strokeStyle = "rgba(60,50,40,0.4)";
    ctx.lineWidth = 1.5;
    for (let by = y + 18; by < y + h; by += 22) {
      ctx.beginPath();
      ctx.moveTo(x, by); ctx.lineTo(x + OBST_W, by); ctx.stroke();
    }
    for (let bx = x + 26; bx < x + OBST_W; bx += 26) {
      ctx.beginPath();
      ctx.moveTo(bx, y); ctx.lineTo(bx, y + h); ctx.stroke();
    }

    // crenellated cap on the gap-facing end
    const capY = isTop ? y + h - 18 : y;
    ctx.fillStyle = "#5f564a";
    ctx.fillRect(x - 6, capY, OBST_W + 12, 18);
    ctx.fillStyle = "#7a6f60";
    for (let i = 0; i < 4; i++) {
      const merlonY = isTop ? capY + 18 : capY - 12;
      ctx.fillRect(x - 6 + i * 22, merlonY, 14, 12);
    }
    ctx.restore();
  }

  function drawFireballs() {
    for (const f of fireballs) {
      // trail
      for (let i = 0; i < f.trail.length; i++) {
        const t = f.trail[i];
        const a = i / f.trail.length;
        ctx.fillStyle = `rgba(255,${120 + a * 80},40,${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, f.r * a * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      // core
      const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r);
      grad.addColorStop(0, "#fff3b0");
      grad.addColorStop(0.4, "#ff9d2e");
      grad.addColorStop(1, "#c21807");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Beast rendering (shared by menu thumbnails and gameplay) -----------
  function drawBird(x, y, rot, c, flapAnim, scaleOverride) {
    const s = (c.size || 1) * (scaleOverride || 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.scale(s, s);

    const wingUp = Math.sin((flapAnim || 0) * Math.PI) ; // 0..1 during flap
    const wingAngle = -0.5 + wingUp * 1.1;

    // tail
    ctx.fillStyle = c.wing;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-30, -8 + Math.sin(frame * 0.2) * 2);
    ctx.lineTo(-30, 8 + Math.sin(frame * 0.2) * 2);
    ctx.closePath();
    ctx.fill();

    // far wing
    drawWing(c, wingAngle * 0.7, 0.85);

    // body
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // belly
    ctx.fillStyle = c.belly;
    ctx.beginPath();
    ctx.ellipse(2, 5, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // head
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(15, -6, 9, 0, Math.PI * 2);
    ctx.fill();

    // beast-specific head accent
    if (c.id === "griffin") {
      // beak
      ctx.fillStyle = "#e8b84b";
      ctx.beginPath();
      ctx.moveTo(22, -8); ctx.lineTo(30, -5); ctx.lineTo(22, -3);
      ctx.closePath(); ctx.fill();
    } else {
      // horn / snout for dragons & co
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(12, -14); ctx.lineTo(16, -22); ctx.lineTo(18, -13);
      ctx.closePath(); ctx.fill();
      // snout
      ctx.fillStyle = c.body;
      ctx.fillRect(20, -8, 8, 6);
      // nostril smoke / fire hint
      if (c.id === "dragon" || c.id === "phoenix") {
        ctx.fillStyle = "rgba(255,120,30,0.7)";
        ctx.beginPath();
        ctx.arc(30, -5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // eye
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(17, -8, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.arc(18, -8, 1.5, 0, Math.PI * 2); ctx.fill();

    // near wing (drawn over body)
    drawWing(c, wingAngle, 1);

    ctx.restore();
  }

  function drawWing(c, angle, scale) {
    ctx.save();
    ctx.translate(-2, -4);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = c.wing;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, -24, -22, -20);
    ctx.quadraticCurveTo(-14, -6, 0, 0);
    ctx.closePath();
    ctx.fill();
    // membrane lines
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -2); ctx.lineTo(-16, -16);
    ctx.moveTo(-2, -2); ctx.lineTo(-10, -18);
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // Main loop
  // =========================================================================
  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // UI flow
  // =========================================================================
  function buildCharCards() {
    charGrid.innerHTML = "";
    CHARACTERS.forEach((c) => {
      const card = document.createElement("div");
      card.className = "char-card" + (c.id === selectedChar.id ? " selected" : "");
      card.dataset.id = c.id;

      const cv = document.createElement("canvas");
      cv.width = 64; cv.height = 48;
      const cctx = cv.getContext("2d");
      // draw a static thumbnail
      cctx.save();
      cctx.translate(28, 26);
      cctx.scale(1.1, 1.1);
      drawThumb(cctx, c);
      cctx.restore();

      const name = document.createElement("div");
      name.className = "char-name";
      name.textContent = c.name;
      const perk = document.createElement("div");
      perk.className = "char-perk";
      perk.textContent = c.perk;

      card.appendChild(cv);
      card.appendChild(name);
      card.appendChild(perk);
      card.addEventListener("click", () => {
        selectedChar = c;
        document.querySelectorAll(".char-card").forEach((el) =>
          el.classList.toggle("selected", el.dataset.id === c.id));
      });
      charGrid.appendChild(card);
    });
  }

  // Simplified static beast for thumbnails (uses the same palette).
  function drawThumb(g, c) {
    g.fillStyle = c.wing;
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(-26, -7); g.lineTo(-26, 7); g.closePath(); g.fill();
    g.fillStyle = c.body;
    g.beginPath(); g.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = c.belly;
    g.beginPath(); g.ellipse(2, 4, 10, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = c.body;
    g.beginPath(); g.arc(13, -5, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = c.accent;
    g.beginPath(); g.moveTo(10, -12); g.lineTo(14, -19); g.lineTo(16, -11); g.closePath(); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(15, -7, 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#000"; g.beginPath(); g.arc(16, -7, 1.2, 0, Math.PI * 2); g.fill();
    // wing
    g.fillStyle = c.wing;
    g.beginPath(); g.moveTo(-2, -3);
    g.quadraticCurveTo(-6, -20, -20, -16);
    g.quadraticCurveTo(-12, -5, -2, -3); g.closePath(); g.fill();
  }

  function showMenu() {
    state = STATE.MENU;
    menuEl.classList.remove("hidden");
    gameoverEl.classList.add("hidden");
    hudEl.classList.add("hidden");
  }

  function startGame() {
    reset();
    state = STATE.PLAYING;
    menuEl.classList.add("hidden");
    gameoverEl.classList.add("hidden");
    hudEl.classList.remove("hidden");
    liveScoreEl.textContent = "0";
  }

  function showGameOver() {
    finalScoreEl.textContent = score;
    bestScoreEl.textContent = best;
    hudEl.classList.add("hidden");
    gameoverEl.classList.remove("hidden");
  }

  startBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);
  menuBtn.addEventListener("click", showMenu);

  // =========================================================================
  // Boot
  // =========================================================================
  initBackground();
  reset();
  buildCharCards();
  showMenu();
  loop();
})();
