/* SFA QCM médecine · concours blanc : consignes (D13), épreuve (D14, D15), rendre, pause, résultats (D16). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  var doc = root.document;
  function U() { return SFA.util; }
  function ec() { return ui.app.state.cb && ui.app.state.cb.enCours; }

  /* ------------------------------------------------------------------ consignes */
  var formule = 0, lu = false;

  function consignes(garder) {
    var s = ui.app.state, hist = s.cb.historique || [];
    var d1 = ui.dureePartie(1), d2 = ui.dureePartie(2);
    var h = '<div class="contenu">' + '<h1 class="titre">Concours blanc</h1>' + ui.cartesReprise() +
      '<div class="grille g300">' +
      '<button type="button" class="formule" data-a="formule" data-v="0" aria-pressed="' + (formule === 0) + '" style="' + (formule === 0 ? 'border-color:var(--bleu)' : '') + '">' +
      '<span class="tg" style="background:var(--bleu-clair);color:var(--bleu)">Quand tu veux</span><b>Concours blanc libre</b>' +
      '<span class="d">80 questions jamais vues, tu le passes seul(e), au moment qui t\'arrange. Ta note sur 160 et ce qui t\'a coûté des points, dès la fin.</span></button>' +
      '<button type="button" class="formule" data-a="formule" data-v="1" aria-pressed="' + (formule === 1) + '" style="' + (formule === 1 ? 'border-color:var(--ambre)' : '') + '">' +
      '<span class="tg" style="background:var(--ambre-clair);color:var(--ambre)">Bientôt</span><b>Concours blanc national SFA</b>' +
      '<span class="d">Tout le monde en même temps, sur le même sujet, avec un classement et la correction en vidéo par un prof. Il demandera un compte.</span></button></div>' +
      '<div class="grille g300"><div class="carte"><span class="surtitre">Partie 1 · le matin</span><span style="font-size:20px;font-weight:900">Sciences · 40 QCM</span>' +
      '<div class="pastilles">' + ['maths', 'physique', 'chimie', 'biologie'].map(function (m) { var p = ui.pale(m); return '<span class="pastille" style="background:' + p[0] + ';color:' + p[1] + '">10 ' + esc(m === 'maths' ? 'maths' : ui.mat(m).nom.toLowerCase()) + '</span>'; }).join('') + '</div>' +
      '<span class="etiquette" style="font-weight:600">Durée : ' + esc(U().duree(d1)) + ' · masses molaires données dans les énoncés</span></div>' +
      '<div class="carte"><span class="surtitre" style="color:var(--rouge)">Partie 2 · l\'après-midi</span><span style="font-size:20px;font-weight:900">Communication et analyse critique · 40 QCM</span>' +
      '<div class="pastilles"><span class="pastille" style="background:#fbe4e2;color:#8e1d17">30 communication, éthique, empathie</span><span class="pastille" style="background:#fbe4e2;color:#8e1d17">10 raisonnement</span></div>' +
      '<span class="etiquette" style="font-weight:600">Durée : ' + esc(U().duree(d2)) + ' · pause entre les deux parties</span></div></div>';

    h += '<div class="carte"><span class="h">Les règles, comme le jour J</span><div class="regles">' +
      '<span><b>Cotation :</b> chaque question vaut 2 points. Juste +2, erreur −2/3 (un tiers de la question), sans réponse 0. Total sur 160.</span>' +
      '<span><b>Pas de calculatrice.</b> Un brouillon est disponible à l\'écran.</span>' +
      '<span><b>Une partie rendue est fermée :</b> tu ne peux plus y revenir.</span>' +
      '<span><b>Le chrono continue</b> si tu changes d\'onglet. Ferme tes notifications.</span>' +
      '<span><b>Pas de correction</b> avant la fin des deux parties.</span>' +
      '<span><b>Si tu fermes la page</b>, tes réponses sont gardées et tu reprends où tu étais (le chrono, lui, continue).</span></div>';
    if (formule === 1) {
      h += '<div class="encart-ambre">Le concours blanc national arrive avec les comptes SFA. En attendant, le concours blanc libre est le même exercice, au moment qui t\'arrange.</div>' +
        '<div class="rangee"><a class="btn sec grand" href="#/compte" style="font-size:15px">En savoir plus sur les comptes</a><button type="button" class="lien-btn" data-a="formule" data-v="0">Faire le concours blanc libre</button></div>';
    } else if (ec()) {
      h += '<div class="rangee"><a class="btn grand" href="' + (ec().partie === 2 && !ec().fin2 ? '#/concours/pause' : '#/concours/epreuve') + '">Reprendre mon concours blanc</a></div>';
    } else {
      h += '<label class="case"><input type="checkbox" data-c="lu"' + (lu ? ' checked' : '') + '>J\'ai lu les règles et je suis prêt(e) à commencer.</label>' +
        '<div class="rangee" style="gap:12px"><button type="button" class="btn grand" data-a="commencer" data-v="0"' + (lu ? '' : ' disabled aria-disabled="true"') + '>Commencer la partie 1</button>' +
        '<span style="font-size:13px;color:var(--gris)">Tu peux aussi faire une seule partie : <button type="button" class="lien-btn" style="font-size:13px;min-height:0" data-a="commencer" data-v="1"' + (lu ? '' : ' disabled') + '>partie 1</button> ou ' +
        '<button type="button" class="lien-btn" style="font-size:13px;min-height:0" data-a="commencer" data-v="2"' + (lu ? '' : ' disabled') + '>partie 2</button>.</span></div>';
    }
    h += '</div>';

    h += '<div class="carte" style="gap:8px"><span class="h">Tes concours blancs</span>';
    if (!hist.length) h += '<p class="texte">Ton premier concours blanc apparaîtra ici, avec ta note et l\'analyse de tes erreurs.</p>';
    else {
      h += '<div class="historique">';
      hist.slice().reverse().forEach(function (x) {
        h += '<a href="#/concours/resultats/' + x.num + '"><b>N° ' + x.num + ' · ' + esc(U().dateLongue(x.date, false)) + (x.seule ? ' · partie ' + x.seule + ' seule' : '') + '</b><span>' + esc(ui.nb(x.note, 1)) + ' / ' + (x.seule ? 80 : 160) + '</span>' +
          '<span class="gris">' + x.J + ' justes · ' + x.F + ' fausses · ' + x.V + ' vides</span><span class="fort" style="color:var(--bleu)">Voir</span></a>';
      });
      h += '</div>';
    }
    h += '</div></div>';

    ui.monter(h, {
      formule: function (el) { formule = +el.getAttribute('data-v'); consignes(true); },
      commencer: function (el) { if (!lu) return; ui.commencerCB(+el.getAttribute('data-v')); }
    }, {
      actif: 'concours', titre: 'Concours blanc', garderFocus: !!garder,
      change: { lu: function (el) { lu = !!el.checked; consignes(true); } }
    });
  }

  /* ------------------------------------------------------------------ épreuve */
  var vue = { cur: 0, filtre: 0, tp: false, brouillon: '', debutQ: 0, casHtml: null };

  function groupes(e) {
    var ids = ui.idsPartie(e);
    var G = [];
    if (e.partie === 1) {
      ['maths', 'physique', 'chimie', 'biologie'].forEach(function (m) {
        var l = [];
        ids.forEach(function (id, k) { var q = ui.q(id); if (q && q.matiere === m) l.push(k); });
        if (l.length) G.push({ nom: ui.mat(m).nom, coul: ui.encre(m), ks: l });
      });
    } else {
      var K = [], R = [];
      ids.forEach(function (id, k) { var q = ui.q(id); if (q && q.chapitre && q.chapitre.charAt(0) === 'R') R.push(k); else K.push(k); });
      if (K.length) G.push({ nom: 'Communication, éthique, empathie', coul: ui.encre('partie2'), ks: K });
      if (R.length) G.push({ nom: 'Raisonnement', coul: ui.encre('partie2'), ks: R });
    }
    return G;
  }

  function repondue(e, id) { var x = e.reponses[id]; return !!x && !ui.estVide(x.r); }
  function marquee(e, id) { return (e.marquees || []).indexOf(id) >= 0; }

  function restant(e) {
    var fin = e.partie === 2 ? e.fin2 : e.fin1;
    return fin ? Math.max(0, (new Date(fin).getTime() - Date.now()) / 1000) : 0;
  }

  function cumulerTemps(e) {
    var ids = ui.idsPartie(e), id = ids[vue.cur];
    if (!id || !vue.debutQ) return;
    var x = e.reponses[id] || { r: -1, c: 0, t: 0 };
    x.t = (x.t || 0) + (Date.now() - vue.debutQ) / 1000;
    e.reponses[id] = x;
    vue.debutQ = Date.now();
  }

  function epreuve(garder) {
    var e = ec();
    if (!e) { SFA.router.aller('/concours', true); return; }
    if (e.partie === 2 && !e.fin2) { SFA.router.aller('/concours/pause', true); return; }
    if (restant(e) <= 0) { rendreOffice(); return; }
    var ids = ui.idsPartie(e), n = ids.length;
    vue.cur = Math.max(0, Math.min(n - 1, vue.cur));
    var id = ids[vue.cur], q = ui.q(id);
    var x = e.reponses[id] || { r: -1, c: 0 };
    var nRep = ids.filter(function (i) { return repondue(e, i); }).length;
    var rest = restant(e);
    var rac = !!ui.app.state.reglages.raccourcis;
    doc.body.classList.toggle('raccourcis', rac);

    var h = '<header class="barre-cb"><div class="info"><span class="k">Concours blanc n° ' + e.num + '</span><b>Partie ' + e.partie + ' · ' + (e.partie === 1 ? 'Sciences' : 'Communication et analyse critique') + ' · ' + n + ' QCM</b></div>' +
      '<div class="tps' + (rest < 600 ? ' alerte' : '') + '"><b id="cb-tps">' + esc(U().chrono(rest)) + '</b><span>temps restant</span></div>' +
      '<span class="cpt" id="cb-cpt">' + nRep + ' / ' + n + ' répondues</span>' +
      '<a class="btn or moyen" href="#/concours/rendre">Rendre la partie ' + e.partie + '</a></header>';

    // grille
    var aside = '<aside class="pile g14"><div class="carte r16" style="gap:14px"><div class="segments plein" role="group" aria-label="Filtrer la grille">';
    ['Toutes', 'Vides', 'Marquées'].forEach(function (f, i) { aside += '<button type="button" data-a="filtre" data-v="' + i + '" aria-pressed="' + (vue.filtre === i) + '">' + f + '</button>'; });
    aside += '</div>';
    groupes(e).forEach(function (g) {
      aside += '<div class="pile g6"><span style="font-size:12px;font-weight:900;color:' + g.coul + '">' + esc(g.nom) + '</span><div class="grille-nav">';
      g.ks.forEach(function (k) {
        var qid = ids[k];
        var cl = k === vue.cur ? 'c' : marquee(e, qid) ? 'm' : repondue(e, qid) ? 'r' : '';
        var visible = vue.filtre === 0 || (vue.filtre === 1 && !repondue(e, qid)) || (vue.filtre === 2 && marquee(e, qid));
        var lab = 'Question ' + (k + 1) + (repondue(e, qid) ? ', répondue' : ', vide') + (marquee(e, qid) ? ', marquée' : '');
        aside += '<button type="button" class="n ' + cl + (visible ? '' : ' cache') + '" data-a="aller" data-v="' + k + '" aria-label="' + lab + '"' + (k === vue.cur ? ' aria-current="step"' : '') + '>' + (k + 1) + '</button>';
      });
      aside += '</div></div>';
    });
    aside += '<div class="legende"><span style="color:var(--bleu-texte)">répondue</span><span style="color:var(--ambre-texte2)">marquée</span><span>vide</span></div></div>' +
      ui.outilsHtml(vue, e.partie === 1 ? q : { matiere: 'partie2' }) + '</aside>';

    var marq = marquee(e, id);
    var sec = '<section aria-label="Question"><div class="pastilles"><span class="fort" style="font-size:14px">Question ' + (vue.cur + 1) + ' sur ' + n + '</span>' + ui.pastilleMat(q, false) + '</div>' +
      (q.texte_long ? ui.casHtml(q, vue) : '') + ui.enonceHtml(q) + ui.propositionsHtml(q, ui.estVide(x.r) ? null : x.r, rac) + ui.certitudeHtml(x.c, true) +
      '<div class="actions-q"><button type="button" class="btn sec" data-a="prec"' + (vue.cur === 0 ? ' disabled' : '') + '>Précédente</button>' +
      '<button type="button" class="btn sec" data-a="effacer"' + (ui.estVide(x.r) ? ' disabled' : '') + '>Effacer ma réponse</button>' +
      '<button type="button" class="btn sec" data-a="marquer" aria-pressed="' + marq + '" style="' + (marq ? 'background:var(--ambre-clair);color:var(--ambre-texte2);border-color:var(--ambre-bord)' : '') + '">' + (marq ? 'Marquée à revoir' : 'Marquer à revoir') + '</button>' +
      (vue.cur < n - 1 ? '<button type="button" class="btn grand" style="margin-left:auto" data-a="suiv">Suivante</button>' : '<a class="btn grand" style="margin-left:auto" href="#/concours/rendre">Rendre la partie ' + e.partie + '</a>') + '</div>' +
      '<span class="petit">Tes réponses sont enregistrées à chaque clic. La correction arrive après ' + (e.ids2 && e.ids2.length && e.ids1 && e.ids1.length ? 'la partie 2' : 'la fin') + '.</span></section>';

    ui.monter(h + '<div class="zone-cb">' + aside + sec + '</div>', actionsEpreuve(e, ids), {
      plein: true, titre: 'Concours blanc · partie ' + e.partie, garderFocus: !!garder,
      change: { brouillon: function (el) { vue.brouillon = el.value; } },
      touches: function (ev) {
        var A = actionsEpreuve(e, ids);
        var up = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
        var i = ['A', 'B', 'C', 'D'].indexOf(up);
        if (!ui.app.state.reglages.raccourcis) return;
        if (i >= 0) { ev.preventDefault(); choisir(e, ids, i); return; }
        if (ev.key === '0') { ev.preventDefault(); A.effacer(); return; }
        if (up === 'M') { ev.preventDefault(); A.marquer(); return; }
        if (ev.key === 'ArrowRight' || (ev.key === 'Enter' && !(ev.target && /BUTTON|A/.test(ev.target.tagName)))) { if (vue.cur < n - 1) { ev.preventDefault(); A.suiv(); } return; }
        if (ev.key === 'ArrowLeft' && vue.cur > 0) { ev.preventDefault(); A.prec(); }
      }
    });
    if (!vue.debutQ) vue.debutQ = Date.now();
    ui.intervalle(function () {
      var e2 = ec();
      if (!e2) return;
      var r = restant(e2), t = doc.getElementById('cb-tps');
      if (t) t.textContent = U().chrono(r);
      if (r <= 0) rendreOffice();
    }, 1000);
  }

  function choisir(e, ids, i) {
    var id = ids[vue.cur], q = ui.q(id);
    if (!q || i >= q.propositions.length) return;
    cumulerTemps(e);
    var x = e.reponses[id] || { r: -1, c: 0, t: 0 };
    x.r = x.r === i ? -1 : i;
    e.reponses[id] = x;
    ui.sauver();
    epreuve(true);
    var b = doc.querySelector('[data-a="choisir"][data-v="' + i + '"]');
    if (b) b.focus();
  }

  function actionsEpreuve(e, ids) {
    function aller(k) { cumulerTemps(e); ui.sauver(); vue.cur = k; vue.casHtml = null; vue.debutQ = Date.now(); epreuve(); }
    return {
      choisir: function (el) { choisir(e, ids, +el.getAttribute('data-v')); },
      sur: function () { var id = ids[vue.cur]; var x = e.reponses[id] || { r: -1, c: 0, t: 0 }; x.c = ui.SUR; e.reponses[id] = x; ui.sauver(); epreuve(true); },
      doute: function () { var id = ids[vue.cur]; var x = e.reponses[id] || { r: -1, c: 0, t: 0 }; x.c = ui.HESITE; e.reponses[id] = x; ui.sauver(); epreuve(true); },
      effacer: function () { var id = ids[vue.cur]; if (e.reponses[id]) { e.reponses[id].r = -1; ui.sauver(); } epreuve(true); },
      marquer: function () {
        var id = ids[vue.cur];
        e.marquees = e.marquees || [];
        var k = e.marquees.indexOf(id);
        if (k >= 0) e.marquees.splice(k, 1); else e.marquees.push(id);
        ui.sauver();
        epreuve(true);
      },
      prec: function () { if (vue.cur > 0) aller(vue.cur - 1); },
      suiv: function () { if (vue.cur < ids.length - 1) aller(vue.cur + 1); },
      aller: function (el) { aller(+el.getAttribute('data-v')); },
      filtre: function (el) { vue.filtre = +el.getAttribute('data-v'); epreuve(true); },
      tp: function () { vue.tp = !vue.tp; epreuve(true); },
      surligner: function () {
        var zone = doc.getElementById('corps-cas'), sel = root.getSelection && root.getSelection();
        if (!zone || !sel || !sel.rangeCount || sel.isCollapsed || !zone.contains(sel.getRangeAt(0).commonAncestorContainer)) { ui.toast('Sélectionne d\'abord un passage de la mise en situation.'); return; }
        var r = sel.getRangeAt(0), m = doc.createElement('mark');
        try { r.surroundContents(m); } catch (er) { m.appendChild(r.extractContents()); r.insertNode(m); }
        sel.removeAllRanges();
        vue.casHtml = zone.innerHTML;
        epreuve(true);
      },
      'effacer-surligne': function () { vue.casHtml = null; epreuve(true); },
      'zoom-figure': function () { var q = ui.q(ids[vue.cur]); if (q) ui.zoomFigure(q.figure); }
    };
  }

  function rendreOffice() {
    var e = ec();
    if (!e) return;
    cumulerTemps(e);
    ui.toast('Temps écoulé : la partie ' + e.partie + ' est rendue d\'office.');
    vue.cur = 0; vue.debutQ = 0; vue.casHtml = null;
    ui.rendrePartie();
  }

  /* ------------------------------------------------------------------ rendre */
  function rendre() {
    var e = ec();
    if (!e) { SFA.router.aller('/concours', true); return; }
    if (e.partie === 2 && !e.fin2) { SFA.router.aller('/concours/pause', true); return; }
    if (restant(e) <= 0) { rendreOffice(); return; }
    cumulerTemps(e);
    ui.sauver();
    var ids = ui.idsPartie(e), n = ids.length;
    var vides = [], nRep = 0;
    ids.forEach(function (id, k) { if (repondue(e, id)) nRep++; else vides.push(k); });
    var nMarq = (e.marquees || []).filter(function (id) { return ids.indexOf(id) >= 0; }).length;
    var rest = restant(e);
    var h = '<div class="pause" style="text-align:left"><div class="dialogue" role="dialog" aria-modal="true" aria-labelledby="rendre-titre" style="max-width:620px">' +
      '<h2 id="rendre-titre" style="font-size:26px">Rendre la partie ' + e.partie + ' ?</h2>' +
      '<p class="texte" style="font-size:15px">Une fois rendue, tu ne pourras plus revenir sur ces ' + n + ' questions. Il te reste <b id="cb-tps">' + esc(U().duree(rest)) + '</b>.</p>' +
      '<div class="compteurs3"><div class="cpt-bleu"><b>' + nRep + '</b><span>répondue' + (nRep > 1 ? 's' : '') + '</span></div><div class="cpt-gris"><b>' + vides.length + '</b><span>vide' + (vides.length > 1 ? 's' : '') + '</span></div>' +
      '<div class="cpt-ambre"><b>' + nMarq + '</b><span>marquée' + (nMarq > 1 ? 's' : '') + ' à revoir</span></div></div>';
    if (vides.length) {
      h += '<div class="pile" style="gap:8px"><span class="etiquette">Questions vides</span><div class="rangee" style="gap:6px">' +
        vides.map(function (k) { return '<button type="button" class="num-vide" data-a="aller" data-v="' + k + '" aria-label="Revenir à la question ' + (k + 1) + '">' + (k + 1) + '</button>'; }).join('') + '</div></div>';
    }
    h += '<div class="encart-ambre">Rappel : dès que tu élimines une proposition sur quatre, répondre rapporte en moyenne plus que laisser vide.</div>' +
      '<div class="rangee fin"><button type="button" class="btn sec" data-a="revenir">' + (vides.length ? 'Revenir aux questions vides' : 'Revenir aux questions') + '</button>' +
      '<button type="button" class="btn rouge" data-a="rendre">Rendre définitivement</button></div></div></div>';
    ui.monter(h, {
      aller: function (el) { vue.cur = +el.getAttribute('data-v'); vue.filtre = 0; vue.debutQ = Date.now(); SFA.router.aller('/concours/epreuve'); },
      revenir: function () { if (vides.length) { vue.cur = vides[0]; vue.filtre = 1; } vue.debutQ = Date.now(); SFA.router.aller('/concours/epreuve'); },
      rendre: function () { vue.cur = 0; vue.debutQ = 0; vue.filtre = 0; vue.casHtml = null; ui.rendrePartie(); }
    }, { plein: true, titre: 'Rendre la partie ' + e.partie });
    ui.intervalle(function () {
      var e2 = ec();
      if (!e2) return;
      var r = restant(e2), t = doc.getElementById('cb-tps');
      if (t) t.textContent = U().duree(r);
      if (r <= 0) rendreOffice();
    }, 1000);
  }

  /* ------------------------------------------------------------------ pause */
  function pause() {
    var e = ec();
    if (!e) { SFA.router.aller('/concours', true); return; }
    if (e.partie !== 2 || e.fin2) { SFA.router.aller('/concours/epreuve', true); return; }
    var nRep = (e.ids1 || []).filter(function (id) { return repondue(e, id); }).length;
    var rest = e.finPause ? Math.max(0, (new Date(e.finPause).getTime() - Date.now()) / 1000) : 0;
    var h = '<div class="pause"><div class="in"><span class="k">Partie 1 rendue · ' + nRep + ' réponse' + (nRep > 1 ? 's' : '') + ' enregistrée' + (nRep > 1 ? 's' : '') + '</span>' +
      '<h2>C\'est la pause</h2><span class="tps" id="pause-tps" role="timer" aria-label="Temps de pause restant">' + esc(U().chrono(rest)) + '</span>' +
      '<p>Lève-toi, bois de l\'eau, ne regarde pas tes réponses : le résultat arrive après la partie 2. La partie 2 compte autant que la partie 1.</p>' +
      '<div class="rangee" style="justify-content:center;gap:12px"><button type="button" class="btn or grand" data-a="p2">Commencer la partie 2</button>' +
      '<a class="btn transparent grand" href="#/">Revenir à l\'accueil</a></div>' +
      '<span style="font-size:13px;color:#b9c6d8">Le chrono de la partie 2 démarre quand tu cliques. Tu peux fermer la page : la pause est gardée.</span></div></div>';
    ui.monter(h, { p2: function () { ui.commencerPartie2(); } }, { plein: true, titre: 'Pause' });
    ui.intervalle(function () {
      var e2 = ec();
      if (!e2 || !e2.finPause) return;
      var r = Math.max(0, (new Date(e2.finPause).getTime() - Date.now()) / 1000);
      var t = doc.getElementById('pause-tps');
      if (t) t.textContent = U().chrono(r);
    }, 1000);
  }

  /* ------------------------------------------------------------------ résultats */
  function resultats(p) {
    var s = ui.app.state, x = ui.cbHistorique(p.n);
    if (!x) { SFA.router.aller('/concours', true); return; }
    var hist = s.cb.historique || [];
    var ids = (x.ids1 || []).concat(x.ids2 || []);
    var pb = x.parBloc || {};
    var sci = 0, p2 = 0;
    Object.keys(pb).forEach(function (k) { if (k === 'partie2') p2 += pb[k].note; else sci += pb[k].note; });
    var sur = x.seule ? 80 : 160;

    var h = '<div class="contenu"><div class="pile g4"><span class="surtitre">Concours blanc libre n° ' + x.num + ' · ' + esc(U().dateLongue(x.date, false)) + (x.seule ? ' · partie ' + x.seule + ' seule' : '') + '</span><h1 class="titre">Tes résultats</h1></div>' +
      '<div class="grille g220"><div class="carte-sombre"><span class="s">Ta note</span><span class="gros-chiffre" style="font-size:52px">' + esc(ui.nb(x.note, 1)) + '<small> / ' + sur + '</small></span>' +
      '<span style="font-size:13px;color:#dbe3ee">' + (x.seule !== 2 ? 'Sciences ' + esc(ui.nb(sci, 1)) + ' / 80' : '') + (x.seule === 0 ? ' · ' : '') + (x.seule !== 1 ? 'Partie 2 ' + esc(ui.nb(p2, 1)) + ' / 80' : '') + '</span></div>' +
      '<div class="carte"><span class="etiquette">Ton classement</span><span style="font-size:22px;font-weight:900">Avec le concours national</span>' +
      '<span class="texte" style="font-size:13px">Le classement parmi tous les élèves arrive avec le concours blanc national (il demandera un compte). Ici, compare-toi à tes concours blancs précédents.</span></div>' +
      '<div class="carte"><span class="etiquette">' + (hist.length > 1 ? 'Tes ' + Math.min(hist.length, 5) + ' derniers concours blancs' : 'Ton premier concours blanc') + '</span><div class="evolution" role="img" aria-label="' +
      esc(hist.slice(-5).map(function (y) { return 'n° ' + y.num + ' : ' + ui.nb(y.note, 1); }).join(', ')) + '">';
    var hmax = 0;
    hist.slice(-5).forEach(function (y) { var s2 = y.seule ? 80 : 160; if (y.note / s2 > hmax) hmax = y.note / s2; });
    hist.slice(-5).forEach(function (y) {
      var s2 = y.seule ? 80 : 160;
      h += '<div><b>' + esc(ui.nb(y.note, 0)) + '</b><i class="' + (y.num === x.num ? 'der' : '') + '" style="height:' + Math.max(6, Math.round((y.note / s2) / (hmax || 1) * 70)) + 'px"></i><span>' + esc(ui.dateCourte(y.date)) + '</span></div>';
    });
    h += '</div></div></div>';

    // tableau par bloc
    h += '<div class="tableau"><table style="min-width:560px"><thead><tr><th scope="col">Bloc</th><th scope="col">Justes</th><th scope="col">Fausses</th><th scope="col">Vides</th><th scope="col">Points</th><th scope="col">Sur</th></tr></thead><tbody>';
    ['maths', 'physique', 'chimie', 'biologie', 'partie2'].forEach(function (b) {
      var y = pb[b];
      if (!y) return;
      h += '<tr><td class="fort" style="color:' + ui.encre(b) + '">' + esc(ui.mat(b).nom) + '</td><td class="fort vert">' + y.j + '</td><td class="fort rouge">' + y.f + '</td><td class="fort gris">' + y.v + '</td>' +
        '<td class="fort">' + esc(ui.nb(y.note, 1)) + '</td><td class="gris">' + (2 * y.n) + '</td></tr>';
    });
    h += '</tbody></table></div>';

    // stratégie d'abstention et coût des erreurs
    var tent = ids.map(function (id) { var r = (x.reponses || {})[id] || { r: -1, c: 0 }; var q = ui.q(id); return { q: id, r: r.r, c: r.c, ok: !!q && r.r === q.bonne }; });
    var bh = SFA.scoring.bilanHesitations(tent);
    var nV = tent.filter(function (t) { return ui.estVide(t.r); }).length;
    var gv = SFA.scoring.gainVides(ui.app.state.tentatives, nV);
    h += '<div class="grille g360"><div class="carte"><span class="h">Ta stratégie d\'abstention</span>';
    if (bh.n) {
      h += '<div class="abst" aria-hidden="true">' + (bh.J ? '<div style="flex:' + bh.J + ';background:var(--vert)">' + bh.J + ' juste' + (bh.J > 1 ? 's' : '') + '</div>' : '') +
        (bh.F ? '<div style="flex:' + bh.F + ';background:var(--rouge)">' + bh.F + ' fausse' + (bh.F > 1 ? 's' : '') + '</div>' : '') + '</div>' +
        '<p class="texte">Quand tu as hésité (' + bh.n + ' fois), tu as eu ' + bh.J + ' juste' + (bh.J > 1 ? 's' : '') + ' et ' + bh.F + ' fausse' + (bh.F > 1 ? 's' : '') + ' : ' + bh.J + ' − ' + bh.F + '/3 = ' +
        esc(ui.points(bh.bilan)) + ' question' + (Math.abs(bh.bilan) > 1 ? 's' : '') + ', soit <b>' + esc(ui.nb(bh.points, 1, { signe: true })) + ' point' + (Math.abs(bh.points) > 1 ? 's' : '') + '</b>. ' +
        (bh.bilan >= 0 ? 'Répondre t\'a rapporté.' : 'Là, t\'abstenir aurait été plus sûr.') + '</p>';
    } else {
      h += '<p class="texte">Tu n\'as coché « J\'hésite » sur aucune réponse. La prochaine fois, coche-le quand tu doutes : on pourra te dire si répondre te rapporte.</p>';
    }
    if (nV) {
      h += '<p class="texte">Tu as laissé ' + nV + ' question' + (nV > 1 ? 's' : '') + ' vide' + (nV > 1 ? 's' : '') + '. ' +
        (gv === null ? 'Avec au moins 15 réponses « J\'hésite » dans ton historique, on t\'estimera ce qu\'y répondre aurait rapporté.'
          : 'Avec ton taux de réussite quand tu hésites, y répondre aurait rapporté environ <b>' + esc(ui.nb(2 * gv, 1, { signe: true })) + ' points</b>.') + '</p>';
    }
    h += '</div><div class="carte"><span class="h">Ce que tes erreurs t\'ont coûté</span>';
    var couts = (x.couts || []).slice(0, 4);
    if (!couts.length) h += '<p class="texte">Aucune erreur : rien ne t\'a coûté de points.</p>';
    couts.forEach(function (c, i) {
      var ch = ui.chap(c.chapitre);
      h += '<div class="ligne-val" style="font-size:14px;' + (i < couts.length - 1 ? 'border-bottom:1px solid var(--neutre);padding-bottom:8px' : '') + '"><span style="color:var(--encre)"><b>' + esc(ui.mat(c.matiere).nom + ' · ' + (ch ? ch.titre.toLowerCase() : c.chapitre)) + '</b> · ' +
        c.n + ' erreur' + (c.n > 1 ? 's' : '') + '</span><span class="fort rouge" style="white-space:nowrap">' + esc(ui.nb(c.points, 1)) + ' pts</span></div>';
    });
    if (couts.length) h += '<a class="lien-fort" href="#/chapitre/' + esc(couts[0].chapitre) + '">Travailler ' + esc((ui.chap(couts[0].chapitre) || {}).titre || 'ce chapitre').toLowerCase() + ' maintenant</a>';
    h += '</div></div>';

    var erreurs = ids.filter(function (id) { var r = (x.reponses || {})[id]; var q = ui.q(id); return q && (!r || r.r !== q.bonne); });
    h += '<div class="rangee" style="gap:12px">' + (erreurs.length ? '<button type="button" class="btn grand" data-a="revoir">Revoir mes ' + erreurs.length + ' erreur' + (erreurs.length > 1 ? 's' : '') + '</button>' : '') +
      '<a class="btn sec grand" style="font-size:15px" href="#/concours/correction/' + x.num + '">Voir toute la correction</a></div>' +
      '<div class="bandeau bleu"><div class="corps"><span class="t">On regarde ce concours blanc ensemble ?</span><span class="d">15 minutes en visio avec un prof SFA : ce qui t\'a coûté le plus et comment gagner des points d\'ici le prochain.</span></div>' +
      ui.lien(SFA.config.URL_BILAN, 'Réserver mon bilan gratuit', 'btn nuit') + '</div></div>';

    ui.monter(h, {
      revoir: function () { ui.lancer('erreurs', erreurs.slice(0, 80), { titre: 'Erreurs du concours blanc n° ' + x.num }); }
    }, { actif: 'concours', titre: 'Concours blanc n° ' + x.num });
  }

  /* ------------------------------------------------------------------ correction complète */
  var detailCB = null;
  function correction(p) {
    var x = ui.cbHistorique(p.n);
    if (!x) { SFA.router.aller('/concours', true); return; }
    var ids = (x.ids1 || []).concat(x.ids2 || []);
    var acts = {
      detail: function (el) { detailCB = +el.getAttribute('data-v'); correction(p); },
      'retour-liste': function () { detailCB = null; correction(p); },
      'zoom-figure': function () { var q = ui.q(ids[detailCB]); if (q) ui.zoomFigure(q.figure); }
    };
    if (detailCB !== null) {
      ui.monter('<div class="contenu">' + ui.detailHtml(ids, x.reponses || {}, detailCB, { cb: true }) + '</div>', acts, { actif: 'concours', titre: 'Correction du concours blanc' });
      return;
    }
    ui.monter('<div class="contenu"><nav class="miette"><a href="#/concours/resultats/' + x.num + '">Résultats du n° ' + x.num + '</a><span aria-hidden="true">/</span><span style="color:var(--encre)">Correction</span></nav>' +
      '<h1 class="titre">Toute la correction · n° ' + x.num + '</h1><div class="carte">' + ui.listeQuestionsHtml(ids, x.reponses || {}, { cb: true }) + '</div></div>', acts,
      { actif: 'concours', titre: 'Correction du concours blanc' });
  }

  ui.ecrans.concours = function () { lu = false; formule = 0; consignes(false); };
  ui.ecrans.epreuve = function () { vue.debutQ = Date.now(); epreuve(false); };
  ui.ecrans.rendre = rendre;
  ui.ecrans.pause = pause;
  ui.ecrans.resultats = resultats;
  ui.ecrans.correctionCB = function (p) { detailCB = null; correction(p); };
})(typeof window !== 'undefined' ? window : globalThis);
