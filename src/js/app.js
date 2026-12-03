(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

const { SCHOOL_INFO, ROOMS, audioEngine, initTimeTravel, initWalkthrough, initStaircase, initCorridor, initRoomStage } = NS;

const VISITED_STORAGE_KEY = 'ee_ana_franco_2050_visited';
const VALID_ROOM_IDS = new Set(ROOMS.map((r) => r.id));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));

// DOM References
const hudEl = document.getElementById('global-hud');
const hudBrandBtn = document.getElementById('hud-brand');
const hudBreadcrumbEl = document.getElementById('hud-breadcrumb');
const hudPassportBtn = document.getElementById('hud-passport');
const passportCountEl = document.getElementById('passport-count');
const btnOpenMap = document.getElementById('btn-open-map');
const btnToggleAudio = document.getElementById('btn-toggle-audio');

const facadeEl = document.getElementById('scene-facade');
const timetravelEl = document.getElementById('scene-timetravel');
const walkthroughEl = document.getElementById('scene-walkthrough');
const staircaseEl = document.getElementById('scene-staircase');
const corridorEl = document.getElementById('scene-corridor');

const roomOverlayEl = document.getElementById('room-overlay');
const mapDrawerEl = document.getElementById('map-drawer');
const celebrationModalEl = document.getElementById('passport-celebration');
const btnCloseCelebration = document.getElementById('btn-close-celebration');
const btnCelebrationFacade = document.getElementById('btn-celebration-facade');

const SCENES = {
  facade: facadeEl,
  timetravel: timetravelEl,
  walkthrough: walkthroughEl,
  staircase: staircaseEl,
  corridor: corridorEl,
};

const SCENE_BREADCRUMBS = {
  facade: `${SCHOOL_INFO.originYear} · ENTRADA`,
  timetravel: `${SCHOOL_INFO.originYear} → ${SCHOOL_INFO.targetYear} · VIAGEM`,
  walkthrough: `${SCHOOL_INFO.targetYear} · ENTRADA STREET VIEW`,
  staircase: `${SCHOOL_INFO.targetYear} · ESCADA DOS VALORES`,
  corridor: `${SCHOOL_INFO.targetYear} · CORREDOR VIRTUAL`,
};

// Persistent Visited Rooms Set (with .includes/.length compatibility shims)
function loadVisitedRooms() {
  const set = new Set();
  Object.defineProperty(set, 'includes', {
    value: (id) => set.has(id),
    enumerable: false,
  });
  Object.defineProperty(set, 'length', {
    get: () => set.size,
    enumerable: false,
  });

  try {
    const raw = localStorage.getItem(VISITED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (VALID_ROOM_IDS.has(id)) set.add(id);
        });
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return set;
}

const visitedRooms = loadVisitedRooms();
let currentScene = 'facade';
let hasCelebrated = visitedRooms.size >= ROOMS.length;
let pendingCelebration = false;
let isOpeningRoom = false;
let suppressHashSync = false;

function saveVisitedRooms() {
  try {
    localStorage.setItem(VISITED_STORAGE_KEY, JSON.stringify([...visitedRooms]));
  } catch {
    // Ignore storage write issues (private mode / quota)
  }
}

function updatePassportUI() {
  const count = visitedRooms.size;
  const total = ROOMS.length;
  if (passportCountEl) {
    passportCountEl.textContent = String(count);
  }
  if (hudPassportBtn) {
    const pct = Math.round((count / total) * 100);
    hudPassportBtn.style.setProperty('--passport-progress', `${pct}%`);
    hudPassportBtn.classList.toggle('is-complete', count >= total);
    hudPassportBtn.setAttribute(
      'aria-label',
      `Passaporte 2050: ${count} de ${total} salas visitadas`,
    );
  }
}

function syncAudioButtonUI() {
  if (!btnToggleAudio) return;
  const muted = audioEngine.isMuted();
  btnToggleAudio.classList.toggle('is-muted', muted);
  btnToggleAudio.setAttribute('aria-pressed', String(!muted));
  btnToggleAudio.title = muted ? 'Efeitos sonoros: silenciados' : 'Efeitos sonoros: ligados';
}

function updateHudForScene(sceneName, opts = {}) {
  if (!hudEl) return;
  hudEl.classList.remove('hud--facade', 'hud--2050', 'hud--timetravel', 'hud--walkthrough', 'hud--staircase', 'hud--corridor');

  if (sceneName === 'facade') {
    hudEl.classList.add('hud--facade');
  } else {
    hudEl.classList.add('hud--2050', `hud--${sceneName}`);
  }

  if (hudBreadcrumbEl) {
    if (sceneName === 'timetravel' && opts.arriveImmediately) {
      hudBreadcrumbEl.textContent = `${SCHOOL_INFO.targetYear} · FACHADA`;
    } else {
      hudBreadcrumbEl.textContent = SCENE_BREADCRUMBS[sceneName] || SCENE_BREADCRUMBS.facade;
    }
  }
}

function setHashSilently(hashValue) {
  if (suppressHashSync) return;
  const normalized = hashValue ? (hashValue.startsWith('#') ? hashValue : `#${hashValue}`) : '';
  if (window.location.hash === normalized) return;
  try {
    const baseUrl = window.location.pathname + window.location.search;
    window.history.replaceState(null, '', normalized ? `${baseUrl}${normalized}` : baseUrl);
  } catch {
    // Fallback ignored for restricted file:// environments
  }
}

function isMapOpen() {
  if (!mapDrawerEl) return false;
  return (
    mapDrawerEl.getAttribute('aria-hidden') === 'false' ||
    mapDrawerEl.classList.contains('is-open') ||
    mapDrawerEl.classList.contains('map-drawer--open')
  );
}

function isCelebrationOpen() {
  if (!celebrationModalEl) return false;
  return celebrationModalEl.getAttribute('aria-hidden') === 'false';
}

function showCelebration() {
  if (!celebrationModalEl || hasCelebrated) return;
  hasCelebrated = true;
  pendingCelebration = false;
  celebrationModalEl.classList.add('is-open');
  celebrationModalEl.setAttribute('aria-hidden', 'false');
  audioEngine.playCelebration();
  setTimeout(() => {
    btnCloseCelebration?.focus?.();
  }, 120);
}

function closeCelebration() {
  if (!celebrationModalEl) return;
  celebrationModalEl.classList.remove('is-open');
  celebrationModalEl.setAttribute('aria-hidden', 'true');
}

// Initialize Sibling Modules via Exact Integration Contract
const tt = initTimeTravel({
  facadeEl,
  timetravelEl,
  audio: audioEngine,
  onCompleteToWalkthrough: () => goToScene('walkthrough'),
  onCompleteToStaircase: () => goToScene('staircase'),
  onSkipToCorridor: () => goToScene('corridor'),
});

const walkthrough = initWalkthrough({
  walkthroughEl,
  audio: audioEngine,
  onCompleteToStaircase: (opts) => goToScene('staircase', opts || { autoClimb: true }),
  onBackTo2050: () => goToScene('timetravel', { arriveImmediately: true }),
  onSkipToCorridor: () => goToScene('corridor'),
});

const stairs = initStaircase({
  staircaseEl,
  audio: audioEngine,
  onCompleteToCorridor: () => goToScene('corridor'),
  onBackToWalkthrough: () => goToScene('walkthrough', { startAtLast: true }),
  onBackTo2050: () => goToScene('timetravel', { arriveImmediately: true }),
});

const corridor = initCorridor({
  corridorEl,
  mapDrawerEl,
  audio: audioEngine,
  getVisited: () => visitedRooms,
  onOpenRoom: (roomId) => openRoom(roomId),
  onNavigateScene: (scene) => goToScene(scene),
});

const roomStage = initRoomStage({
  overlayEl: roomOverlayEl,
  audio: audioEngine,
  getVisited: () => visitedRooms,
  onMarkVisited: (roomId) => markRoomVisited(roomId),
  onRoomClosed: () => handleRoomClosed(),
});

function markRoomVisited(roomId) {
  if (!VALID_ROOM_IDS.has(roomId)) return;
  const isNew = !visitedRooms.has(roomId);
  if (isNew) {
    visitedRooms.add(roomId);
    saveVisitedRooms();
    updatePassportUI();
    corridor?.refreshVisited?.();

    if (visitedRooms.size >= ROOMS.length && !hasCelebrated) {
      if (isOpeningRoom || roomStage?.isOpen?.()) {
        pendingCelebration = true;
      } else {
        showCelebration();
      }
    }
  }
}

function handleRoomClosed() {
  corridor?.refreshVisited?.();
  if (currentScene === 'corridor') {
    updateHudForScene('corridor');
    setHashSilently('#corredor');
  }
  if (pendingCelebration && !hasCelebrated) {
    setTimeout(() => {
      if (!roomStage?.isOpen?.()) {
        showCelebration();
      }
    }, 380);
  }
}

function openRoom(roomId) {
  const room = ROOM_MAP.get(roomId);
  if (!room) return;

  audioEngine.unlock();
  if (isMapOpen()) {
    corridor?.closeMap?.();
  }
  if (currentScene !== 'corridor') {
    goToScene('corridor', { skipHash: true });
  }

  corridor?.focusRoom?.(roomId);
  isOpeningRoom = true;
  try {
    roomStage?.open?.(roomId);
  } finally {
    isOpeningRoom = false;
  }

  if (hudBreadcrumbEl) {
    hudBreadcrumbEl.textContent = `SALA ${room.number} · ${room.projectTitle.toUpperCase()}`;
  }
  setHashSilently(`#${room.id}`);
}

function goToScene(sceneName, opts = {}) {
  const target = SCENES[sceneName];
  if (!target) return;

  if (isCelebrationOpen()) {
    closeCelebration();
  }
  if (isMapOpen()) {
    corridor?.closeMap?.();
  }
  if (roomStage?.isOpen?.()) {
    roomStage.close();
  }

  const prevScene = currentScene;

  if (prevScene === 'timetravel' && sceneName !== 'timetravel') {
    tt?.leaveTimeTravel?.();
  } else if (prevScene === 'walkthrough' && sceneName !== 'walkthrough') {
    walkthrough?.leave?.();
  } else if (prevScene === 'staircase' && sceneName !== 'staircase') {
    stairs?.leave?.();
  } else if (prevScene === 'corridor' && sceneName !== 'corridor') {
    corridor?.leave?.();
  }

  Object.entries(SCENES).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle('scene--active', key === sceneName);
  });

  currentScene = sceneName;
  updateHudForScene(sceneName, opts);

  if (!opts.skipHash) {
    const hashByScene = {
      facade: '',
      timetravel: '#2050',
      walkthrough: '#entrada',
      staircase: '#escada',
      corridor: '#corredor',
    };
    setHashSilently(hashByScene[sceneName] ?? '');
  }

  if (sceneName === 'facade') {
    tt?.enterFacade?.();
  } else if (sceneName === 'timetravel') {
    tt?.startTimeTravel?.(opts);
  } else if (sceneName === 'walkthrough') {
    walkthrough?.enter?.(opts);
  } else if (sceneName === 'staircase') {
    stairs?.enter?.(opts);
  } else if (sceneName === 'corridor') {
    corridor?.enter?.();
  }
}

// Keep HUD & router synced if timetravel.js toggles #scene-facade / #scene-timetravel directly
const sceneClassObserver = new MutationObserver(() => {
  if (timetravelEl?.classList.contains('scene--active') && currentScene !== 'timetravel') {
    currentScene = 'timetravel';
    updateHudForScene('timetravel');
    setHashSilently('#2050');
  } else if (facadeEl?.classList.contains('scene--active') && currentScene !== 'facade') {
    currentScene = 'facade';
    updateHudForScene('facade');
    setHashSilently('');
  }
});

if (facadeEl) {
  sceneClassObserver.observe(facadeEl, { attributes: true, attributeFilter: ['class'] });
}
if (timetravelEl) {
  sceneClassObserver.observe(timetravelEl, { attributes: true, attributeFilter: ['class'] });
}

// Keep aria-expanded on #btn-open-map synced with #map-drawer state
if (mapDrawerEl && btnOpenMap) {
  const drawerObserver = new MutationObserver(() => {
    btnOpenMap.setAttribute('aria-expanded', String(isMapOpen()));
  });
  drawerObserver.observe(mapDrawerEl, {
    attributes: true,
    attributeFilter: ['aria-hidden', 'class'],
  });
}

// Unlock Web Audio gracefully on first user interaction
const unlockOnce = () => {
  audioEngine.unlock();
};
window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
window.addEventListener('keydown', unlockOnce, { once: true, passive: true });

// HUD Controls
hudBrandBtn?.addEventListener('click', () => {
  audioEngine.unlock();
  audioEngine.playClick();
  if (roomStage?.isOpen?.()) {
    roomStage.close();
    return;
  }
  if (currentScene !== 'facade') {
    goToScene('facade');
  }
});

function handleToggleMap() {
  audioEngine.unlock();
  audioEngine.playClick();
  if (isMapOpen()) {
    corridor?.closeMap?.();
  } else {
    corridor?.openMap?.();
  }
}

hudPassportBtn?.addEventListener('click', handleToggleMap);
btnOpenMap?.addEventListener('click', handleToggleMap);

btnToggleAudio?.addEventListener('click', () => {
  audioEngine.unlock();
  audioEngine.toggleMute();
  syncAudioButtonUI();
  if (!audioEngine.isMuted()) {
    audioEngine.playClick();
  }
});

// Celebration Modal Controls
btnCloseCelebration?.addEventListener('click', () => {
  audioEngine.playClick();
  closeCelebration();
});

btnCelebrationFacade?.addEventListener('click', () => {
  audioEngine.playClick();
  closeCelebration();
  goToScene('facade');
});

celebrationModalEl?.querySelectorAll('[data-celebration-close]').forEach((el) => {
  el.addEventListener('click', () => {
    audioEngine.playClick();
    closeCelebration();
  });
});

// Global Escape Key Handler
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (isCelebrationOpen()) {
    event.preventDefault();
    audioEngine.playClick();
    closeCelebration();
  } else if (roomStage?.isOpen?.()) {
    event.preventDefault();
    roomStage.close();
  } else if (isMapOpen()) {
    event.preventDefault();
    audioEngine.playClick();
    corridor?.closeMap?.();
  }
});

// Hash Deep-Linking Router
function applyHashRoute(rawHash) {
  const clean = (rawHash || '').replace(/^#/, '').trim().toLowerCase();
  suppressHashSync = true;
  try {
    if (VALID_ROOM_IDS.has(clean)) {
      goToScene('corridor', { skipHash: true });
      openRoom(clean);
    } else if (clean === 'corredor') {
      goToScene('corridor', { skipHash: true });
    } else if (clean === 'escada') {
      goToScene('staircase', { skipHash: true });
    } else if (clean === 'entrada') {
      goToScene('walkthrough', { skipHash: true });
    } else if (clean === '2050') {
      goToScene('timetravel', { arriveImmediately: true, skipHash: true });
    } else if (clean === 'viagem') {
      goToScene('timetravel', { skipHash: true });
    } else {
      goToScene('facade', { skipHash: true });
    }
  } finally {
    suppressHashSync = false;
  }
}

window.addEventListener('hashchange', () => {
  applyHashRoute(window.location.hash);
});

// Boot Sequence
updatePassportUI();
syncAudioButtonUI();
applyHashRoute(window.location.hash);
})(window);
