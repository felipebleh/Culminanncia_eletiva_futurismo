(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

const { STAIRCASE_FLIGHTS, SCHOOL_INFO } = NS;

// Turbo-charged AAA climb timings (~2.44s total across all 21 steps + landing turn)
const AUTO_CLIMB_STEP_MS = 105;
const AUTO_CLIMB_FLIGHT_PAUSE_MS = 220;
const AUTO_CLIMB_SUMMIT_PAUSE_MS = 240;
const LANDING_TURN_MS = 220;
const LANDING_SWAP_DELAY_MS = 95;
const SUMMIT_AUTO_ENTER_MS = 2000;
const GENTLE_WELCOME_STEP_MS = 900;
const WHEEL_DEBOUNCE_MS = 140;

const FLIGHT_1_COUNT = STAIRCASE_FLIGHTS[0].steps.length; // 11 (step 11 = PROTAGONISMO)

function initStaircase({
  staircaseEl,
  audio,
  onCompleteToCorridor,
  onBackTo2050,
  onBackToWalkthrough,
}) {
  // Flatten all steps with flight metadata for seamless global progression (21 steps total)
  const allSteps = [];
  STAIRCASE_FLIGHTS.forEach((flight, flightIdx) => {
    flight.steps.forEach((word, localIdx) => {
      allSteps.push({
        globalIdx: allSteps.length,
        flightIdx,
        localIdx,
        word,
        flightId: flight.id,
        flightTitle: flight.title,
        flightSubtitle: flight.subtitle,
      });
    });
  });

  const totalSteps = allSteps.length; // 21
  const hasWalkthroughBack = typeof onBackToWalkthrough === 'function';
  const backButtonLabel = hasWalkthroughBack ? '← Pátio 2050' : '← Fachada 2050';

  // Ring circumference for 2s auto-enter SVG ring (r = 15 => 2*pi*15 ≈ 94.248)
  const RING_CIRCUMFERENCE = 2 * Math.PI * 15;

  /* ========================================================================
     RENDER ACT 3 — 2050 STAIRCASE OF VALUES (#scene-staircase)
     ======================================================================== */
  staircaseEl.innerHTML = `
    <div class="stairs-scene stairs-scene--idle-wave" id="stairs-scene-root">
      <div class="stairs-bg-wrap" aria-hidden="true">
        <div class="stairs-bg-camera" id="stairs-bg-camera">
          <img
            class="stairs-bg-img"
            src="./assets/escada-2050.jpg"
            alt="Escada dos Valores 2050 da EE Ana Franco"
            decoding="async"
          />
        </div>
        <div class="stairs-bg-overlay"></div>
        <div class="stairs-turn-sweep" id="stairs-turn-sweep"></div>
        <div class="stairs-rail-glow stairs-rail-glow--left"></div>
        <div class="stairs-rail-glow stairs-rail-glow--right"></div>
        <canvas class="stairs-particles" id="stairs-particles-canvas"></canvas>
      </div>

      <div class="stairs-topbar">
        <button type="button" class="stairs-nav-btn" id="btn-stairs-back">
          <span>${backButtonLabel}</span>
        </button>

        <div class="stairs-flight-tabs" role="tablist" aria-label="Lances da Escada">
          ${STAIRCASE_FLIGHTS.map(
            (flight, idx) => `
              <button
                type="button"
                role="tab"
                class="stairs-flight-tab ${idx === 0 ? 'stairs-flight-tab--active' : ''}"
                data-flight-tab="${idx}"
                aria-selected="${idx === 0 ? 'true' : 'false'}"
              >
                <span>${idx + 1}º Lance</span>
                <span class="stairs-tab-count">${flight.steps.length}</span>
              </button>
            `
          ).join('')}
        </div>

        <button type="button" class="stairs-nav-btn stairs-nav-btn--skip" id="btn-stairs-skip">
          <span>Entrar no Corredor 2050 →</span>
        </button>
      </div>

      <div class="stairs-stage">
        <div class="stairs-flight-heading" aria-live="polite">
          <span class="stairs-flight-kicker" id="stairs-flight-title">${STAIRCASE_FLIGHTS[0].title}</span>
          <p class="stairs-flight-subtitle" id="stairs-flight-subtitle">${STAIRCASE_FLIGHTS[0].subtitle}</p>
        </div>

        <div class="stairs-turn-badge" id="stairs-turn-badge" aria-hidden="true">
          <span class="stairs-turn-badge-arrow">↱</span>
          <span id="stairs-turn-badge-text">PATAMAR · VIRANDO PARA O 2º LANCE</span>
        </div>

        <div class="stairs-stack-perspective">
          <div class="stairs-stack" id="stairs-stack" role="list" aria-label="Degraus da Escada dos Valores"></div>
        </div>
      </div>

      <div class="stairs-dock" role="region" aria-label="Controles de subida da escada">
        <button type="button" class="stairs-auto-btn" id="btn-stairs-auto">
          <span id="stairs-auto-label">⚡ Subida Rápida</span>
        </button>

        <div class="stairs-manual-group">
          <button type="button" class="stairs-step-btn" id="btn-stairs-prev" aria-label="Degrau anterior">
            <span>▼ Anterior</span>
          </button>

          <div class="stairs-readout">
            <span class="stairs-readout-text" id="stairs-readout-text">01/${totalSteps} · ${allSteps[0].word}</span>
            <div class="stairs-readout-bar">
              <div class="stairs-readout-fill"></div>
            </div>
          </div>

          <button type="button" class="stairs-step-btn" id="btn-stairs-next" aria-label="Próximo degrau">
            <span>▲ Próximo Degrau</span>
          </button>
        </div>

        <span class="stairs-hint">Scroll ou ↑ ↓ para subir</span>
      </div>

      <div class="stairs-summit" id="stairs-summit" role="dialog" aria-modal="false" aria-label="Topo da Escada dos Valores">
        <div class="stairs-summit-card">
          <button type="button" class="stairs-summit-dismiss" id="btn-summit-dismiss" aria-label="Fechar aviso e ver degraus" title="Ver degraus iluminados">
            ✕
          </button>
          <span class="stairs-summit-eyebrow">
            <span class="facade-badge-pulse"></span>
            TOPO DA ESCADA DOS VALORES · ${SCHOOL_INFO.targetYear}
          </span>
          <h2 class="stairs-summit-title">Formar Jovem Protagonista · ${SCHOOL_INFO.targetYear}</h2>
          <p class="stairs-summit-desc">
            Todos os ${totalSteps} valores da ${SCHOOL_INFO.shortSchoolName} iluminados rumo ao futuro.
            Os 9 Laboratórios da Culminância de Futurismo esperam por você!
          </p>

          <div class="stairs-summit-auto" id="stairs-summit-auto" aria-live="polite" hidden>
            <div class="stairs-summit-auto-row">
              <div class="stairs-auto-ring-wrap" aria-hidden="true">
                <svg class="stairs-auto-ring" viewBox="0 0 36 36">
                  <circle class="stairs-auto-ring-track" cx="18" cy="18" r="15"></circle>
                  <circle
                    class="stairs-auto-ring-fill"
                    id="stairs-auto-ring-fill"
                    cx="18"
                    cy="18"
                    r="15"
                    stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(2)}"
                    stroke-dashoffset="0"
                  ></circle>
                </svg>
                <span class="stairs-auto-ring-sec" id="stairs-auto-ring-sec">2</span>
              </div>
              <div class="stairs-summit-auto-copy">
                <span class="stairs-summit-auto-label" id="stairs-summit-auto-label">Entrando no Corredor Virtual 2050...</span>
                <div class="stairs-summit-auto-bar">
                  <div class="stairs-summit-auto-fill" id="stairs-summit-auto-fill"></div>
                </div>
              </div>
              <button type="button" class="stairs-stay-btn" id="btn-summit-stay">
                <span>Ficar na Escada</span>
              </button>
            </div>
          </div>

          <div class="stairs-summit-actions">
            <button type="button" class="stairs-portal-cta" id="btn-summit-enter">
              <span>Entrar no Corredor Virtual 2050 →</span>
            </button>
            <button type="button" class="stairs-nav-btn" id="btn-summit-replay">
              <span>↺ Subir novamente</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  /* ========================================================================
     DOM REFERENCES & STATE
     ======================================================================== */
  const rootEl = staircaseEl.querySelector('#stairs-scene-root');
  const bgCameraEl = staircaseEl.querySelector('#stairs-bg-camera');
  const stackEl = staircaseEl.querySelector('#stairs-stack');
  const flightTitleEl = staircaseEl.querySelector('#stairs-flight-title');
  const flightSubtitleEl = staircaseEl.querySelector('#stairs-flight-subtitle');
  const turnBadgeEl = staircaseEl.querySelector('#stairs-turn-badge');
  const turnBadgeTextEl = staircaseEl.querySelector('#stairs-turn-badge-text');
  const readoutTextEl = staircaseEl.querySelector('#stairs-readout-text');
  const canvasEl = staircaseEl.querySelector('#stairs-particles-canvas');

  const tabBtns = Array.from(staircaseEl.querySelectorAll('[data-flight-tab]'));
  const btnBack = staircaseEl.querySelector('#btn-stairs-back');
  const btnSkip = staircaseEl.querySelector('#btn-stairs-skip');
  const btnAuto = staircaseEl.querySelector('#btn-stairs-auto');
  const autoLabelEl = staircaseEl.querySelector('#stairs-auto-label');
  const btnPrev = staircaseEl.querySelector('#btn-stairs-prev');
  const btnNext = staircaseEl.querySelector('#btn-stairs-next');
  const btnSummitEnter = staircaseEl.querySelector('#btn-summit-enter');
  const btnSummitReplay = staircaseEl.querySelector('#btn-summit-replay');
  const btnSummitStay = staircaseEl.querySelector('#btn-summit-stay');
  const btnSummitDismiss = staircaseEl.querySelector('#btn-summit-dismiss');
  const summitAutoEl = staircaseEl.querySelector('#stairs-summit-auto');
  const summitAutoRingFill = staircaseEl.querySelector('#stairs-auto-ring-fill');
  const summitAutoRingSec = staircaseEl.querySelector('#stairs-auto-ring-sec');
  const summitAutoFill = staircaseEl.querySelector('#stairs-summit-auto-fill');

  let activeScene = false;
  let currentGlobalIdx = 0; // 0 .. totalSteps - 1
  let currentFlightIdx = 0;
  let isSummit = false;
  let autoMode = null; // null | 'cinematic' | 'welcome'
  let autoEnterOnSummit = false;
  let autoTimer = null;
  let switchTimer = null;
  let turnClearTimer = null;
  let bobClearTimer = null;
  let summitCountdownRaf = null;
  let summitAutoEnterActive = false;
  let particlesRaf = null;
  let lastWheelTime = 0;
  let stepBobParity = 0;

  /* ========================================================================
     PARTICLES CANVAS (RISING NEON STARDUST + TURBO ENERGY STREAKS)
     ======================================================================== */
  let particles = [];

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvasEl.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (canvasEl.width !== Math.floor(w * dpr) || canvasEl.height !== Math.floor(h * dpr)) {
      canvasEl.width = Math.floor(w * dpr);
      canvasEl.height = Math.floor(h * dpr);
    }
    const ctx = canvasEl.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function startParticles() {
    stopParticles();
    const { w, h } = resizeCanvas();
    particles = Array.from({ length: 44 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.1 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.55 - Math.random() * 0.95,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.45 ? '0, 240, 255' : '255, 43, 214',
    }));

    const draw = (now) => {
      const { ctx, w: cw, h: ch } = resizeCanvas();
      ctx.clearRect(0, 0, cw, ch);

      const isTurbo = autoMode === 'cinematic';
      const speedMult = isTurbo ? 4.2 : 1;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy * speedMult;
        if (p.y < -28) {
          p.y = ch + 14;
          p.x = Math.random() * cw;
        }
        if (p.x < -10) p.x = cw + 10;
        if (p.x > cw + 10) p.x = -10;

        const alpha = (isTurbo ? 0.36 : 0.22) + 0.48 * (0.5 + 0.5 * Math.sin(now * 0.0035 + p.phase));

        if (isTurbo) {
          // Crisp upward neon energy trail streak during turbo climb
          const streakLen = Math.min(28, Math.abs(p.vy) * 16);
          const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + streakLen);
          grad.addColorStop(0, `rgba(${p.color}, ${Math.min(1, alpha * 1.15).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${p.color}, 0)`);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y + streakLen);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1.2, p.r * 0.85);
          ctx.lineCap = 'round';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
          ctx.shadowColor = `rgba(${p.color}, 0.9)`;
          ctx.shadowBlur = 8;
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      particlesRaf = requestAnimationFrame(draw);
    };

    particlesRaf = requestAnimationFrame(draw);
  }

  function stopParticles() {
    if (particlesRaf) {
      cancelAnimationFrame(particlesRaf);
      particlesRaf = null;
    }
  }

  /* ========================================================================
     FIRST-PERSON CAMERA EFFECTS (STEP-BOBBING & LANDING-TURN SWEEP)
     ======================================================================== */
  function triggerStepBob(direction = 1) {
    if (!bgCameraEl) return;
    stepBobParity = (stepBobParity + 1) % 2;
    const isTurbo = autoMode === 'cinematic';
    const xKick = (stepBobParity === 0 ? -1 : 1) * (isTurbo ? 3.5 : 2.2);
    const yKick = direction >= 0 ? (isTurbo ? -6.5 : -4) : 3.5;
    const tiltKick = (stepBobParity === 0 ? -1 : 1) * (isTurbo ? 0.38 : 0.22);

    bgCameraEl.style.setProperty('--bob-x', `${xKick}px`);
    bgCameraEl.style.setProperty('--bob-y', `${yKick}px`);
    bgCameraEl.style.setProperty('--bob-tilt', `${tiltKick}deg`);
    bgCameraEl.classList.add('stairs-bg-camera--bob');

    if (bobClearTimer) clearTimeout(bobClearTimer);
    bobClearTimer = setTimeout(() => {
      bgCameraEl.style.setProperty('--bob-x', '0px');
      bgCameraEl.style.setProperty('--bob-y', '0px');
      bgCameraEl.style.setProperty('--bob-tilt', '0deg');
      bgCameraEl.classList.remove('stairs-bg-camera--bob');
      bobClearTimer = null;
    }, isTurbo ? 75 : 130);
  }

  function triggerLandingTurn(direction = 'right') {
    const isRight = direction === 'right';
    audio?.playCameraTurn?.(isRight ? 'right' : 'left');

    if (turnClearTimer) {
      clearTimeout(turnClearTimer);
      turnClearTimer = null;
    }

    rootEl.classList.remove('stairs-scene--turning-right', 'stairs-scene--turning-left');
    // Force clean reflow so rapid re-triggers animate crisply
    void rootEl.offsetWidth;
    rootEl.classList.add(isRight ? 'stairs-scene--turning-right' : 'stairs-scene--turning-left');

    if (turnBadgeEl && turnBadgeTextEl) {
      turnBadgeTextEl.textContent = isRight
        ? 'PATAMAR · VIRANDO PARA O 2º LANCE'
        : 'PATAMAR · RETORNANDO AO 1º LANCE';
      const arrowEl = turnBadgeEl.querySelector('.stairs-turn-badge-arrow');
      if (arrowEl) arrowEl.textContent = isRight ? '↱' : '↰';
      turnBadgeEl.classList.add('stairs-turn-badge--visible');
    }

    turnClearTimer = setTimeout(() => {
      rootEl.classList.remove('stairs-scene--turning-right', 'stairs-scene--turning-left');
      turnBadgeEl?.classList.remove('stairs-turn-badge--visible');
      turnClearTimer = null;
    }, LANDING_TURN_MS + 90);
  }

  /* ========================================================================
     RENDER FLIGHT STEP STACK
     ======================================================================== */
  function renderFlightSteps(flightIdx, animateSwitch = false, turnDirection = 'right') {
    const flight = STAIRCASE_FLIGHTS[flightIdx];
    const flightStartGlobal = flightIdx === 0 ? 0 : FLIGHT_1_COUNT;

    const buildMarkup = () => {
      const count = flight.steps.length;
      stackEl.innerHTML = flight.steps
        .map((word, localIdx) => {
          const globalIdx = flightStartGlobal + localIdx;
          // Perspective trapezoid taper: bottom step 100% -> top step 68%
          const widthPct = (100 - (localIdx / Math.max(1, count - 1)) * 32).toFixed(2);
          const displayNum = String(globalIdx + 1).padStart(2, '0');
          return `
            <button
              type="button"
              role="listitem"
              class="stair-step"
              data-global-idx="${globalIdx}"
              style="--step-width: ${widthPct}%; --step-order: ${localIdx};"
            >
              <span class="stair-step-index">${displayNum}</span>
              <span class="stair-step-word">${word}</span>
              <span class="stair-step-status" aria-hidden="true">
                <span class="stair-step-dot"></span>
              </span>
            </button>
          `;
        })
        .join('');

      flightTitleEl.textContent = flight.title;
      flightSubtitleEl.textContent = flight.subtitle;
      rootEl.dataset.flight = String(flightIdx);
      tabBtns.forEach((btn, idx) => {
        const active = idx === flightIdx;
        btn.classList.toggle('stairs-flight-tab--active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      syncStepVisuals();
    };

    if (animateSwitch) {
      if (switchTimer) clearTimeout(switchTimer);
      const outClass = turnDirection === 'right' ? 'stairs-stack--turn-out-right' : 'stairs-stack--turn-out-left';
      const inClass = turnDirection === 'right' ? 'stairs-stack--turn-in-right' : 'stairs-stack--turn-in-left';

      stackEl.classList.remove(
        'stairs-stack--switching',
        'stairs-stack--turn-out-right',
        'stairs-stack--turn-out-left',
        'stairs-stack--turn-in-right',
        'stairs-stack--turn-in-left'
      );
      stackEl.classList.add(outClass);

      const swapDelay = LANDING_SWAP_DELAY_MS; // ~95ms midpoint of the ~220ms landing turn
      switchTimer = setTimeout(() => {
        buildMarkup();
        stackEl.classList.remove(outClass);
        stackEl.classList.add(inClass);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            stackEl.classList.remove(inClass);
          });
        });
        switchTimer = null;
      }, swapDelay);
    } else {
      stackEl.classList.remove(
        'stairs-stack--switching',
        'stairs-stack--turn-out-right',
        'stairs-stack--turn-out-left',
        'stairs-stack--turn-in-right',
        'stairs-stack--turn-in-left'
      );
      buildMarkup();
    }
  }

  function syncStepVisuals() {
    const stepBtns = stackEl.querySelectorAll('.stair-step');
    stepBtns.forEach((btn) => {
      const idx = Number(btn.dataset.globalIdx);
      const isLit = isSummit || idx <= currentGlobalIdx;
      const isActive = !isSummit && idx === currentGlobalIdx;
      const wasLit = btn.classList.contains('stair-step--lit');
      btn.classList.toggle('stair-step--lit', isLit);
      btn.classList.toggle('stair-step--active', isActive);
      btn.setAttribute('aria-current', isActive ? 'step' : 'false');

      // Trigger crisp neon energy surge flash when a step newly lights up
      if (isActive && !wasLit) {
        btn.classList.remove('stair-step--surge');
        void btn.offsetWidth;
        btn.classList.add('stair-step--surge');
      } else if (!isLit) {
        btn.classList.remove('stair-step--surge');
      }
    });

    const progress = isSummit ? 1 : (currentGlobalIdx + 1) / (totalSteps + 1);
    rootEl.style.setProperty('--climb-progress', progress.toFixed(4));
    rootEl.classList.toggle('stairs-scene--summit', isSummit);

    if (isSummit) {
      readoutTextEl.textContent = `${totalSteps}/${totalSteps} · PROJETO DE VIDA ★`;
      btnNext.disabled = true;
      btnPrev.disabled = false;
    } else {
      const stepData = allSteps[currentGlobalIdx];
      const numStr = String(currentGlobalIdx + 1).padStart(2, '0');
      readoutTextEl.textContent = `${numStr}/${totalSteps} · ${stepData.word}`;
      btnPrev.disabled = currentGlobalIdx <= 0;
      btnNext.disabled = false;
    }
  }

  /* ========================================================================
     SUMMIT AUTO-ENTER COUNTDOWN (2.0s PROGRESS RING & BAR + CANCEL)
     ======================================================================== */
  function cancelSummitAutoEnter() {
    if (summitCountdownRaf) {
      cancelAnimationFrame(summitCountdownRaf);
      summitCountdownRaf = null;
    }
    summitAutoEnterActive = false;
    if (summitAutoEl) {
      summitAutoEl.hidden = true;
    }
    if (summitAutoFill) {
      summitAutoFill.style.transform = 'scaleX(0)';
    }
    if (summitAutoRingFill) {
      summitAutoRingFill.style.strokeDashoffset = '0';
    }
  }

  function startSummitAutoEnter() {
    cancelSummitAutoEnter();
    if (!activeScene || !isSummit) return;

    summitAutoEnterActive = true;
    if (summitAutoEl) {
      summitAutoEl.hidden = false;
    }

    const startTime = performance.now();

    const tick = (now) => {
      if (!activeScene || !isSummit || !summitAutoEnterActive) {
        cancelSummitAutoEnter();
        return;
      }

      const elapsed = now - startTime;
      const pct = Math.max(0, Math.min(1, elapsed / SUMMIT_AUTO_ENTER_MS));
      const remainingSec = Math.max(1, Math.ceil((SUMMIT_AUTO_ENTER_MS - elapsed) / 1000));

      if (summitAutoFill) {
        summitAutoFill.style.transform = `scaleX(${pct.toFixed(4)})`;
      }
      if (summitAutoRingFill) {
        summitAutoRingFill.style.strokeDashoffset = (RING_CIRCUMFERENCE * pct).toFixed(2);
      }
      if (summitAutoRingSec) {
        summitAutoRingSec.textContent = String(remainingSec);
      }

      if (pct >= 1) {
        cancelSummitAutoEnter();
        audio?.playClick?.();
        onCompleteToCorridor?.();
        return;
      }

      summitCountdownRaf = requestAnimationFrame(tick);
    };

    summitCountdownRaf = requestAnimationFrame(tick);
  }

  /* ========================================================================
     AUTO-CLIMB ENGINE (TURBO ~2.45s & GENTLE WELCOME)
     ======================================================================== */
  function stopAutoClimb({ keepSummitAutoEnter = false } = {}) {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    autoMode = null;
    if (!keepSummitAutoEnter) {
      autoEnterOnSummit = false;
      cancelSummitAutoEnter();
    }
    rootEl.classList.remove('stairs-scene--climbing');
    btnAuto.classList.remove('stairs-auto-btn--playing');
    autoLabelEl.textContent = isSummit ? '↺ Subida Rápida' : '⚡ Subida Rápida';
    rootEl.classList.add('stairs-scene--idle-wave');
  }

  function goToGlobalStep(targetIdx, { playSound = true, animateFlightSwitch = true } = {}) {
    if (targetIdx >= totalSteps) {
      // Reached the Summit Portal!
      const shouldAutoEnter = autoEnterOnSummit;
      isSummit = true;
      currentGlobalIdx = totalSteps - 1;
      if (currentFlightIdx !== 1) {
        currentFlightIdx = 1;
        renderFlightSteps(1, false);
      } else {
        syncStepVisuals();
      }
      if (playSound) {
        audio?.playStairStep?.(totalSteps - 1, totalSteps);
      }
      stopAutoClimb({ keepSummitAutoEnter: shouldAutoEnter });
      if (shouldAutoEnter) {
        autoEnterOnSummit = false;
        startSummitAutoEnter();
      }
      return;
    }

    const clamped = Math.max(0, Math.min(totalSteps - 1, targetIdx));
    const prevIdx = currentGlobalIdx;
    const prevFlight = currentFlightIdx;
    const stepDirection = clamped >= prevIdx ? 1 : -1;

    cancelSummitAutoEnter();
    isSummit = false;
    currentGlobalIdx = clamped;
    const stepInfo = allSteps[clamped];

    if (playSound) {
      audio?.playStairStep?.(clamped, totalSteps);
    }

    if (clamped !== prevIdx) {
      triggerStepBob(stepDirection);
    }

    if (stepInfo.flightIdx !== prevFlight) {
      const turnDir = stepInfo.flightIdx > prevFlight ? 'right' : 'left';
      currentFlightIdx = stepInfo.flightIdx;
      if (animateFlightSwitch) {
        triggerLandingTurn(turnDir);
      }
      renderFlightSteps(currentFlightIdx, animateFlightSwitch, turnDir);
    } else {
      syncStepVisuals();
    }
  }

  function scheduleNextAutoStep(mode) {
    if (!activeScene || autoMode !== mode) return;

    const isLastOfFlight1 = currentGlobalIdx === FLIGHT_1_COUNT - 1;
    const isFirstOfFlight2 = currentGlobalIdx === FLIGHT_1_COUNT;
    const isLastOverall = currentGlobalIdx >= totalSteps - 1;

    let delay;
    if (mode === 'cinematic') {
      if (isLastOverall) {
        delay = AUTO_CLIMB_SUMMIT_PAUSE_MS;
      } else if (isLastOfFlight1) {
        // Brief beat on PROTAGONISMO before launching the ~220ms landing turn sweep
        delay = Math.round(AUTO_CLIMB_FLIGHT_PAUSE_MS * 0.5);
      } else if (isFirstOfFlight2) {
        // Allow Flight 2 stack swap (~95ms) to land cleanly so MUDANÇA shines for a full step beat
        delay = LANDING_SWAP_DELAY_MS + AUTO_CLIMB_STEP_MS;
      } else {
        delay = AUTO_CLIMB_STEP_MS;
      }
    } else {
      delay = GENTLE_WELCOME_STEP_MS;
    }

    autoTimer = setTimeout(() => {
      if (!activeScene || autoMode !== mode) return;

      if (currentGlobalIdx + 1 >= totalSteps) {
        goToGlobalStep(totalSteps, { playSound: mode === 'cinematic' });
        return;
      }

      goToGlobalStep(currentGlobalIdx + 1, {
        playSound: mode === 'cinematic',
        animateFlightSwitch: true,
      });

      // Gentle welcome stops gracefully at PROTAGONISMO so visitor can explore or launch Subida Rápida
      if (mode === 'welcome' && currentGlobalIdx >= FLIGHT_1_COUNT - 1) {
        stopAutoClimb();
        return;
      }

      scheduleNextAutoStep(mode);
    }, delay);
  }

  function startCinematicAutoClimb({ fromBeginning = false, autoEnter = true } = {}) {
    audio?.unlock?.();
    if (!fromBeginning && autoMode === 'cinematic') {
      stopAutoClimb();
      return;
    }

    stopAutoClimb();
    autoMode = 'cinematic';
    autoEnterOnSummit = Boolean(autoEnter);
    rootEl.classList.remove('stairs-scene--idle-wave');
    rootEl.classList.add('stairs-scene--climbing');
    btnAuto.classList.add('stairs-auto-btn--playing');
    autoLabelEl.textContent = '⏸ Pausar Subida';

    // If requested from beginning, or at summit / near end, launch dramatically from step 1
    if (fromBeginning || isSummit || currentGlobalIdx >= totalSteps - 1) {
      isSummit = false;
      currentGlobalIdx = 0;
      currentFlightIdx = 0;
      renderFlightSteps(0, false);
      triggerStepBob(1);
      audio?.playStairStep?.(0, totalSteps);
    } else {
      triggerStepBob(1);
      audio?.playStairStep?.(currentGlobalIdx, totalSteps);
    }

    scheduleNextAutoStep('cinematic');
  }

  function startGentleWelcome() {
    stopAutoClimb();
    autoMode = 'welcome';
    autoTimer = setTimeout(() => {
      if (!activeScene || autoMode !== 'welcome') return;
      scheduleNextAutoStep('welcome');
    }, 450);
  }

  /* ========================================================================
     INTERACTIVE INPUT HANDLERS (CLICK, WHEEL, KEYBOARD)
     ======================================================================== */
  function handleManualStep(delta) {
    audio?.unlock?.();
    stopAutoClimb();
    if (isSummit && delta < 0) {
      goToGlobalStep(totalSteps - 1, { playSound: true });
      return;
    }
    goToGlobalStep(currentGlobalIdx + delta, { playSound: true });
  }

  function handleKeyDown(e) {
    if (!activeScene) return;
    // Ignore when room, map, or celebration modal is open
    const roomOpen = document.getElementById('room-overlay')?.getAttribute('aria-hidden') === 'false';
    const mapOpen = document.getElementById('map-drawer')?.getAttribute('aria-hidden') === 'false';
    const celebrationOpen = document.getElementById('passport-celebration')?.getAttribute('aria-hidden') === 'false';
    if (roomOpen || mapOpen || celebrationOpen) return;

    if (e.key === 'Escape' && isSummit) {
      e.preventDefault();
      if (summitAutoEnterActive) {
        cancelSummitAutoEnter();
      } else {
        isSummit = false;
        syncStepVisuals();
      }
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowRight') {
      e.preventDefault();
      handleManualStep(1);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === 'ArrowLeft') {
      e.preventDefault();
      handleManualStep(-1);
    }
  }

  function handleWheel(e) {
    if (!activeScene) return;
    const now = performance.now();
    if (now - lastWheelTime < WHEEL_DEBOUNCE_MS) return;
    if (Math.abs(e.deltaY) < 12) return;
    lastWheelTime = now;
    e.preventDefault();
    // Scroll down advances forward up the stairs; scroll up steps back
    handleManualStep(e.deltaY > 0 ? 1 : -1);
  }

  // Click any individual stair riser to jump & illuminate it
  stackEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.stair-step');
    if (!btn) return;
    audio?.unlock?.();
    stopAutoClimb();
    const idx = Number(btn.dataset.globalIdx);
    if (!Number.isNaN(idx)) {
      goToGlobalStep(idx, { playSound: true, animateFlightSwitch: false });
    }
  });

  // Flight tabs switcher
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio?.unlock?.();
      audio?.playClick?.();
      stopAutoClimb();
      const targetFlight = Number(btn.dataset.flightTab);
      const flightStartIdx = targetFlight === 0 ? 0 : FLIGHT_1_COUNT;
      isSummit = false;
      goToGlobalStep(flightStartIdx, { playSound: true, animateFlightSwitch: true });
    });
  });

  btnAuto.addEventListener('click', () => {
    startCinematicAutoClimb({ autoEnter: true });
  });

  btnPrev.addEventListener('click', () => handleManualStep(-1));
  btnNext.addEventListener('click', () => handleManualStep(1));

  btnBack.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    stopAutoClimb();
    if (hasWalkthroughBack) {
      onBackToWalkthrough();
    } else {
      onBackTo2050?.();
    }
  });

  btnSkip.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    stopAutoClimb();
    onCompleteToCorridor?.();
  });

  btnSummitEnter.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    stopAutoClimb();
    onCompleteToCorridor?.();
  });

  btnSummitStay.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    cancelSummitAutoEnter();
  });

  btnSummitDismiss.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    cancelSummitAutoEnter();
    isSummit = false;
    syncStepVisuals();
  });

  btnSummitReplay.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    startCinematicAutoClimb({ fromBeginning: true, autoEnter: true });
  });

  staircaseEl.addEventListener('wheel', handleWheel, { passive: false });

  /* ========================================================================
     PUBLIC API: enter(opts) & leave()
     ======================================================================== */
  function enter(opts = {}) {
    activeScene = true;
    isSummit = false;
    currentGlobalIdx = 0;
    currentFlightIdx = 0;
    stopAutoClimb();

    renderFlightSteps(0, false);
    startParticles();

    window.addEventListener('keydown', handleKeyDown);

    if (opts && opts.autoClimb) {
      // Seamless exhilarating first-person ascent right on arrival from Street View!
      startCinematicAutoClimb({ fromBeginning: true, autoEnter: true });
    } else {
      startGentleWelcome();
    }
  }

  function leave() {
    activeScene = false;
    stopAutoClimb();
    stopParticles();
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }
    if (turnClearTimer) {
      clearTimeout(turnClearTimer);
      turnClearTimer = null;
    }
    if (bobClearTimer) {
      clearTimeout(bobClearTimer);
      bobClearTimer = null;
    }
    rootEl.classList.remove(
      'stairs-scene--turning-right',
      'stairs-scene--turning-left',
      'stairs-scene--climbing'
    );
    turnBadgeEl?.classList.remove('stairs-turn-badge--visible');
    window.removeEventListener('keydown', handleKeyDown);
  }

  return {
    enter,
    leave,
  };
}

  NS.initStaircase = initStaircase;
})(window);
