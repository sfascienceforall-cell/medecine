/* SFA QCM médecine · écran Accueil (D01). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  ui.periodeMois = function (j) {
    var d = U().versDate(j), n = d.getDate();
    var m = U().MOIS[d.getMonth()];
    var p = n <= 10 ? 'début ' : n <= 20 ? 'mi-' : 'fin ';
    var an = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
    return p + m + an;
  };
  ui.texteConcours = function () {
    var dc = SFA.config.DATE_CONCOURS;
    if (!dc) return 'concours fin août';
    var d = U().versDate(dc), n = d.getDate();
    return 'concours ' + (n <= 10 ? 'début ' : n <= 20 ? 'mi-' : 'fin ') + U().MOIS[d.getMonth()] + ' ' + d.getFullYear();
  };

  /* carte « reprendre » (série ou concours blanc interrompu) */
  ui.cartesReprise = function () {
    var s = ui.app.state, h = '';
    if (s.cb && s.cb.enCours) {
      var ec = s.cb.enCours, ids = ui.idsPartie(ec), n = 0;
      ids.forEach(function (id) { var x = ec.reponses[id]; if (x && !ui.estVide(x.r)) n++; });
      var fin = ec.partie === 2 ? ec.fin2 : ec.fin1;
      var rest = fin ? Math.max(0, (new Date(fin).getTime() - Date.now()) / 1000) : null;
      var lien = (ec.partie === 2 && !ec.fin2) ? '#/concours/pause' : '#/concours/epreuve';
      h += '<div class="reprise"><div class="corps"><b>Concours blanc n° ' + ec.num + ' · partie ' + ec.partie + '</b><span>' + n + ' réponse' + (n > 1 ? 's' : '') +
        (rest !== null ? ' · ' + esc(U().duree(rest)) + ' restantes' : ' · c\'est la pause') + '</span></div><a class="btn moyen" href="' + lien + '">Reprendre</a></div>';
    }
    if (s.serie) {
      var se = s.serie, faites = Object.keys(se.reponses || {}).length;
      h += '<div class="reprise"><div class="corps"><b>' + esc(ui.titreSerie(se)) + '</b><span>' + faites + ' sur ' + se.ids.length + ' question' + (se.ids.length > 1 ? 's' : '') +
        ' · la série est gardée</span></div><a class="btn moyen" href="#/serie">Reprendre</a></div>';
    }
    return h;
  };

  function ctaBandeau(s, np) {
    var j = ui.jour(), f = s.ctaFermes || {};
    if (ui.limiteAtteinte()) {
      return '<div class="bandeau ambre"><div class="corps"><span class="t">Tu as utilisé tes ' + SFA.config.LIMITE_GRATUITE + ' questions gratuites du jour</span>' +
        '<span class="d">Elles reviennent demain à ' + SFA.config.HEURE_RESET + ' h. Avec la prépa SFA, l\'entraînement est illimité.</span></div><a class="btn ambre" href="#/offre">Passer à l\'illimité</a></div>';
    }
    var h = s.cb.historique || [], dernier = h.length ? h[h.length - 1] : null;
    var vieux = !dernier || U().ecartJours(dernier.date, j) >= 14;
    if (vieux && !s.cb.enCours && f.cbAccueil !== j && (s.tentatives || []).length >= 20) {
      return '<div class="bandeau ambre" data-cta><span class="ico-carre">' + ui.ico('calendrier', 24).replace('currentColor', '#fff') + '</span>' +
        '<div class="corps"><span class="t">' + (dernier ? 'Ton prochain concours blanc' : 'Ton premier concours blanc') + ' · quand tu veux</span>' +
        '<span class="d">80 QCM en conditions réelles, sur 160, puis l\'analyse de ce qui t\'a coûté des points.</span></div>' +
        '<a class="btn ambre" href="#/concours">Je me lance</a><button type="button" class="lien-btn" style="color:var(--ambre-texte)" data-a="fermer-cta" data-v="cbAccueil">Plus tard</button></div>';
    }
    if (f.prepaAccueil !== j) {
      return '<div class="bandeau sombre" data-cta><div class="corps"><span class="t" style="color:#f4c542;font-size:12px;letter-spacing:.08em;text-transform:uppercase">Prépa SFA ' + esc(ui.anneeConcours()) + '</span>' +
        '<span class="t">Des profs en direct, 2 concours blancs corrigés, des groupes de 20.</span></div>' +
        '<a class="btn or" href="#/offre">Découvrir la prépa</a><button type="button" class="lien-btn" style="color:#b9c6d8" data-a="fermer-cta" data-v="prepaAccueil">Plus tard</button></div>';
    }
    return '';
  }

  function deltaSemaine(s, note) {
    var l = U().lundi(ui.jour()), nj = s.notesJour || {}, ref = null;
    Object.keys(nj).forEach(function (j) { if (j < l && (ref === null || j > ref)) ref = j; });
    if (ref === null) return null;
    return note - nj[ref];
  }

  function rendu() {
    var s = ui.app.state, b = ui.app.banque, T = s.tentatives || [];
    var j = ui.jour();
    var np = ui.notePrevue() || { note: 0, reponsesManquantes: 20, n: 0 };
    var prenom = ui.prenom();
    var nDues = ui.nbDues();
    var taille = ui.serieJourTaille();
    var jourFait = T.some(function (t) { return t.m === 'jour' && t.d === j; });
    var affilee = SFA.engine.joursAffilee ? SFA.engine.joursAffilee(s, j) : ui.joursAffilee();

    var h = '<div class="contenu">' + ui.enteteMobile(prenom ? 'Salut ' + prenom : 'Salut') +
      '<div class="entete-page"><div><span class="etiquette">' + esc(ui.majuscule(U().dateLongue(j))) + ' · ' + esc(ui.texteConcours()) + '</span>' +
      '<h1 class="titre seul-bureau">' + esc(prenom ? 'Salut ' + prenom + ', on continue ?' : 'Salut, on continue ?') + '</h1></div>' +
      '<div class="rangee"><a class="btn sec" href="#/entrainement">Choisir un chapitre</a>' +
      '<button type="button" class="btn" data-a="serie-jour">' + (jourFait ? 'Refaire une série du jour' : 'Lancer la série du jour') + '</button></div></div>';

    h += ui.cartesReprise();

    // note prévue, objectif, aujourd'hui
    h += '<div class="grille">';
    if (np.reponsesManquantes > 0) {
      h += '<div class="carte-sombre"><span class="s">Ta note prévue au concours</span><span style="font-size:30px;font-weight:900">encore ' + np.reponsesManquantes + ' réponse' + (np.reponsesManquantes > 1 ? 's' : '') + '</span>' +
        '<span class="p">pour une première estimation sur 160, avec la cotation du concours (−1/3 par erreur).</span>' +
        '<a class="lien-fort" href="#/positionnement" style="color:#f4c542">Ou fais le test de positionnement (20 QCM)</a></div>';
    } else {
      var d = deltaSemaine(s, np.note);
      h += '<div class="carte-sombre"><span class="s">Ta note prévue au concours</span><span class="gros-chiffre">' + np.note + '<small> / 160</small></span>' +
        '<div class="objectif-barre" aria-hidden="true"><i style="flex:' + np.note + ';background:#f4c542"></i><i style="flex:' + (160 - np.note) + ';background:rgba(255,255,255,.15)"></i></div>' +
        '<span class="p">' + (d !== null && d !== 0 ? esc(ui.nb(d, 0, { signe: true })) + ' depuis lundi · ' : '') + 'calculée sur ' + np.n + ' réponse' + (np.n > 1 ? 's' : '') + ', cotation du concours' +
        (np.large ? ' · estimation encore large' : '') + '</span></div>';
    }
    var est = null;
    try { est = SFA.engine.estimationObjectif(s, b, j); } catch (e) { est = null; }
    var obj = s.profil.objectif || 110;
    var txtObj;
    if (np.reponsesManquantes > 0) txtObj = 'Ta note prévue apparaît après tes premières réponses. Ensuite, on calcule quand tu atteins ton objectif.';
    else if (est && est.manque === 0) txtObj = 'Objectif atteint : garde le rythme, ou relève ton objectif.';
    else if (est) {
      txtObj = 'Il te manque ' + est.manque + ' point' + (est.manque > 1 ? 's' : '') + '.';
      if (est.parSemaine === null) txtObj += ' Ton rythme s\'affiche après une semaine d\'entraînement.';
      else if (est.parSemaine > 0 && est.date) {
        txtObj += ' Au rythme actuel (' + ui.nb(est.parSemaine, 0, { signe: true }) + ' par semaine), tu y es vers ' + ui.periodeMois(est.date) + '.';
        if (!est.avantConcours) txtObj += ' C\'est après le concours : accélère un peu.';
      } else txtObj += ' Pour l\'instant ta note ne monte pas : la série du jour cible tes points faibles.';
    } else txtObj = '';
    h += '<div class="carte"><span class="etiquette">Ton objectif</span><span style="font-size:30px;font-weight:900">' + obj + ' / 160</span>' +
      '<span class="texte" style="font-size:13px">' + esc(txtObj) + '</span><a class="lien-fort" href="#/parametres">Changer mon objectif</a></div>';
    h += '<div class="carte"><span class="etiquette">Aujourd\'hui</span><div class="pile" style="gap:8px;font-size:14px;font-weight:700">' +
      '<div class="ligne-val" style="font-size:14px"><span style="color:inherit">Série du jour · ' + taille + ' QCM</span><span class="' + (jourFait ? 'vert' : 'ambre') + '">' + (jourFait ? 'faite' : 'à faire') + '</span></div>' +
      '<div class="ligne-val" style="font-size:14px"><span style="color:inherit">Erreurs à revoir</span><span class="rouge">' + nDues + '</span></div>' +
      '<div class="ligne-val" style="font-size:14px"><span style="color:inherit">Jours d\'affilée</span><span class="vert">' + affilee + '</span></div></div>' +
      (nDues ? '<button type="button" class="btn doux plein" style="margin-top:auto" data-a="erreurs">Revoir mes ' + nDues + ' erreur' + (nDues > 1 ? 's' : '') + '</button>'
        : '<a class="btn doux plein" style="margin-top:auto" href="#/erreurs">Aucune erreur à revoir</a>') + '</div></div>';

    h += ctaBandeau(s, np);

    // maîtrise par matière + priorités
    h += '<div class="grille g340"><div class="carte"><div class="h-sec"><span class="h">Ta maîtrise par matière</span><a class="lien-fort" style="font-size:13px" href="#/progression">Tout voir</a></div>';
    ui.matieres().forEach(function (m) {
      var mt = null;
      try { mt = SFA.scoring.maitrise(T, b, { matiere: m.id }); } catch (e) { mt = null; }
      var det = m.id === 'partie2' ? (m.n_concours || 40) + ' QCM' : (m.chapitres || []).length + ' chapitres';
      h += '<a class="ligne-barre" href="#/entrainement/' + esc(m.id) + '"><span class="nom" style="color:' + ui.encre(m.id) + '">' + esc(m.id === 'maths' ? 'Maths' : m.nom) + '</span>' +
        '<span class="barre h10" aria-hidden="true"><i style="width:' + Math.round((mt || 0) * 100) + '%;background:' + m.couleur + '"></i></span>' +
        '<span class="pct">' + (mt === null ? '–' : ui.pct(mt)) + '</span><span class="det">' + esc(mt === null ? 'à découvrir' : det) + '</span></a>';
    });
    h += '</div><div class="carte"><span class="h">À retravailler en priorité</span>';
    var prio = [];
    try { prio = SFA.engine.prioriteChapitres(s, b, j) || []; } catch (e) { prio = []; }
    var top = [], vus = {};
    prio.forEach(function (p) { if (top.length < 3 && !vus[p.matiere]) { top.push(p); vus[p.matiere] = 1; } });
    prio.forEach(function (p) { if (top.length < 3 && top.indexOf(p) < 0) top.push(p); });
    if (!top.length) h += '<p class="texte">Les priorités apparaissent dès que la banque contient des questions.</p>';
    top.forEach(function (p) {
      var m = ui.mat(p.matiere);
      var err = 0, types = {};
      T.forEach(function (t) {
        var q = ui.q(t.q);
        if (q && q.chapitre === p.chapitre && !t.ok) { err++; types[q.type] = (types[q.type] || 0) + 1; }
      });
      var ty = Object.keys(types).sort(function (a, x) { return types[x] - types[a]; })[0];
      var det = (p.maitrise === null ? 'pas encore assez de réponses' : ui.pct(p.maitrise)) + (err ? ' · ' + err + ' erreur' + (err > 1 ? 's' : '') : '') + (ty ? ' · type ' + ui.type(ty).toLowerCase() : '');
      h += '<div class="rangee" style="flex-wrap:nowrap;border:1px solid var(--bord2);border-radius:14px;padding:12px 14px;gap:12px">' +
        '<a class="pile" style="gap:2px;flex:1;color:var(--encre)" href="#/chapitre/' + esc(p.chapitre) + '"><span class="tag-mat" style="color:' + ui.encre(m.id) + '">' + esc(m.nom) + '</span>' +
        '<span style="font-size:15px;font-weight:800">' + esc(p.titre) + '</span><span class="petit">' + esc(det) + '</span></a>' +
        '<button type="button" class="btn petit" data-a="chapitre" data-v="' + esc(p.chapitre) + '">S\'entraîner</button></div>';
    });
    h += '</div></div>';

    // semaine + dernier concours blanc
    var sem = [];
    try { sem = SFA.engine.semaine(s, j) || []; } catch (e) { sem = []; }
    var tot = 0, ok = 0, max = 1;
    sem.forEach(function (x) { tot += x.n; ok += x.J; if (x.n > max) max = x.n; });
    var L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    h += '<div class="grille g340"><div class="carte"><span class="h">Ta semaine</span><div class="semaine" role="img" aria-label="' + esc(sem.map(function (x) { return U().dateLongue(x.jour) + ' : ' + x.n + ' questions'; }).join(', ')) + '">';
    sem.forEach(function (x, i) {
      h += '<div class="j"><em>' + (x.n || '') + '</em><i class="' + (x.n ? '' : 'zero') + '" style="height:' + Math.max(4, Math.round(x.n / max * 86)) + 'px"></i><span>' + L[i] + '</span></div>';
    });
    h += '</div><span class="texte" style="font-size:13px">' + (tot ? tot + ' question' + (tot > 1 ? 's' : '') + ' cette semaine, ' + ui.pct(ok / tot) + ' de réussite.' : 'Pas encore de question cette semaine : la série du jour t\'attend.') + '</span></div>';
    var hist = s.cb.historique || [];
    if (hist.length) {
      var der = hist[hist.length - 1];
      var cout = der.couts && der.couts[0];
      var chC = cout ? ui.chap(cout.chapitre) : null;
      h += '<a class="carte" href="#/concours/resultats/' + der.num + '"><span class="h">Ton dernier concours blanc</span>' +
        '<div class="rangee" style="align-items:baseline"><span style="font-size:34px;font-weight:900">' + esc(ui.nb(der.note, 1)) + '</span><span style="font-size:16px;color:var(--gris)">/ ' + (der.seule ? 80 : 160) + '</span></div>' +
        '<span class="texte" style="font-size:13px">Concours blanc n° ' + der.num + ' · ' + esc(U().dateLongue(der.date, false)) + '.' + (chC ? ' Ce qui t\'a coûté le plus : ' + esc(chC.titre.toLowerCase()) + '.' : '') + '</span>' +
        '<span class="lien-fort" style="margin-top:auto">Voir l\'analyse complète</span></a>';
    } else {
      h += '<div class="carte"><span class="h">Ton dernier concours blanc</span><span class="texte">Pas encore de concours blanc. 80 QCM en conditions réelles, quand tu veux : ta note sur 160 et ce qui t\'a coûté le plus.</span>' +
        '<a class="btn sec" style="margin-top:auto;align-self:flex-start" href="#/concours">Voir le concours blanc</a></div>';
    }
    h += '</div></div>';

    ui.monter(h, {
      'serie-jour': function () { ui.lancerSerieDuJour(); },
      'erreurs': function () { ui.lancerErreurs(); },
      'chapitre': function (el) { ui.lancerChapitre(el.getAttribute('data-v'), 10); }
    }, { actif: 'accueil', titre: 'Accueil' });
  }

  ui.ecrans.accueil = rendu;
})(typeof window !== 'undefined' ? window : globalThis);
