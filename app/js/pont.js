/* SFA QCM médecine · pont avec le site SFA (connexion des élèves).
   Mode 'local' (par défaut) : rien ne change, la progression reste dans ce navigateur.
   Mode 'site' : l'appli est ouverte par sciencesforall.be, où l'élève s'est connecté. Le site donne l'élève et sa progression,
   l'appli renvoie la progression à chaque changement. Deux façons de brancher le site (voir docs/INTEGRATION-SITE-SFA.md) :
     1. même page : le site définit window.SFA_HOTE = { utilisateur, charger(), sauver(etat), deconnecter() } avant l'appli ;
     2. iframe : le site intègre l'appli dans une <iframe> et dialogue par postMessage (messages « sfa-qcm:… »).
   Script classique : window.SFA.pont. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  function cfg() { return (SFA.config && SFA.config.CONNEXION) || { MODE: 'local' }; }
  function origines() { return cfg().ORIGINES_SITE || []; }

  var pont = {
    mode: 'local',          // 'local' | 'site'
    utilisateur: null,      // { id, prenom, email } quand l'élève est connecté
    transport: null,        // 'hote' | 'iframe'
    _origine: null,
    _envoi: null,
    _dernier: null,

    actif: function () { return pont.mode === 'site' && !!pont.utilisateur; },

    /* Attend la session donnée par le site (au plus DELAI_MS). Appelle fini({ utilisateur, progression }) ou fini(null). */
    ouvrir: function (fini) {
      var c = cfg();
      pont.mode = c.MODE === 'site' ? 'site' : 'local';
      if (pont.mode !== 'site') { fini(null); return; }
      var termine = false;
      function finir(r) { if (termine) return; termine = true; fini(r); }

      // 1. même page
      var H = root.SFA_HOTE;
      if (H && H.utilisateur && H.utilisateur.id) {
        pont.transport = 'hote'; pont.utilisateur = nettoyerUtilisateur(H.utilisateur);
        var p;
        try { p = H.charger ? H.charger() : null; } catch (e) { p = null; }
        Promise.resolve(p).then(function (prog) { finir({ utilisateur: pont.utilisateur, progression: prog || null }); },
          function () { finir({ utilisateur: pont.utilisateur, progression: null }); });
        return;
      }

      // 2. iframe : on demande la session au site parent, et on n'accepte que ses origines
      var parent = root.parent;
      if (!parent || parent === root) { finir(null); return; }
      function surMessage(ev) {
        if (origines().indexOf(ev.origin) < 0) return;
        var m = ev.data;
        if (!m || typeof m !== 'object' || typeof m.type !== 'string') return;
        if (m.type === 'sfa-qcm:session') {
          if (!m.utilisateur || !m.utilisateur.id) { finir(null); return; }
          pont.transport = 'iframe'; pont._origine = ev.origin; pont.utilisateur = nettoyerUtilisateur(m.utilisateur);
          finir({ utilisateur: pont.utilisateur, progression: m.progression || null });
        } else if (m.type === 'sfa-qcm:deconnecte') {
          pont.utilisateur = null;
          if (typeof pont.surDeconnexion === 'function') pont.surDeconnexion();
        }
      }
      root.addEventListener('message', surMessage);
      origines().forEach(function (o) {
        try { parent.postMessage({ type: 'sfa-qcm:pret', version: 1 }, o); } catch (e) { /* origine différente : ignoré */ }
      });
      root.setTimeout(function () { finir(null); }, c.DELAI_MS || 8000);
    },

    /* Envoie la progression au site, au plus une fois toutes les 1,5 s (la dernière version gagne). */
    pousser: function (etat) {
      if (!pont.actif()) return;
      pont._dernier = etat;
      if (pont._envoi) return;
      pont._envoi = root.setTimeout(function () {
        pont._envoi = null;
        var e = pont._dernier; pont._dernier = null;
        if (!e || !pont.actif()) return;
        try {
          if (pont.transport === 'hote' && root.SFA_HOTE && root.SFA_HOTE.sauver) {
            Promise.resolve(root.SFA_HOTE.sauver(JSON.parse(JSON.stringify(e)))).catch(function () { pont.erreurEnvoi = true; });
          } else if (pont.transport === 'iframe' && pont._origine) {
            root.parent.postMessage({ type: 'sfa-qcm:sauver', version: 1, utilisateur: pont.utilisateur.id, progression: e }, pont._origine);
          }
        } catch (err) { pont.erreurEnvoi = true; }
      }, 1500);
    },

    /* Envoie tout de suite ce qui attend (fermeture de l'onglet). */
    vider: function () {
      if (!pont._envoi) return;
      root.clearTimeout(pont._envoi); pont._envoi = null;
      var e = pont._dernier; pont._dernier = null;
      if (!e || !pont.actif()) return;
      try {
        if (pont.transport === 'hote' && root.SFA_HOTE && root.SFA_HOTE.sauver) root.SFA_HOTE.sauver(JSON.parse(JSON.stringify(e)));
        else if (pont.transport === 'iframe' && pont._origine) root.parent.postMessage({ type: 'sfa-qcm:sauver', version: 1, utilisateur: pont.utilisateur.id, progression: e }, pont._origine);
      } catch (err) { /* rien */ }
    },

    deconnecter: function () {
      try {
        if (pont.transport === 'hote' && root.SFA_HOTE && root.SFA_HOTE.deconnecter) root.SFA_HOTE.deconnecter();
        else if (pont.transport === 'iframe' && pont._origine) root.parent.postMessage({ type: 'sfa-qcm:deconnexion', version: 1 }, pont._origine);
        else if (cfg().URL_CONNEXION) root.top.location.href = cfg().URL_CONNEXION;
      } catch (e) { /* rien */ }
    },

    /* Ouvre la page de connexion du site, dans la fenêtre principale (pas dans l'iframe). */
    allerConnexion: function () {
      var u = cfg().URL_CONNEXION;
      if (!u) return;
      try { root.top.location.href = u; } catch (e) { root.location.href = u; }
    }
  };

  function nettoyerUtilisateur(u) {
    return { id: String(u.id).slice(0, 120), prenom: u.prenom ? String(u.prenom).slice(0, 60) : '', email: u.email ? String(u.email).slice(0, 160) : '' };
  }

  root.addEventListener && root.addEventListener('pagehide', function () { pont.vider(); });
  SFA.pont = pont;
  if (typeof module !== 'undefined' && module.exports) module.exports = pont;
})(typeof window !== 'undefined' ? window : globalThis);
