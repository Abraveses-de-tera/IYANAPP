/**
 * Multi-Team Profile Registry (Senior & Cadetes)
 * Allows instant in-app switching without leaving the installed PWA scope.
 */
(function () {
  const defaultId = window.DEFAULT_TEAM_ID === 'cadetes' ? 'cadetes' : 'senior';
  const SESSION_TEAM_KEY = `p14_session_team_${defaultId}`;

  window.TEAMS_CONFIG = {
    senior: {
      id: 'senior',
      appName: 'PLANTA 14 FSF',
      brandMain: 'PLANTA 14',
      brandAccent: 'FSF',
      subtitle: 'Fútbol Sala Femenino',
      teamName: 'Planta14',
      firestoreDoc: 'planta14',
      storageKeys: {
        PLAYERS: 'iyanapp_planta14_players',
        SESSIONS: 'iyanapp_planta14_sessions',
        SETTINGS: 'iyanapp_planta14_settings',
        PIN_AUTH: 'iyanapp_planta14_auth'
      },
      ballModeKey: 'planta14_ball_mode',
      trainingDays: [1, 3, 4], // Lunes, Miércoles, Jueves
      exportPrefix: 'Planta14',
      whatsappHeader: 'PLANTA 14 FÚTBOL SALA FEMENINO',
      whatsappFooter: 'PLANTA 14 FSF',
      resultPlaceholder: 'Ej. Planta14 4 - 2 Rival',
      versionFooter: 'PLANTA 14 FSF v1.0.0 • Fútbol Sala Femenino • 2026/2027',
      defaultPlayers: [
        { id: 'p_1', name: 'Julia', number: 1, position: 'Portera', active: true },
        { id: 'p_2', name: 'Irene', number: 2, position: 'Cierre', active: true },
        { id: 'p_3', name: 'Laura', number: 3, position: 'Ala', active: true },
        { id: 'p_4', name: 'Eli', number: 4, position: 'Cierre', active: true },
        { id: 'p_5', name: 'Sheila', number: 5, position: 'Ala', active: true },
        { id: 'p_6', name: 'Carla', number: 6, position: 'Pívot', active: true },
        { id: 'p_7', name: 'Ocaña', number: 7, position: 'Ala', active: true },
        { id: 'p_8', name: 'Natalia', number: 8, position: 'Ala', active: true },
        { id: 'p_9', name: 'Paula', number: 9, position: 'Pívot', active: true },
        { id: 'p_10', name: 'Melody', number: 10, position: 'Ala', active: true },
        { id: 'p_11', name: 'Lucia', number: 11, position: 'Ala / Cierre', active: true },
        { id: 'p_12', name: 'Andrea', number: 12, position: 'Portera', active: true },
        { id: 'p_13', name: 'Yaralla', number: 13, position: 'Ala / Pívot', active: true }
      ]
    },
    cadetes: {
      id: 'cadetes',
      appName: 'PLANTA 14 CADETES',
      brandMain: 'PLANTA 14',
      brandAccent: 'CADETES',
      subtitle: 'Fútbol Sala Femenino • Cadetes',
      teamName: 'Planta14 Cadetes',
      firestoreDoc: 'planta14_cadetes',
      storageKeys: {
        PLAYERS: 'planta14_cadetes_players',
        SESSIONS: 'planta14_cadetes_sessions',
        SETTINGS: 'planta14_cadetes_settings',
        PIN_AUTH: 'planta14_cadetes_auth'
      },
      ballModeKey: 'planta14_cadetes_ball_mode',
      trainingDays: [3, 4], // Miércoles, Jueves
      exportPrefix: 'Planta14_Cadetes',
      whatsappHeader: 'PLANTA 14 CADETES',
      whatsappFooter: 'PLANTA 14 CADETES',
      resultPlaceholder: 'Ej. Planta14 Cadetes 4 - 2 Rival',
      versionFooter: 'PLANTA 14 CADETES v1.0.0 • Fútbol Sala Femenino • 2026/2027',
      defaultPlayers: [
        { id: 'p_2', name: 'Carlota', number: 2, position: 'Ala', active: true },
        { id: 'p_3', name: 'Dania', number: 3, position: 'Cierre', active: true },
        { id: 'p_6', name: 'Laurina', number: 6, position: 'Ala', active: true },
        { id: 'p_7', name: 'Deva', number: 7, position: 'Universal', active: true },
        { id: 'p_8', name: 'Samantha', number: 8, position: 'Ala', active: true },
        { id: 'p_10', name: 'Claudia', number: 10, position: 'Ala', active: true },
        { id: 'p_11', name: 'Melany', number: 11, position: 'Pívot', active: true },
        { id: 'p_17', name: 'Ainara', number: 17, position: 'Cierre', active: true },
        { id: 'p_19', name: 'Alba', number: 19, position: 'Portera', active: true }
      ]
    }
  };

  let activeId = defaultId;

  try {
    const saved = sessionStorage.getItem(SESSION_TEAM_KEY);
    if (saved && window.TEAMS_CONFIG[saved]) {
      activeId = saved;
    }
  } catch (e) {
    // Ignore sessionStorage errors
  }

  window.ACTIVE_TEAM_ID = activeId;
  window.ACTIVE_TEAM = window.TEAMS_CONFIG[activeId];

  window.switchActiveTeam = function (teamId) {
    if (!window.TEAMS_CONFIG[teamId] || teamId === window.ACTIVE_TEAM_ID) return;
    try {
      sessionStorage.setItem(SESSION_TEAM_KEY, teamId);
    } catch (e) {
      // Ignore sessionStorage errors
    }
    window.location.reload();
  };
})();
