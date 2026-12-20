/* SFA QCM médecine · état de l'élève dans localStorage['sfa_qcm_v1'].
   Tout accès au stockage est dans un try/catch : en navigation privée ou si le stockage est plein,
   l'application continue avec un état en mémoire et SFA.store.persistant === false.
   Script classique : window.SFA.store (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  function cleBase() { return (SFA.config && SFA.config.CLE_STOCKAGE) || 'sfa_qcm_v1'; }
  /* élève connecté : copie locale à part (un autre élève sur le même ordinateur ne la voit pas) */
  function cle() { var P = SFA.pont; return P && P.actif() ? cleBase() + '_u_' + P.utilisateur.id : cleBase(); }
  var memoire = null;

  function ls() {
    try {
      var l = root.localStorage;
      return l && typeof l.getItem === 'function' ? l : null;
    } catch (e) { return null; }
  }

  function estObjet(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

  function nouveau() {
    return {
      v: 1,
      cree: new Date().toISOString(),
      profil: { concours: 'indecis', situation: 'rheto', tempsJour: 30, objectif: 110, onboarded: false, positionnement: null },
      reglages: { chrono: true, raccourcis: true, sons: false, theme: 'clair' },
      tentatives: [],
      srs: {},
      notesJour: {},
      serie: null,
      cb: { historique: [], enCours: null },
      gratuit: { jour: '', n: 0 },
      ctaFermes: {},
      marquees: [],
      signalements: []
    };
  }

  /* Complète un état lu (ancien ou partiel) avec les valeurs par défaut ; garde les clés inconnues. */
  function normaliser(s) {
    var base = nouveau();
    if (!estObjet(s)) return base;
    var out = {};
    var k;
    for (k in s) if (Object.prototype.hasOwnProperty.call(s, k)) out[k] = s[k];
    for (k in base) if (out[k] === undefined) out[k] = base[k];
    ['profil', 'reglages', 'gratuit', 'cb'].forEach(function (n) {
      if (!estObjet(out[n])) { out[n] = base[n]; return; }
      for (var j in base[n]) if (out[n][j] === undefined) out[n][j] = base[n][j];
    });
    ['srs', 'notesJour', 'ctaFermes'].forEach(function (n) { if (!estObjet(out[n])) out[n] = {}; });
    ['tentatives', 'marquees', 'signalements'].forEach(function (n) { if (!Array.isArray(out[n])) out[n] = []; });
    if (!Array.isArray(out.cb.historique)) out.cb.historique = [];
    if (out.serie !== null && !estObjet(out.serie)) out.serie = null;
    out.v = 1;
    return out;
  }

  var store = {
    persistant: true,   // false : le navigateur refuse le stockage (bandeau « stockage impossible »)
    corrompu: false,    // true : la sauvegarde était illisible ; copie gardée sous 'sfa_qcm_v1_illisible'

    nouveau: nouveau,
    normaliser: normaliser,

    charger: function () {
      var l = ls();
      store.corrompu = false;
      store.persistant = false;
      if (l) {
        try { l.setItem('__sfa_test__', '1'); l.removeItem('__sfa_test__'); store.persistant = true; }
        catch (e) { store.persistant = false; }
      }
      var brut = null;
      if (l) { try { brut = l.getItem(cle()); } catch (e) { brut = null; } }
      if (brut === null || brut === undefined) {
        if (!memoire) memoire = nouveau();
        return memoire;
      }
      try {
        var o = JSON.parse(brut);
        if (!estObjet(o) || o.v !== 1) throw new Error('version');
        memoire = normaliser(o);
      } catch (e) {
        store.corrompu = true;
        try { l.setItem(cle() + '_illisible', brut); } catch (e2) { /* rien */ }
        memoire = nouveau();
      }
      return memoire;
    },

    sauver: function (state) {
      memoire = state;
      var connecte = !!(SFA.pont && SFA.pont.actif());
      if (connecte) SFA.pont.pousser(state);      // le compte SFA reçoit la progression
      var l = ls();
      if (!l) { store.persistant = connecte; return connecte; }
      try {
        l.setItem(cle(), JSON.stringify(state));
        store.persistant = true;
        return true;
      } catch (e) {
        store.persistant = !!(SFA.pont && SFA.pont.actif());
        return false;
      }
    },

    /* Élève connecté : choisit la progression de départ.
       Compte vide + progression anonyme sur cet appareil → on la reprend dans le compte (rien n'est perdu).
       Renvoie { etat, repris } ; ne sauve pas. */
    ouvrirCompte: function (progressionCompte) {
      var etat = null, repris = false;
      if (estObjet(progressionCompte) && progressionCompte.v === 1) etat = normaliser(progressionCompte);
      var vide = !etat || ((etat.tentatives || []).length === 0 && !(etat.cb.historique || []).length);
      if (vide) {
        var l = ls(), brut = null;
        if (l) { try { brut = l.getItem(cleBase()); } catch (e) { brut = null; } }
        if (brut) {
          try {
            var o = JSON.parse(brut);
            if (estObjet(o) && o.v === 1 && Array.isArray(o.tentatives) && o.tentatives.length) { etat = normaliser(o); repris = true; }
          } catch (e) { /* illisible : on garde le compte */ }
        }
      }
      if (!etat) {
        // pas de progression sur le compte : copie locale de cet élève sur cet appareil, s'il y en a une
        var l2 = ls(), b2 = null;
        if (l2) { try { b2 = l2.getItem(cle()); } catch (e) { b2 = null; } }
        if (b2) { try { var o2 = JSON.parse(b2); if (estObjet(o2) && o2.v === 1) etat = normaliser(o2); } catch (e) { /* rien */ } }
      }
      memoire = etat || nouveau();
      store.persistant = true;
      return { etat: memoire, repris: repris };
    },

    exporter: function (state) { return JSON.stringify(state); },

    /* Lève une Error (message en français, affichable) si le texte n'est pas une progression v1.
       Ne sauve pas : appelle ensuite SFA.store.sauver(etat). */
    importer: function (texte) {
      var o;
      try { o = typeof texte === 'string' ? JSON.parse(texte) : texte; }
      catch (e) { throw new Error('Ce fichier est illisible : ce n’est pas une progression SFA.'); }
      if (!estObjet(o) || o.v !== 1 || !Array.isArray(o.tentatives) || !estObjet(o.profil)) {
        throw new Error('Ce fichier n’est pas une progression SFA QCM médecine (version 1).');
      }
      return normaliser(o);
    },

    /* Tout effacer : vide la sauvegarde et renvoie un état neuf (non sauvé). */
    effacer: function () {
      memoire = null;
      var l = ls();
      if (l) { try { l.removeItem(cle()); } catch (e) { /* rien */ } }
      memoire = nouveau();
      return memoire;
    }
  };

  SFA.store = store;
  if (typeof module !== 'undefined' && module.exports) module.exports = store;
})(typeof window !== 'undefined' ? window : globalThis);
