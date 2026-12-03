(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

const { ROOMS, ROOM_ICONS, SCHOOL_INFO } = NS;

const STATIONS = [
  { index: 0, label: '01-02', title: 'Salas 01 & 02 · Saúde & Robótica', left: ROOMS[0], right: ROOMS[1] },
  { index: 1, label: '03-04', title: 'Salas 03 & 04 · Profissões & Educação', left: ROOMS[2], right: ROOMS[3] },
  { index: 2, label: '05-06', title: 'Salas 05 & 06 · Cidades & Planeta', left: ROOMS[4], right: ROOMS[5] },
  { index: 3, label: '07-08', title: 'Salas 07 (VR) & 08 · Esportes XR & Artes', left: ROOMS[6], right: ROOMS[7] },
  { index: 4, label: '09-10', title: 'Salas 09 & 10 · Espaço & Professores', left: ROOMS[8], right: ROOMS[9] },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getVisitedSet(getVisited) {
  const raw = typeof getVisited === 'function' ? getVisited() : [];
  if (raw instanceof Set) return raw;
  if (Array.isArray(raw)) return new Set(raw);
  return new Set();
}

function findStationForRoom(roomId) {
  for (const st of STATIONS) {
    if (st.left?.id === roomId || st.right?.id === roomId) {
      return st.index;
    }
  }
  return 0;
}

function renderDoorMarkup(room, side) {
  const iconSvg = ROOM_ICONS[room.icon] || '';
  const wingLabel = side === 'left' ? 'Ala Esquerda' : 'Ala Direita';
  const primaryTag =
    room.apps && room.apps.length > 0
      ? room.apps[0].tag || room.theme
      : room.isTeachersRoom
        ? 'Vídeo & Biografias'
        : room.theme;
  const rosterLabel = room.rosterLabel || 'Equipe Protagonista';
  const vrClass = room.isVR ? ' lab-door--vr' : '';
  const specialClass = !room.isVR && room.specialBadge ? ' lab-door--special' : '';
  const vrBadgeHtml = room.isVR
    ? `<span class="lab-door__vr-pill">🕶️ ${escapeHtml(room.vrBadge || 'ÓCULOS VR · 2 IMERSÕES')}</span>`
    : '';
  const specialBadgeHtml =
    !room.isVR && room.specialBadge
      ? `<span class="lab-door__special-pill">${escapeHtml(room.specialBadge)}</span>`
      : '';
  const studentChipsHtml = (room.students || [])
    .map((name) => `<span class="student-chip">${escapeHtml(name)}</span>`)
    .join('');

  return `
    <button
      type="button"
      class="lab-door lab-door--${side}${vrClass}${specialClass}"
      data-room-id="${escapeHtml(room.id)}"
      style="--door-accent: ${escapeHtml(room.accent)};"
      aria-label="Entrar na Sala ${escapeHtml(room.number)}: ${escapeHtml(room.projectTitle)} — ${escapeHtml(room.theme)}"
    >
      <span class="lab-door__glow" aria-hidden="true"></span>
      <span class="lab-door__seam" aria-hidden="true"></span>
      <span class="lab-door__handle" aria-hidden="true"></span>

      <div class="lab-door__header">
        <div class="lab-door__plate">
          <span class="lab-door__icon" aria-hidden="true">${iconSvg}</span>
          <div class="lab-door__number-wrap">
            <span class="lab-door__number">SALA ${escapeHtml(room.number)}</span>
            <span class="lab-door__wing">${wingLabel}</span>
          </div>
        </div>
        <span class="lab-door__visited" aria-hidden="true">✓ VISITADA</span>
      </div>

      <div class="lab-door__body">
        ${vrBadgeHtml}${specialBadgeHtml}
        <h3 class="lab-door__title">${escapeHtml(room.projectTitle)}</h3>
        <p class="lab-door__theme">${escapeHtml(room.theme)}</p>

        <div class="lab-door__roster">
          <div class="lab-door__roster-label">${escapeHtml(rosterLabel)}</div>
          <div class="lab-door__students">${studentChipsHtml}</div>
        </div>
      </div>

      <div class="lab-door__footer">
        <span class="lab-door__tag">${escapeHtml(primaryTag)}</span>
        <span class="lab-door__cta">Entrar na Sala <span aria-hidden="true">→</span></span>
      </div>
    </button>
  `;
}

function initCorridor({
  corridorEl,
  mapDrawerEl,
  audio,
  getVisited,
  onOpenRoom,
  onNavigateScene,
}) {
  let isActive = false;
  let isMapOpen = false;
  let activeStation = 0;
  let currentDepth = 0;
  let targetDepth = 0;
  let pointerX = 0;
  let pointerY = 0;
  let camX = 0;
  let camY = 0;
  let rafId = null;
  let wheelCooldownUntil = 0;
  let pendingOpenTimer = null;

  const mobileQuery = window.matchMedia('(max-width: 767px)');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ----------------------------------------------------------------------
     1. RENDER CORRIDOR SCENE DOM
     ---------------------------------------------------------------------- */
  const stationsMarkup = STATIONS.map((st) => {
    const leftHtml = st.left ? renderDoorMarkup(st.left, 'left') : '';
    const rightHtml = st.right ? renderDoorMarkup(st.right, 'right') : '';
    return `
      <div class="corridor-station" data-station="${st.index}">
        <div class="station-pair">
          ${leftHtml}
          ${rightHtml}
        </div>
      </div>
    `;
  }).join('');

  const dockDotsMarkup = STATIONS.map(
    (st) =>
      `<button type="button" class="dock-station-dot" data-dock-station="${st.index}" title="${escapeHtml(
        st.title
      )}">${escapeHtml(st.label)}</button>`
  ).join('');

  corridorEl.innerHTML = `
    <div class="corridor-shell">
      <div class="corridor-backdrop" aria-hidden="true">
        <img
          src="./assets/corredor-2050.jpg"
          alt=""
          class="corridor-backdrop__img"
          draggable="false"
        />
        <div class="corridor-backdrop__horizon"></div>
        <div class="corridor-backdrop__vignette"></div>
        <div class="corridor-backdrop__scanlines"></div>
      </div>

      <div class="corridor-sector-bar" aria-live="polite">
        <span class="corridor-sector-bar__dot" aria-hidden="true"></span>
        <span class="corridor-sector-bar__label" data-sector-label="true">Trecho 1/5 · Salas 01 &amp; 02</span>
        <span class="corridor-sector-bar__sep" aria-hidden="true">•</span>
        <span class="corridor-sector-bar__hint">Role ou use ↑ / ↓ para caminhar · Clique na porta para entrar</span>
      </div>

      <div class="corridor-viewport" data-corridor-viewport="true">
        <div class="corridor-track">
          ${stationsMarkup}
        </div>
      </div>

      <nav class="corridor-dock" aria-label="Navegação do Corredor Virtual 2050">
        <button type="button" class="dock-nav-btn" data-dock-action="prev" aria-label="Recuar no corredor">
          <span aria-hidden="true">◀</span> Recuar
        </button>

        <div class="dock-progress-meta">
          <span class="dock-trecho-label" data-dock-trecho="true">Trecho 1/5</span>
          <div class="dock-stations" role="tablist" aria-label="Trechos do corredor">
            ${dockDotsMarkup}
          </div>
        </div>

        <button type="button" class="dock-nav-btn" data-dock-action="next" aria-label="Avançar no corredor">
          Avançar <span aria-hidden="true">▶</span>
        </button>
      </nav>
    </div>
  `;

  /* ----------------------------------------------------------------------
     2. RENDER QUICK MAP DRAWER DOM
     ---------------------------------------------------------------------- */
  const mapRoomsMarkup = ROOMS.map((room) => {
    const iconSvg = ROOM_ICONS[room.icon] || '';
    const vrTag = room.isVR ? `<span class="map-room-item__vr">🕶️ ÓCULOS VR</span>` : '';
    const specialTag =
      !room.isVR && room.specialBadge
        ? `<span class="map-room-item__special">${escapeHtml(room.specialBadge)}</span>`
        : '';
    const studentsList = (room.students || []).join(' · ');

    return `
      <button
        type="button"
        class="map-room-item"
        data-map-room="${escapeHtml(room.id)}"
        style="--item-accent: ${escapeHtml(room.accent)};"
      >
        <span class="map-room-item__icon" aria-hidden="true">${iconSvg}</span>
        <div class="map-room-item__content">
          <div class="map-room-item__top">
            <span class="map-room-item__num">SALA ${escapeHtml(room.number)}</span>
            ${vrTag}${specialTag}
            <span class="map-room-item__check">✓ VISITADA</span>
          </div>
          <div class="map-room-item__title">${escapeHtml(room.projectTitle)}</div>
          <div class="map-room-item__theme">${escapeHtml(room.theme)}</div>
          <div class="map-room-item__students">${escapeHtml(studentsList)}</div>
        </div>
      </button>
    `;
  }).join('');

  mapDrawerEl.innerHTML = `
    <div class="map-drawer__backdrop" data-map-close="true"></div>
    <div class="map-drawer__panel" role="dialog" aria-modal="true" aria-label="Mapa das Salas 2050">
      <header class="map-drawer__header">
        <div class="map-drawer__title-group">
          <h2>Mapa das Salas 2050</h2>
          <p class="map-drawer__subtitle">${escapeHtml(SCHOOL_INFO.schoolName)}</p>
        </div>
        <button type="button" class="map-drawer__close" data-map-close="true" aria-label="Fechar mapa">✕</button>
      </header>

      <div class="map-drawer__progress">
        <div class="map-drawer__progress-row">
          <span>Passaporte da Culminância</span>
          <span data-map-progress-text="true">0 / ${ROOMS.length} salas visitadas</span>
        </div>
        <div class="map-drawer__progress-track">
          <div class="map-drawer__progress-fill" data-map-progress-fill="true"></div>
        </div>
      </div>

      <div class="map-drawer__list">
        ${mapRoomsMarkup}
      </div>

      <footer class="map-drawer__footer">
        <div class="map-drawer__footer-label">Atalhos da Experiência</div>
        <div class="map-drawer__jumps">
          <button type="button" class="map-jump-btn" data-jump-scene="facade">🏫 Fachada 2026</button>
          <button type="button" class="map-jump-btn" data-jump-scene="timetravel">⏳ Rever Viagem 2050</button>
          <button type="button" class="map-jump-btn" data-jump-scene="walkthrough">🚶 Entrada Street View</button>
          <button type="button" class="map-jump-btn" data-jump-scene="staircase">🪜 Escada dos Valores</button>
        </div>
      </footer>
    </div>
  `;

  /* ----------------------------------------------------------------------
     3. CACHED ELEMENT REFERENCES
     ---------------------------------------------------------------------- */
  const backdropImg = corridorEl.querySelector('.corridor-backdrop__img');
  const viewportEl = corridorEl.querySelector('[data-corridor-viewport]');
  const stationEls = Array.from(corridorEl.querySelectorAll('.corridor-station'));
  const sectorLabelEl = corridorEl.querySelector('[data-sector-label]');
  const dockTrechoEl = corridorEl.querySelector('[data-dock-trecho]');
  const dockPrevBtn = corridorEl.querySelector('[data-dock-action="prev"]');
  const dockNextBtn = corridorEl.querySelector('[data-dock-action="next"]');
  const dockDotBtns = Array.from(corridorEl.querySelectorAll('[data-dock-station]'));
  const doorBtns = Array.from(corridorEl.querySelectorAll('[data-room-id]'));

  const mapRoomBtns = Array.from(mapDrawerEl.querySelectorAll('[data-map-room]'));
  const mapProgressText = mapDrawerEl.querySelector('[data-map-progress-text]');
  const mapProgressFill = mapDrawerEl.querySelector('[data-map-progress-fill]');

  /* ----------------------------------------------------------------------
     4. OVERLAY BLOCKING CHECK (AVOID WALKING BEHIND OPEN ROOMS/MODALS)
     ---------------------------------------------------------------------- */
  function isBlockedByOverlay() {
    if (!isActive || isMapOpen) return true;
    const roomOverlay = document.getElementById('room-overlay');
    if (
      roomOverlay &&
      (roomOverlay.classList.contains('room-overlay--open') ||
        roomOverlay.getAttribute('aria-hidden') === 'false')
    ) {
      return true;
    }
    const celebration = document.getElementById('passport-celebration');
    if (
      celebration &&
      (celebration.classList.contains('celebration-modal--open') ||
        celebration.getAttribute('aria-hidden') === 'false')
    ) {
      return true;
    }
    return false;
  }

  /* ----------------------------------------------------------------------
     5. 3D PERSPECTIVE RENDER LOOP & STATION NAVIGATION
     ---------------------------------------------------------------------- */
  function updateDockUI() {
    const st = STATIONS[activeStation] || STATIONS[0];
    if (sectorLabelEl) {
      sectorLabelEl.textContent = `Trecho ${activeStation + 1}/${STATIONS.length} · ${st.title}`;
    }
    if (dockTrechoEl) {
      dockTrechoEl.textContent = `Trecho ${activeStation + 1}/${STATIONS.length}`;
    }
    if (dockPrevBtn) dockPrevBtn.disabled = activeStation <= 0;
    if (dockNextBtn) dockNextBtn.disabled = activeStation >= STATIONS.length - 1;

    dockDotBtns.forEach((btn, idx) => {
      const isCurr = idx === activeStation;
      btn.classList.toggle('is-current', isCurr);
      btn.setAttribute('aria-selected', String(isCurr));
    });
  }

  function apply3DLayout() {
    const isMobile = mobileQuery.matches;
    if (isMobile) {
      if (backdropImg) {
        backdropImg.style.setProperty('--bg-scale', '1.06');
        backdropImg.style.setProperty('--cam-x', '0px');
        backdropImg.style.setProperty('--cam-y', '0px');
      }
      stationEls.forEach((el) => {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.visibility = '';
        el.style.filter = '';
        el.style.zIndex = '';
        el.classList.remove('is-active-station');
      });
      return;
    }

    const depthRatio = currentDepth / (STATIONS.length - 1);
    if (backdropImg) {
      const bgScale = 1.04 + depthRatio * 0.24;
      backdropImg.style.setProperty('--bg-scale', bgScale.toFixed(4));
      backdropImg.style.setProperty('--cam-x', `${(-camX * 12).toFixed(2)}px`);
      backdropImg.style.setProperty('--cam-y', `${(-camY * 7).toFixed(2)}px`);
    }

    stationEls.forEach((stationEl, idx) => {
      const delta = idx - currentDepth;
      const isForeground = Math.abs(delta) < 0.22;
      stationEl.classList.toggle('is-active-station', isForeground);

      if (delta < -0.68 || delta > 2.45) {
        stationEl.style.opacity = '0';
        stationEl.style.visibility = 'hidden';
        stationEl.style.zIndex = '1';
        stationEl.style.transform = `translate3d(0, 0, ${delta < 0 ? 420 : -1600}px)`;
        stationEl.querySelectorAll('.lab-door').forEach((d) => {
          d.style.pointerEvents = 'none';
        });
        return;
      }

      stationEl.style.visibility = 'visible';

      let zPx = 0;
      let yPx = 0;
      let opacity = 1;
      let brightness = 1;
      let yawDeg = 9;
      let interactive = true;

      if (delta < 0) {
        // Walking past this station toward the camera
        const passed = -delta;
        zPx = passed * 420;
        yPx = passed * 16;
        opacity = Math.max(0, 1 - passed / 0.54);
        brightness = 1 + passed * 0.15;
        yawDeg = Math.max(3, 9 - passed * 6);
        interactive = passed < 0.14;
      } else {
        // Foreground (delta ≈ 0) or further down the hallway (delta > 0)
        zPx = -delta * 560;
        yPx = -delta * 12;
        opacity = Math.max(0.14, 1 - delta * 0.34);
        brightness = Math.max(0.5, 1 - delta * 0.22);
        yawDeg = Math.min(24, 9 + delta * 9);
        interactive = delta <= 1.55;
      }

      const parallaxX = camX * (16 / (1 + Math.max(0, delta) * 0.8));
      const parallaxY = camY * (8 / (1 + Math.max(0, delta) * 0.8));

      stationEl.style.zIndex = String(Math.max(2, Math.round(35 - delta * 10)));
      stationEl.style.opacity = opacity.toFixed(3);
      stationEl.style.filter = brightness < 0.99 ? `brightness(${brightness.toFixed(3)})` : 'none';
      stationEl.style.transform = `translate3d(${parallaxX.toFixed(2)}px, ${(yPx + parallaxY).toFixed(
        2
      )}px, ${zPx.toFixed(1)}px)`;

      stationEl.querySelectorAll('.lab-door').forEach((door) => {
        door.style.setProperty('--door-yaw', `${yawDeg.toFixed(1)}deg`);
        door.style.pointerEvents = interactive ? 'auto' : 'none';
      });
    });
  }

  function startRenderLoop() {
    if (rafId !== null) return;
    const step = () => {
      if (!isActive) {
        rafId = null;
        return;
      }

      const ease = reducedMotionQuery.matches ? 1 : 0.13;
      const depthDiff = targetDepth - currentDepth;
      if (Math.abs(depthDiff) < 0.002) {
        currentDepth = targetDepth;
      } else {
        currentDepth += depthDiff * ease;
      }

      const targetCamX = reducedMotionQuery.matches ? 0 : pointerX;
      const targetCamY = reducedMotionQuery.matches ? 0 : pointerY;
      camX += (targetCamX - camX) * 0.09;
      camY += (targetCamY - camY) * 0.09;

      apply3DLayout();
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  function setStation(index, { silent = false } = {}) {
    const clamped = Math.max(0, Math.min(STATIONS.length - 1, index));
    const changed = clamped !== activeStation;
    activeStation = clamped;
    targetDepth = clamped;
    updateDockUI();
    if (changed && !silent) {
      audio?.unlock?.();
      audio?.playClick?.();
    }
    if (isActive) {
      startRenderLoop();
    }
  }

  function stepStation(delta) {
    setStation(activeStation + delta);
  }

  /* ----------------------------------------------------------------------
     6. VISITED STATE REFRESH (DOORS, DOCK, MAP DRAWER)
     ---------------------------------------------------------------------- */
  function refreshVisited() {
    const visited = getVisitedSet(getVisited);
    const total = ROOMS.length;
    const count = ROOMS.filter((r) => visited.has(r.id)).length;
    const pct = Math.round((count / total) * 100);

    doorBtns.forEach((btn) => {
      const id = btn.getAttribute('data-room-id');
      btn.classList.toggle('is-visited', visited.has(id));
    });

    mapRoomBtns.forEach((btn) => {
      const id = btn.getAttribute('data-map-room');
      btn.classList.toggle('is-visited', visited.has(id));
    });

    dockDotBtns.forEach((btn, idx) => {
      const st = STATIONS[idx];
      const roomsInStation = [st.left, st.right].filter(Boolean);
      const allVisited =
        roomsInStation.length > 0 && roomsInStation.every((r) => visited.has(r.id));
      btn.classList.toggle('has-all-visited', allVisited);
    });

    if (mapProgressText) {
      mapProgressText.textContent = `${count} / ${total} salas visitadas`;
    }
    if (mapProgressFill) {
      mapProgressFill.style.width = `${pct}%`;
    }
  }

  /* ----------------------------------------------------------------------
     7. FOCUS ROOM & QUICK MAP DRAWER API
     ---------------------------------------------------------------------- */
  function focusRoom(roomId) {
    const stationIdx = findStationForRoom(roomId);
    setStation(stationIdx, { silent: true });

    const doorEl = corridorEl.querySelector(`[data-room-id="${CSS.escape(roomId)}"]`);
    if (doorEl) {
      if (mobileQuery.matches && viewportEl) {
        doorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      doorEl.classList.remove('is-focused-pulse');
      void doorEl.offsetWidth;
      doorEl.classList.add('is-focused-pulse');
    }
  }

  function openMap() {
    if (isMapOpen) return;
    isMapOpen = true;
    refreshVisited();
    audio?.unlock?.();
    audio?.playClick?.();
    mapDrawerEl.classList.add('map-drawer--open');
    mapDrawerEl.setAttribute('aria-hidden', 'false');
    const closeBtn = mapDrawerEl.querySelector('.map-drawer__close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeMap() {
    if (!isMapOpen) return;
    isMapOpen = false;
    mapDrawerEl.classList.remove('map-drawer--open');
    mapDrawerEl.setAttribute('aria-hidden', 'true');
  }

  /* ----------------------------------------------------------------------
     8. EVENT LISTENERS (DOORS, DOCK, WHEEL, KEYBOARD, POINTER, MAP)
     ---------------------------------------------------------------------- */
  function handleDoorClick(roomId) {
    if (!roomId) return;
    audio?.unlock?.();

    if (pendingOpenTimer) {
      clearTimeout(pendingOpenTimer);
      pendingOpenTimer = null;
    }

    const stationIdx = findStationForRoom(roomId);
    if (!mobileQuery.matches && Math.abs(stationIdx - currentDepth) > 0.22) {
      // Distant door: glide smoothly closer first, then open!
      setStation(stationIdx);
      pendingOpenTimer = setTimeout(() => {
        pendingOpenTimer = null;
        onOpenRoom?.(roomId);
      }, 420);
    } else {
      setStation(stationIdx, { silent: true });
      onOpenRoom?.(roomId);
    }
  }

  corridorEl.addEventListener('click', (e) => {
    const doorBtn = e.target.closest('[data-room-id]');
    if (doorBtn) {
      handleDoorClick(doorBtn.getAttribute('data-room-id'));
      return;
    }

    const dockActionBtn = e.target.closest('[data-dock-action]');
    if (dockActionBtn) {
      const action = dockActionBtn.getAttribute('data-dock-action');
      if (action === 'prev') stepStation(-1);
      if (action === 'next') stepStation(1);
      return;
    }

    const dockStationBtn = e.target.closest('[data-dock-station]');
    if (dockStationBtn) {
      const idx = Number(dockStationBtn.getAttribute('data-dock-station'));
      if (!Number.isNaN(idx)) setStation(idx);
    }
  });

  // Mouse wheel / trackpad walking (desktop/tablet 3D mode)
  function onWheel(e) {
    if (mobileQuery.matches || isBlockedByOverlay()) return;
    const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(dominant) < 10) return;

    e.preventDefault();
    const now = performance.now();
    if (now < wheelCooldownUntil) return;
    wheelCooldownUntil = now + 260;

    if (dominant > 0) {
      stepStation(1);
    } else {
      stepStation(-1);
    }
  }

  corridorEl.addEventListener('wheel', onWheel, { passive: false });

  // Keyboard walking: ArrowUp / W = forward, ArrowDown / S = backward
  function onKeyDown(e) {
    if (isMapOpen && e.key === 'Escape') {
      closeMap();
      return;
    }
    if (mobileQuery.matches || isBlockedByOverlay()) return;

    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      stepStation(1);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      stepStation(-1);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  // Subtle pointer parallax on desktop
  function onPointerMove(e) {
    if (!isActive || mobileQuery.matches || reducedMotionQuery.matches) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    pointerX = Math.max(-1, Math.min(1, nx));
    pointerY = Math.max(-1, Math.min(1, ny));
  }

  corridorEl.addEventListener('pointermove', onPointerMove, { passive: true });

  // Map Drawer clicks
  mapDrawerEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-map-close]')) {
      audio?.playClick?.();
      closeMap();
      return;
    }

    const roomItem = e.target.closest('[data-map-room]');
    if (roomItem) {
      const roomId = roomItem.getAttribute('data-map-room');
      audio?.unlock?.();
      audio?.playClick?.();
      closeMap();
      if (roomId) {
        focusRoom(roomId);
        onOpenRoom?.(roomId);
      }
      return;
    }

    const jumpBtn = e.target.closest('[data-jump-scene]');
    if (jumpBtn) {
      const scene = jumpBtn.getAttribute('data-jump-scene');
      audio?.unlock?.();
      audio?.playClick?.();
      closeMap();
      if (scene) onNavigateScene?.(scene);
    }
  });

  // Handle viewport breakpoint resize smoothly
  mobileQuery.addEventListener('change', () => {
    apply3DLayout();
  });

  /* ----------------------------------------------------------------------
     9. PUBLIC LIFECYCLE API
     ---------------------------------------------------------------------- */
  function enter() {
    isActive = true;
    refreshVisited();
    updateDockUI();
    apply3DLayout();
    startRenderLoop();
  }

  function leave() {
    isActive = false;
    closeMap();
    if (pendingOpenTimer) {
      clearTimeout(pendingOpenTimer);
      pendingOpenTimer = null;
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // Initial sync
  updateDockUI();
  refreshVisited();
  apply3DLayout();

  return {
    enter,
    leave,
    refreshVisited,
    openMap,
    closeMap,
    focusRoom,
  };
}

  NS.initCorridor = initCorridor;
})(window);
