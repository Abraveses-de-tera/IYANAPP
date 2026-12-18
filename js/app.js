/**
 * Main Application Controller for IYANAPP - Planta14 Futsal
 */

(function () {
  'use strict';

  // --- DOM Elements Cache ---
  const views = {
    calendar: document.getElementById('view-calendar'),
    day: document.getElementById('view-day'),
    matrix: document.getElementById('view-matrix'),
    stats: document.getElementById('view-stats'),
    settings: document.getElementById('view-settings')
  };

  const navTabs = document.querySelectorAll('.nav-tab');
  const toastContainer = document.getElementById('toast-container');

  // Header Elements
  const btnToggleAuth = document.getElementById('btn-toggle-auth');
  const lockIcon = document.getElementById('lock-icon');
  const lockText = document.getElementById('lock-text');
  const syncDot = document.getElementById('sync-dot');

  // Modals
  const modalPin = document.getElementById('modal-pin');
  const modalPlayerNote = document.getElementById('modal-player-note');
  const modalPlayerEdit = document.getElementById('modal-player-edit');
  const modalWhatsapp = document.getElementById('modal-whatsapp-share');

  // State
  let currentActiveView = 'view-calendar';
  let pinBuffer = '';
  let pendingAuthAction = null;
  let activeNotePlayerId = null;

  // ==========================================================================
  // Toast Notifications
  // ==========================================================================
  function showToast(message, duration = 2500) {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, duration);
  }

  // ==========================================================================
  // View Router
  // ==========================================================================
  function switchView(targetViewId) {
    for (const key in views) {
      if (views[key]) {
        views[key].classList.toggle('active', views[key].id === targetViewId);
      }
    }

    navTabs.forEach(tab => {
      tab.classList.toggle('active', tab.getAttribute('data-view') === targetViewId);
    });

    currentActiveView = targetViewId;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Refresh contents based on active view
    if (targetViewId === 'view-calendar') {
      renderCalendar();
    } else if (targetViewId === 'view-day') {
      renderDayView(window.calendarEngine.selectedDate);
    } else if (targetViewId === 'view-matrix') {
      renderMatrix();
    } else if (targetViewId === 'view-stats') {
      renderStats();
    } else if (targetViewId === 'view-settings') {
      renderSettings();
    }
  }

  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-view');
      switchView(target);
    });
  });

  // ==========================================================================
  // PIN & Auth Management
  // ==========================================================================
  function updateAuthUI() {
    const isUnlocked = window.storageEngine.isUnlocked();
    if (isUnlocked) {
      btnToggleAuth.className = 'badge-mode unlocked';
      lockIcon.textContent = '🔓';
      lockText.textContent = 'Entrenador';
    } else {
      btnToggleAuth.className = 'badge-mode locked';
      lockIcon.textContent = '🔒';
      lockText.textContent = 'Consulta';
    }
    if (currentActiveView === 'view-day') {
      renderDayView(window.calendarEngine.selectedDate);
    }
  }

  function requireCoachAuth(actionCallback) {
    if (window.storageEngine.isUnlocked()) {
      actionCallback();
    } else {
      pendingAuthAction = actionCallback;
      openPinModal();
    }
  }

  function openPinModal() {
    pinBuffer = '';
    updatePinDots();
    modalPin.classList.add('active');
  }

  function closePinModal() {
    modalPin.classList.remove('active');
    pinBuffer = '';
    pendingAuthAction = null;
  }

  function updatePinDots() {
    for (let i = 0; i < 4; i++) {
      const dot = document.getElementById(`pindot-${i}`);
      if (dot) {
        dot.classList.toggle('filled', i < pinBuffer.length);
      }
    }
  }

  function handlePinInput(digit) {
    if (pinBuffer.length < 4) {
      pinBuffer += digit;
      updatePinDots();

      if (pinBuffer.length === 4) {
        setTimeout(() => {
          const success = window.storageEngine.unlock(pinBuffer);
          if (success) {
            updateAuthUI();
            showToast('✅ Modo Entrenador activado');
            modalPin.classList.remove('active');
            if (pendingAuthAction) {
              pendingAuthAction();
              pendingAuthAction = null;
            }
          } else {
            showToast('❌ PIN incorrecto');
            if (navigator.vibrate) navigator.vibrate(200);
            pinBuffer = '';
            updatePinDots();
          }
        }, 120);
      }
    }
  }

  document.querySelectorAll('.pin-key[data-pin]').forEach(btn => {
    btn.addEventListener('click', () => {
      handlePinInput(btn.getAttribute('data-pin'));
    });
  });

  const btnPinClear = document.getElementById('btn-pin-clear');
  if (btnPinClear) {
    btnPinClear.addEventListener('click', () => {
      pinBuffer = '';
      updatePinDots();
    });
  }

  const btnPinBackspace = document.getElementById('btn-pin-backspace');
  if (btnPinBackspace) {
    btnPinBackspace.addEventListener('click', () => {
      if (pinBuffer.length > 0) {
        pinBuffer = pinBuffer.slice(0, -1);
        updatePinDots();
      }
    });
  }

  btnToggleAuth.addEventListener('click', () => {
    if (window.storageEngine.isUnlocked()) {
      window.storageEngine.lock();
      updateAuthUI();
      showToast('🔒 Modo Consulta activado');
      if (currentActiveView === 'view-day') {
        renderDayView(window.calendarEngine.selectedDate);
      }
    } else {
      openPinModal();
    }
  });

  // Modal generic close buttons
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const overlay = e.target.closest('.modal-overlay');
      if (overlay) overlay.classList.remove('active');
    });
  });

  // Close modals clicking outside sheet
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
      }
    });
  });

  // ==========================================================================
  // VIEW 1: CALENDAR IMPLEMENTATION
  // ==========================================================================
  const calMonthLabel = document.getElementById('calendar-month-label');
  const calGrid = document.getElementById('calendar-grid');
  const seasonQuickJump = document.getElementById('season-quick-jump');
  const btnCalPrev = document.getElementById('btn-cal-prev');
  const btnCalNext = document.getElementById('btn-cal-next');

  // Preview elements
  const previewTypePill = document.getElementById('preview-type-pill');
  const previewDateLabel = document.getElementById('preview-date-label');
  const previewRateBadge = document.getElementById('preview-rate-badge');
  const previewNotes = document.getElementById('preview-notes');
  const btnOpenSelectedDay = document.getElementById('btn-open-selected-day');

  function initSeasonQuickJump() {
    if (!seasonQuickJump) return;
    seasonQuickJump.innerHTML = '';

    // Season 2026-10 to 2027-07
    const months = [
      { year: 2026, month: 9, label: 'Oct 26' },
      { year: 2026, month: 10, label: 'Nov 26' },
      { year: 2026, month: 11, label: 'Dic 26' },
      { year: 2027, month: 0, label: 'Ene 27' },
      { year: 2027, month: 1, label: 'Feb 27' },
      { year: 2027, month: 2, label: 'Mar 27' },
      { year: 2027, month: 3, label: 'Abr 27' },
      { year: 2027, month: 4, label: 'May 27' },
      { year: 2027, month: 5, label: 'Jun 27' },
      { year: 2027, month: 6, label: 'Jul 27' }
    ];

    months.forEach(m => {
      const pill = document.createElement('button');
      pill.className = 'jump-pill';
      pill.textContent = m.label;
      if (m.year === window.calendarEngine.currentYear && m.month === window.calendarEngine.currentMonth) {
        pill.classList.add('active');
      }
      pill.addEventListener('click', () => {
        window.calendarEngine.goToMonth(m.year, m.month);
        renderCalendar();
      });
      seasonQuickJump.appendChild(pill);
    });
  }

  function renderCalendar() {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const activePlayersCount = se.getPlayers(false).length;
    const todayStr = ce.formatDate(new Date());

    // Update Header Label
    calMonthLabel.textContent = `${ce.monthNames[ce.currentMonth]} ${ce.currentYear}`;
    initSeasonQuickJump();

    calGrid.innerHTML = '';
    const matrix = ce.getMonthMatrix();

    matrix.forEach(week => {
      week.forEach(cell => {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'cal-day';

        if (!cell.isCurrentMonth) {
          dayDiv.classList.add('other-month');
        }

        if (cell.dateStr === todayStr) {
          dayDiv.classList.add('today');
        }

        if (cell.dateStr === ce.selectedDate) {
          dayDiv.classList.add('selected');
        }

        const session = se.getSession(cell.dateStr);
        const isCancelled = session && (session.type === 'none' || session.cancelled === true);
        const sessionType = isCancelled ? 'none' : ((session && session.type) ? session.type : cell.scheduledType);

        if (isCancelled) {
          dayDiv.classList.add('type-cancelled');
        } else if (sessionType === 'training') {
          dayDiv.classList.add('type-training');
        } else if (sessionType === 'match') {
          dayDiv.classList.add('type-match');
        }

        // Top: day number
        const numSpan = document.createElement('span');
        numSpan.className = 'cal-day-number';
        numSpan.textContent = cell.dayNumber;
        dayDiv.appendChild(numSpan);

        // Session badge
        if (isCancelled) {
          const badge = document.createElement('span');
          badge.className = 'cal-session-badge badge-cancelled';
          badge.textContent = '🚫 LIBRE';
          dayDiv.appendChild(badge);
        } else if (sessionType) {
          const badge = document.createElement('span');
          badge.className = 'cal-session-badge';
          badge.textContent = sessionType === 'match' ? '⚽ PART' : '🏃 ENT';
          dayDiv.appendChild(badge);
        }

        // Attendance status dot
        const attendanceInfo = ce.getDateAttendanceStatus(cell.dateStr, session, activePlayersCount);
        const dot = document.createElement('div');
        dot.className = `cal-attendance-indicator status-${attendanceInfo.status}`;
        dayDiv.appendChild(dot);

        // Fast Double Tap (Mobile) & Double Click (Desktop) detector
        let lastDayTap = 0;

        dayDiv.addEventListener('click', () => {
          const now = Date.now();
          const timeDiff = now - lastDayTap;

          if (timeDiff > 0 && timeDiff < 380) {
            // Double tap / double click detected! Opens day view directly
            ce.selectedDate = cell.dateStr;
            switchView('view-day');
            lastDayTap = 0;
            return;
          }

          lastDayTap = now;
          ce.selectedDate = cell.dateStr;
          updateSelectedDayPreview();
          document.querySelectorAll('.cal-day').forEach(d => d.classList.remove('selected'));
          dayDiv.classList.add('selected');
        });

        // Double click for desktop
        dayDiv.addEventListener('dblclick', () => {
          ce.selectedDate = cell.dateStr;
          switchView('view-day');
        });

        calGrid.appendChild(dayDiv);
      });
    });

    updateSelectedDayPreview();
  }

  function updateSelectedDayPreview() {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    const session = se.getSession(dateStr);
    const scheduledType = ce.getScheduledType(dateStr);
    const activeCount = se.getPlayers(false).length;

    previewDateLabel.textContent = ce.formatDateSpanishLong(dateStr);

    const isCancelled = session && (session.type === 'none' || session.cancelled === true);
    if (isCancelled) {
      previewTypePill.className = 'session-type-pill cancelled';
      previewTypePill.textContent = '🚫 Sin Entrenamiento';
      previewRateBadge.textContent = 'Día Libre';
      previewRateBadge.style.color = 'var(--text-secondary)';
      previewNotes.textContent = session.notes ? `📝 Motivo: ${session.notes}` : 'No se realiza entrenamiento este día.';
      return;
    }

    const type = (session && session.type) ? session.type : (scheduledType || 'other');
    if (type === 'match') {
      previewTypePill.className = 'session-type-pill match';
      previewTypePill.textContent = '⚽ Partido Oficial';
    } else if (type === 'training') {
      previewTypePill.className = 'session-type-pill training';
      previewTypePill.textContent = '🏃 Entrenamiento';
    } else {
      previewTypePill.className = 'session-type-pill';
      previewTypePill.textContent = '⭐ Sesión Extra';
    }

    const stat = ce.getDateAttendanceStatus(dateStr, session, activeCount);
    if (stat.status === 'unrecorded') {
      previewRateBadge.textContent = 'Pendiente';
      previewRateBadge.style.color = 'var(--text-muted)';
      previewNotes.textContent = 'Sin registrar todavía.';
    } else {
      previewRateBadge.textContent = `${stat.rate}% (${stat.count}/${stat.total})`;
      previewRateBadge.style.color = stat.status === 'high' ? 'var(--accent-training)' : (stat.status === 'medium' ? '#FACC15' : 'var(--accent-danger)');

      let notesText = '';
      if (session.opponent) notesText += `🆚 Rival: ${session.opponent}. `;
      if (session.result) notesText += `🏆 ${session.result}. `;
      if (session.notes) notesText += `📝 ${session.notes}`;
      previewNotes.textContent = notesText || 'Asistencia registrada.';
    }
  }

  btnCalPrev.addEventListener('click', () => {
    window.calendarEngine.prevMonth();
    renderCalendar();
  });

  btnCalNext.addEventListener('click', () => {
    window.calendarEngine.nextMonth();
    renderCalendar();
  });

  btnOpenSelectedDay.addEventListener('click', () => {
    switchView('view-day');
  });

  // ==========================================================================
  // VIEW 2: DAY SESSION ATTENDANCE IMPLEMENTATION
  // ==========================================================================
  const sessionDateTitle = document.getElementById('session-date-title');
  const sessionTypeBadge = document.getElementById('session-type-badge');
  const sessionCountPresent = document.getElementById('session-count-present');
  const sessionCountAbsent = document.getElementById('session-count-absent');
  const sessionPctDisplay = document.getElementById('session-pct-display');
  const sessionPlayerList = document.getElementById('session-player-list');

  const btnBulkPresent = document.getElementById('btn-bulk-present');
  const btnBulkAbsent = document.getElementById('btn-bulk-absent');
  const btnSessionPrev = document.getElementById('btn-session-prev');
  const btnSessionNext = document.getElementById('btn-session-next');

  const inputSessionType = document.getElementById('input-session-type');
  const inputSessionOpponent = document.getElementById('input-session-opponent');
  const inputSessionResult = document.getElementById('input-session-result');
  const inputSessionNotes = document.getElementById('input-session-notes');
  const btnShareSessionWhatsapp = document.getElementById('btn-share-session-whatsapp');

  const btnToggleCancelTraining = document.getElementById('btn-toggle-cancel-training');
  const btnCancelTrainingIcon = document.getElementById('btn-cancel-training-icon');
  const btnCancelTrainingText = document.getElementById('btn-cancel-training-text');
  const sessionCancelledBanner = document.getElementById('session-cancelled-banner');
  const btnRestoreTraining = document.getElementById('btn-restore-training');
  const inputSessionCancelReason = document.getElementById('input-session-cancel-reason');

  function renderDayView(dateStr) {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    if (!dateStr) {
      dateStr = ce.selectedDate || ce.formatDate(new Date());
    }
    ce.selectedDate = dateStr;

    const scheduledType = ce.getScheduledType(dateStr);
    let session = se.getSession(dateStr);

    if (!session) {
      session = {
        date: dateStr,
        type: scheduledType || 'training',
        cancelled: false,
        records: {},
        playerNotes: {},
        notes: '',
        opponent: '',
        result: ''
      };
    }

    const isUnlocked = se.isUnlocked();
    const isCancelled = session && (session.type === 'none' || session.cancelled === true);
    const isMatch = session.type === 'match';

    sessionDateTitle.textContent = ce.formatDateSpanishLong(dateStr);

    // Update toggle button text and styling
    if (btnToggleCancelTraining) {
      if (isCancelled) {
        btnToggleCancelTraining.classList.add('is-cancelled');
        if (btnCancelTrainingIcon) btnCancelTrainingIcon.textContent = '✅';
        if (btnCancelTrainingText) btnCancelTrainingText.textContent = isUnlocked ? 'Restablecer día de entrenamiento' : 'Entrenamiento Cancelado (Día Libre)';
      } else {
        btnToggleCancelTraining.classList.remove('is-cancelled');
        if (btnCancelTrainingIcon) btnCancelTrainingIcon.textContent = '🚫';
        if (btnCancelTrainingText) btnCancelTrainingText.textContent = isUnlocked ? 'Quitar día de entrenamiento (No hay entreno)' : 'Día de entrenamiento';
      }
    }

    // Toggle cancelled banner vs player list & bulk actions
    if (sessionCancelledBanner) {
      sessionCancelledBanner.style.display = isCancelled ? 'block' : 'none';

      const reasonBadge = document.getElementById('session-cancel-reason-badge');
      const reasonTextSpan = document.getElementById('session-cancel-reason-text');
      const reasonEditGroup = document.getElementById('session-cancel-reason-edit-group');
      const rawReason = (session.notes || '').trim();

      if (reasonBadge && reasonTextSpan) {
        if (rawReason) {
          reasonTextSpan.textContent = `Motivo: ${rawReason}`;
          reasonBadge.style.display = 'block';
        } else {
          reasonBadge.style.display = 'none';
        }
      }

      if (reasonEditGroup) {
        reasonEditGroup.style.display = isUnlocked ? 'block' : 'none';
      }

      if (inputSessionCancelReason) {
        inputSessionCancelReason.value = rawReason;
      }

      if (btnRestoreTraining) {
        btnRestoreTraining.style.display = isUnlocked ? 'block' : 'none';
      }
    }

    const quickActionsRow = document.querySelector('.quick-attendance-actions');
    if (quickActionsRow) {
      quickActionsRow.style.display = isCancelled ? 'none' : 'grid';
    }
    if (sessionPlayerList) {
      sessionPlayerList.style.display = isCancelled ? 'none' : 'flex';
    }

    // Hide session details accordion when cancelled to avoid clutter
    const sessionDetailsSection = document.getElementById('session-details-collapsible');
    if (sessionDetailsSection) {
      sessionDetailsSection.style.display = isCancelled ? 'none' : 'block';
    }

    // Update session type badge
    if (isCancelled) {
      sessionTypeBadge.className = 'session-type-pill cancelled';
      sessionTypeBadge.textContent = '🚫 Sin Entrenamiento';
    } else if (isMatch) {
      sessionTypeBadge.className = 'session-type-pill match';
      sessionTypeBadge.textContent = '⚽ Partido';
    } else if (session.type === 'training') {
      sessionTypeBadge.className = 'session-type-pill training';
      sessionTypeBadge.textContent = '🏃 Entrenamiento';
    } else {
      sessionTypeBadge.className = 'session-type-pill';
      sessionTypeBadge.textContent = '⭐ Extra';
    }

    inputSessionType.value = isCancelled ? 'none' : (session.type || 'training');
    inputSessionOpponent.value = session.opponent || '';
    inputSessionResult.value = session.result || '';
    inputSessionNotes.value = session.notes || '';

    // Show/hide opponent and result based on type
    document.getElementById('group-match-opponent').style.display = (!isCancelled && isMatch) ? 'block' : 'none';
    document.getElementById('group-match-result').style.display = (!isCancelled && isMatch) ? 'block' : 'none';

    renderPlayerAttendanceRows(session);
    updateSessionCounters(session);
  }

  // Helper: Generates a futsal jersey SVG with the player's number on chest
  function createJerseySvg(number, position) {
    const pos = (position || '').trim().toLowerCase();
    // Portera is yellow/amber. Any other position is green automatically.
    // If position is empty/unspecified, fallback to checking dorsal 1 or 12.
    const isPortera = pos.length > 0 ? (pos.includes('porter') || pos.includes('arq')) : (number === 1 || number === 12);
    
    // Outfield players: Planta14 Emerald Green & Electric Neon Green (#00E676 -> #008744)
    // Porteras: Warm Golden Amber (#F59E0B -> #B45309)
    const randSuffix = Math.random().toString(36).substring(2, 7);
    const jerseyGradId = `jersey-grad-${isPortera ? 'gk' : 'fp'}-${number || '0'}-${randSuffix}`;
    const fillTop = isPortera ? '#f59e0b' : '#00E676';
    const fillBottom = isPortera ? '#b45309' : '#008744';
    const borderColor = isPortera ? '#fde68a' : '#bbf7d0';
    const collarColor = '#FFFFFF';
    
    const numStr = (number !== undefined && number !== null && number !== '') ? String(number) : '-';
    const fontSize = numStr.length > 1 ? '11' : '13';

    return `
      <svg viewBox="0 0 36 36" width="100%" height="100%" class="jersey-svg" aria-hidden="true">
        <defs>
          <linearGradient id="${jerseyGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${fillTop}" />
            <stop offset="100%" stop-color="${fillBottom}" />
          </linearGradient>
        </defs>
        <!-- Jersey silhouette -->
        <path d="M11 4 L14 7 C16 8.5 20 8.5 22 7 L25 4 L33 9 L29 16 L26 14.5 L26 32 C26 33 25 34 24 34 L12 34 C11 34 10 33 10 32 L10 14.5 L7 16 L3 9 L11 4 Z" 
              fill="url(#${jerseyGradId})" stroke="${borderColor}" stroke-width="1.4" stroke-linejoin="round" />
        <!-- V-neck collar -->
        <path d="M14 7 C16 9.8 20 9.8 22 7" stroke="${collarColor}" stroke-width="1.8" stroke-linecap="round" fill="none" />
        <!-- Number on the chest -->
        <text x="18" y="24" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="${fontSize}" fill="#FFFFFF" style="text-shadow: 0 1px 3px rgba(0,0,0,0.9);">${numStr}</text>
      </svg>
    `.trim();
  }

  function renderPlayerAttendanceRows(session) {
    sessionPlayerList.innerHTML = '';
    const se = window.storageEngine;
    const players = se.getPlayers(false); // Only active players for current attendance

    players.forEach(player => {
      const row = document.createElement('div');
      row.className = 'player-item-row';

      const status = session.records ? session.records[player.id] : undefined;
      const playerNote = session.playerNotes ? session.playerNotes[player.id] : '';

      if (status === true) {
        row.classList.add('is-present');
      } else if (status === false) {
        row.classList.add('is-absent');
      }

      // Left info: futsal jersey badge with dorsal & player name
      const leftDiv = document.createElement('div');
      leftDiv.className = 'player-left';

      const jerseyBadge = document.createElement('div');
      jerseyBadge.className = 'player-jersey-badge';
      jerseyBadge.innerHTML = createJerseySvg(player.number, player.position);
      jerseyBadge.title = player.position ? `${player.position} (#${player.number || '-'})` : `Dorsal ${player.number || '-'}`;
      leftDiv.appendChild(jerseyBadge);

      const nameBox = document.createElement('div');
      const nameText = document.createElement('div');
      nameText.className = 'player-name-text';
      nameText.textContent = player.name;
      nameBox.appendChild(nameText);

      if (playerNote) {
        const noteLabel = document.createElement('span');
        noteLabel.className = 'player-note-label';
        noteLabel.textContent = `⚠️ ${playerNote}`;
        nameBox.appendChild(noteLabel);
      }
      leftDiv.appendChild(nameBox);
      row.appendChild(leftDiv);

      // Right controls: Toggle button + Note button
      const rightDiv = document.createElement('div');
      rightDiv.className = 'player-right-controls';

      // Note button
      const noteBtn = document.createElement('button');
      noteBtn.className = 'btn-player-note';
      if (playerNote) noteBtn.classList.add('has-note');
      noteBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
      noteBtn.title = 'Añadir o editar motivo/nota';
      noteBtn.addEventListener('click', () => {
        requireCoachAuth(() => {
          openPlayerNoteModal(player.id, player.name, playerNote);
        });
      });
      rightDiv.appendChild(noteBtn);

      // Toggle button
      const toggleBtn = document.createElement('button');
      toggleBtn.className = 'btn-attendance-toggle';

      if (status === true) {
        toggleBtn.classList.add('present');
        toggleBtn.textContent = '✅ ASISTE';
      } else if (status === false) {
        toggleBtn.classList.add('absent');
        toggleBtn.textContent = '❌ NO';
      } else {
        toggleBtn.classList.add('unrecorded');
        toggleBtn.textContent = '¿ASISTE?';
      }

      toggleBtn.addEventListener('click', () => {
        requireCoachAuth(() => {
          const freshSession = se.getSession(session.date) || session;
          const curStatus = (freshSession.records && freshSession.records[player.id] !== undefined)
            ? freshSession.records[player.id]
            : undefined;
          const nextStatus = curStatus === true ? false : true;

          se.setAttendanceRecord(session.date, session.type, player.id, nextStatus);
          renderDayView(session.date);
          showToast(`Guardado: ${player.name} -> ${nextStatus ? 'Asiste' : 'No asiste'}`);
        });
      });

      rightDiv.appendChild(toggleBtn);
      row.appendChild(rightDiv);

      sessionPlayerList.appendChild(row);
    });
  }

  function updateSessionCounters(session) {
    const isCancelled = session && (session.type === 'none' || session.cancelled === true);
    if (isCancelled) {
      sessionCountPresent.textContent = '0';
      sessionCountAbsent.textContent = '0';
      sessionPctDisplay.textContent = '🏖️ Día Libre';
      sessionPctDisplay.style.color = 'var(--text-secondary)';
      return;
    }

    const se = window.storageEngine;
    const players = se.getPlayers(false);
    let present = 0;
    let absent = 0;

    players.forEach(p => {
      const record = session.records ? session.records[p.id] : undefined;
      if (record === true) present++;
      else if (record === false) absent++;
    });

    sessionCountPresent.textContent = present;
    sessionCountAbsent.textContent = absent;

    const totalRecorded = present + absent;
    const totalActive = players.length;
    const pct = totalActive > 0 ? Math.round((present / totalActive) * 100) : 0;

    sessionPctDisplay.textContent = `${pct}% Asistencia (${present}/${totalActive})`;
    sessionPctDisplay.style.color = pct >= 80 ? 'var(--accent-training)' : (pct >= 50 ? '#FACC15' : 'var(--accent-danger)');
  }

  // Quick Bulk Buttons
  btnBulkPresent.addEventListener('click', () => {
    requireCoachAuth(() => {
      const ce = window.calendarEngine;
      const se = window.storageEngine;
      const dateStr = ce.selectedDate || ce.formatDate(new Date());
      const session = se.getSession(dateStr) || { date: dateStr, type: ce.getScheduledType(dateStr) || 'training' };
      se.setBulkAttendance(session.date, session.type, true);
      renderDayView(session.date);
      showToast('✅ Todas marcadas como presentes');
    });
  });

  btnBulkAbsent.addEventListener('click', () => {
    requireCoachAuth(() => {
      const ce = window.calendarEngine;
      const se = window.storageEngine;
      const dateStr = ce.selectedDate || ce.formatDate(new Date());
      const session = se.getSession(dateStr) || { date: dateStr, type: ce.getScheduledType(dateStr) || 'training' };
      se.setBulkAttendance(session.date, session.type, false);
      renderDayView(session.date);
      showToast('❌ Todas marcadas como ausentes');
    });
  });

  // Previous & Next session navigation
  btnSessionPrev.addEventListener('click', () => {
    const ce = window.calendarEngine;
    const adj = ce.getAdjacentSessions(ce.selectedDate);
    if (adj.prev) {
      renderDayView(adj.prev.dateStr);
    } else {
      // Just subtract 1 day
      const d = ce.parseDate(ce.selectedDate);
      d.setDate(d.getDate() - 1);
      renderDayView(ce.formatDate(d));
    }
  });

  btnSessionNext.addEventListener('click', () => {
    const ce = window.calendarEngine;
    const adj = ce.getAdjacentSessions(ce.selectedDate);
    if (adj.next) {
      renderDayView(adj.next.dateStr);
    } else {
      // Just add 1 day
      const d = ce.parseDate(ce.selectedDate);
      d.setDate(d.getDate() + 1);
      renderDayView(ce.formatDate(d));
    }
  });

  // Auto-save session details inputs
  function autoSaveSessionFields() {
    requireCoachAuth(() => {
      const ce = window.calendarEngine;
      const se = window.storageEngine;
      const dateStr = ce.selectedDate;
      const existing = se.getSession(dateStr) || { date: dateStr, records: {}, playerNotes: {} };

      const selectedType = inputSessionType.value;
      if (selectedType === 'none') {
        existing.type = 'none';
        existing.cancelled = true;
      } else {
        existing.type = selectedType;
        existing.cancelled = false;
      }

      existing.opponent = inputSessionOpponent.value.trim();
      existing.result = inputSessionResult.value.trim();
      existing.notes = inputSessionNotes.value.trim();

      se.saveSession(existing);
      showToast(existing.cancelled ? '🚫 Sesión guardada como día libre' : '💾 Detalles guardados');

      renderDayView(dateStr);
      renderCalendar();
    });
  }

  function toggleSessionCancellation() {
    requireCoachAuth(() => {
      const ce = window.calendarEngine;
      const se = window.storageEngine;
      const dateStr = ce.selectedDate;
      let session = se.getSession(dateStr);
      const isCurrentlyCancelled = session && (session.type === 'none' || session.cancelled === true);

      if (!isCurrentlyCancelled) {
        if (!session) {
          session = {
            date: dateStr,
            type: 'none',
            cancelled: true,
            records: {},
            playerNotes: {},
            notes: '',
            opponent: '',
            result: ''
          };
        } else {
          session.type = 'none';
          session.cancelled = true;
        }
        se.saveSession(session);
        showToast('🚫 Entrenamiento desactivado (Día libre)');
      } else {
        const scheduledType = ce.getScheduledType(dateStr) || 'training';
        session.type = scheduledType;
        session.cancelled = false;
        se.saveSession(session);
        showToast('✅ Entrenamiento restablecido');
      }

      renderDayView(dateStr);
      renderCalendar();
    });
  }

  if (btnToggleCancelTraining) {
    btnToggleCancelTraining.addEventListener('click', toggleSessionCancellation);
  }
  if (btnRestoreTraining) {
    btnRestoreTraining.addEventListener('click', toggleSessionCancellation);
  }

  if (inputSessionCancelReason) {
    inputSessionCancelReason.addEventListener('change', () => {
      requireCoachAuth(() => {
        const ce = window.calendarEngine;
        const se = window.storageEngine;
        const dateStr = ce.selectedDate;
        let session = se.getSession(dateStr);
        if (!session) {
          session = { date: dateStr, type: 'none', cancelled: true, records: {}, playerNotes: {} };
        }
        session.notes = inputSessionCancelReason.value.trim();
        inputSessionNotes.value = session.notes;
        se.saveSession(session);
        showToast('Motivo guardado');
      });
    });
  }

  inputSessionType.addEventListener('change', autoSaveSessionFields);
  inputSessionOpponent.addEventListener('change', autoSaveSessionFields);
  inputSessionResult.addEventListener('change', autoSaveSessionFields);
  inputSessionNotes.addEventListener('change', autoSaveSessionFields);

  // ==========================================================================
  // PLAYER NOTE MODAL
  // ==========================================================================
  const noteModalTitle = document.getElementById('note-modal-title');
  const inputPlayerNoteText = document.getElementById('input-player-note-text');
  const btnSavePlayerNote = document.getElementById('btn-save-player-note');
  const btnClearPlayerNote = document.getElementById('btn-clear-player-note');

  function openPlayerNoteModal(playerId, playerName, currentNote) {
    activeNotePlayerId = playerId;
    noteModalTitle.textContent = `Motivo / Nota: ${playerName}`;
    inputPlayerNoteText.value = currentNote || '';
    modalPlayerNote.classList.add('active');
  }

  document.querySelectorAll('[data-quick-reason]').forEach(btn => {
    btn.addEventListener('click', () => {
      inputPlayerNoteText.value = btn.getAttribute('data-quick-reason');
    });
  });

  btnSavePlayerNote.addEventListener('click', () => {
    if (!activeNotePlayerId) return;
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    const session = se.getSession(dateStr) || { date: dateStr, type: ce.getScheduledType(dateStr) || 'training' };

    const note = inputPlayerNoteText.value.trim();
    if (!session.playerNotes) session.playerNotes = {};
    if (note) {
      session.playerNotes[activeNotePlayerId] = note;
    } else {
      delete session.playerNotes[activeNotePlayerId];
    }

    se.saveSession(session);
    modalPlayerNote.classList.remove('active');
    renderDayView(dateStr);
    showToast('Nota de jugadora guardada');
  });

  btnClearPlayerNote.addEventListener('click', () => {
    if (!activeNotePlayerId) return;
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    const session = se.getSession(dateStr);
    if (session && session.playerNotes && session.playerNotes[activeNotePlayerId]) {
      delete session.playerNotes[activeNotePlayerId];
      se.saveSession(session);
    }
    modalPlayerNote.classList.remove('active');
    renderDayView(dateStr);
    showToast('Nota eliminada');
  });

  // ==========================================================================
  // WHATSAPP SHARE MODAL
  // ==========================================================================
  btnShareSessionWhatsapp.addEventListener('click', () => {
    openWhatsappShareModal();
  });

  function openWhatsappShareModal() {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    let session = se.getSession(dateStr);

    if (!session) {
      session = {
        date: dateStr,
        type: ce.getScheduledType(dateStr) || 'training',
        records: {},
        playerNotes: {}
      };
    }

    const players = se.getPlayers(false);

    // Populate WhatsApp Card preview
    document.getElementById('wa-card-type').textContent = session.type === 'match' ? '⚽ CONVOCATORIA DE PARTIDO' : '🏃 ASISTENCIA ENTRENAMIENTO';
    document.getElementById('wa-card-date').textContent = ce.formatDateSpanishLong(dateStr);

    let matchInfo = '';
    if (session.type === 'match' && session.opponent) {
      matchInfo += `🆚 Rival: ${session.opponent} `;
    }
    if (session.result) {
      matchInfo += `🏆 Marcador: ${session.result}`;
    }
    document.getElementById('wa-card-matchinfo').textContent = matchInfo;

    const presentNames = [];
    const absentNames = [];

    players.forEach(p => {
      const st = session.records ? session.records[p.id] : undefined;
      const note = session.playerNotes && session.playerNotes[p.id] ? ` (${session.playerNotes[p.id]})` : '';
      if (st === true) {
        presentNames.push(`${p.name}${p.number ? ` #${p.number}` : ''}`);
      } else if (st === false) {
        absentNames.push(`${p.name}${note}`);
      } else {
        absentNames.push(`${p.name} (Sin confirmar)`);
      }
    });

    document.getElementById('wa-card-present-title').textContent = `✅ ASISTEN (${presentNames.length})`;
    document.getElementById('wa-card-present-list').innerHTML = presentNames.length > 0 ? presentNames.map(n => `<div>• ${n}</div>`).join('') : '<div><em>Ninguna</em></div>';

    document.getElementById('wa-card-absent-title').textContent = `❌ BAJAS (${absentNames.length})`;
    document.getElementById('wa-card-absent-list').innerHTML = absentNames.length > 0 ? absentNames.map(n => `<div>• ${n}</div>`).join('') : '<div><em>Ninguna</em></div>';

    const total = presentNames.length + absentNames.length;
    const pct = total > 0 ? Math.round((presentNames.length / total) * 100) : 0;
    document.getElementById('wa-card-total-stat').textContent = `Asistencia: ${presentNames.length}/${total} (${pct}%)`;

    modalWhatsapp.classList.add('active');
  }

  document.getElementById('btn-wa-send-text').addEventListener('click', () => {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    const session = se.getSession(dateStr) || { date: dateStr, type: ce.getScheduledType(dateStr) || 'training' };
    const text = window.exportEngine.generateWhatsAppText(dateStr, session, se.getPlayers(false));
    window.exportEngine.shareWhatsApp(text);
  });

  document.getElementById('btn-wa-download-image').addEventListener('click', async () => {
    const ce = window.calendarEngine;
    const target = document.getElementById('whatsapp-render-target');
    showToast('Generando imagen de alta resolución...');
    await window.exportEngine.exportDayImage(target, ce.selectedDate);
    showToast('✅ Imagen descargada para compartir');
  });

  document.getElementById('btn-wa-copy-text').addEventListener('click', () => {
    const ce = window.calendarEngine;
    const se = window.storageEngine;
    const dateStr = ce.selectedDate;
    const session = se.getSession(dateStr) || { date: dateStr, type: ce.getScheduledType(dateStr) || 'training' };
    const text = window.exportEngine.generateWhatsAppText(dateStr, session, se.getPlayers(false));
    navigator.clipboard.writeText(text).then(() => {
      showToast('📋 Texto copiado al portapapeles');
    }).catch(() => {
      showToast('Error al copiar');
    });
  });

  // ==========================================================================
  // VIEW 3: TEAM MATRIX IMPLEMENTATION
  // ==========================================================================
  const selectMatrixMonth = document.getElementById('select-matrix-month');
  const selectMatrixType = document.getElementById('select-matrix-type');
  const matrixWrapper = document.getElementById('matrix-wrapper');

  function initMatrixMonthFilter() {
    selectMatrixMonth.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Toda la temporada';
    selectMatrixMonth.appendChild(allOpt);

    const months = [
      { val: '2026-10', label: 'Octubre 2026' },
      { val: '2026-11', label: 'Noviembre 2026' },
      { val: '2026-12', label: 'Diciembre 2026' },
      { val: '2027-01', label: 'Enero 2027' },
      { val: '2027-02', label: 'Febrero 2027' },
      { val: '2027-03', label: 'Marzo 2027' },
      { val: '2027-04', label: 'Abril 2027' },
      { val: '2027-05', label: 'Mayo 2027' },
      { val: '2027-06', label: 'Junio 2027' },
      { val: '2027-07', label: 'Julio 2027' }
    ];

    months.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.val;
      opt.textContent = m.label;
      selectMatrixMonth.appendChild(opt);
    });
  }

  function renderMatrix() {
    initMatrixMonthFilter();
    updateMatrixTable();
  }

  function updateMatrixTable() {
    const se = window.storageEngine;
    const ce = window.calendarEngine;
    const players = se.getPlayers(true); // show all including deactivated with history
    const allSessions = se.getAllSessions();

    const selectedMonth = selectMatrixMonth.value;
    const selectedType = selectMatrixType.value;

    // Filter dates (excluding cancelled sessions / días libres)
    let dates = Object.keys(allSessions)
      .filter(d => {
        const s = allSessions[d];
        return s && s.type !== 'none' && !s.cancelled;
      })
      .sort();

    if (selectedMonth !== 'all') {
      dates = dates.filter(d => d.startsWith(selectedMonth));
    }

    if (selectedType !== 'all') {
      dates = dates.filter(d => allSessions[d] && allSessions[d].type === selectedType);
    }

    if (dates.length === 0) {
      matrixWrapper.innerHTML = `
        <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
          No hay sesiones registradas con los filtros seleccionados.<br>
          <button class="jump-pill" style="margin-top: 10px;" id="btn-matrix-go-today">Ir al Calendario</button>
        </div>
      `;
      const goBtn = document.getElementById('btn-matrix-go-today');
      if (goBtn) goBtn.addEventListener('click', () => switchView('view-calendar'));
      return;
    }

    let html = '<table class="matrix-table">';
    html += '<thead><tr>';
    html += '<th>Jugadora</th>';

    dates.forEach(d => {
      const s = allSessions[d];
      const icon = s.type === 'match' ? '⚽' : '🏃';
      const shortDate = ce.formatDateShort(d).slice(0, 5); // dd/mm
      const typeName = s.type === 'match' ? 'Partido' : 'Entrenamiento';
      html += `<th title="${d} (${typeName})">${icon}<br>${shortDate}</th>`;
    });
    html += '</tr></thead>';

    html += '<tbody>';
    players.forEach(p => {
      const numLabel = p.number ? `<span class="matrix-player-num">${p.number}</span>` : '';
      html += '<tr>';
      html += `<td title="${p.name} ${p.number ? `(#${p.number})` : ''} - ${p.position || 'Jugadora'}">${numLabel}<span class="matrix-player-name">${p.name}</span></td>`;

      dates.forEach(d => {
        const s = allSessions[d];
        const status = s.records ? s.records[p.id] : undefined;
        if (status === true) {
          html += '<td class="matrix-cell-yes" title="Presente"><span class="matrix-badge-yes">✔</span></td>';
        } else if (status === false) {
          const note = s.playerNotes && s.playerNotes[p.id] ? s.playerNotes[p.id] : 'Ausente';
          html += `<td class="matrix-cell-no" title="${note}"><span class="matrix-badge-no">✖</span></td>`;
        } else {
          html += '<td class="matrix-cell-pending" title="Sin registrar"><span class="matrix-badge-pending">-</span></td>';
        }
      });

      html += '</tr>';
    });
    html += '</tbody></table>';

    matrixWrapper.innerHTML = html;
  }

  selectMatrixMonth.addEventListener('change', updateMatrixTable);
  selectMatrixType.addEventListener('change', updateMatrixTable);

  // ==========================================================================
  // VIEW 4: STATISTICS IMPLEMENTATION
  // ==========================================================================
  const selectStatsScope = document.getElementById('select-stats-scope');
  const statTeamTotal = document.getElementById('stat-team-total');
  const statSessionsCount = document.getElementById('stat-sessions-count');
  const statTeamTrainings = document.getElementById('stat-team-trainings');
  const statTrainingsCount = document.getElementById('stat-trainings-count');
  const statTeamMatches = document.getElementById('stat-team-matches');
  const statMatchesCount = document.getElementById('stat-matches-count');
  const statActivePlayers = document.getElementById('stat-active-players');
  const statsPlayerRankings = document.getElementById('stats-player-rankings');

  function initStatsScopeOptions() {
    selectStatsScope.innerHTML = `
      <option value="all">Toda la temporada</option>
      <option value="2026-10">Octubre 2026</option>
      <option value="2026-11">Noviembre 2026</option>
      <option value="2026-12">Diciembre 2026</option>
      <option value="2027-01">Enero 2027</option>
      <option value="2027-02">Febrero 2027</option>
      <option value="2027-03">Marzo 2027</option>
      <option value="2027-04">Abril 2027</option>
      <option value="2027-05">Mayo 2027</option>
      <option value="2027-06">Junio 2027</option>
      <option value="2027-07">Julio 2027</option>
    `;
  }

  function renderStats() {
    initStatsScopeOptions();
    updateStatsDisplay();
  }

  function updateStatsDisplay() {
    const scope = selectStatsScope.value;
    const stats = window.statsEngine.computeStats(scope, false);
    const ste = window.statsEngine;

    statTeamTotal.textContent = `${stats.teamAvgTotal}%`;
    statSessionsCount.textContent = `${stats.totalSessions} sesiones registradas`;

    statTeamTrainings.textContent = `${stats.teamAvgTraining}%`;
    statTrainingsCount.textContent = `${stats.totalTrainings} entrenamientos`;

    statTeamMatches.textContent = `${stats.teamAvgMatch}%`;
    statMatchesCount.textContent = `${stats.totalMatches} partidos oficiales`;

    statActivePlayers.textContent = stats.playerStats.length;

    // Rankings List
    statsPlayerRankings.innerHTML = '';

    if (stats.playerStats.length === 0 || stats.totalSessions === 0) {
      statsPlayerRankings.innerHTML = `
        <div class="card" style="text-align: center; color: var(--text-muted); font-size: 0.85rem;">
          Aún no hay asistencias registradas en este periodo.
        </div>
      `;
      return;
    }

    stats.playerStats.forEach((ps) => {
      const card = document.createElement('div');
      card.className = 'player-stat-card';

      const colorClass = ste.getRateColorClass(ps.totalRate);
      const dorsalText = (ps.player.number !== null && ps.player.number !== undefined) ? `#${ps.player.number}` : '-';

      card.innerHTML = `
        <div class="stat-card-header">
          <div class="stat-player-name">
            <span class="stat-badge-rank" style="font-weight:900; color:var(--accent-training); min-width:28px; text-align:center;">${dorsalText}</span>
            <span>${ps.player.name}</span>
            <span style="font-size:0.75rem; color:var(--text-secondary); margin-left:4px;">${ps.player.position ? `&bull; ${ps.player.position}` : ''}</span>
          </div>
          <div class="stat-total-rate ${colorClass}">
            ${ps.totalRate}%
          </div>
        </div>

        <div class="stat-progress-bar-bg">
          <div class="stat-progress-bar-fill ${colorClass}" style="width: ${ps.totalRate}%"></div>
        </div>

        <div class="stat-breakdown-row">
          <div class="stat-breakdown-col">
            🏃 Entrenos: <span>${ps.attendedTrainings}/${ps.scheduledTrainings}</span> (${ps.trainingRate}%)
          </div>
          <div class="stat-breakdown-col">
            ⚽ Partidos: <span>${ps.attendedMatches}/${ps.scheduledMatches}</span> (${ps.matchRate}%)
          </div>
        </div>
      `;

      statsPlayerRankings.appendChild(card);
    });
  }

  selectStatsScope.addEventListener('change', updateStatsDisplay);

  // ==========================================================================
  // VIEW 5: SETTINGS & EXPORT IMPLEMENTATION
  // ==========================================================================
  const rosterManageList = document.getElementById('roster-manage-list');
  const btnAddPlayer = document.getElementById('btn-add-player');
  const btnExportExcel = document.getElementById('btn-export-excel');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnExportJson = document.getElementById('btn-export-json');
  const btnImportJsonTrigger = document.getElementById('btn-import-json-trigger');
  const inputImportJson = document.getElementById('input-import-json');
  const btnChangePinPrompt = document.getElementById('btn-change-pin-prompt');

  function renderSettings() {
    renderRosterList();
    updateSyncIndicator();
  }

  function renderRosterList() {
    const se = window.storageEngine;
    const players = se.getPlayers(true); // Always ordered by dorsal ascending (menor a mayor)
    rosterManageList.innerHTML = '';

    players.forEach(p => {
      const item = document.createElement('div');
      item.className = 'roster-manage-item';
      if (!p.active) item.classList.add('inactive');

      const isPortera = (p.position || '').trim().toLowerCase().includes('porter');
      const posColor = isPortera ? 'var(--accent-match, #F59E0B)' : 'var(--text-secondary)';

      item.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
          <div class="player-jersey-badge" style="width: 36px; height: 36px; flex-shrink: 0;" title="${p.position || 'Jugadora'} (#${p.number !== null && p.number !== undefined ? p.number : '-'})">
            ${createJerseySvg(p.number, p.position)}
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <strong style="color: ${p.active ? 'var(--text-main)' : 'var(--text-muted)'}; font-size: 0.95rem;">
                ${p.name}
              </strong>
              ${!p.active ? '<span style="font-size: 0.65rem; color: var(--accent-danger); font-weight: 700;">(Baja)</span>' : ''}
            </div>
            <div style="font-size: 0.76rem; color: ${posColor}; font-weight: 600; margin-top: 2px;">
              ${p.position || 'Jugadora'}
            </div>
          </div>
        </div>
        <div class="roster-manage-actions">
          <button class="btn-icon-small btn-edit-player" data-player-id="${p.id}" title="Editar jugadora">✏️</button>
          <button class="btn-icon-small btn-toggle-active" data-player-id="${p.id}" title="${p.active ? 'Dar de baja' : 'Activar'}">
            ${p.active ? 'Baja' : 'Activar'}
          </button>
        </div>
      `;

      rosterManageList.appendChild(item);
    });

    // Attach actions
    document.querySelectorAll('.btn-edit-player').forEach(btn => {
      btn.addEventListener('click', () => {
        requireCoachAuth(() => {
          const pId = btn.getAttribute('data-player-id');
          openEditPlayerModal(pId);
        });
      });
    });

    document.querySelectorAll('.btn-toggle-active').forEach(btn => {
      btn.addEventListener('click', () => {
        requireCoachAuth(() => {
          const pId = btn.getAttribute('data-player-id');
          se.togglePlayerActive(pId);
          renderRosterList();
          showToast('Estado de jugadora actualizado');
          if (currentActiveView === 'view-day') renderDayView(window.calendarEngine.selectedDate);
          if (currentActiveView === 'view-matrix') renderMatrix();
          if (currentActiveView === 'view-stats') renderStats();
        });
      });
    });
  }

  // Player Add / Edit Modal
  const playerModalHeading = document.getElementById('player-modal-heading');
  const editPlayerId = document.getElementById('edit-player-id');
  const inputPlayerName = document.getElementById('input-player-name');
  const inputPlayerNumber = document.getElementById('input-player-number');
  const inputPlayerPosition = document.getElementById('input-player-position');
  const btnSavePlayerData = document.getElementById('btn-save-player-data');
  const playerNumberWarning = document.getElementById('player-number-warning');
  const modalJerseyPreview = document.getElementById('modal-jersey-preview');
  const modalJerseyPosBadge = document.getElementById('modal-jersey-pos-badge');

  function updateModalJerseyPreview() {
    if (!modalJerseyPreview) return;
    const rawNum = inputPlayerNumber.value.trim();
    const num = rawNum !== '' ? rawNum : '-';
    const pos = inputPlayerPosition.value || 'Ala';
    modalJerseyPreview.innerHTML = createJerseySvg(num, pos);

    const isPortera = (pos || '').trim().toLowerCase().includes('porter');
    if (modalJerseyPosBadge) {
      if (isPortera) {
        modalJerseyPosBadge.textContent = 'Camiseta Portera (Amarilla)';
        modalJerseyPosBadge.style.color = '#F59E0B';
      } else {
        modalJerseyPosBadge.textContent = 'Camiseta Jugadora (Verde)';
        modalJerseyPosBadge.style.color = 'var(--accent-training, #00E676)';
      }
    }
  }

  // Live preview listeners on position & number changes
  inputPlayerPosition.addEventListener('change', updateModalJerseyPreview);
  inputPlayerPosition.addEventListener('input', updateModalJerseyPreview);

  // Real-time dorsal duplication check & preview update
  inputPlayerNumber.addEventListener('input', () => {
    const raw = inputPlayerNumber.value.trim();
    if (!raw) {
      if (playerNumberWarning) playerNumberWarning.style.display = 'none';
    } else {
      const num = parseInt(raw, 10);
      const curId = editPlayerId.value;
      const duplicate = window.storageEngine.findPlayerByNumber(num, curId);
      if (duplicate && playerNumberWarning) {
        playerNumberWarning.textContent = `⚠️ El dorsal ${num} ya está en uso por ${duplicate.name}. Selecciona otro número de dorsal.`;
        playerNumberWarning.style.display = 'block';
      } else if (playerNumberWarning) {
        playerNumberWarning.style.display = 'none';
      }
    }
    updateModalJerseyPreview();
  });

  btnAddPlayer.addEventListener('click', () => {
    requireCoachAuth(() => {
      playerModalHeading.textContent = 'Nueva Jugadora';
      editPlayerId.value = '';
      inputPlayerName.value = '';
      inputPlayerNumber.value = '';
      inputPlayerPosition.value = 'Ala';
      if (playerNumberWarning) playerNumberWarning.style.display = 'none';
      updateModalJerseyPreview();
      modalPlayerEdit.classList.add('active');
    });
  });

  function openEditPlayerModal(playerId) {
    const p = window.storageEngine.getPlayerById(playerId);
    if (!p) return;
    playerModalHeading.textContent = `Editar: ${p.name}`;
    editPlayerId.value = p.id;
    inputPlayerName.value = p.name;
    inputPlayerNumber.value = (p.number !== null && p.number !== undefined) ? p.number : '';
    
    // Select matching position or dynamically append if custom
    const targetPos = p.position || 'Ala';
    let found = false;
    for (let i = 0; i < inputPlayerPosition.options.length; i++) {
      if (inputPlayerPosition.options[i].value.toLowerCase() === targetPos.toLowerCase()) {
        inputPlayerPosition.selectedIndex = i;
        found = true;
        break;
      }
    }
    if (!found) {
      const opt = document.createElement('option');
      opt.value = targetPos;
      const isGk = targetPos.toLowerCase().includes('porter');
      opt.textContent = `${targetPos} (${isGk ? 'Camiseta Amarilla' : 'Camiseta Verde'})`;
      inputPlayerPosition.appendChild(opt);
      inputPlayerPosition.value = targetPos;
    }

    if (playerNumberWarning) playerNumberWarning.style.display = 'none';
    updateModalJerseyPreview();
    modalPlayerEdit.classList.add('active');
  }

  btnSavePlayerData.addEventListener('click', () => {
    const name = inputPlayerName.value.trim();
    if (!name) {
      alert('Debes indicar el nombre de la jugadora.');
      return;
    }

    const rawNumber = inputPlayerNumber.value.trim();
    const number = rawNumber !== '' ? parseInt(rawNumber, 10) : null;
    const position = inputPlayerPosition.value;
    const id = editPlayerId.value;
    const se = window.storageEngine;

    // Validate unique dorsal
    if (number !== null) {
      if (isNaN(number) || number < 0 || number > 99) {
        alert('Por favor, introduce un número de dorsal válido entre 0 y 99.');
        return;
      }

      const duplicate = se.findPlayerByNumber(number, id);
      if (duplicate) {
        const errorMsg = `Ese dorsal (${number}) ya está en uso por ${duplicate.name}. Por favor, selecciona otro número de dorsal.`;
        alert(errorMsg);
        showToast(`⚠️ Ese dorsal (${number}) ya está en uso. Selecciona otro número de dorsal.`, 4500);
        if (playerNumberWarning) {
          playerNumberWarning.textContent = `⚠️ Ese dorsal (${number}) ya está en uso por ${duplicate.name}. Selecciona otro número de dorsal.`;
          playerNumberWarning.style.display = 'block';
        }
        inputPlayerNumber.focus();
        return;
      }
    }

    try {
      if (id) {
        se.updatePlayer(id, { name, number, position });
        showToast(`Jugadora ${name} actualizada (#${number || '-'})`);
      } else {
        se.addPlayer(name, number, position);
        showToast(`Jugadora ${name} añadida (#${number || '-'})`);
      }

      modalPlayerEdit.classList.remove('active');
      if (playerNumberWarning) playerNumberWarning.style.display = 'none';
      renderRosterList();

      // Refresh all views so new order (menor a mayor) is reflected everywhere immediately
      if (currentActiveView === 'view-calendar') renderCalendar();
      if (currentActiveView === 'view-day') renderDayView(window.calendarEngine.selectedDate);
      if (currentActiveView === 'view-matrix') renderMatrix();
      if (currentActiveView === 'view-stats') renderStats();
    } catch (err) {
      alert(err.message || 'Error al guardar la jugadora.');
    }
  });

  // Export handlers
  btnExportExcel.addEventListener('click', () => {
    const start = document.getElementById('export-date-start').value;
    const end = document.getElementById('export-date-end').value;
    window.exportEngine.exportToExcel(start, end);
  });

  btnExportCsv.addEventListener('click', () => {
    const start = document.getElementById('export-date-start').value;
    const end = document.getElementById('export-date-end').value;
    window.exportEngine.exportToCSV(start, end);
  });

  // Backup JSON
  btnExportJson.addEventListener('click', () => {
    const jsonStr = window.storageEngine.exportBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const filename = `PLANTA_14_FSF_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    window.exportEngine.downloadBlob(blob, filename);
    showToast('Copia de seguridad descargada');
  });

  btnImportJsonTrigger.addEventListener('click', () => {
    requireCoachAuth(() => {
      inputImportJson.click();
    });
  });

  inputImportJson.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = window.storageEngine.importBackup(event.target.result);
      if (result.success) {
        showToast(`✅ Restaurado: ${result.countPlayers} jugadoras, ${result.countSessions} sesiones`);
        renderSettings();
      } else {
        alert('Error al importar archivo: ' + result.error);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // PIN Change Prompt
  btnChangePinPrompt.addEventListener('click', () => {
    requireCoachAuth(() => {
      const newPin = prompt('Introduce el nuevo PIN de 4 dígitos para el Entrenador:');
      if (newPin !== null) {
        if (/^\d{4}$/.test(newPin.trim())) {
          window.storageEngine.changePin(newPin.trim());
          showToast(`✅ Nuevo PIN configurado: ${newPin.trim()}`);
        } else {
          alert('El PIN debe contener exactamente 4 números.');
        }
      }
    });
  });

  function updateSyncIndicator() {
    const se = window.storageEngine;
    if (!syncDot) return;
    if (se.firebaseInitialized && se.settings.syncStatus === 'synced') {
      syncDot.className = 'sync-indicator synced';
      syncDot.title = 'Sincronizado en tiempo real';
    } else if (se.settings.syncStatus === 'error') {
      syncDot.className = 'sync-indicator error';
      syncDot.title = 'Almacenamiento local activo (comprobar reglas Firestore)';
    } else {
      syncDot.className = 'sync-indicator';
      syncDot.title = 'Almacenamiento local';
    }
  }

  // Real-time synchronization event listener from storageEngine
  window.storageEngine.subscribe((eventType, data) => {
    if (eventType === 'firebase_sync' || eventType === 'session') {
      if (currentActiveView === 'view-calendar') {
        renderCalendar();
      } else if (currentActiveView === 'view-day') {
        renderDayView(window.calendarEngine.selectedDate);
      } else if (currentActiveView === 'view-matrix') {
        renderMatrix();
      } else if (currentActiveView === 'view-stats') {
        renderStats();
      }
    }
    updateSyncIndicator();
  });

  // ==========================================================================
  // ANIMATED FUTSAL BALL SYSTEM (BOTANDO / GIRANDO)
  // ==========================================================================
  const futsalBall = document.getElementById('futsal-floating-ball');
  const ballWrapper = futsalBall ? futsalBall.querySelector('.futsal-ball-wrapper') : null;
  const ballModeButtons = document.querySelectorAll('.btn-ball-mode');
  const btnBallHeaderToggle = document.getElementById('btn-ball-header-toggle');

  const ballModeStorageKey = (window.ACTIVE_TEAM && window.ACTIVE_TEAM.ballModeKey) || 'planta14_ball_mode';
  const ballDefaultMigratedKey = `${ballModeStorageKey}_default_v2`;
  if (!localStorage.getItem(ballDefaultMigratedKey)) {
    localStorage.setItem(ballDefaultMigratedKey, '1');
    localStorage.setItem(ballModeStorageKey, 'spinning');
  }
  let currentBallMode = localStorage.getItem(ballModeStorageKey) || 'spinning';
  let ballAnimFrameId = null;

  // Physics state for bouncing mode
  const ballSize = 38;
  let posX = Math.max(20, Math.random() * (Math.max(200, window.innerWidth - 60)));
  let posY = 120 + Math.random() * 150;
  let velX = 1.6 * (Math.random() > 0.5 ? 1 : -1);
  let velY = 1.9 * (Math.random() > 0.5 ? 1 : -1);
  let rotationDeg = 0;

  function initBallSystem() {
    setBallMode(currentBallMode);

    ballModeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-ball-mode');
        setBallMode(mode);
        if (mode === 'bouncing') showToast('⚽ Pelota botando activada');
        else if (mode === 'spinning') showToast('🔄 Modo icono girando activado');
        else showToast('Balón desactivado');
      });
    });

    if (btnBallHeaderToggle) {
      btnBallHeaderToggle.addEventListener('click', () => {
        cycleNextBallMode();
      });
    }

    if (futsalBall) {
      futsalBall.addEventListener('click', () => {
        if (currentBallMode === 'spinning') {
          cycleNextBallMode();
        }
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (ballAnimFrameId) cancelAnimationFrame(ballAnimFrameId);
      } else {
        if (currentBallMode === 'bouncing') {
          startBouncingPhysics();
        }
      }
    });

    window.addEventListener('resize', () => {
      const maxX = window.innerWidth - ballSize - 6;
      const maxY = window.innerHeight - 70 - ballSize;
      if (posX > maxX) posX = Math.max(6, maxX);
      if (posY > maxY) posY = Math.max(62, maxY);
    });
  }

  function cycleNextBallMode() {
    if (currentBallMode === 'spinning') {
      setBallMode('bouncing');
      showToast('⚽ Pelota botando por la pantalla');
    } else if (currentBallMode === 'bouncing') {
      setBallMode('disabled');
      showToast('⏹️ Pelota desactivada');
    } else {
      setBallMode('spinning');
      showToast('🔄 Pelota fija en esquina activada');
    }
  }

  function setBallMode(mode) {
    currentBallMode = mode;
    localStorage.setItem(ballModeStorageKey, mode);

    ballModeButtons.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-ball-mode') === mode);
    });

    if (btnBallHeaderToggle) {
      if (mode === 'bouncing') btnBallHeaderToggle.textContent = '⚽';
      else if (mode === 'spinning') btnBallHeaderToggle.textContent = '🔄';
      else btnBallHeaderToggle.textContent = '⏹️';
    }

    if (!futsalBall) return;

    if (ballAnimFrameId) {
      cancelAnimationFrame(ballAnimFrameId);
      ballAnimFrameId = null;
    }

    futsalBall.classList.remove('bouncing', 'spinning', 'disabled');

    if (mode === 'disabled') {
      futsalBall.classList.add('disabled');
      futsalBall.style.transform = '';
      if (ballWrapper) ballWrapper.style.transform = '';
    } else if (mode === 'spinning') {
      futsalBall.classList.add('spinning');
      futsalBall.style.transform = '';
      if (ballWrapper) ballWrapper.style.transform = '';
    } else { // 'bouncing'
      futsalBall.classList.add('bouncing');
      startBouncingPhysics();
    }
  }

  function startBouncingPhysics() {
    if (ballAnimFrameId) cancelAnimationFrame(ballAnimFrameId);

    function step() {
      if (currentBallMode !== 'bouncing') return;

      const minX = 6;
      const maxX = Math.max(minX + 10, window.innerWidth - ballSize - 6);
      const switcherBar = document.querySelector('.team-switcher-bar');
      const minY = switcherBar ? switcherBar.getBoundingClientRect().bottom + 2 : 62; // Below top header & team switcher
      const maxY = Math.max(minY + 20, window.innerHeight - 70 - ballSize); // Above bottom nav

      posX += velX;
      posY += velY;

      rotationDeg = (rotationDeg + velX * 2.8) % 360;

      if (posX <= minX) {
        posX = minX;
        velX = Math.abs(velX);
      } else if (posX >= maxX) {
        posX = maxX;
        velX = -Math.abs(velX);
      }

      if (posY <= minY) {
        posY = minY;
        velY = Math.abs(velY);
      } else if (posY >= maxY) {
        posY = maxY;
        velY = -Math.abs(velY);
      }

      futsalBall.style.transform = `translate3d(${posX}px, ${posY}px, 0)`;
      if (ballWrapper) {
        ballWrapper.style.transform = `rotate(${rotationDeg}deg)`;
      }

      ballAnimFrameId = requestAnimationFrame(step);
    }

    ballAnimFrameId = requestAnimationFrame(step);
  }

  // ==========================================================================
  // MULTI-TEAM PROFILE SYNC & SWITCHER (SENIOR <-> CADETES)
  // ==========================================================================
  function initTeamProfileUI() {
    const team = window.ACTIVE_TEAM;
    if (!team) return;

    document.title = `${team.appName} - Control de Asistencia`;

    const brandMain = document.getElementById('header-brand-main');
    const brandAccent = document.getElementById('header-brand-accent');
    const brandSubtitle = document.getElementById('header-brand-subtitle');
    if (brandMain) brandMain.textContent = team.brandMain;
    if (brandAccent) brandAccent.textContent = team.brandAccent;
    if (brandSubtitle) brandSubtitle.textContent = team.subtitle;

    const statTeamSub = document.getElementById('stat-team-sub');
    if (statTeamSub) statTeamSub.textContent = team.teamName;

    const resultInput = document.getElementById('input-session-result');
    if (resultInput) resultInput.placeholder = team.resultPlaceholder;

    const ballCardTitle = document.getElementById('ball-card-title');
    if (ballCardTitle) ballCardTitle.textContent = `Animación Balón ${team.teamName}`;

    const waCardTeamTitle = document.getElementById('wa-card-team-title');
    if (waCardTeamTitle) waCardTeamTitle.textContent = team.appName;

    const versionFooter = document.getElementById('app-version-footer');
    if (versionFooter) versionFooter.textContent = team.versionFooter;

    const switchButtons = document.querySelectorAll('.team-switch-btn[data-team-id]');
    switchButtons.forEach((btn) => {
      const targetId = btn.getAttribute('data-team-id');
      const isActive = targetId === team.id;
      const arrow = btn.querySelector('.team-switch-arrow');

      btn.classList.toggle('active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
        if (arrow) arrow.style.display = 'none';
      } else {
        btn.removeAttribute('aria-current');
        if (arrow) arrow.style.display = 'inline';
      }

      btn.addEventListener('click', () => {
        if (!isActive && typeof window.switchActiveTeam === 'function') {
          window.switchActiveTeam(targetId);
        }
      });
    });
  }

  // ==========================================================================
  // APP INITIALIZATION
  // ==========================================================================
  initTeamProfileUI();
  updateAuthUI();
  updateSyncIndicator();
  renderCalendar();
  initBallSystem();

  console.log(`${(window.ACTIVE_TEAM && window.ACTIVE_TEAM.appName) || 'PLANTA 14 FSF'} cargada con éxito.`);
})();
