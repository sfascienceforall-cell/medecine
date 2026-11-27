/* SFA QCM médecine · interface : logique des séances (lancer une série, enregistrer une réponse,
   terminer, concours blanc). Ne touche à l'état qu'à travers le contrat du cœur (SFA.store, scoring,
   srs, engine, limites) ; les petits calculs propres à l'affichage sont ici. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui = SFA.ui || {};

  function U() { return SFA.util; }
  function C() { return SFA.config || {}; }
  function st() { return ui.app.state; }
  function B() { return ui.app.banque; }

  ui.HESITE = 1;
  ui.SUR = 0;
  ui.MODES_COMPTES = { jour: 1, libre: 1, chrono: 1, erreurs: 1 };

  ui.estVide = function (r) { return r === -1 || r === null || r === undefined; };

  /* --------------------------------------------------------------- limite gratuite */
  ui.peutCommencer = function () {
    try {
      if (C().ILLIMITE) return true;
      if (SFA.limites && SFA.limites.peutCommencer) {
        var r = SFA.limites.peutCommencer(st(), new Date());
        return (r && typeof r === 'object') ? !!r.ok : !!r;
      }
    } catch (e) { /* on laisse commencer */ }
    return true;
  };
  ui.restantGratuit = function () {
    try {
      if (C().ILLIMITE) return Infinity;
      if (SFA.limites && SFA.limites.restant) return SFA.limites.restant(st(), new Date());
      var g = st().gratuit || {}, j = U().jourDecale(new Date(), C().HEURE_RESET);
      var n = g.jour === j ? g.n : 0;
      return Math.max(0, (C().LIMITE_GRATUITE || 20) - n);
    } catch (e) { return Infinity; }
  };
  ui.limiteAtteinte = function () { return ui.restantGratuit() <= 0; };
  function compterGratuit(n) {
    try { if (SFA.limites && SFA.limites.compter) SFA.limites.compter(st(), n, new Date()); } catch (e) { /* rien */ }
  }

  /* --------------------------------------------------------------- erreurs dues */
  ui.dues = function () {
    try { return SFA.srs.dues(st(), ui.jour()).filter(function (id) { return !!ui.q(id); }); } catch (e) { return []; }
  };
  ui.nbDues = function () { return st() ? ui.dues().length : 0; };

  /* --------------------------------------------------------------- note prévue */
  ui.notePrevue = function () {
    try { return SFA.scoring.notePrevue(st(), B()); } catch (e) { return null; }
  };

  ui.serieJourTaille = function () {
    var c = C(), t = st().profil && st().profil.tempsJour;
    return (c.SERIE_JOUR && c.SERIE_JOUR[t]) || c.SERIE_JOUR_DEFAUT || 10;
  };

  /* --------------------------------------------------------------- lancer */
  /* mode : jour | libre | chrono | erreurs | positionnement ; ids : liste ; filtres : objet libre (titre…) */
  ui.lancer = function (mode, ids, filtres) {
    var s = st();
    ids = (ids || []).filter(function (id) { return !!ui.q(id); });
    if (!ids.length) { ui.toast('Aucune question disponible pour cette série.'); return false; }
    if (ui.MODES_COMPTES[mode] && !ui.peutCommencer()) { SFA.router.aller('/offre'); return false; }
    var np = ui.notePrevue();
    var serie = {
      mode: mode, ids: ids, i: 0, reponses: {}, debut: new Date().toISOString(),
      filtres: filtres || {}, noteAvant: np ? np.note : null, marquees: []
    };
    if (mode === 'chrono') {
      var tps = 0;
      ids.forEach(function (id) { var q = ui.q(id); tps += (q && q.temps_cible) || 90; });
      serie.finChrono = new Date(Date.now() + tps * 1000).toISOString();
      serie.dureeChrono = tps;
    }
    s.serie = serie;
    ui.sauver();
    ui.etatSerie = null;
    SFA.router.aller('/serie');
    return true;
  };

  ui.lancerSerieDuJour = function () {
    if (!ui.peutCommencer()) { SFA.router.aller('/offre'); return; }
    var ids = [];
    try { ids = SFA.engine.serieDuJour(st(), B(), ui.serieJourTaille(), ui.jour()) || []; } catch (e) { ids = []; }
    if (!ids.length) { ui.toast('Pas de question disponible pour la série du jour.'); return; }
    ui.lancer('jour', ids, { titre: 'Série du jour' });
  };

  ui.lancerErreurs = function (ids, titre) {
    ids = ids || ui.dues();
    if (!ids.length) { SFA.router.aller('/erreurs'); return; }
    ui.lancer('erreurs', ids, { titre: titre || 'Mes erreurs' });
  };

  /* série libre sur un chapitre (raccourci « S'entraîner ») */
  ui.lancerChapitre = function (chapId, n) {
    var ch = ui.chap(chapId);
    if (!ch) return;
    var r = { ids: [] };
    try {
      r = SFA.engine.serieLibre(st(), B(), { matiere: ch.matiere, chapitres: [chapId], types: [], niveau: 'melange', jamaisVues: true }, n || 10) || r;
    } catch (e) { r = { ids: [] }; }
    if (!r.ids || !r.ids.length) {
      ui.toast('Tu as vu toutes les questions de ce chapitre ces 14 derniers jours.');
      SFA.router.aller('/chapitre/' + encodeURIComponent(chapId));
      return;
    }
    ui.lancer('libre', r.ids, { titre: 'Série libre · ' + ui.mat(ch.matiere).nom + ' ' + ch.id, matiere: ch.matiere, chapitres: [chapId] });
  };

  /* --------------------------------------------------------------- enregistrer */
  ui.enregistrer = function (qid, r, c, t, mode) {
    var s = st(), q = ui.q(qid);
    if (!q) return null;
    if (r === null || r === undefined) r = -1;
    var tent = null;
    if (SFA.engine && SFA.engine.enregistrer) {
      tent = SFA.engine.enregistrer(s, ui.app.banque, { q: qid, r: r, c: c === ui.HESITE ? 1 : 0, t: t, m: mode }, new Date());
    } else {
      tent = {
        q: qid, v: q.version || 1, r: r, ok: r === q.bonne, c: c === ui.HESITE ? 1 : 0, t: Math.max(0, Math.round(t || 0)),
        d: ui.jour(), h: new Date().toISOString(), m: mode
      };
      s.tentatives.push(tent);
      try { SFA.srs.apresReponse(s, qid, tent.ok, tent.c, tent.d); } catch (e) { /* srs indisponible */ }
    }
    if (ui.MODES_COMPTES[mode]) compterGratuit(1);
    return tent;
  };

  /* correction immédiate après chaque question ? */
  ui.correctionImmediate = function (mode) { return mode === 'jour' || mode === 'libre' || mode === 'erreurs'; };

  ui.titreSerie = function (serie) {
    if (!serie) return '';
    var f = serie.filtres || {};
    if (serie.mode === 'positionnement') return 'Test de positionnement';
    if (f.titre) return f.titre;
    var L = { jour: 'Série du jour', libre: 'Série libre', chrono: 'Chrono', erreurs: 'Mes erreurs' };
    return L[serie.mode] || 'Série';
  };

  /* --------------------------------------------------------------- terminer */
  ui.terminerSerie = function () {
    var s = st(), serie = s.serie;
    if (!serie) return;
    var fin = new Date().toISOString();
    // en chrono et au positionnement, les réponses sont enregistrées à la fin
    if (!ui.correctionImmediate(serie.mode)) {
      serie.ids.forEach(function (id) {
        var x = serie.reponses[id] || { r: -1, c: 0, t: 0 };
        if (!x.enregistre) { ui.enregistrer(id, x.r, x.c, x.t, serie.mode); x.enregistre = true; serie.reponses[id] = x; }
      });
    }
    var res = SFA.scoring.corriger(B(), serie.ids, serie.reponses);
    if (serie.mode === 'positionnement') {
      s.profil.positionnement = {
        date: ui.jour(), J: res.J, F: res.F, V: res.V,
        note: SFA.scoring.notePositionnement ? SFA.scoring.notePositionnement(res.J, res.F, serie.ids.length) : Math.round(Math.max(0, (res.J - res.F / 3) / serie.ids.length * 160))
      };
      s.profil.onboarded = true;
    }
    var np = ui.notePrevue();
    if (np && !np.reponsesManquantes) s.notesJour[ui.jour()] = np.note;
    var tps = 0;
    serie.ids.forEach(function (id) { tps += (serie.reponses[id] && serie.reponses[id].t) || 0; });
    s.derniere = {
      mode: serie.mode, ids: serie.ids, reponses: serie.reponses, debut: serie.debut, fin: fin,
      filtres: serie.filtres, titre: ui.titreSerie(serie),
      noteAvant: serie.noteAvant, noteApres: np ? np.note : null, temps: tps,
      J: res.J, F: res.F, V: res.V
    };
    s.serie = null;
    ui.sauver();
    ui.etatSerie = null;
    SFA.router.aller(serie.mode === 'positionnement' ? '/positionnement' : '/fin', true);
  };

  /* --------------------------------------------------------------- statistiques locales */
  ui.tentativesDe = function (qid) {
    return (st().tentatives || []).filter(function (t) { return t.q === qid; });
  };
  ui.dejaVue = function (qid) {
    var T = st().tentatives || [];
    for (var i = T.length - 1; i >= 0; i--) if (T[i].q === qid) return true;
    return false;
  };

  /* jours d'affilée (aujourd'hui compris s'il y a une réponse, sinon à partir d'hier) */
  ui.joursAffilee = function () {
    var jours = {};
    (st().tentatives || []).forEach(function (t) { jours[t.d] = 1; });
    var j = ui.jour(), n = 0;
    if (!jours[j]) j = U().ajouterJours(j, -1);
    while (jours[j]) { n++; j = U().ajouterJours(j, -1); }
    return n;
  };

  /* temps conseillé total (s) */
  ui.tempsCible = function (ids) {
    var t = 0;
    ids.forEach(function (id) { var q = ui.q(id); t += (q && q.temps_cible) || 90; });
    return t;
  };

  /* --------------------------------------------------------------- concours blanc */
  ui.dureePartie = function (p) {
    var c = C();
    return 60 * (p === 2 ? (c.DUREE_PARTIE2_MIN || 120) : (c.DUREE_PARTIE1_MIN || 120));
  };
  ui.dureePause = function () { return 60 * (C().DUREE_PAUSE_MIN || 30); };
  ui.prochainNumCB = function () {
    var h = (st().cb && st().cb.historique) || [];
    var n = 0;
    h.forEach(function (x) { if (x.num > n) n = x.num; });
    return n + 1;
  };

  /* seule : 0 (les deux parties), 1 ou 2 */
  ui.commencerCB = function (seule) {
    var s = st();
    var num = ui.prochainNumCB();
    var suj = null;
    try { suj = SFA.engine.sujet(B(), num); } catch (e) { suj = null; }
    if (!suj || !(suj.partie1 || []).length && !(suj.partie2 || []).length) {
      ui.toast('Pas de sujet de concours blanc disponible pour l\'instant.');
      return false;
    }
    var p1 = seule === 2 ? [] : (suj.partie1 || []).filter(function (id) { return !!ui.q(id); });
    var p2 = seule === 1 ? [] : (suj.partie2 || []).filter(function (id) { return !!ui.q(id); });
    var partie = p1.length ? 1 : 2;
    s.cb.enCours = {
      num: num, partie: partie, ids1: p1, ids2: p2, reponses: {}, marquees: [], seule: seule || 0,
      debut: new Date().toISOString(),
      fin1: partie === 1 ? new Date(Date.now() + ui.dureePartie(1) * 1000).toISOString() : null,
      fin2: partie === 2 ? new Date(Date.now() + ui.dureePartie(2) * 1000).toISOString() : null,
      rendu1: partie === 2
    };
    ui.sauver();
    SFA.router.aller('/concours/epreuve');
    return true;
  };

  ui.idsPartie = function (ec) { return ec.partie === 2 ? ec.ids2 : ec.ids1; };

  ui.rendrePartie = function () {
    var s = st(), ec = s.cb.enCours;
    if (!ec) return;
    if (ec.partie === 1 && !ec.rendu1) {
      ec.rendu1 = true;
      ec.rendu1Le = new Date().toISOString();
      if (ec.ids2 && ec.ids2.length) {
        ec.partie = 2;
        ec.finPause = new Date(Date.now() + ui.dureePause() * 1000).toISOString();
        ec.fin2 = null;
        ui.sauver();
        SFA.router.aller('/concours/pause', true);
        return;
      }
    }
    ui.terminerCB();
  };

  ui.commencerPartie2 = function () {
    var ec = st().cb.enCours;
    if (!ec) return;
    ec.partie = 2;
    ec.rendu1 = true;
    ec.fin2 = new Date(Date.now() + ui.dureePartie(2) * 1000).toISOString();
    ui.sauver();
    SFA.router.aller('/concours/epreuve', true);
  };

  ui.terminerCB = function () {
    var s = st(), ec = s.cb.enCours;
    if (!ec) return;
    var ids = (ec.ids1 || []).concat(ec.ids2 || []);
    var res = SFA.scoring.corriger(B(), ids, ec.reponses);
    var jour = ui.jour();
    ids.forEach(function (id) {
      var x = ec.reponses[id];
      var r = x === undefined || x === null ? -1 : (typeof x === 'object' ? x.r : x);
      ui.enregistrer(id, r, x && x.c, x && x.t, 'cb');
    });
    var detail = {};
    ids.forEach(function (id) {
      var x = ec.reponses[id];
      detail[id] = x === undefined || x === null ? { r: -1, c: 0 } : (typeof x === 'object' ? { r: x.r, c: x.c || 0 } : { r: x, c: 0 });
    });
    var entree = {
      num: ec.num, date: jour, J: res.J, F: res.F, V: res.V, note: Math.round(res.note * 10) / 10,
      parBloc: res.parBloc, seule: ec.seule || 0, ids1: ec.ids1, ids2: ec.ids2, reponses: detail, couts: res.couts
    };
    s.cb.historique.push(entree);
    s.cb.enCours = null;
    var np = ui.notePrevue();
    if (np && !np.reponsesManquantes) s.notesJour[jour] = np.note;
    ui.sauver();
    SFA.router.aller('/concours/resultats/' + ec.num, true);
  };

  ui.cbHistorique = function (num) {
    var h = (st().cb && st().cb.historique) || [];
    for (var i = 0; i < h.length; i++) if (String(h[i].num) === String(num)) return h[i];
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
