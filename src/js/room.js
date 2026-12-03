(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

const { ROOMS, ROOM_ICONS } = NS;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function initRoomStage({
  overlayEl,
  audio,
  getVisited,
  onMarkVisited,
  onRoomClosed,
}) {
  let openState = false;
  let currentRoom = null;
  let activeAppIndex = 0;
  let activeTeacherId = null;
  let loaderFallbackTimer = null;
  let bulkheadPhaseTimer = null;
  let bulkheadHideTimer = null;
  let videoAutoplayTimer = null;

  /* ----------------------------------------------------------------------
     1. RENDER PERSISTENT ROOM STAGE SHELL
     ---------------------------------------------------------------------- */
  overlayEl.innerHTML = `
    <div class="room-bulkhead" data-bulkhead="true" aria-hidden="true">
      <div class="room-bulkhead__panel room-bulkhead__panel--left"></div>
      <div class="room-bulkhead__panel room-bulkhead__panel--right"></div>
      <div class="room-bulkhead__emblem">
        <span class="room-bulkhead__icon" data-bulkhead-icon="true"></span>
        <span class="room-bulkhead__code" data-bulkhead-code="true">SALA 01</span>
        <span class="room-bulkhead__title" data-bulkhead-title="true">Laboratório 2050</span>
      </div>
    </div>

    <header class="room-topbar">
      <div class="room-topbar__left">
        <button type="button" class="room-back-btn" data-room-action="close" aria-label="Voltar ao Corredor">
          <span aria-hidden="true">←</span>
          <span class="room-back-btn__text-full">Voltar ao Corredor</span>
          <span class="room-back-btn__text-short">Corredor</span>
        </button>

        <div class="room-identity">
          <span class="room-badge" data-room-badge="true">SALA 01</span>
          <div class="room-titles">
            <h2 class="room-titles__project" data-room-project="true">Projeto</h2>
            <p class="room-titles__theme" data-room-theme="true">Tema</p>
          </div>
        </div>
      </div>

      <div class="room-topbar__right">
        <button type="button" class="room-team-toggle" data-room-action="toggle-team" aria-expanded="false">
          👥 Equipe
        </button>

        <div class="room-seq-group" aria-label="Navegar entre salas">
          <button type="button" class="room-seq-btn" data-room-action="prev" aria-label="Sala anterior" title="Sala anterior">◀</button>
          <button type="button" class="room-seq-btn" data-room-action="next" aria-label="Próxima sala" title="Próxima sala">▶</button>
        </div>

        <a
          href="#"
          target="_blank"
          rel="noopener noreferrer"
          class="room-external-btn"
          data-room-external="true"
          title="Abrir experiência em tela cheia em uma nova aba"
        >
          <span class="room-external-btn__label">Abrir em Tela Cheia</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>

    <div class="room-team-strip" data-room-team-strip="true"></div>

    <div class="room-vr-bar" data-room-vr-bar="true" aria-label="Seletor de Imersões em Realidade Virtual">
      <div class="room-vr-bar__info">
        <span class="room-vr-bar__headline">🕶️ Óculos VR / XR · Esportes 2050</span>
        <div class="room-vr-tabs" data-vr-tabs="true" role="tablist"></div>
      </div>
      <a
        href="#"
        target="_blank"
        rel="noopener noreferrer"
        class="room-vr-cta"
        data-vr-cta="true"
      >
        🕶️ Abrir no Modo Óculos VR (Tela Cheia) ↗
      </a>
    </div>

    <div class="room-viewport">
      <div class="room-loader" data-room-loader="true" aria-live="polite">
        <div class="room-loader__ring" aria-hidden="true"></div>
        <div class="room-loader__status">Conectando ao Laboratório 2050...</div>
        <div class="room-loader__app" data-loader-app="true"></div>
        <div class="room-loader__sub" data-loader-sub="true"></div>
        <a
          href="#"
          target="_blank"
          rel="noopener noreferrer"
          class="room-loader__fallback"
          data-loader-fallback="true"
        >
          Abrir diretamente em nova aba ↗
        </a>
      </div>

      <iframe
        class="room-iframe"
        data-room-iframe="true"
        src="about:blank"
        title="Experimento Interativo 2050"
        allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer; autoplay; microphone; camera"
        allowfullscreen
        referrerpolicy="no-referrer-when-downgrade"
      ></iframe>
    </div>

    <div class="room-teachers-stage" data-room-teachers-stage="true" hidden></div>
  `;

  /* ----------------------------------------------------------------------
     2. CACHED ELEMENTS
     ---------------------------------------------------------------------- */
  const bulkheadEl = overlayEl.querySelector('[data-bulkhead]');
  const bulkheadIconEl = overlayEl.querySelector('[data-bulkhead-icon]');
  const bulkheadCodeEl = overlayEl.querySelector('[data-bulkhead-code]');
  const bulkheadTitleEl = overlayEl.querySelector('[data-bulkhead-title]');

  const badgeEl = overlayEl.querySelector('[data-room-badge]');
  const projectEl = overlayEl.querySelector('[data-room-project]');
  const themeEl = overlayEl.querySelector('[data-room-theme]');
  const teamToggleBtn = overlayEl.querySelector('[data-room-action="toggle-team"]');
  const teamStripEl = overlayEl.querySelector('[data-room-team-strip]');
  const prevBtn = overlayEl.querySelector('[data-room-action="prev"]');
  const nextBtn = overlayEl.querySelector('[data-room-action="next"]');
  const externalLinkEl = overlayEl.querySelector('[data-room-external]');

  const vrBarEl = overlayEl.querySelector('[data-room-vr-bar]');
  const vrTabsEl = overlayEl.querySelector('[data-vr-tabs]');
  const vrCtaEl = overlayEl.querySelector('[data-vr-cta]');

  const viewportEl = overlayEl.querySelector('.room-viewport');
  const loaderEl = overlayEl.querySelector('[data-room-loader]');
  const loaderAppEl = overlayEl.querySelector('[data-loader-app]');
  const loaderSubEl = overlayEl.querySelector('[data-loader-sub]');
  const loaderFallbackEl = overlayEl.querySelector('[data-loader-fallback]');
  const iframeEl = overlayEl.querySelector('[data-room-iframe]');
  const teachersStageEl = overlayEl.querySelector('[data-room-teachers-stage]');

  /* ----------------------------------------------------------------------
     3. INTERNAL HELPERS
     ---------------------------------------------------------------------- */
  function clearAllTimers() {
    if (loaderFallbackTimer) {
      clearTimeout(loaderFallbackTimer);
      loaderFallbackTimer = null;
    }
    if (bulkheadPhaseTimer) {
      clearTimeout(bulkheadPhaseTimer);
      bulkheadPhaseTimer = null;
    }
    if (bulkheadHideTimer) {
      clearTimeout(bulkheadHideTimer);
      bulkheadHideTimer = null;
    }
    if (videoAutoplayTimer) {
      clearTimeout(videoAutoplayTimer);
      videoAutoplayTimer = null;
    }
  }

  function stopTeachersVideo() {
    if (videoAutoplayTimer) {
      clearTimeout(videoAutoplayTimer);
      videoAutoplayTimer = null;
    }
    const videoEl = teachersStageEl?.querySelector('[data-teachers-video]');
    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.currentTime = 0;
      } catch (_) {
        // Ignore media reset errors when media has not loaded metadata yet
      }
    }
  }

  function showLoader(app) {
    if (loaderFallbackTimer) {
      clearTimeout(loaderFallbackTimer);
      loaderFallbackTimer = null;
    }
    if (loaderAppEl) loaderAppEl.textContent = app?.title || currentRoom?.projectTitle || '';
    if (loaderSubEl) loaderSubEl.textContent = app?.subtitle || currentRoom?.focus || '';
    if (loaderFallbackEl) loaderFallbackEl.href = app?.url || '#';
    loaderEl?.classList.remove('is-hidden');

    // Safety timeout fallback (4s) so the loader never gets stuck
    loaderFallbackTimer = setTimeout(() => {
      loaderEl?.classList.add('is-hidden');
      loaderFallbackTimer = null;
    }, 4000);
  }

  function hideLoader() {
    if (loaderFallbackTimer) {
      clearTimeout(loaderFallbackTimer);
      loaderFallbackTimer = null;
    }
    loaderEl?.classList.add('is-hidden');
  }

  function playBulkheadReveal(room) {
    if (!bulkheadEl) return;
    if (bulkheadPhaseTimer) clearTimeout(bulkheadPhaseTimer);
    if (bulkheadHideTimer) clearTimeout(bulkheadHideTimer);

    if (bulkheadIconEl) bulkheadIconEl.innerHTML = ROOM_ICONS[room.icon] || '';
    if (bulkheadCodeEl) bulkheadCodeEl.textContent = `SALA ${room.number}`;
    if (bulkheadTitleEl) bulkheadTitleEl.textContent = room.projectTitle;

    // Reset closed state instantaneously
    bulkheadEl.classList.remove('is-opening', 'is-active');
    void bulkheadEl.offsetWidth;
    bulkheadEl.classList.add('is-active');

    // Brief display of room emblem (~140ms), then slide doors apart (~550ms)
    bulkheadPhaseTimer = setTimeout(() => {
      bulkheadEl.classList.add('is-opening');
      bulkheadPhaseTimer = null;
    }, 140);

    bulkheadHideTimer = setTimeout(() => {
      bulkheadEl.classList.remove('is-active', 'is-opening');
      bulkheadHideTimer = null;
    }, 760);
  }

  function loadActiveApp(appIndex) {
    if (!currentRoom || !currentRoom.apps?.length) return;
    activeAppIndex = Math.max(0, Math.min(currentRoom.apps.length - 1, appIndex));
    const app = currentRoom.apps[activeAppIndex];

    if (externalLinkEl) {
      externalLinkEl.href = app.url;
    }
    if (vrCtaEl) {
      vrCtaEl.href = app.url;
    }

    // Update VR arena tab active state
    if (vrTabsEl) {
      vrTabsEl.querySelectorAll('[data-vr-app-idx]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-vr-app-idx'));
        const isCurrent = idx === activeAppIndex;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-selected', String(isCurrent));
      });
    }

    showLoader(app);

    if (iframeEl) {
      iframeEl.title = `Sala ${currentRoom.number} · ${app.title}`;
      iframeEl.src = app.url;
    }
  }

  function renderVRBar(room) {
    if (!vrBarEl || !vrTabsEl) return;
    if (!room.isVR || !room.apps || room.apps.length < 2) {
      vrBarEl.classList.remove('is-visible');
      vrTabsEl.innerHTML = '';
      return;
    }

    const arenaEmojis = ['🏟️', '🏎️'];
    vrTabsEl.innerHTML = room.apps
      .map(
        (app, idx) => `
        <button
          type="button"
          class="vr-arena-tab${idx === 0 ? ' is-active' : ''}"
          role="tab"
          aria-selected="${idx === 0 ? 'true' : 'false'}"
          data-vr-app-idx="${idx}"
        >
          <span aria-hidden="true">${arenaEmojis[idx] || '🕶️'}</span>
          <span>${escapeHtml(app.title)}</span>
        </button>
      `
      )
      .join('');

    vrBarEl.classList.add('is-visible');
  }

  function updateAdjacentTooltips(roomIndex) {
    const prevRoom = ROOMS[(roomIndex - 1 + ROOMS.length) % ROOMS.length];
    const nextRoom = ROOMS[(roomIndex + 1) % ROOMS.length];
    if (prevBtn && prevRoom) {
      prevBtn.title = `Sala anterior: Sala ${prevRoom.number} · ${prevRoom.projectTitle}`;
    }
    if (nextBtn && nextRoom) {
      nextBtn.title = `Próxima sala: Sala ${nextRoom.number} · ${nextRoom.projectTitle}`;
    }
  }

  /* ----------------------------------------------------------------------
     3B. SALA 10 — TEACHERS SHOWCASE STAGE (VIDEO + INTERACTIVE BIO TABS)
     ---------------------------------------------------------------------- */
  function renderTeacherCardMarkup(teacher) {
    if (!teacher) return '';
    const accent = teacher.accent || '#00f0ff';
    const highlightsHtml = (teacher.highlights || [])
      .map(
        (item) => `
        <div class="teacher-highlight">
          <span class="teacher-highlight__label">${escapeHtml(item.label)}</span>
          <span class="teacher-highlight__value">${escapeHtml(item.value)}</span>
        </div>
      `
      )
      .join('');

    return `
      <article
        class="teacher-card teacher-card--enter"
        role="tabpanel"
        id="teacher-panel-${escapeHtml(teacher.id)}"
        aria-labelledby="teacher-tab-${escapeHtml(teacher.id)}"
        style="--teacher-accent: ${escapeHtml(accent)};"
      >
        <div class="teacher-card__hero">
          <div class="teacher-card__portrait-wrap">
            <img
              class="teacher-card__portrait"
              src="${escapeHtml(teacher.photo)}"
              alt="${escapeHtml(teacher.name)}"
              loading="eager"
              decoding="async"
            />
          </div>

          <div class="teacher-card__identity">
            <h3 class="teacher-card__name">${escapeHtml(teacher.name)}</h3>
            <div class="teacher-card__pills">
              <span class="teacher-pill teacher-pill--role">${escapeHtml(teacher.role)}</span>
              <span class="teacher-pill teacher-pill--exp">${escapeHtml(teacher.experience)}</span>
            </div>
          </div>
        </div>

        <p class="teacher-card__bio">${escapeHtml(teacher.bio)}</p>

        ${
          highlightsHtml
            ? `
          <div class="teacher-card__highlights-wrap">
            <div class="teacher-card__highlights-title">Formação &amp; Trajetória</div>
            <div class="teacher-card__highlights">
              ${highlightsHtml}
            </div>
          </div>
        `
            : ''
        }
      </article>
    `;
  }

  function selectTeacher(teacherId, playSound) {
    if (!currentRoom?.isTeachersRoom || !teachersStageEl) return;
    const teachers = currentRoom.teachersShowcase?.teachers || [];
    const target = teachers.find((t) => t.id === teacherId) || teachers[0];
    if (!target) return;

    if (activeTeacherId === target.id && teachersStageEl.querySelector('.teacher-card')) {
      return;
    }

    activeTeacherId = target.id;
    if (playSound) {
      audio?.unlock?.();
      audio?.playClick?.();
    }

    // Update tab selection & aria states
    teachersStageEl.querySelectorAll('[data-teacher-tab]').forEach((tabBtn) => {
      const isSelected = tabBtn.getAttribute('data-teacher-tab') === target.id;
      tabBtn.classList.toggle('is-active', isSelected);
      tabBtn.setAttribute('aria-selected', String(isSelected));
      tabBtn.setAttribute('tabindex', isSelected ? '0' : '-1');
    });

    const hostEl = teachersStageEl.querySelector('[data-teachers-profile-host]');
    if (hostEl) {
      hostEl.innerHTML = renderTeacherCardMarkup(target);
    }
  }

  function renderTeachersStage(room) {
    if (!teachersStageEl) return;
    const showcase = room.teachersShowcase || {};
    const teachers = Array.isArray(showcase.teachers) ? showcase.teachers : [];
    const defaultTeacher = teachers[0] || null;
    activeTeacherId = defaultTeacher ? defaultTeacher.id : null;

    const tabsHtml = teachers
      .map((t, idx) => {
        const isFirst = idx === 0;
        const accent = t.accent || '#00f0ff';
        return `
          <button
            type="button"
            class="teacher-tab${isFirst ? ' is-active' : ''}"
            role="tab"
            id="teacher-tab-${escapeHtml(t.id)}"
            aria-selected="${isFirst ? 'true' : 'false'}"
            aria-controls="teacher-panel-${escapeHtml(t.id)}"
            tabindex="${isFirst ? '0' : '-1'}"
            data-teacher-tab="${escapeHtml(t.id)}"
            style="--teacher-accent: ${escapeHtml(accent)};"
          >
            <img
              class="teacher-tab__avatar"
              src="${escapeHtml(t.photo)}"
              alt=""
              aria-hidden="true"
            />
            <span class="teacher-tab__text">
              <span class="teacher-tab__name">${escapeHtml(t.tabLabel || t.name)}</span>
              <span class="teacher-tab__role">${escapeHtml(t.role || '')}</span>
            </span>
          </button>
        `;
      })
      .join('');

    teachersStageEl.innerHTML = `
      <div class="teachers-stage__bg" aria-hidden="true">
        <div class="teachers-stage__grid"></div>
        <div class="teachers-stage__orb teachers-stage__orb--cyan"></div>
        <div class="teachers-stage__orb teachers-stage__orb--gold"></div>
      </div>

      <div class="teachers-stage__container">
        <section class="teachers-video-col" aria-label="Vídeo de transformação 1926 para 2050 dos professores">
          <div class="teachers-video-card">
            <div class="teachers-video-card__top">
              <span class="teachers-era-pill">🎬 1926 → 2050</span>
              <span class="teachers-live-tag">
                <span class="teachers-live-tag__dot" aria-hidden="true"></span>
                MODO FUTURISMO
              </span>
            </div>

            <div class="teachers-video-frame">
              <span class="teachers-video-frame__corner teachers-video-frame__corner--tl" aria-hidden="true"></span>
              <span class="teachers-video-frame__corner teachers-video-frame__corner--tr" aria-hidden="true"></span>
              <span class="teachers-video-frame__corner teachers-video-frame__corner--bl" aria-hidden="true"></span>
              <span class="teachers-video-frame__corner teachers-video-frame__corner--br" aria-hidden="true"></span>

              <video
                class="teachers-video"
                data-teachers-video="true"
                src="${escapeHtml(showcase.videoUrl || './assets/video-professores.mp4')}"
                controls
                playsinline
                preload="metadata"
                loop
              ></video>

              <button
                type="button"
                class="teachers-video-play-overlay"
                data-teachers-play-overlay="true"
                aria-label="Reproduzir vídeo dos professores"
                hidden
              >
                <span class="teachers-video-play-overlay__btn">
                  <span aria-hidden="true">▶</span>
                  <span>Reproduzir Vídeo</span>
                </span>
              </button>
            </div>

            <div class="teachers-video-caption">
              <span class="teachers-video-caption__icon" aria-hidden="true">✨</span>
              <p class="teachers-video-caption__text">${escapeHtml(
                showcase.videoCaption || 'De 1926 a 2050 · Os professores em modo Futurismo!'
              )}</p>
            </div>
          </div>
        </section>

        <section class="teachers-bio-col" aria-label="Biografias dos professores idealizadores">
          <header class="teachers-header">
            <span class="teachers-header__kicker">IDEALIZADORES DA ELETIVA · EDUCAÇÃO 5.0</span>
            <h2 class="teachers-header__title">${escapeHtml(
              showcase.headline || 'Conheça os professores que desenvolveram essa eletiva'
            )}</h2>
            <p class="teachers-header__subtitle">${escapeHtml(showcase.subtitle || '')}</p>
          </header>

          <div class="teachers-tabs" role="tablist" aria-label="Selecionar professor">
            ${tabsHtml}
          </div>

          <div class="teachers-profile-host" data-teachers-profile-host="true">
            ${renderTeacherCardMarkup(defaultTeacher)}
          </div>
        </section>
      </div>
    `;

    teachersStageEl.scrollTop = 0;

    // Wire video playback & smooth autoplay right after the bulkhead opens
    const videoEl = teachersStageEl.querySelector('[data-teachers-video]');
    const playOverlayBtn = teachersStageEl.querySelector('[data-teachers-play-overlay]');

    if (videoEl) {
      videoEl.addEventListener('play', () => {
        if (playOverlayBtn) playOverlayBtn.hidden = true;
      });

      videoAutoplayTimer = setTimeout(() => {
        videoAutoplayTimer = null;
        if (!openState || !currentRoom?.isTeachersRoom) return;
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Browser blocked unmuted autoplay; reveal friendly play overlay & native controls cleanly
            if (playOverlayBtn) playOverlayBtn.hidden = false;
          });
        }
      }, 580);
    }
  }

  /* ----------------------------------------------------------------------
     4. PUBLIC API: open(roomId), close(), isOpen()
     ---------------------------------------------------------------------- */
  function open(roomId) {
    const roomIndex = ROOMS.findIndex((r) => r.id === roomId);
    if (roomIndex === -1) return;

    // Stop any playing teachers video before switching rooms
    stopTeachersVideo();

    const room = ROOMS[roomIndex];
    const isTeachers = Boolean(room.isTeachersRoom);
    currentRoom = room;
    openState = true;

    audio?.unlock?.();
    audio?.playDoorOpen?.();
    onMarkVisited?.(room.id);

    // Apply room accent color theme across the entire Room Stage
    overlayEl.style.setProperty('--room-accent', room.accent);
    overlayEl.classList.add('room-overlay--open');
    overlayEl.classList.toggle('room-overlay--teachers', isTeachers);
    overlayEl.setAttribute('aria-hidden', 'false');

    // Update top command bar metadata
    if (badgeEl) {
      badgeEl.innerHTML = `${ROOM_ICONS[room.icon] || ''}<span>SALA ${escapeHtml(room.number)}</span>`;
    }
    if (projectEl) projectEl.textContent = room.projectTitle;
    if (themeEl) themeEl.textContent = room.theme;

    updateAdjacentTooltips(roomIndex);

    if (isTeachers) {
      // Unload any previous room's iframe so background WebGL/audio stops immediately
      if (iframeEl) iframeEl.src = 'about:blank';
      hideLoader();

      if (vrBarEl) vrBarEl.classList.remove('is-visible');
      if (teamStripEl) teamStripEl.classList.remove('is-mobile-open');
      if (teamToggleBtn) teamToggleBtn.setAttribute('aria-expanded', 'false');
      if (viewportEl) viewportEl.hidden = true;
      if (teachersStageEl) teachersStageEl.hidden = false;

      renderTeachersStage(room);
      playBulkheadReveal(room);
      return;
    }

    // Restore standard room stage elements for normal rooms (sala-01..sala-09)
    activeTeacherId = null;
    if (teachersStageEl) {
      teachersStageEl.hidden = true;
      teachersStageEl.innerHTML = '';
    }
    if (viewportEl) viewportEl.hidden = false;

    // Render Student Creators Strip
    if (teamStripEl) {
      teamStripEl.classList.remove('is-mobile-open');
      const chips = (room.students || [])
        .map((name) => `<span class="room-team-chip">${escapeHtml(name)}</span>`)
        .join('');
      teamStripEl.innerHTML = `<span class="room-team-strip__label">Equipe de Alunos:</span>${chips}`;
    }
    if (teamToggleBtn) {
      teamToggleBtn.setAttribute('aria-expanded', 'false');
      teamToggleBtn.textContent = `👥 Equipe (${(room.students || []).length})`;
    }

    renderVRBar(room);
    playBulkheadReveal(room);
    loadActiveApp(0);
  }

  function close() {
    if (!openState) return;
    openState = false;
    clearAllTimers();
    stopTeachersVideo();

    audio?.playDoorClose?.();

    // Immediately unload iframe so WebGL / audio stops and GPU memory is freed
    if (iframeEl) {
      iframeEl.src = 'about:blank';
    }

    if (teachersStageEl) {
      teachersStageEl.hidden = true;
      teachersStageEl.innerHTML = '';
    }
    if (viewportEl) {
      viewportEl.hidden = false;
    }

    if (bulkheadEl) {
      bulkheadEl.classList.remove('is-active', 'is-opening');
    }

    overlayEl.classList.remove('room-overlay--open', 'room-overlay--teachers');
    overlayEl.setAttribute('aria-hidden', 'true');
    currentRoom = null;
    activeTeacherId = null;

    onRoomClosed?.();
  }

  function isOpen() {
    return openState;
  }

  /* ----------------------------------------------------------------------
     5. EVENT LISTENERS
     ---------------------------------------------------------------------- */
  iframeEl?.addEventListener('load', () => {
    if (!openState) return;
    if (iframeEl.src && iframeEl.src !== 'about:blank') {
      hideLoader();
    }
  });

  overlayEl.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-room-action]');
    if (actionBtn) {
      const action = actionBtn.getAttribute('data-room-action');
      if (action === 'close') {
        close();
        return;
      }
      if (action === 'toggle-team' && teamStripEl) {
        const expanded = teamStripEl.classList.toggle('is-mobile-open');
        actionBtn.setAttribute('aria-expanded', String(expanded));
        audio?.playClick?.();
        return;
      }
      if ((action === 'prev' || action === 'next') && currentRoom) {
        const idx = ROOMS.findIndex((r) => r.id === currentRoom.id);
        const step = action === 'next' ? 1 : -1;
        const target = ROOMS[(idx + step + ROOMS.length) % ROOMS.length];
        if (target) open(target.id);
        return;
      }
    }

    const vrTabBtn = e.target.closest('[data-vr-app-idx]');
    if (vrTabBtn && currentRoom) {
      const idx = Number(vrTabBtn.getAttribute('data-vr-app-idx'));
      if (!Number.isNaN(idx) && idx !== activeAppIndex) {
        audio?.unlock?.();
        audio?.playClick?.();
        loadActiveApp(idx);
      }
      return;
    }

    const teacherTabBtn = e.target.closest('[data-teacher-tab]');
    if (teacherTabBtn && currentRoom?.isTeachersRoom) {
      const teacherId = teacherTabBtn.getAttribute('data-teacher-tab');
      if (teacherId) {
        selectTeacher(teacherId, true);
      }
      return;
    }

    const playOverlayBtn = e.target.closest('[data-teachers-play-overlay]');
    if (playOverlayBtn && currentRoom?.isTeachersRoom) {
      const videoEl = teachersStageEl?.querySelector('[data-teachers-video]');
      playOverlayBtn.hidden = true;
      if (videoEl) {
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            playOverlayBtn.hidden = false;
          });
        }
      }
    }
  });

  overlayEl.addEventListener('keydown', (e) => {
    if (!openState || !currentRoom?.isTeachersRoom) return;
    const tabBtn = e.target.closest('[data-teacher-tab]');
    if (!tabBtn) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const teachers = currentRoom.teachersShowcase?.teachers || [];
      if (teachers.length < 2) return;
      e.preventDefault();
      const currentIdx = teachers.findIndex((t) => t.id === activeTeacherId);
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const nextTeacher = teachers[(currentIdx + dir + teachers.length) % teachers.length];
      if (nextTeacher) {
        selectTeacher(nextTeacher.id, true);
        const nextBtnEl = teachersStageEl?.querySelector(
          `[data-teacher-tab="${nextTeacher.id}"]`
        );
        nextBtnEl?.focus?.();
      }
    }
  });

  // Expose getVisited awareness if ever needed externally without warnings
  void getVisited;

  return {
    open,
    close,
    isOpen,
  };
}

  NS.initRoomStage = initRoomStage;
})(window);
