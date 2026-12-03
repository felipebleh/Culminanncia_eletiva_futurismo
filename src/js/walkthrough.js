(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

  const WAYPOINTS = [
    {
      index: 0,
      badge: 'PARADA 1/3',
      title: 'Portão Principal · Entrada 2050',
      compass: 'N 012°',
      radarKey: 'portao',
    },
    {
      index: 1,
      badge: 'PARADA 2/3',
      title: 'Passarela dos Pilares → Virada à Esquerda',
      compass: 'N 014°',
      radarKey: 'virada',
    },
    {
      index: 2,
      badge: 'PARADA 3/3',
      title: 'Pátio Coberto 2050 → Acesso à Escada',
      compass: 'O 284°',
      radarKey: 'patio',
    },
  ];

  const RADAR_NODES = [
    { key: 'fachada', label: 'Fachada 2050', action: 'back2050' },
    { key: 'portao', label: 'Portão', wp: 0 },
    { key: 'virada', label: 'Virada ←', wp: 1 },
    { key: 'patio', label: 'Pátio', wp: 2 },
    { key: 'escada', label: 'Escada', action: 'staircase' },
    { key: 'corredor', label: 'Corredor', action: 'corridor' },
  ];

  const AUTO_STEP_DELAY_MS = 1650;
  const STAIR_ZOOM_MS = 740;
  const STEP_LOCK_MS = 560;

  function initWalkthrough({
    walkthroughEl,
    audio,
    onCompleteToStaircase,
    onBackTo2050,
    onSkipToCorridor,
  }) {
    if (!walkthroughEl) {
      return { enter() {}, leave() {} };
    }

    /* ========================================================================
       RENDER GOOGLE STREET VIEW FIRST-PERSON WALKTHROUGH
       ======================================================================== */
    walkthroughEl.innerHTML = `
      <div class="wt-scene" id="wt-scene-root" data-wp="0">
        <div class="wt-camera-rig" id="wt-camera-rig">
          <div class="wt-viewport" id="wt-viewport">
            <div class="wt-backdrop-stack" aria-hidden="true">
              <div class="wt-layer wt-layer--walkway" id="wt-layer-walkway">
                <img
                  class="wt-layer__img"
                  src="./assets/entrada-passarela-2050.jpg"
                  alt="Passarela principal da EE Ana Franco em 2050 com pilares azuis à esquerda e verdes à direita"
                  decoding="async"
                />
              </div>

              <div class="wt-layer wt-layer--patio" id="wt-layer-patio">
                <img
                  class="wt-layer__img"
                  src="./assets/patio-2050.jpg"
                  alt="Pátio coberto da EE Ana Franco em 2050 com mesas à direita e arco luminoso para a Escada dos Valores"
                  decoding="async"
                />
              </div>
            </div>

            <div class="wt-atmosphere" aria-hidden="true"></div>
            <canvas class="wt-particles" id="wt-particles-canvas" aria-hidden="true"></canvas>

            <div class="wt-spatial-stage" id="wt-spatial-stage">
              <!-- PARADA 1: PORTÃO PRINCIPAL · ENTRADA 2050 -->
              <div class="wt-wp-layer is-active" data-wp-layer="0" aria-hidden="false">
                <div class="wt-holo-pin wt-holo-pin--blue" aria-hidden="true">
                  <div class="wt-holo-pin__card">
                    <span class="wt-holo-pin__dot"></span>
                    <span class="wt-holo-pin__text">BLOCO AZUL · SALAS 2050</span>
                  </div>
                  <span class="wt-holo-pin__stem"></span>
                  <span class="wt-holo-pin__anchor"></span>
                </div>

                <div class="wt-holo-pin wt-holo-pin--green" aria-hidden="true">
                  <div class="wt-holo-pin__card">
                    <span class="wt-holo-pin__dot"></span>
                    <span class="wt-holo-pin__text">BLOCO VERDE · CEEJA 2050</span>
                  </div>
                  <span class="wt-holo-pin__stem"></span>
                  <span class="wt-holo-pin__anchor"></span>
                </div>

                <button
                  type="button"
                  class="wt-sv-chevron wt-sv-chevron--forward"
                  data-wt-action="advance"
                  aria-label="Avançar pela Passarela para a Parada 2"
                >
                  <span class="wt-sv-chevron__label">▲ Avançar pela Passarela</span>
                  <span class="wt-sv-pad-wrap" aria-hidden="true">
                    <span class="wt-sv-pad">
                      <svg class="wt-sv-pad__svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="16 42 32 26 48 42" />
                        <polyline points="16 26 32 10 48 26" opacity="0.65" />
                      </svg>
                    </span>
                  </span>
                </button>
              </div>

              <!-- PARADA 2: PASSARELA DOS PILARES -> VIRADA À ESQUERDA -->
              <div class="wt-wp-layer" data-wp-layer="1" aria-hidden="true">
                <button
                  type="button"
                  class="wt-pillar-sign wt-pin--clickable"
                  data-wt-action="advance"
                  aria-label="Placa Escola Ana Franco Pátio: virar à esquerda"
                >
                  <span class="wt-pillar-sign__bar" aria-hidden="true"></span>
                  <span class="wt-pillar-sign__arrow" aria-hidden="true">←</span>
                  <span class="wt-pillar-sign__body">
                    <span class="wt-pillar-sign__eyebrow">SINALIZAÇÃO DO CAMPUS 2050</span>
                    <span class="wt-pillar-sign__title">← ESCOLA ANA FRANCO · PÁTIO</span>
                    <span class="wt-pillar-sign__sub">Acesso ao Pátio Coberto e Escada</span>
                  </span>
                </button>

                <button
                  type="button"
                  class="wt-sv-chevron wt-sv-chevron--turn"
                  data-wt-action="advance"
                  aria-label="Virar à Esquerda para o Pátio Coberto"
                >
                  <span class="wt-sv-chevron__label">↰ Virar à Esquerda para o Pátio Coberto</span>
                  <span class="wt-sv-pad-wrap" aria-hidden="true">
                    <span class="wt-sv-pad">
                      <svg class="wt-sv-pad__svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M44 50 V30 C44 22 39 18 31 18 H16" />
                        <polyline points="26 8 14 18 26 28" />
                      </svg>
                    </span>
                  </span>
                </button>
              </div>

              <!-- PARADA 3: PÁTIO COBERTO 2050 -> ACESSO À ESCADA -->
              <div class="wt-wp-layer" data-wp-layer="2" aria-hidden="true">
                <button
                  type="button"
                  class="wt-portal-marker wt-pin--clickable"
                  data-wt-action="advance"
                  aria-label="Portal Escada dos Valores: entrar e subir"
                >
                  <span class="wt-portal-marker__badge">
                    <span class="wt-portal-marker__pulse" aria-hidden="true"></span>
                    <span class="wt-portal-marker__label">ESCADA DOS VALORES ↑</span>
                  </span>
                  <span class="wt-portal-marker__beam" aria-hidden="true"></span>
                </button>

                <div class="wt-holo-pin wt-holo-pin--courtyard" aria-hidden="true">
                  <div class="wt-holo-pin__card">
                    <span class="wt-holo-pin__dot"></span>
                    <span class="wt-holo-pin__text">PÁTIO COBERTO · CONVIVÊNCIA</span>
                  </div>
                  <span class="wt-holo-pin__stem"></span>
                  <span class="wt-holo-pin__anchor"></span>
                </div>

                <button
                  type="button"
                  class="wt-sv-chevron wt-sv-chevron--patio"
                  data-wt-action="advance"
                  aria-label="Subir a Escada dos Valores"
                >
                  <span class="wt-sv-chevron__label">▲ Subir a Escada dos Valores</span>
                  <span class="wt-sv-pad-wrap" aria-hidden="true">
                    <span class="wt-sv-pad">
                      <svg class="wt-sv-pad__svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="16 42 32 26 48 42" />
                        <polyline points="16 26 32 10 48 26" opacity="0.7" />
                      </svg>
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div class="wt-motion-vignette" aria-hidden="true"></div>
          <div class="wt-portal-flare" aria-hidden="true"></div>
        </div>

        <!-- TOP STREET VIEW TELEMETRY -->
        <div class="wt-telemetry" aria-live="polite">
          <div class="wt-telemetry__pill">
            <span class="wt-telemetry__badge" id="wt-badge">
              <span class="wt-telemetry__dot" aria-hidden="true"></span>
              <span>PARADA 1/3</span>
            </span>
            <h2 class="wt-telemetry__title" id="wt-title">Portão Principal · Entrada 2050</h2>
            <span class="wt-telemetry__compass" id="wt-compass" aria-hidden="true">🧭 N 012°</span>
          </div>
          <div class="wt-telemetry__hint" aria-hidden="true">
            Mova o cursor para olhar ao redor · Clique nos marcadores no piso ou use ↑ / W
          </div>
        </div>

        <!-- BOTTOM GPS MINI-RADAR / ROUTE STEPPER DOCK -->
        <div class="wt-dock" role="region" aria-label="Navegação Street View 2050">
          <div class="wt-radar" role="navigation" aria-label="Rota de entrada na escola">
            ${RADAR_NODES.map(
              (node, i) => `
                <button
                  type="button"
                  class="wt-radar__node"
                  data-radar-idx="${i}"
                  data-radar-key="${node.key}"
                  ${typeof node.wp === 'number' ? `data-radar-wp="${node.wp}"` : ''}
                  ${node.action ? `data-radar-action="${node.action}"` : ''}
                  title="Ir para ${node.label}"
                >
                  <span class="wt-radar__dot" aria-hidden="true"></span>
                  <span class="wt-radar__label">${node.label}</span>
                </button>
              `,
            ).join('')}
          </div>

          <div class="wt-dock__controls">
            <button type="button" class="wt-btn wt-btn--ghost" id="wt-btn-back">
              <span>◀ Voltar</span>
            </button>

            <button type="button" class="wt-btn wt-btn--auto" id="wt-btn-auto" aria-pressed="false">
              <span id="wt-btn-auto-label">▶ Passeio Automático</span>
            </button>

            <button type="button" class="wt-btn wt-btn--ghost" id="wt-btn-skip">
              <span>Pular para o Corredor →</span>
            </button>
          </div>
        </div>
      </div>
    `;

    /* ========================================================================
       DOM REFERENCES & STATE
       ======================================================================== */
    const rootEl = walkthroughEl.querySelector('#wt-scene-root');
    const rigEl = walkthroughEl.querySelector('#wt-camera-rig');
    const particlesCanvas = walkthroughEl.querySelector('#wt-particles-canvas');
    const badgeEl = walkthroughEl.querySelector('#wt-badge');
    const titleEl = walkthroughEl.querySelector('#wt-title');
    const compassEl = walkthroughEl.querySelector('#wt-compass');
    const wpLayerEls = Array.from(walkthroughEl.querySelectorAll('[data-wp-layer]'));
    const radarNodeEls = Array.from(walkthroughEl.querySelectorAll('.wt-radar__node'));
    const btnBack = walkthroughEl.querySelector('#wt-btn-back');
    const btnAuto = walkthroughEl.querySelector('#wt-btn-auto');
    const btnAutoLabel = walkthroughEl.querySelector('#wt-btn-auto-label');
    const btnSkip = walkthroughEl.querySelector('#wt-btn-skip');

    let isActive = false;
    let currentWp = 0;
    let isTransitionLocked = false;
    let isEnteringStairs = false;
    let isAutoTour = false;

    let rafId = null;
    let lockTimer = null;
    let motionTimer = null;
    let autoTimer = null;
    let stairTimer = null;

    // Smooth look-around parallax state (normalized -1..1)
    let targetLookX = 0;
    let targetLookY = 0;
    let currentLookX = 0;
    let currentLookY = 0;
    let isPointerDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragBaseX = 0;
    let dragBaseY = 0;

    // Subtle floating dust / holographic light motes
    let motes = [];

    function initMotes(w, h) {
      motes = Array.from({ length: 28 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.14 - Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.42 ? '0, 240, 255' : '255, 43, 214',
      }));
    }

    function resizeParticles() {
      if (!particlesCanvas) return null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = particlesCanvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (particlesCanvas.width !== Math.floor(w * dpr) || particlesCanvas.height !== Math.floor(h * dpr)) {
        particlesCanvas.width = Math.floor(w * dpr);
        particlesCanvas.height = Math.floor(h * dpr);
        if (!motes.length) initMotes(w, h);
      }
      const ctx = particlesCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w, h };
    }

    function startLoop() {
      stopLoop();
      const info = resizeParticles();
      if (info && !motes.length) initMotes(info.w, info.h);

      const tick = (now) => {
        if (!isActive) {
          rafId = null;
          return;
        }

        // Smooth exponential lerp for silky Street View camera look-around
        const lerp = 0.085;
        currentLookX += (targetLookX - currentLookX) * lerp;
        currentLookY += (targetLookY - currentLookY) * lerp;

        const maxShiftX = window.innerWidth < 768 ? 14 : 26;
        const maxShiftY = window.innerWidth < 768 ? 8 : 14;
        const shiftX = -currentLookX * maxShiftX;
        const shiftY = -currentLookY * maxShiftY;
        const rotY = currentLookX * 2.2;
        const rotX = -currentLookY * 1.4;

        rootEl.style.setProperty('--look-x', `${shiftX.toFixed(2)}px`);
        rootEl.style.setProperty('--look-y', `${shiftY.toFixed(2)}px`);
        rootEl.style.setProperty('--look-ry', `${rotY.toFixed(3)}deg`);
        rootEl.style.setProperty('--look-rx', `${rotX.toFixed(3)}deg`);
        rootEl.style.setProperty('--pin-x', `${(shiftX * 0.25).toFixed(2)}px`);
        rootEl.style.setProperty('--pin-y', `${(shiftY * 0.25).toFixed(2)}px`);

        // Render subtle atmospheric floating motes
        const canvasInfo = resizeParticles();
        if (canvasInfo) {
          const { ctx, w, h } = canvasInfo;
          ctx.clearRect(0, 0, w, h);
          for (const m of motes) {
            m.x += m.vx;
            m.y += m.vy;
            if (m.y < -8) {
              m.y = h + 8;
              m.x = Math.random() * w;
            }
            if (m.x < -8) m.x = w + 8;
            if (m.x > w + 8) m.x = -8;
            const pulse = 0.45 + 0.55 * Math.sin(now * 0.0022 + m.phase);
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${m.color}, ${(0.34 * pulse).toFixed(3)})`;
            ctx.fill();
          }
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function clearTimers() {
      if (lockTimer) {
        clearTimeout(lockTimer);
        lockTimer = null;
      }
      if (motionTimer) {
        clearTimeout(motionTimer);
        motionTimer = null;
      }
      if (autoTimer) {
        clearTimeout(autoTimer);
        autoTimer = null;
      }
      if (stairTimer) {
        clearTimeout(stairTimer);
        stairTimer = null;
      }
    }

    /* ========================================================================
       UI SYNC & STEP MOTION EFFECTS
       ======================================================================== */
    function syncWaypointUI() {
      const wp = WAYPOINTS[currentWp] || WAYPOINTS[0];
      rootEl.setAttribute('data-wp', String(currentWp));

      if (badgeEl) {
        badgeEl.innerHTML = `<span class="wt-telemetry__dot" aria-hidden="true"></span><span>${wp.badge}</span>`;
      }
      if (titleEl) {
        titleEl.textContent = wp.title;
      }
      if (compassEl) {
        compassEl.textContent = `🧭 ${wp.compass}`;
      }

      wpLayerEls.forEach((layerEl, idx) => {
        const active = idx === currentWp;
        layerEl.classList.toggle('is-active', active);
        layerEl.setAttribute('aria-hidden', String(!active));
      });

      // Radar stepper indices: 0=Fachada, 1=Portão(wp0), 2=Virada(wp1), 3=Pátio(wp2), 4=Escada, 5=Corredor
      const activeRadarIdx = currentWp + 1;
      radarNodeEls.forEach((nodeEl, idx) => {
        nodeEl.classList.toggle('is-active', idx === activeRadarIdx);
        nodeEl.classList.toggle('is-visited', idx < activeRadarIdx);
        nodeEl.setAttribute('aria-current', idx === activeRadarIdx ? 'step' : 'false');
      });
    }

    function triggerStepEffect({ turnDirection = null } = {}) {
      // Trigger twin-stride head-bob animation
      rigEl.classList.remove('is-stepping');
      void rigEl.offsetWidth;
      rigEl.classList.add('is-stepping');

      // Subtle motion vignette during camera dolly / turn
      rootEl.classList.add('is-transitioning');
      if (motionTimer) clearTimeout(motionTimer);
      motionTimer = setTimeout(() => {
        rootEl.classList.remove('is-transitioning');
      }, 640);

      if (turnDirection) {
        audio?.playCameraTurn?.(turnDirection);
      }
      audio?.playFootstep?.();
    }

    function setAutoTourState(playing) {
      isAutoTour = playing;
      if (btnAuto) {
        btnAuto.classList.toggle('is-playing', playing);
        btnAuto.setAttribute('aria-pressed', String(playing));
      }
      if (btnAutoLabel) {
        btnAutoLabel.textContent = playing ? '⏸ Pausar Passeio' : '▶ Passeio Automático';
      }
      if (!playing && autoTimer) {
        clearTimeout(autoTimer);
        autoTimer = null;
      }
    }

    function scheduleNextAutoStep() {
      if (!isAutoTour || !isActive) return;
      if (autoTimer) clearTimeout(autoTimer);
      autoTimer = setTimeout(() => {
        if (!isAutoTour || !isActive) return;
        advanceWaypoint({ fromAuto: true });
      }, AUTO_STEP_DELAY_MS);
    }

    /* ========================================================================
       NAVIGATION ACTIONS
       ======================================================================== */
    function goToWaypoint(targetIndex, { silent = false, fromAuto = false } = {}) {
      const clamped = Math.max(0, Math.min(WAYPOINTS.length - 1, targetIndex));
      if (clamped === currentWp && !silent) return;
      if (isEnteringStairs) return;

      if (!fromAuto && isAutoTour) {
        setAutoTourState(false);
      }

      const prevWp = currentWp;
      currentWp = clamped;

      if (!silent) {
        isTransitionLocked = true;
        if (lockTimer) clearTimeout(lockTimer);
        lockTimer = setTimeout(() => {
          isTransitionLocked = false;
        }, STEP_LOCK_MS);

        let turnDirection = null;
        if (prevWp <= 1 && clamped === 2) {
          turnDirection = 'left';
        } else if (prevWp === 2 && clamped <= 1) {
          turnDirection = 'right';
        }
        triggerStepEffect({ turnDirection });
      }

      // Gently re-center camera look on major waypoint shift
      targetLookX *= 0.25;
      targetLookY *= 0.25;

      syncWaypointUI();

      if (fromAuto && isAutoTour) {
        scheduleNextAutoStep();
      }
    }

    function enterStaircasePortal() {
      if (isEnteringStairs) return;
      isEnteringStairs = true;
      setAutoTourState(false);

      audio?.unlock?.();
      triggerStepEffect();
      rootEl.classList.add('is-entering-stairs');

      if (stairTimer) clearTimeout(stairTimer);
      stairTimer = setTimeout(() => {
        stairTimer = null;
        onCompleteToStaircase?.({ autoClimb: true });
      }, STAIR_ZOOM_MS);
    }

    function advanceWaypoint({ fromAuto = false } = {}) {
      if (isTransitionLocked || isEnteringStairs) return;
      audio?.unlock?.();

      if (currentWp < WAYPOINTS.length - 1) {
        goToWaypoint(currentWp + 1, { fromAuto });
      } else {
        enterStaircasePortal();
      }
    }

    function stepBackWaypoint() {
      if (isTransitionLocked || isEnteringStairs) return;
      audio?.unlock?.();
      if (isAutoTour) setAutoTourState(false);

      if (currentWp > 0) {
        goToWaypoint(currentWp - 1);
      } else {
        audio?.playClick?.();
        onBackTo2050?.();
      }
    }

    /* ========================================================================
       EVENT LISTENERS: SPATIAL BUTTONS, DOCK, POINTER LOOK & KEYBOARD
       ======================================================================== */
    walkthroughEl.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-wt-action="advance"]');
      if (actionEl) {
        advanceWaypoint();
        return;
      }

      const radarBtn = event.target.closest('.wt-radar__node');
      if (radarBtn) {
        audio?.unlock?.();
        if (isAutoTour) setAutoTourState(false);

        const wpAttr = radarBtn.getAttribute('data-radar-wp');
        const actionAttr = radarBtn.getAttribute('data-radar-action');

        if (wpAttr !== null && wpAttr !== '') {
          goToWaypoint(Number(wpAttr));
        } else if (actionAttr === 'back2050') {
          audio?.playClick?.();
          onBackTo2050?.();
        } else if (actionAttr === 'staircase') {
          enterStaircasePortal();
        } else if (actionAttr === 'corridor') {
          audio?.playClick?.();
          onSkipToCorridor?.();
        }
      }
    });

    btnBack?.addEventListener('click', () => {
      stepBackWaypoint();
    });

    btnAuto?.addEventListener('click', () => {
      audio?.unlock?.();
      audio?.playClick?.();
      if (isEnteringStairs) return;

      if (isAutoTour) {
        setAutoTourState(false);
      } else {
        setAutoTourState(true);
        // Take the first step promptly so the user feels immediate kinetic feedback
        if (autoTimer) clearTimeout(autoTimer);
        autoTimer = setTimeout(() => {
          if (!isAutoTour || !isActive) return;
          advanceWaypoint({ fromAuto: true });
        }, 420);
      }
    });

    btnSkip?.addEventListener('click', () => {
      audio?.unlock?.();
      audio?.playClick?.();
      setAutoTourState(false);
      onSkipToCorridor?.();
    });

    // Mouse-move & Touch-drag Street View look-around parallax
    function handlePointerMove(event) {
      if (!isActive || isEnteringStairs) return;

      if (event.pointerType === 'mouse' && !isPointerDragging) {
        const rect = rootEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        targetLookX = Math.max(-1, Math.min(1, nx));
        targetLookY = Math.max(-1, Math.min(1, ny));
      } else if (isPointerDragging) {
        const dx = (event.clientX - dragStartX) / Math.max(180, window.innerWidth * 0.45);
        const dy = (event.clientY - dragStartY) / Math.max(180, window.innerHeight * 0.45);
        targetLookX = Math.max(-1, Math.min(1, dragBaseX - dx));
        targetLookY = Math.max(-1, Math.min(1, dragBaseY - dy));
      }
    }

    function handlePointerDown(event) {
      if (!isActive) return;
      if (event.target.closest('button, .wt-dock')) return;
      isPointerDragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragBaseX = targetLookX;
      dragBaseY = targetLookY;
      rootEl.classList.add('is-dragging');
    }

    function handlePointerUp() {
      if (!isPointerDragging) return;
      isPointerDragging = false;
      rootEl.classList.remove('is-dragging');
    }

    function handlePointerLeave() {
      if (!isPointerDragging) {
        targetLookX = 0;
        targetLookY = 0;
      }
    }

    rootEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    rootEl.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    rootEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    // Keyboard support: ArrowUp / W / Enter advances, ArrowDown / S steps back
    function isOverlayOpen() {
      const mapEl = document.getElementById('map-drawer');
      const roomEl = document.getElementById('room-overlay');
      const celebEl = document.getElementById('passport-celebration');
      return (
        mapEl?.getAttribute('aria-hidden') === 'false' ||
        roomEl?.getAttribute('aria-hidden') === 'false' ||
        celebEl?.getAttribute('aria-hidden') === 'false'
      );
    }

    function handleKeyDown(event) {
      if (!isActive || !walkthroughEl.classList.contains('scene--active')) return;
      if (isOverlayOpen()) return;

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === 'ArrowUp' || lower === 'w') {
        event.preventDefault();
        advanceWaypoint();
      } else if (key === 'Enter') {
        // Let focused buttons handle their own native Enter activation
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
        event.preventDefault();
        advanceWaypoint();
      } else if (key === 'ArrowLeft' && currentWp === 1) {
        // Intuitive left arrow on the left-turn waypoint!
        event.preventDefault();
        advanceWaypoint();
      } else if (key === 'ArrowDown' || lower === 's') {
        event.preventDefault();
        stepBackWaypoint();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    /* ========================================================================
       PUBLIC SCENE LIFECYCLE API
       ======================================================================== */
    function enter(opts = {}) {
      clearTimers();
      isActive = true;
      isTransitionLocked = false;
      isEnteringStairs = false;
      setAutoTourState(false);

      rootEl.classList.remove('is-entering-stairs', 'is-transitioning', 'is-dragging');
      rigEl.classList.remove('is-stepping');

      targetLookX = 0;
      targetLookY = 0;
      currentLookX = 0;
      currentLookY = 0;

      const startIdx = opts && opts.startAtLast ? WAYPOINTS.length - 1 : 0;
      currentWp = startIdx;
      syncWaypointUI();
      startLoop();
    }

    function leave() {
      isActive = false;
      isPointerDragging = false;
      isEnteringStairs = false;
      isTransitionLocked = false;
      setAutoTourState(false);
      clearTimers();
      stopLoop();
      rootEl.classList.remove('is-entering-stairs', 'is-transitioning', 'is-dragging');
      rigEl.classList.remove('is-stepping');
    }

    return {
      enter,
      leave,
    };
  }

  NS.initWalkthrough = initWalkthrough;
})(window);
