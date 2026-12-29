/* SFA QCM médecine · constantes modifiables.
   Script classique : s'enregistre dans window.SFA.config (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  var config = {
    VERSION_APP: '1.0.0',
    CLE_STOCKAGE: 'sfa_qcm_v1',

    // Limite gratuite : questions par jour, remise à zéro à HEURE_RESET (heure locale).
    LIMITE_GRATUITE: 20,
    HEURE_RESET: 4,
    ILLIMITE: true,             // décision d'Enzo 27/11 : tout gratuit au lancement (false : limite de LIMITE_GRATUITE par jour)

    // Concours (date à confirmer).
    DATE_CONCOURS: '2027-08-26',
    DUREE_PARTIE1_MIN: 120,     // validé par Enzo 27/11 (2 h)
    DUREE_PARTIE2_MIN: 120,     // validé par Enzo 27/11 (2 h)
    DUREE_PAUSE_MIN: 30,        // pause entre les deux parties du concours blanc

    // Liens (à remplir quand ils existent ; '#/offre' renvoie vers l'écran de l'offre).
    URL_PREPA: 'https://sciencesforall.be/prepa-medecine',
    URL_BILAN: 'https://sciencesforall.be/prepa-medecine',
    CRENEAUX_BILAN: [],         // [{titre:'Mercredi 18 h', url:'https://…'}]
    PRIX: '[PRIX]',
    URL_SIGNALEMENT: '',        // vide : signalement gardé sur l'appareil (dépôt privé depuis le 29/12/2026, la page GitHub n'est plus accessible)

    // Taille de la série du jour selon le temps choisi (minutes → questions).
    SERIE_JOUR: { 15: 10, 30: 20, 60: 40 },
    SERIE_JOUR_DEFAUT: 10,

    // Réglages du moteur (la spec fait foi ; ne change qu'en connaissance de cause).
    JOURS_SANS_REVOIR: 14,      // une question vue reste hors des séries 14 jours (sauf erreurs dues)
    MAX_PAR_MODELE: 2,          // au plus 2 questions du même modèle par série
    // Questions trop proches (même idée) : au plus une par série (rapport du 27/11, point 4).
    // Connexion des élèves (pont avec le site SFA, voir docs/INTEGRATION-SITE-SFA.md).
    // MODE 'local' : sans compte, comme aujourd'hui. MODE 'site' : l'élève se connecte sur sciencesforall.be, qui ouvre l'appli.
    CONNEXION: {
      MODE: 'local',
      OBLIGATOIRE: true,                       // en mode 'site' : sans session, écran « Connecte-toi sur SFA »
      URL_CONNEXION: 'https://sciencesforall.be/login',
      ORIGINES_SITE: ['https://sciencesforall.be', 'https://www.sciencesforall.be'],
      DELAI_MS: 8000
    },
    GROUPES_PROCHES: [
      ['p2-k1-0025', 'p2-k1-0054', 'p2-k2-0005', 'p2-k2-0043', 'p2-k3-0109']   // « une signature n'est pas un consentement »
    ],
    MAITRISE_FENETRE: 30,       // 30 dernières tentatives
    MAITRISE_DECROISSANCE: 0.93,
    MAITRISE_MIN: 5,            // moins de 5 tentatives : maîtrise inconnue (null)
    NOTE_FENETRE: 100,          // note prévue : 100 dernières tentatives par bloc
    NOTE_MIN_BLOC: 20,          // moins de 20 : positionnement ou valeurs par défaut, estimation large
    INTERVALLES_SRS: [1, 3, 7, 21],
    JOURS_ABANDON_CHAPITRE: 10  // chapitre pas travaillé depuis 10 j : priorité × 1,3
  };

  SFA.config = config;
  if (typeof module !== 'undefined' && module.exports) module.exports = config;
})(typeof window !== 'undefined' ? window : globalThis);
