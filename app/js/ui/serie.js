/* SFA QCM médecine · écran Série (D06, D07, D08) et correction (D09).
   Libre, du jour, erreurs : correction après chaque question. Chrono et positionnement : à la fin. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  var doc = root.document;
  function U() { return SFA.util; }

  function serie() { return ui.app.state.serie; }

  function etat() {
    var se = serie();
    var e = ui.etatSerie;
    if (!e || e.cle !== se.debut) {
      e = ui.etatSerie = { cle: se.debut, tp: false, brouillon: '', surligne: true, casHtml: null, ctaProf: null };
      preparer(e);
    }
    return e;
  }

  /* positionne l'état d'affichage sur la question courante */
  function preparer(e) {
    var se = serie(), id = se.ids[se.i], x = se.reponses[id];
    e.debutQ = Date.now();
    e.casHtml = null;
    if (ui.correctionImmediate(se.mode)) {
      e.phase = x ? 'correction' : 'question';
      e.choix = x && !ui.estVide(x.r) ? x.r : null;
      e.c = x ? x.c : ui.SUR;
    } else {
      e.phase = 'question';
      e.choix = x && !ui.estVide(x.r) ? x.r : null;
      e.c = x ? x.c : ui.SUR;
    }
  }

  function pointsActuels() {
    var se = serie(), p = 0;
    se.ids.forEach(function (id) {
      var x = se.reponses[id], q = ui.q(id);
      if (!x || !q || ui.estVide(x.r)) return;
      p += x.r === q.bonne ? 1 : -1 / 3;
    });
    return p;
  }

  function etatCase(id, k) {
    var se = serie(), x = se.reponses[id], q = ui.q(id);
    if (k === se.i) return 'c';
    var marq = (se.marquees || []).indexOf(id) >= 0;
    if (!ui.correctionImmediate(se.mode)) {
      if (marq) return 'm';
      return x && !ui.estVide(x.r) ? 'r' : '';
    }
    if (!x) return '';
    if (ui.estVide(x.r)) return 'v';
    return q && x.r === q.bonne ? 'j' : 'f';
  }

  function grilleHtml(navigable) {
    var se = serie(), h = '<div class="grille-nav">';
    se.ids.forEach(function (id, k) {
      var cl = etatCase(id, k);
      var lab = 'Question ' + (k + 1) + ({ c: ', en cours', j: ', juste', f: ', fausse', v: ', sans réponse', r: ', répondue', m: ', marquée' }[cl] || ', à faire');
      if (navigable) h += '<button type="button" class="n ' + cl + '" data-a="aller-q" data-v="' + k + '" aria-label="' + lab + '"' + (cl === 'c' ? ' aria-current="step"' : '') + '>' + (k + 1) + '</button>';
      else h += '<span class="n ' + cl + '" aria-label="' + lab + '" role="img">' + (k + 1) + '</span>';
    });
    return h + '</div>';
  }

  function progresMini() {
    var se = serie();
    return '<div class="progres-mini seul-mobile" aria-hidden="true">' + se.ids.map(function (id, k) { return '<i class="' + etatCase(id, k) + '"></i>'; }).join('') + '</div>';
  }

  function entete(sousTitre) {
    var se = serie(), s = ui.app.state;
    var chrono = '';
    if (se.mode === 'chrono') {
      var rest = Math.max(0, (new Date(se.finChrono).getTime() - Date.now()) / 1000);
      var part = se.dureeChrono ? Math.min(100, Math.round((1 - rest / se.dureeChrono) * 100)) : 0;
      chrono = '<div class="chrono-rest" aria-live="off"><b id="chrono-txt">' + esc(U().chrono(rest)) + ' restantes</b><span class="barre h6" aria-hidden="true"><i id="chrono-barre" style="width:' + part + '%;background:var(--ambre)"></i></span></div>';
    } else if (se.mode === 'positionnement') {
      chrono = '<div class="chrono"><span class="petit">Temps conseillé : 25 min</span></div>';
    } else if (s.reglages.chrono) {
      var ecoule = (Date.now() - new Date(se.debut).getTime()) / 1000;
      chrono = '<div class="chrono" aria-label="Temps écoulé">' + ui.ico('horloge', 18, 2.2).replace('currentColor', 'var(--bleu)') + '<span id="chrono-txt">' + esc(U().chrono(ecoule)) + '</span></div>';
    }
    var pts = '';
    if (ui.correctionImmediate(se.mode) && Object.keys(se.reponses).length) {
      var p = pointsActuels();
      pts = '<span class="points-direct' + (p < 0 ? ' neg' : '') + '">' + esc(ui.points(p)) + ' pour l\'instant</span>';
    }
    return '<header class="barre-serie"><a class="quitter" href="#/" data-a="quitter">' + ui.ico('croix', 16, 2.4) + 'Quitter</a>' +
      '<div class="info"><b>' + esc(ui.titreSerie(se)) + '</b><span>' + esc(sousTitre) + '</span></div>' + chrono + pts + progresMini() + '</header>';
  }

  function sousTitre() {
    var se = serie();
    if (se.mode === 'chrono') return 'Pas de correction avant la fin, comme au concours';
    if (se.mode === 'positionnement') return '20 questions · correction et résultat à la fin';
    return 'Correction après chaque question · tu peux quitter, la série est gardée';
  }

  /* ------------------------------------------------------------------ question */
  function vueQuestion(garder) {
    var se = serie(), e = etat(), s = ui.app.state;
    var id = se.ids[se.i], q = ui.q(id);
    if (!q) { passerSuivante(); return; }
    var immediate = ui.correctionImmediate(se.mode);
    var n = se.ids.length;
    var marq = (se.marquees || []).indexOf(id) >= 0;
    var rac = !!s.reglages.raccourcis;
    doc.body.classList.toggle('raccourcis', rac);

    var tete = '<div class="pastilles"><span class="fort" style="font-size:14px">Question ' + (se.i + 1) + ' sur ' + n + '</span></div>' + ui.pastillesQ(q);
    var corpsQ = ui.propositionsHtml(q, e.choix, rac) + ui.certitudeHtml(e.c);
    var actions;
    if (immediate) {
      actions = '<div class="actions-q"><button type="button" class="btn grand sans-gap" data-a="valider">Valider' + (rac ? '<span class="seul-bureau">\u00a0· Entrée</span>' : '') + '</button>' +
        '<button type="button" class="btn sec grand sans-gap" data-a="vide">Je ne réponds pas<span class="seul-bureau">&nbsp;· 0 point</span></button>' +
        '<span class="regle">Bonne réponse +1 · erreur −1/3 · sans réponse 0</span></div>';
    } else {
      var dern = se.i === n - 1;
      actions = '<div class="actions-q">' + (se.i > 0 ? '<button type="button" class="btn sec" data-a="prec">Question précédente</button>' : '') +
        '<button type="button" class="btn sec" data-a="laisser">Laisser sans réponse</button>' +
        (dern ? '<button type="button" class="btn grand" style="margin-left:auto" data-a="terminer">Terminer ' + (se.mode === 'positionnement' ? 'le test' : 'la série') + '</button>'
          : '<button type="button" class="btn grand" style="margin-left:auto" data-a="suiv">Question suivante</button>') + '</div>' +
        '<span class="petit">Bonne réponse +1 · erreur −1/3 · sans réponse 0 · ' + (rac ? 'touches A, B, C, D, 0, M, flèches' : 'tes réponses sont gardées à chaque clic') + '</span>';
    }

    var repondues = 0;
    se.ids.forEach(function (x) { if (se.reponses[x] && !ui.estVide(se.reponses[x].r)) repondues++; });
    var aside = '<aside aria-label="Ta série et tes outils"><div class="carte r16"><span class="fort" style="font-size:14px">' + (immediate ? 'Ta série' : 'Tes ' + n + ' questions') + '</span>' +
      grilleHtml(!immediate) +
      (immediate ? '<div class="legende"><span class="vert">juste</span><span class="rouge">faux</span><span>sans réponse</span><span style="color:var(--bleu)">en cours</span></div>'
        : '<div class="pile g4" style="font-size:12px;font-weight:800;color:var(--texte2)"><span>' + repondues + ' répondue' + (repondues > 1 ? 's' : '') + ' · ' + (se.marquees || []).length + ' marquée' + ((se.marquees || []).length > 1 ? 's' : '') + ' à revoir · ' + (n - repondues) + ' à faire</span>' +
          '<span class="gris">Tu vois tes réponses, mais pas encore si elles sont justes.</span></div>' +
          '<button type="button" class="btn contour moyen" data-a="terminer">Terminer ' + (se.mode === 'positionnement' ? 'le test' : 'la série') + '</button>') +
      '</div>' + ui.outilsHtml(e, q) +
      '<div class="rangee" style="flex-wrap:nowrap;gap:8px"><button type="button" class="btn sec moyen" style="flex:1' + (marq ? ';background:var(--ambre-clair);color:var(--ambre-texte2);border-color:var(--ambre-bord)' : '') + '" data-a="marquer" aria-pressed="' + marq + '">' +
      (marq ? 'Marquée à revoir' : 'Marquer à revoir') + '</button><a class="btn sec moyen" style="flex:1" href="#/signaler/' + esc(id) + '">Signaler</a></div></aside>';

    var h = entete(q.matiere === 'partie2' && immediate ? 'Question ' + (se.i + 1) + ' sur ' + n + ' · temps conseillé : ' + U().duree(q.temps_cible || 90) : sousTitre());
    if (q.texte_long) {
      h += '<div class="zone-serie">' + ui.casHtml(q, e) +
        '<section style="flex:1 1 460px" aria-label="Question">' + tete + ui.enonceHtml(q) + corpsQ + actions + '</section>' + aside + '</div>';
    } else {
      h += '<div class="zone-serie"><section aria-label="Question">' + tete + ui.enonceHtml(q) + corpsQ + actions + '</section>' + aside + '</div>';
    }

    ui.monter(h, actionsQuestion(), {
      plein: true, titre: 'Question ' + (se.i + 1) + ' sur ' + n, garderFocus: !!garder,
      change: { brouillon: function (el) { e.brouillon = el.value; } },
      touches: touchesQuestion
    });
    demarrerChrono();
  }

  function enregistrerReponseChrono() {
    var se = serie(), e = etat(), id = se.ids[se.i];
    var x = se.reponses[id] || { r: -1, c: ui.SUR, t: 0 };
    x.r = e.choix === null ? -1 : e.choix;
    x.c = e.c;
    x.t = (x.t || 0) + (Date.now() - e.debutQ) / 1000;
    e.debutQ = Date.now();
    se.reponses[id] = x;
    ui.sauver();
  }

  function allerA(k) {
    var se = serie(), e = etat();
    if (!ui.correctionImmediate(se.mode)) enregistrerReponseChrono();
    se.i = Math.max(0, Math.min(se.ids.length - 1, k));
    ui.sauver();
    preparer(e);
    vueQuestion();
  }

  function actionsQuestion() {
    var se = serie(), e = etat();
    var immediate = ui.correctionImmediate(se.mode);
    return {
      choisir: function (el) {
        var k = +el.getAttribute('data-v');
        e.choix = (!immediate && e.choix === k) ? null : k;
        if (!immediate) enregistrerReponseChrono();
        vueQuestion(true);
      },
      sur: function () { e.c = ui.SUR; if (!immediate) enregistrerReponseChrono(); vueQuestion(true); },
      doute: function () { e.c = ui.HESITE; if (!immediate) enregistrerReponseChrono(); vueQuestion(true); },
      valider: function () {
        if (e.choix === null) { ui.toast('Choisis une proposition, ou « Je ne réponds pas ».'); return; }
        repondre(e.choix);
      },
      vide: function () { repondre(-1); },
      prec: function () { allerA(se.i - 1); },
      suiv: function () { allerA(se.i + 1); },
      laisser: function () { e.choix = null; enregistrerReponseChrono(); if (se.i < se.ids.length - 1) allerA(se.i + 1); else vueQuestion(true); },
      'aller-q': function (el) { allerA(+el.getAttribute('data-v')); },
      terminer: function () { demanderFin(); },
      marquer: function () { basculerMarque(se.ids[se.i]); vueQuestion(true); },
      tp: function () { e.tp = !e.tp; vueQuestion(true); },
      surligner: function () { surligner(e); },
      'effacer-surligne': function () { e.casHtml = null; vueQuestion(true); },
      'zoom-figure': function () { ui.zoomFigure(ui.q(se.ids[se.i]).figure); },
      quitter: function () { if (!immediate) enregistrerReponseChrono(); ui.toast('Ta série est gardée : reprends-la depuis l\'accueil.'); SFA.router.aller('/'); }
    };
  }

  function basculerMarque(id) {
    var se = serie(), s = ui.app.state;
    se.marquees = se.marquees || [];
    var k = se.marquees.indexOf(id);
    if (k >= 0) se.marquees.splice(k, 1); else se.marquees.push(id);
    s.marquees = s.marquees || [];
    var g = s.marquees.indexOf(id);
    if (k >= 0 && g >= 0) s.marquees.splice(g, 1);
    else if (k < 0 && g < 0) s.marquees.push(id);
    ui.sauver();
  }

  /* surligne la sélection de l'élève dans la mise en situation */
  function surligner(e) {
    var zone = doc.getElementById('corps-cas');
    var sel = root.getSelection ? root.getSelection() : null;
    if (!zone || !sel || sel.rangeCount === 0 || sel.isCollapsed) { ui.toast('Sélectionne d\'abord un passage du texte.'); return; }
    var r = sel.getRangeAt(0);
    if (!zone.contains(r.commonAncestorContainer)) { ui.toast('Sélectionne un passage de la mise en situation.'); return; }
    var mark = doc.createElement('mark');
    try { r.surroundContents(mark); } catch (er) { mark.appendChild(r.extractContents()); r.insertNode(mark); }
    sel.removeAllRanges();
    e.casHtml = zone.innerHTML;
    vueQuestion(true);
  }

  function touchesQuestion(ev) {
    var se = serie(), e = etat(), s = ui.app.state;
    if (!s.reglages.raccourcis) return;
    var k = ev.key;
    var A = actionsQuestion();
    var up = k.length === 1 ? k.toUpperCase() : k;
    var i = ['A', 'B', 'C', 'D'].indexOf(up);
    if (i >= 0 && i < (ui.q(se.ids[se.i]).propositions || []).length) {
      ev.preventDefault();
      e.choix = (!ui.correctionImmediate(se.mode) && e.choix === i) ? null : i;
      if (!ui.correctionImmediate(se.mode)) enregistrerReponseChrono();
      vueQuestion(true);
      var b = doc.querySelector('[data-a="choisir"][data-v="' + i + '"]');
      if (b) b.focus();
      return;
    }
    if (k === '0') { ev.preventDefault(); if (ui.correctionImmediate(se.mode)) A.vide(); else A.laisser(); return; }
    if (up === 'M') { ev.preventDefault(); A.marquer(); return; }
    if (k === 'Enter') {
      var t = ev.target;
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'A') && t.getAttribute('data-a') !== 'choisir') return; // Entrée active le bouton qui a le focus
      ev.preventDefault();
      if (ui.correctionImmediate(se.mode)) A.valider();
      else if (se.i < se.ids.length - 1) A.suiv(); else A.terminer();
      return;
    }
    if (!ui.correctionImmediate(se.mode)) {
      if (k === 'ArrowRight' && se.i < se.ids.length - 1) { ev.preventDefault(); A.suiv(); }
      else if (k === 'ArrowLeft' && se.i > 0) { ev.preventDefault(); A.prec(); }
    }
  }

  function repondre(r) {
    var se = serie(), e = etat(), id = se.ids[se.i];
    if (se.reponses[id]) { e.phase = 'correction'; vueCorrection(); return; }
    var t = (Date.now() - e.debutQ) / 1000;
    se.reponses[id] = { r: r, c: e.c, t: Math.round(t) };
    ui.enregistrer(id, r, e.c, t, se.mode);
    var q = ui.q(id);
    var faux = r !== q.bonne;
    var s = ui.app.state;
    // CTA prof : au plus une fois par jour, après une erreur
    if (faux && (s.ctaFermes || {}).prof !== ui.jour()) {
      s.ctaFermes = s.ctaFermes || {};
      s.ctaFermes.prof = ui.jour();
      e.ctaProf = id;
    }
    ui.sauver();
    ui.son(!faux);
    e.phase = 'correction';
    vueCorrection();
  }

  /* ------------------------------------------------------------------ correction */
  function vueCorrection() {
    var se = serie(), e = etat();
    var id = se.ids[se.i], q = ui.q(id), rep = se.reponses[id];
    var dern = se.i >= se.ids.length - 1;
    var c = ui.correctionHtml(q, rep, { revision: true, ctaProf: e.ctaProf === id });
    var boutons = '<div class="actions-corr"><a class="btn sec" href="#/signaler/' + esc(id) + '">Signaler une erreur</a>' +
      '<button type="button" class="btn principal" data-a="suivante">' + (dern ? 'Voir mon bilan' : 'Question suivante') + '</button></div>';
    var h = entete(ui.mat(q.matiere).nom + (q.chapitre ? ' ' + q.chapitre : '') + ' · question ' + (se.i + 1) + ' sur ' + se.ids.length) +
      '<div class="zone-serie"><section aria-label="Correction">' + c.main + '<div class="seul-mobile" style="display:block">' + boutons + '</div></section>' +
      '<aside aria-label="Pour aller plus loin">' + c.aside + '<div class="seul-bureau">' + boutons + '</div></aside></div>';
    ui.monter(h, {
      suivante: passerSuivante,
      'zoom-figure': function () { ui.zoomFigure(q.figure); },
      quitter: function () { SFA.router.aller('/'); }
    }, {
      plein: true, titre: 'Correction · question ' + (se.i + 1),
      touches: function (ev) {
        if (ev.key === 'Enter') {
          var t = ev.target;
          if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return;
          ev.preventDefault();
          passerSuivante();
        }
      }
    });
    var b = doc.querySelector('.seul-bureau [data-a="suivante"]');
    if (b && b.offsetParent !== null && ui._navClavier) b.focus();
    demarrerChrono();
  }

  function passerSuivante() {
    var se = serie(), e = etat();
    if (se.i >= se.ids.length - 1) { ui.terminerSerie(); return; }
    se.i++;
    ui.sauver();
    preparer(e);
    vueQuestion();
  }

  /* ------------------------------------------------------------------ fin (chrono) */
  function demanderFin() {
    var se = serie();
    enregistrerReponseChrono();
    var vides = [];
    se.ids.forEach(function (id, k) { var x = se.reponses[id]; if (!x || ui.estVide(x.r)) vides.push(k); });
    if (!vides.length) { ui.terminerSerie(); return; }
    ui.dialogue('<h2 id="dlg-t">Terminer ' + (se.mode === 'positionnement' ? 'le test' : 'la série') + ' ?</h2>' +
      '<p class="texte" style="font-size:15px">Il reste <b>' + vides.length + ' question' + (vides.length > 1 ? 's' : '') + ' sans réponse</b>. Une question vide vaut 0 point.</p>' +
      '<div class="rangee" style="gap:6px">' + vides.slice(0, 40).map(function (k) { return '<button type="button" class="num-vide" data-dlg="aller" data-v="' + k + '" aria-label="Aller à la question ' + (k + 1) + '">' + (k + 1) + '</button>'; }).join('') + '</div>' +
      '<div class="encart-ambre">Rappel : dès que tu élimines une proposition sur quatre, répondre rapporte en moyenne plus que laisser vide.</div>' +
      '<div class="rangee fin"><button type="button" class="btn sec" data-dlg="fermer">Revenir aux questions</button><button type="button" class="btn" data-dlg="confirmer">Terminer maintenant</button></div>', {
      actions: {
        confirmer: function () { ui.fermerDialogue(); ui.terminerSerie(); },
        aller: function (el) { ui.fermerDialogue(); allerA(+el.getAttribute('data-v')); }
      }
    });
  }

  /* ------------------------------------------------------------------ chrono */
  function demarrerChrono() {
    var se = serie(), s = ui.app.state;
    if (se.mode === 'chrono') {
      ui.intervalle(function () {
        var se2 = serie();
        if (!se2 || se2.mode !== 'chrono') return;
        var rest = Math.max(0, (new Date(se2.finChrono).getTime() - Date.now()) / 1000);
        var t = doc.getElementById('chrono-txt'), b = doc.getElementById('chrono-barre');
        if (t) t.textContent = U().chrono(rest) + ' restantes';
        if (b && se2.dureeChrono) b.style.width = Math.min(100, Math.round((1 - rest / se2.dureeChrono) * 100)) + '%';
        if (rest <= 0) {
          enregistrerReponseChrono();
          ui.fermerDialogue();
          ui.toast('Temps écoulé : la série est terminée.');
          ui.terminerSerie();
        }
      }, 1000);
    } else if (s.reglages.chrono && se.mode !== 'positionnement') {
      ui.intervalle(function () {
        var se2 = serie();
        if (!se2) return;
        var t = doc.getElementById('chrono-txt');
        if (t) t.textContent = U().chrono((Date.now() - new Date(se2.debut).getTime()) / 1000);
      }, 1000);
    }
  }

  ui.ecrans.serie = function () {
    var s = ui.app.state;
    if (!s.serie) { SFA.router.aller(s.derniere ? '/fin' : '/', true); return; }
    var se = s.serie;
    if (!se.ids || !se.ids.length) { s.serie = null; ui.sauver(); SFA.router.aller('/', true); return; }
    se.i = Math.max(0, Math.min(se.ids.length - 1, se.i || 0));
    var e = etat();
    if (se.mode === 'chrono' && new Date(se.finChrono).getTime() <= Date.now()) { ui.terminerSerie(); return; }
    if (e.phase === 'correction' && se.reponses[se.ids[se.i]]) vueCorrection();
    else vueQuestion();
  };
  ui.ecrans.correction = function () { SFA.router.aller('/serie', true); };
})(typeof window !== 'undefined' ? window : globalThis);
