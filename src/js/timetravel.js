(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

const { SCHOOL_INFO } = NS;

const MONTHS_PT = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

const MILESTONES = [
  { year: 2026, text: '2026 · Ponto de Partida — EE Ana Franco, Jaú' },
  { year: 2030, text: '2030 · IA Educacional Integrada' },
  { year: 2038, text: '2038 · Laboratórios de Realidade Mista' },
  { year: 2045, text: '2045 · Campus Sustentável 5.0' },
  { year: 2050, text: '2050 · Chegamos ao Futuro!' },
];

const WARP_DURATION_MS = 4200;
const ARRIVAL_HOLD_MS = 780;

function easeTimeWarp(t) {
  // Smooth ease-in-out quintic/cubic hybrid: deliberate start, thrilling mid-warp rush, dramatic landing on 2050
  if (t < 0.5) {
    return 4 * t * t * t;
  }
  const f = 2 * t - 2;
  return 0.5 * f * f * f + 1;
}

function getMilestoneForYear(year) {
  let current = MILESTONES[0];
  for (const m of MILESTONES) {
    if (year >= m.year) current = m;
  }
  return current.text;
}

function initTimeTravel({
  facadeEl,
  timetravelEl,
  audio,
  onCompleteToWalkthrough,
  onCompleteToStaircase,
  onSkipToCorridor,
  onStartTimeTravel,
}) {
  const originYear = SCHOOL_INFO.originYear || 2026;
  const targetYear = SCHOOL_INFO.targetYear || 2050;

  /* ========================================================================
     RENDER ACT 1 — REAL SCHOOL FACADE (#scene-facade)
     ======================================================================== */
  facadeEl.innerHTML = `
    <div class="facade-scene">
      <div class="facade-backdrop" aria-hidden="true">
        <img
          class="facade-photo"
          src="./assets/escola-hoje.jpg"
          alt="Fachada atual da ${SCHOOL_INFO.schoolName}"
          decoding="async"
          fetchpriority="high"
        />
        <div class="facade-vignette"></div>
        <canvas class="facade-particles" id="facade-particles-canvas"></canvas>
      </div>

      <div class="facade-origin-chip" aria-hidden="true">
        <span class="facade-origin-dot"></span>
        <span>${originYear} · JAÚ / SP · PRESENTE</span>
      </div>

      <article class="facade-marquee" aria-labelledby="facade-heading">
        <div class="facade-badge-row">
          <span class="facade-badge">
            <span class="facade-badge-pulse"></span>
            ${SCHOOL_INFO.eventBadge} · ${SCHOOL_INFO.electiveName.toUpperCase()}
          </span>
          <span class="facade-year-span">${originYear} → <strong>${targetYear}</strong></span>
        </div>

        <h1 class="facade-title" id="facade-heading">
          Culminância da Eletiva — <span class="facade-title-accent">${SCHOOL_INFO.electiveName}</span>
        </h1>

        <div class="facade-meta">
          <div class="facade-meta-item facade-meta-school">
            <svg class="facade-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 21h18"/>
              <path d="M5 21V7l7-4 7 4v14"/>
              <path d="M9 21v-6h6v6"/>
            </svg>
            <div>
              <strong>${SCHOOL_INFO.schoolName}</strong>
              <span class="facade-ure-tag">${SCHOOL_INFO.ure}</span>
            </div>
          </div>

          <div class="facade-meta-item facade-meta-item--teachers">
            <svg class="facade-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span class="facade-meta-teachers">${SCHOOL_INFO.teachersLabel}</span>
          </div>
        </div>

        <div class="facade-actions">
          <button type="button" class="facade-hero-cta" id="btn-start-timetravel">
            <span class="facade-hero-cta-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9"/>
                <polyline points="12 7 12 12 15.5 14"/>
              </svg>
            </span>
            <span class="facade-hero-cta-text">${SCHOOL_INFO.ctaText}</span>
          </button>

          <button type="button" class="facade-skip-link" id="btn-facade-skip">
            <span>Ir direto ao Corredor 2050 →</span>
          </button>
        </div>
      </article>
    </div>
  `;

  /* ========================================================================
     RENDER ACT 2 — PIXEL-ALIGNED TIME TRAVEL (#scene-timetravel)
     ======================================================================== */
  timetravelEl.innerHTML = `
    <div class="tt-scene" id="tt-scene-root">
      <div class="tt-stage-media" aria-hidden="true">
        <img
          class="tt-img tt-img--past"
          src="./assets/escola-hoje.jpg"
          alt="EE Ana Franco em ${originYear}"
          decoding="async"
        />
        <img
          class="tt-img tt-img--future"
          src="./assets/escola-2050.jpg"
          alt="EE Ana Franco — Complexo Educacional Inteligente ${targetYear}"
          decoding="async"
        />
      </div>

      <div class="tt-vignette" aria-hidden="true"></div>
      <div class="tt-scanline" aria-hidden="true"></div>
      <canvas class="tt-canvas" id="tt-warp-canvas" aria-hidden="true"></canvas>
      <div class="tt-flash" id="tt-flash-el" aria-hidden="true"></div>

      <div class="tt-calendar-wrap" id="tt-calendar-wrap" aria-live="polite">
        <div class="tt-holo-ring" aria-hidden="true"></div>
        <div class="tt-holo-ring tt-holo-ring--outer" aria-hidden="true"></div>

        <div class="tt-calendar" id="tt-calendar-card">
          <div class="tt-cal-header">
            <span>SALTO TEMPORAL · ${SCHOOL_INFO.shortSchoolName}</span>
            <span class="tt-cal-date-pill" id="tt-date-pill">DEZ · 02</span>
          </div>

          <div class="tt-year-digits" aria-label="Ano atual da viagem no tempo">
            <span class="tt-digit" data-digit="0">2</span>
            <span class="tt-digit" data-digit="1">0</span>
            <span class="tt-digit" data-digit="2">2</span>
            <span class="tt-digit" data-digit="3">6</span>
          </div>

          <div class="tt-progress-wrap">
            <div class="tt-progress-track">
              <div class="tt-progress-fill"></div>
            </div>
            <div class="tt-progress-labels">
              <span>${originYear}</span>
              <span>HIPERVELOCIDADE TEMPORAL</span>
              <span>${targetYear}</span>
            </div>
          </div>
        </div>

        <div class="tt-milestone" id="tt-milestone-text">${MILESTONES[0].text}</div>
      </div>

      <button type="button" class="tt-skip-warp" id="btn-skip-warp">
        Pular animação ⏭
      </button>

      <div class="tt-arrival-bar" id="tt-arrival-bar" role="region" aria-label="Chegada em 2050">
        <div class="tt-arrival-info">
          <span class="tt-arrival-eyebrow">
            <span class="facade-badge-pulse"></span>
            BEM-VINDO A ${targetYear}
          </span>
          <h2 class="tt-arrival-title">
            ${SCHOOL_INFO.shortSchoolName} — COMPLEXO EDUCACIONAL INTELIGENTE
          </h2>
        </div>

        <div class="tt-arrival-actions">
          <button type="button" class="tt-cta-primary" id="btn-tt-staircase">
            <span>🚶 Entrar na Escola (Street View 2050) →</span>
          </button>
          <button type="button" class="tt-cta-secondary" id="btn-tt-corridor">
            <span>Pular para o Corredor 2050</span>
          </button>
          <button type="button" class="tt-cta-secondary tt-cta-replay" id="btn-tt-replay" title="Rever Viagem no Tempo">
            <span>↺ Rever Viagem no Tempo</span>
          </button>
        </div>
      </div>
    </div>
  `;

  /* ========================================================================
     DOM REFERENCES & STATE
     ======================================================================== */
  const btnStartWarp = facadeEl.querySelector('#btn-start-timetravel');
  const btnFacadeSkip = facadeEl.querySelector('#btn-facade-skip');
  const facadeCanvas = facadeEl.querySelector('#facade-particles-canvas');

  const ttRoot = timetravelEl.querySelector('#tt-scene-root');
  const ttCanvas = timetravelEl.querySelector('#tt-warp-canvas');
  const ttFlash = timetravelEl.querySelector('#tt-flash-el');
  const ttCalWrap = timetravelEl.querySelector('#tt-calendar-wrap');
  const ttCalCard = timetravelEl.querySelector('#tt-calendar-card');
  const ttDatePill = timetravelEl.querySelector('#tt-date-pill');
  const ttMilestone = timetravelEl.querySelector('#tt-milestone-text');
  const digitEls = Array.from(timetravelEl.querySelectorAll('.tt-digit'));

  const btnSkipWarp = timetravelEl.querySelector('#btn-skip-warp');
  const btnToStaircase = timetravelEl.querySelector('#btn-tt-staircase');
  const btnToCorridor = timetravelEl.querySelector('#btn-tt-corridor');
  const btnReplay = timetravelEl.querySelector('#btn-tt-replay');

  let facadeRaf = null;
  let ttRaf = null;
  let warpRaf = null;
  let arrivalTimer = null;
  let isWarping = false;
  let isArrived = false;
  let currentReveal = 0;
  let lastDigits = String(originYear);
  let lastMilestone = MILESTONES[0].text;

  /* ========================================================================
     HELPER: UPDATE HUD BREADCRUMB IF TRANSITIONED DIRECTLY
     ======================================================================== */
  function syncHudBreadcrumb(text, mode) {
    const hud = document.getElementById('global-hud');
    const breadcrumb = document.getElementById('hud-breadcrumb');
    if (hud) {
      hud.classList.toggle('hud--facade', mode === 'facade');
      hud.classList.toggle('hud--2050', mode !== 'facade');
    }
    if (breadcrumb && text) {
      breadcrumb.textContent = text;
    }
  }

  /* ========================================================================
     CANVAS 1: ACT 1 DAYLIGHT FLOATING PARTICLES
     ======================================================================== */
  let facadeParticles = [];

  function resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function startFacadeParticles() {
    stopFacadeParticles();
    const { w, h } = resizeCanvas(facadeCanvas);
    facadeParticles = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.6,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.18 - Math.random() * 0.35,
      alpha: 0.18 + Math.random() * 0.45,
      hue: Math.random() > 0.38 ? '255, 224, 148' : '0, 240, 255',
      phase: Math.random() * Math.PI * 2,
    }));

    const tick = (now) => {
      if (!facadeEl.classList.contains('scene--active')) {
        facadeRaf = null;
        return;
      }
      const { ctx, w: cw, h: ch } = resizeCanvas(facadeCanvas);
      ctx.clearRect(0, 0, cw, ch);

      for (const p of facadeParticles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -12) {
          p.y = ch + 12;
          p.x = Math.random() * cw;
        }
        if (p.x < -12) p.x = cw + 12;
        if (p.x > cw + 12) p.x = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(now * 0.002 + p.phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${(p.alpha * twinkle).toFixed(3)})`;
        ctx.shadowColor = `rgba(${p.hue}, 0.85)`;
        ctx.shadowBlur = 10;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      facadeRaf = requestAnimationFrame(tick);
    };

    facadeRaf = requestAnimationFrame(tick);
  }

  function stopFacadeParticles() {
    if (facadeRaf) {
      cancelAnimationFrame(facadeRaf);
      facadeRaf = null;
    }
  }

  /* ========================================================================
     CANVAS 2: ACT 2 WARP-SPEED STREAKS, HOLOGRAPHIC GRID & 2050 EMBERS
     ======================================================================== */
  let warpStars = [];
  let scanSparks = [];
  let cyberEmbers = [];

  function initWarpParticles(w, h) {
    warpStars = Array.from({ length: 110 }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 30 + Math.random() * Math.max(w, h) * 0.55,
      speed: 7 + Math.random() * 16,
      len: 14 + Math.random() * 38,
      color: Math.random() > 0.45 ? '#00f0ff' : Math.random() > 0.4 ? '#ff2bd6' : '#a992ff',
      width: 1 + Math.random() * 1.8,
    }));

    scanSparks = Array.from({ length: 42 }, () => ({
      y: Math.random() * h,
      offsetX: -Math.random() * 60,
      vx: -1.5 - Math.random() * 3.8,
      vy: (Math.random() - 0.5) * 1.4,
      r: 1.2 + Math.random() * 2.4,
      life: Math.random(),
      color: Math.random() > 0.45 ? '0, 240, 255' : '255, 43, 214',
    }));

    cyberEmbers = Array.from({ length: 36 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.25 - Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.45 ? '0, 240, 255' : '255, 43, 214',
    }));
  }

  function startTimeTravelCanvas() {
    stopTimeTravelCanvas();
    const { w, h } = resizeCanvas(ttCanvas);
    initWarpParticles(w, h);

    const draw = (now) => {
      const { ctx, w: cw, h: ch } = resizeCanvas(ttCanvas);
      ctx.clearRect(0, 0, cw, ch);

      const cx = cw * 0.5;
      const cy = ch * 0.5;
      const maxDist = Math.hypot(cx, cy) + 80;

      if (isWarping) {
        const warpIntensity = Math.sin(Math.min(1, currentReveal) * Math.PI);
        const speedBoost = 0.65 + warpIntensity * 1.65;

        // Subtle holographic temporal perspective grid near scanline
        const scanX = currentReveal * cw;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 240, 255, ${(0.08 + warpIntensity * 0.14).toFixed(3)})`;
        ctx.lineWidth = 1;
        const gridStep = 44;
        const gridStart = Math.max(0, scanX - 180);
        const gridEnd = Math.min(cw, scanX + 40);
        for (let gx = Math.floor(gridStart / gridStep) * gridStep; gx <= gridEnd; gx += gridStep) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, ch);
          ctx.stroke();
        }
        ctx.restore();

        // Radial warp-speed light streaks
        ctx.save();
        ctx.lineCap = 'round';
        for (const s of warpStars) {
          s.dist += s.speed * speedBoost;
          if (s.dist > maxDist) {
            s.dist = 24 + Math.random() * 90;
            s.angle = Math.random() * Math.PI * 2;
          }
          const streakLen = s.len * (0.45 + (s.dist / maxDist) * 1.55) * speedBoost;
          const x1 = cx + Math.cos(s.angle) * s.dist;
          const y1 = cy + Math.sin(s.angle) * s.dist;
          const x2 = cx + Math.cos(s.angle) * (s.dist + streakLen);
          const y2 = cy + Math.sin(s.angle) * (s.dist + streakLen);

          ctx.strokeStyle = s.color;
          ctx.globalAlpha = Math.min(0.85, (s.dist / maxDist) * 0.9);
          ctx.lineWidth = s.width;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();

        // Sparks peeling off the sweeping temporal energy scanline
        for (const sp of scanSparks) {
          sp.offsetX += sp.vx * speedBoost;
          sp.y += sp.vy;
          sp.life -= 0.025;
          if (sp.life <= 0 || sp.offsetX < -120) {
            sp.offsetX = 0;
            sp.y = Math.random() * ch;
            sp.life = 0.7 + Math.random() * 0.3;
          }
          const px = scanX + sp.offsetX;
          if (px >= -10 && px <= cw + 10) {
            ctx.beginPath();
            ctx.arc(px, sp.y, sp.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${sp.color}, ${(sp.life * 0.9).toFixed(3)})`;
            ctx.fill();
          }
        }
      } else if (isArrived) {
        // Calm ambient cyberpunk embers floating over 2050 campus
        for (const e of cyberEmbers) {
          e.x += e.vx;
          e.y += e.vy;
          if (e.y < -10) {
            e.y = ch + 10;
            e.x = Math.random() * cw;
          }
          if (e.x < -10) e.x = cw + 10;
          if (e.x > cw + 10) e.x = -10;
          const glow = 0.45 + 0.55 * Math.sin(now * 0.0025 + e.phase);
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${e.color}, ${(0.42 * glow).toFixed(3)})`;
          ctx.shadowColor = `rgba(${e.color}, 0.9)`;
          ctx.shadowBlur = 9;
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }

      ttRaf = requestAnimationFrame(draw);
    };

    ttRaf = requestAnimationFrame(draw);
  }

  function stopTimeTravelCanvas() {
    if (ttRaf) {
      cancelAnimationFrame(ttRaf);
      ttRaf = null;
    }
  }

  /* ========================================================================
     CALENDAR DIGIT & MILESTONE UPDATES
     ======================================================================== */
  function setYearDigits(year, animateFlip = true) {
    const str = String(year).padStart(4, '0');
    for (let i = 0; i < 4; i++) {
      const el = digitEls[i];
      if (!el) continue;
      if (el.textContent !== str[i]) {
        el.textContent = str[i];
        if (animateFlip && lastDigits[i] !== str[i]) {
          el.classList.remove('tt-digit--flip');
          // Force reflow for crisp split-flap flip
          void el.offsetWidth;
          el.classList.add('tt-digit--flip');
        }
      }
    }
    lastDigits = str;
  }

  function setMilestone(text) {
    if (text === lastMilestone) return;
    lastMilestone = text;
    ttMilestone.textContent = text;
    ttMilestone.classList.remove('tt-milestone--pulse');
    void ttMilestone.offsetWidth;
    ttMilestone.classList.add('tt-milestone--pulse');
  }

  function triggerArrivalBurst() {
    ttFlash.classList.remove('tt-flash--burst');
    void ttFlash.offsetWidth;
    ttFlash.classList.add('tt-flash--burst');
  }

  function settleInto2050(withFlash = false) {
    if (warpRaf) {
      cancelAnimationFrame(warpRaf);
      warpRaf = null;
    }
    if (arrivalTimer) {
      clearTimeout(arrivalTimer);
      arrivalTimer = null;
    }

    isWarping = false;
    isArrived = true;
    currentReveal = 1;
    ttRoot.style.setProperty('--reveal', '1');
    setYearDigits(targetYear, false);
    ttDatePill.textContent = 'DEZ · 02';
    setMilestone(MILESTONES[MILESTONES.length - 1].text);

    ttRoot.classList.remove('tt-scene--warping');
    ttRoot.classList.add('tt-scene--arrived');
    ttCalCard.classList.add('tt-calendar--2050');
    ttCalWrap.classList.add('tt-calendar-wrap--hidden');
    syncHudBreadcrumb(`${targetYear} · FACHADA`, '2050');

    if (withFlash) {
      triggerArrivalBurst();
    }
  }

  /* ========================================================================
     PUBLIC API
     ======================================================================== */
  function enterFacade() {
    leaveTimeTravel();
    syncHudBreadcrumb(`${originYear} · ENTRADA`, 'facade');
    startFacadeParticles();
  }

  function startTimeTravel(opts = {}) {
    stopFacadeParticles();
    if (warpRaf) {
      cancelAnimationFrame(warpRaf);
      warpRaf = null;
    }
    if (arrivalTimer) {
      clearTimeout(arrivalTimer);
      arrivalTimer = null;
    }

    // Ensure timetravel scene is visible even if invoked directly
    facadeEl.classList.remove('scene--active');
    timetravelEl.classList.add('scene--active');

    startTimeTravelCanvas();

    if (opts && opts.arriveImmediately) {
      settleInto2050(false);
      return;
    }

    // Reset warp state cleanly
    isWarping = true;
    isArrived = false;
    currentReveal = 0;
    lastDigits = String(originYear);
    lastMilestone = '';

    ttRoot.style.setProperty('--reveal', '0');
    ttRoot.classList.remove('tt-scene--arrived');
    ttRoot.classList.remove('tt-scene--warping');
    void ttRoot.offsetWidth;
    ttRoot.classList.add('tt-scene--warping');

    ttCalCard.classList.remove('tt-calendar--2050');
    ttCalWrap.classList.remove('tt-calendar-wrap--hidden');
    setYearDigits(originYear, false);
    ttDatePill.textContent = 'DEZ · 02';
    setMilestone(MILESTONES[0].text);
    syncHudBreadcrumb(`${originYear} → ${targetYear} · VIAGEM NO TEMPO`, '2050');

    const totalYears = targetYear - originYear;
    const startTime = performance.now();
    let lastTickedYear = originYear;

    const stepWarp = (now) => {
      const rawT = Math.min(1, (now - startTime) / WARP_DURATION_MS);
      const eased = easeTimeWarp(rawT);

      currentReveal = eased;
      ttRoot.style.setProperty('--reveal', eased.toFixed(4));

      const floatYear = originYear + eased * totalYears;
      const displayYear = Math.min(targetYear, Math.floor(floatYear));

      // Rapidly spin month/day while traveling, lock cleanly on 2050
      if (rawT < 0.98) {
        const monthIdx = Math.floor((floatYear * 12) % 12);
        const dayNum = String(1 + Math.floor((floatYear * 365) % 28)).padStart(2, '0');
        ttDatePill.textContent = `${MONTHS_PT[monthIdx]} · ${dayNum}`;
      } else {
        ttDatePill.textContent = 'DEZ · 02';
      }

      if (displayYear > lastTickedYear) {
        lastTickedYear = displayYear;
        setYearDigits(displayYear, true);
        setMilestone(getMilestoneForYear(displayYear));
        audio?.playCalendarTick?.(eased);
      }

      if (rawT < 1) {
        warpRaf = requestAnimationFrame(stepWarp);
      } else {
        // Reached 2050! Hold briefly with radiant glow, then dissolve calendar to showcase full 2050 facade
        warpRaf = null;
        setYearDigits(targetYear, true);
        setMilestone(MILESTONES[MILESTONES.length - 1].text);
        ttCalCard.classList.add('tt-calendar--2050');
        triggerArrivalBurst();

        arrivalTimer = setTimeout(() => {
          settleInto2050(false);
        }, ARRIVAL_HOLD_MS);
      }
    };

    warpRaf = requestAnimationFrame(stepWarp);
  }

  function leaveTimeTravel() {
    stopFacadeParticles();
    stopTimeTravelCanvas();
    if (warpRaf) {
      cancelAnimationFrame(warpRaf);
      warpRaf = null;
    }
    if (arrivalTimer) {
      clearTimeout(arrivalTimer);
      arrivalTimer = null;
    }
    isWarping = false;
  }

  /* ========================================================================
     EVENT LISTENERS
     ======================================================================== */
  btnStartWarp.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playTimeWarp?.();
    if (typeof onStartTimeTravel === 'function') {
      onStartTimeTravel();
    } else {
      window.dispatchEvent(new CustomEvent('scene:change', { detail: { scene: 'timetravel' } }));
      startTimeTravel({ arriveImmediately: false });
    }
  });

  btnFacadeSkip.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    onSkipToCorridor?.();
  });

  btnSkipWarp.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    settleInto2050(true);
  });

  btnToStaircase.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    if (typeof onCompleteToWalkthrough === 'function') {
      onCompleteToWalkthrough();
    } else {
      onCompleteToStaircase?.();
    }
  });

  btnToCorridor.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playClick?.();
    onSkipToCorridor?.();
  });

  btnReplay.addEventListener('click', () => {
    audio?.unlock?.();
    audio?.playTimeWarp?.();
    startTimeTravel({ arriveImmediately: false });
  });

  return {
    enterFacade,
    startTimeTravel,
    leaveTimeTravel,
  };
}

  NS.initTimeTravel = initTimeTravel;
})(window);
