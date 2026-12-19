    /* ============================================================
       NOKIA 3310 SNAKE — FULL GAME LOGIC
       ============================================================ */
    (function() {
      'use strict';

      // ---------- CONSTANTS ----------
      const COLS = 20;
      const ROWS = 16;
      const CELL_SIZE = 10;          // canvas 200x160
      const TICK_BASE_MS = 160;      // starting speed
      const TICK_MIN_MS = 65;        // fastest
      const SPEED_STEP_MS = 4;       // speed increase per food
      const SCORE_PER_FOOD = 10;

      const STORAGE_HIGHSCORE = 'nokia3310_snake_highscore';
      const STORAGE_MUTED = 'nokia3310_snake_muted';

      // ---------- DOM ----------
      const canvas = document.getElementById('gameCanvas');
      const ctx = canvas.getContext('2d');
      const phone = document.getElementById('nokiaPhone');
      const btnMenu = document.getElementById('btnMenu');
      const btnClear = document.getElementById('btnClear');
      const btnUp = document.getElementById('btnUp');
      const btnDown = document.getElementById('btnDown');
      const numKeypad = document.getElementById('numericKeypad');

      // ---------- GAME STATE ----------
      let snake = [];
      let dir = { x: 1, y: 0 };       // current direction
      let nextDir = { x: 1, y: 0 };   // queued direction
      let inputQueue = [];            // queued direction changes
      let food = { x: 0, y: 0 };
      let score = 0;
      let highScore = 0;
      let tickMs = TICK_BASE_MS;
      let lastTickTime = 0;
      let accumulator = 0;
      let rafId = null;
      let gameState = 'START';        // START | PLAYING | PAUSED | GAMEOVER
      let muted = false;
      let blinkTimer = 0;
      let deathAnimation = 0;

      // ---------- AUDIO (Web Audio API) ----------
      let audioCtx = null;

      function getAudioCtx() {
        if (!audioCtx) {
          try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          } catch (e) { return null; }
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
        return audioCtx;
      }

      /**
       * Play a piezo-style beep.
       * @param {number} freq - frequency in Hz
       * @param {number} duration - seconds
       * @param {number} volume - 0..1
       * @param {string} type - 'square' | 'triangle' | 'sine'
       */
      function beep(freq, duration, volume = 0.15, type = 'square') {
        if (muted) return;
        const ac = getAudioCtx();
        if (!ac) return;
        try {
          const now = ac.currentTime;
          const osc = ac.createOscillator();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now);
          const gain = ac.createGain();
          gain.gain.setValueAtTime(volume, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now);
          osc.stop(now + duration);
        } catch (e) { /* ignore */ }
      }

      function beepSequence(notes) {
        if (muted) return;
        notes.forEach((n, i) => {
          setTimeout(() => beep(n.freq, n.dur, n.vol, n.type || 'square'), n.delay || 0);
        });
      }

      // Sound effects
      function sfxClick()      { beep(880, 0.025, 0.06, 'square'); }
      function sfxEat()        { beep(1320, 0.06, 0.12, 'square'); setTimeout(() => beep(1760, 0.05, 0.10, 'square'), 40); }
      function sfxTurn()       { beep(660, 0.015, 0.03, 'triangle'); }
      function sfxGameOver()   {
        beepSequence([
          { freq: 660, dur: 0.12, vol: 0.15, delay: 0 },
          { freq: 520, dur: 0.12, vol: 0.15, delay: 130 },
          { freq: 400, dur: 0.16, vol: 0.15, delay: 260 },
          { freq: 260, dur: 0.30, vol: 0.15, delay: 420 }
        ]);
      }
      function sfxStart()      { beepSequence([{ freq: 880, dur: 0.05, vol: 0.08, delay: 0 }, { freq: 1320, dur: 0.07, vol: 0.08, delay: 60 }]); }
      function sfxPause()      { beepSequence([{ freq: 660, dur: 0.05, vol: 0.07, delay: 0 }, { freq: 440, dur: 0.07, vol: 0.07, delay: 60 }]); }

      // ---------- STORAGE ----------
      function loadHighScore() {
        try {
          const v = localStorage.getItem(STORAGE_HIGHSCORE);
          highScore = v ? parseInt(v, 10) : 0;
          if (isNaN(highScore)) highScore = 0;
        } catch (e) { highScore = 0; }
      }
      function saveHighScore() {
        try { localStorage.setItem(STORAGE_HIGHSCORE, String(highScore)); } catch (e) {}
      }
      function loadMuted() {
        try { muted = localStorage.getItem(STORAGE_MUTED) === 'true'; } catch (e) { muted = false; }
      }
      function saveMuted() {
        try { localStorage.setItem(STORAGE_MUTED, String(muted)); } catch (e) {}
      }

      // ---------- GAME INIT ----------
      function resetGame() {
        snake = [
          { x: 10, y: 8 },
          { x: 9, y: 8 },
          { x: 8, y: 8 }
        ];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        inputQueue = [];
        score = 0;
        tickMs = TICK_BASE_MS;
        deathAnimation = 0;
        spawnFood();
      }

      function spawnFood() {
        const empty = [];
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            if (!snake.some(s => s.x === x && s.y === y)) {
              empty.push({ x, y });
            }
          }
        }
        if (empty.length === 0) {
          // Board is full — win condition, treat as game over
          gameState = 'GAMEOVER';
          return;
        }
        food = empty[Math.floor(Math.random() * empty.length)];
      }

      // ---------- RENDERING ----------
      function drawPixel(x, y, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }

      function drawScreen() {
        // Clear LCD background
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw faint grid
        ctx.strokeStyle = 'rgba(15, 56, 15, 0.06)';
        ctx.lineWidth = 1;
        for (let i = 1; i < COLS; i++) {
          ctx.beginPath();
          ctx.moveTo(i * CELL_SIZE + 0.5, 0);
          ctx.lineTo(i * CELL_SIZE + 0.5, ROWS * CELL_SIZE);
          ctx.stroke();
        }
        for (let i = 1; i < ROWS; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * CELL_SIZE + 0.5);
          ctx.lineTo(COLS * CELL_SIZE, i * CELL_SIZE + 0.5);
          ctx.stroke();
        }

        // Draw food (pixelated bug/pellet)
        drawFood();

        // Draw snake
        drawSnake();

        // Draw overlays
        if (gameState === 'START') {
          drawStartScreen();
        } else if (gameState === 'PAUSED') {
          drawPausedScreen();
        } else if (gameState === 'GAMEOVER') {
          drawGameOverScreen();
        }

        // Draw top status bar
        drawStatusBar();
      }

      function drawSnake() {
        snake.forEach((seg, i) => {
          const color = i === 0 ? '#0f380f' : '#1a4a1a';
          drawPixel(seg.x, seg.y, color);
          // Inner highlight for head
          if (i === 0) {
            ctx.fillStyle = '#2a6a2a';
            ctx.fillRect(seg.x * CELL_SIZE + 2, seg.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
            // Eyes
            ctx.fillStyle = '#9bbc0f';
            ctx.fillRect(seg.x * CELL_SIZE + 2, seg.y * CELL_SIZE + 3, 2, 2);
            ctx.fillRect(seg.x * CELL_SIZE + 6, seg.y * CELL_SIZE + 3, 2, 2);
          }
        });
      }

      function drawFood() {
        const fx = food.x * CELL_SIZE;
        const fy = food.y * CELL_SIZE;
        // Pixelated bug
        ctx.fillStyle = '#0f380f';
        // Body
        ctx.fillRect(fx + 2, fy + 3, 6, 5);
        // Head
        ctx.fillRect(fx + 3, fy + 1, 4, 3);
        // Antennae
        ctx.fillRect(fx + 2, fy, 1, 2);
        ctx.fillRect(fx + 7, fy, 1, 2);
        // Legs
        ctx.fillRect(fx + 1, fy + 4, 2, 1);
        ctx.fillRect(fx + 7, fy + 4, 2, 1);
        // Eye
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(fx + 4, fy + 2, 1, 1);
        ctx.fillRect(fx + 6, fy + 2, 1, 1);
        // Highlight
        ctx.fillStyle = 'rgba(15, 56, 15, 0.5)';
        ctx.fillRect(fx + 3, fy + 3, 2, 1);
      }

      // ---------- STATUS BAR ----------
      function drawStatusBar() {
        // Dark bar at top
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(0, 0, canvas.width, 12);

        // Score
        ctx.fillStyle = '#9bbc0f';
        ctx.font = 'bold 8px "Courier New", monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        const scoreStr = String(score).padStart(4, '0');
        ctx.fillText('S:' + scoreStr, 4, 6);

        // High score
        const hsStr = String(highScore).padStart(4, '0');
        ctx.fillText('H:' + hsStr, 70, 6);

        // Sound icon
        ctx.textAlign = 'right';
        if (muted) {
          // Speaker with X
          ctx.fillStyle = '#9bbc0f';
          ctx.fillRect(canvas.width - 16, 3, 4, 6);
          ctx.fillRect(canvas.width - 14, 2, 2, 2);
          ctx.fillRect(canvas.width - 14, 8, 2, 2);
          // X
          ctx.strokeStyle = '#9bbc0f';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(canvas.width - 9, 3);
          ctx.lineTo(canvas.width - 5, 9);
          ctx.moveTo(canvas.width - 5, 3);
          ctx.lineTo(canvas.width - 9, 9);
          ctx.stroke();
        } else {
          // Speaker with waves
          ctx.fillStyle = '#9bbc0f';
          ctx.fillRect(canvas.width - 16, 3, 4, 6);
          ctx.fillRect(canvas.width - 14, 2, 2, 2);
          ctx.fillRect(canvas.width - 14, 8, 2, 2);
          // Waves
          ctx.strokeStyle = '#9bbc0f';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(canvas.width - 11, 6, 2, -0.8, 0.8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(canvas.width - 11, 6, 4, -0.7, 0.7);
          ctx.stroke();
        }
      }

      // ---------- OVERLAYS (PIXEL ART STYLE) ----------
      function drawCenteredText(text, y, size, color, bgColor) {
        ctx.font = `bold ${size}px "Courier New", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(text);
        const w = metrics.width + 8;
        const h = size + 6;
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(canvas.width / 2 - w / 2, y - h / 2, w, h);
        }
        ctx.fillStyle = color;
        ctx.fillText(text, canvas.width / 2, y);
      }

      function drawStartScreen() {
        // Semi-transparent overlay
        ctx.fillStyle = 'rgba(155, 188, 15, 0.88)';
        ctx.fillRect(0, 12, canvas.width, canvas.height - 12);

        drawCenteredText('SNAKE', 44, 20, '#0f380f');
        drawCenteredText('─────────', 60, 8, '#0f380f');

        // Blinking prompt
        const blink = Math.floor(blinkTimer / 500) % 2 === 0;
        if (blink) {
          drawCenteredText('PRESS 5 OR START', 90, 9, '#0f380f', '#9bbc0f');
        }

        drawCenteredText('▲▼  ◄►  MOVE', 118, 7, '#0f380f');
        drawCenteredText('5 = START   C = PAUSE', 132, 7, '#0f380f');
        drawCenteredText('# = MUTE', 146, 7, '#0f380f');
      }

      function drawPausedScreen() {
        ctx.fillStyle = 'rgba(155, 188, 15, 0.85)';
        ctx.fillRect(0, 12, canvas.width, canvas.height - 12);
        drawCenteredText('PAUSED', 60, 18, '#0f380f');
        drawCenteredText('PRESS C TO RESUME', 95, 9, '#0f380f');
        drawCenteredText('PRESS 5 FOR NEW GAME', 115, 8, '#0f380f');
      }

      function drawGameOverScreen() {
        ctx.fillStyle = 'rgba(155, 188, 15, 0.9)';
        ctx.fillRect(0, 12, canvas.width, canvas.height - 12);

        drawCenteredText('GAME OVER', 40, 18, '#0f380f');
        drawCenteredText('─────────', 56, 8, '#0f380f');

        // Final score
        const scoreStr = String(score).padStart(4, '0');
        drawCenteredText('SCORE: ' + scoreStr, 78, 10, '#0f380f');

        // High score
        if (score >= highScore && score > 0) {
          drawCenteredText('NEW HIGH SCORE!', 96, 9, '#0f380f');
        } else {
          const hsStr = String(highScore).padStart(4, '0');
          drawCenteredText('HIGH: ' + hsStr, 96, 9, '#0f380f');
        }

        // Blinking restart prompt
        const blink = Math.floor(blinkTimer / 400) % 2 === 0;
        if (blink) {
          drawCenteredText('PRESS 5 TO RESTART', 124, 9, '#0f380f');
        }
      }

      // ---------- GAME LOOP ----------
      function gameLoop(timestamp) {
        if (!lastTickTime) lastTickTime = timestamp;
        const delta = timestamp - lastTickTime;
        lastTickTime = timestamp;

        // Update blink timer regardless of state
        blinkTimer += delta;

        if (gameState === 'PLAYING') {
          // Death animation freeze
          if (deathAnimation > 0) {
            deathAnimation -= delta;
            if (deathAnimation <= 0) {
              gameState = 'GAMEOVER';
              blinkTimer = 0;
            }
          } else {
            accumulator += delta;
            while (accumulator >= tickMs) {
              accumulator -= tickMs;
              stepGame();
              if (gameState !== 'PLAYING') break;
            }
          }
        }

        drawScreen();
        rafId = requestAnimationFrame(gameLoop);
      }

      function stepGame() {
        // Apply next direction from queue
        if (inputQueue.length > 0) {
          const nd = inputQueue.shift();
          // Prevent 180-degree reversal
          if (nd.x !== -dir.x || nd.y !== -dir.y) {
            nextDir = nd;
          }
        }
        dir = { x: nextDir.x, y: nextDir.y };

        // Compute new head
        const head = snake[0];
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };

        // Wall collision
        if (newHead.x < 0 || newHead.x >= COLS || newHead.y < 0 || newHead.y >= ROWS) {
          triggerGameOver();
          return;
        }

        // Self collision (ignore tail, which will move)
        const bodyToCheck = snake.slice(0, snake.length - 1);
        if (bodyToCheck.some(s => s.x === newHead.x && s.y === newHead.y)) {
          triggerGameOver();
          return;
        }

        // Move snake
        snake.unshift(newHead);

        // Food?
        if (newHead.x === food.x && newHead.y === food.y) {
          score += SCORE_PER_FOOD;
          if (score > highScore) {
            highScore = score;
            saveHighScore();
          }
          tickMs = Math.max(TICK_MIN_MS, tickMs - SPEED_STEP_MS);
          spawnFood();
          sfxEat();
          // Check if board is full (spawnFood may have set GAMEOVER)
          if (gameState === 'GAMEOVER') return;
        } else {
          snake.pop();
        }
      }

      function triggerGameOver() {
        gameState = 'GAMEOVER';
        deathAnimation = 0;
        blinkTimer = 0;
        sfxGameOver();
        if (score > highScore) {
          highScore = score;
          saveHighScore();
        }
      }

      // ---------- INPUT HANDLING ----------
      function queueDirection(nx, ny) {
        if (gameState !== 'PLAYING') return;
        // Don't queue if same as current or queued
        const lastQueued = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
        if (lastQueued.x === nx && lastQueued.y === ny) return;
        // Limit queue length
        if (inputQueue.length >= 3) inputQueue.shift();
        inputQueue.push({ x: nx, y: ny });
        sfxTurn();
      }

      function startGame() {
        resetGame();
        gameState = 'PLAYING';
        lastTickTime = 0;
        accumulator = 0;
        blinkTimer = 0;
        sfxStart();
      }

      function togglePause() {
        if (gameState === 'PLAYING') {
          gameState = 'PAUSED';
          sfxPause();
        } else if (gameState === 'PAUSED') {
          gameState = 'PLAYING';
          lastTickTime = 0;
          accumulator = 0;
          sfxClick();
        }
      }

      function toggleMute() {
        muted = !muted;
        saveMuted();
        if (!muted) {
          // confirmation beep
          beep(880, 0.05, 0.1, 'square');
        }
      }

      /**
       * Handle a logical key name.
       */
      function handleKeyAction(action) {
        // Global mute toggle
        if (action === '#') {
          toggleMute();
          sfxClick();
          return;
        }

        // Global start / restart with 5
        if (action === '5') {
          if (gameState === 'START' || gameState === 'GAMEOVER') {
            startGame();
            return;
          }
          if (gameState === 'PAUSED') {
            // 5 during pause = new game
            startGame();
            return;
          }
          if (gameState === 'PLAYING') {
            // 5 during play: no-op (reserved)
            sfxClick();
            return;
          }
        }

        // C = pause / clear
        if (action === 'c' || action === 'C') {
          if (gameState === 'PLAYING' || gameState === 'PAUSED') {
            togglePause();
          } else if (gameState === 'START') {
            sfxClick();
          } else if (gameState === 'GAMEOVER') {
            // C on game over = back to start? No, keep game over.
            sfxClick();
          }
          return;
        }

        // Menu = start / pause
        if (action === 'menu') {
          if (gameState === 'START' || gameState === 'GAMEOVER') {
            startGame();
          } else if (gameState === 'PLAYING' || gameState === 'PAUSED') {
            togglePause();
          }
          return;
        }

        // Directional input (only during play)
        if (gameState !== 'PLAYING') {
          sfxClick();
          return;
        }

        switch (action) {
          case 'arrowup':
          case 'w':
          case 'W':
          case '8':
            queueDirection(0, -1);
            break;
          case 'arrowdown':
          case 's':
          case 'S':
          case '2':
            queueDirection(0, 1);
            break;
          case 'arrowleft':
          case 'a':
          case 'A':
          case '4':
            queueDirection(-1, 0);
            break;
          case 'arrowright':
          case 'd':
          case 'D':
          case '6':
            queueDirection(1, 0);
            break;
          default:
            sfxClick();
            break;
        }
      }

      // ---------- PHYSICAL KEYBOARD ----------
      function onKeyDown(e) {
        // Prevent scrolling with arrows / space
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
          e.preventDefault();
        }

        const k = e.key;
        const kl = k.toLowerCase();

        // Map to logical action
        if (kl === 'arrowup' || kl === 'w' || kl === '8') {
          handleKeyAction('arrowup');
          pressVisualKey('arrowup');
        } else if (kl === 'arrowdown' || kl === 's' || kl === '2') {
          handleKeyAction('arrowdown');
          pressVisualKey('arrowdown');
        } else if (kl === 'arrowleft' || kl === 'a' || kl === '4') {
          handleKeyAction('arrowleft');
          pressVisualKey('arrowleft');
        } else if (kl === 'arrowright' || kl === 'd' || kl === '6') {
          handleKeyAction('arrowright');
          pressVisualKey('arrowright');
        } else if (k === '5') {
          handleKeyAction('5');
          pressVisualKey('5');
        } else if (kl === 'c') {
          handleKeyAction('c');
          pressVisualKey('c');
        } else if (k === '#') {
          handleKeyAction('#');
          pressVisualKey('#');
        } else if (k === 'Enter' || k === ' ') {
          // Space / Enter = start or pause
          if (gameState === 'START' || gameState === 'GAMEOVER') {
            handleKeyAction('5');
          } else if (gameState === 'PLAYING' || gameState === 'PAUSED') {
            handleKeyAction('c');
          }
        } else if (k === 'Escape') {
          handleKeyAction('c');
        }
      }

      /**
       * Visually "press" the matching key on the phone for a few ms.
       */
      function pressVisualKey(action) {
        let el = null;
        if (action === 'arrowup') el = btnUp;
        else if (action === 'arrowdown') el = btnDown;
        else if (action === 'c') el = btnClear;
        else if (action === 'menu') el = btnMenu;
        else {
          // numeric keypad
          const keyMap = {
            '5': '5', '#': '#', '2': '2', '4': '4', '6': '6', '8': '8'
          };
          const k = keyMap[action];
          if (k) {
            el = numKeypad.querySelector(`.num-key[data-key="${k}"]`);
          }
        }
        if (el) {
          el.classList.add('pressed');
          setTimeout(() => el.classList.remove('pressed'), 120);
        }
      }

      // ---------- ON-SCREEN TOUCH / CLICK ----------
      function bindButton(el, action) {
        const press = (e) => {
          e.preventDefault();
          el.classList.add('pressed');
          handleKeyAction(action);
          setTimeout(() => el.classList.remove('pressed'), 150);
        };
        el.addEventListener('mousedown', press);
        el.addEventListener('touchstart', press, { passive: false });
      }

      // Nav buttons
      bindButton(btnMenu, 'menu');
      bindButton(btnClear, 'c');
      bindButton(btnUp, 'arrowup');
      bindButton(btnDown, 'arrowdown');

      // Numeric keypad
      numKeypad.querySelectorAll('.num-key').forEach(el => {
        const key = el.dataset.key;
        let action = key;
        if (key === '2') action = 'arrowdown';   // 2 = down
        else if (key === '4') action = 'arrowleft';
        else if (key === '6') action = 'arrowright';
        else if (key === '8') action = 'arrowup';
        else if (key === '5') action = '5';
        else if (key === '#') action = '#';

        bindButton(el, action);
      });

      // ---------- INIT ----------
      function init() {
        loadHighScore();
        loadMuted();
        resetGame();
        gameState = 'START';
        blinkTimer = 0;
        drawScreen();
        rafId = requestAnimationFrame(gameLoop);
      }

      window.addEventListener('keydown', onKeyDown);

      // Prevent context menu on long-press for touch devices
      document.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.nokia-3310')) {
          e.preventDefault();
        }
      });

      // Start
      init();

      // Clean up on page unload
      window.addEventListener('beforeunload', () => {
        if (rafId) cancelAnimationFrame(rafId);
      });

    })();
  
