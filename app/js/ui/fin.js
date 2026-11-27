/* SFA QCM médecine · fin de série (D10) et revue question par question (réutilisée par le concours blanc). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  function rep(reponses, id) {
    var x = reponses[id];
    if (x === undefined || x === null) return { r: -1, c: 0, t: 0 };
    if (typeof x !== 'object') return { r: x, c: 0, t: 0 };
    return { r: ui.estVide(x.r) ? -1 : x.r, c: x.c || 0, t: x.t || 0 };
  }
  ui.repDe = rep;

  /* liste « Question par question » ; opts.cb : cotation ×2 */
  ui.listeQuestionsHtml = function (ids, reponses, opts) {
    opts = opts || {};
    var h = '<div class="liste-q">';
    ids.forEach(function (id, k) {
      var q = ui.q(id), x = rep(reponses, id);
      var cas = !q ? 'v' : x.r === -1 ? 'v' : x.r === q.bonne ? 'j' : 'f';
      var res = cas === 'j' ? 'juste +' + (opts.cb ? 2 : 1) : cas === 'f' ? 'faux −' + (opts.cb ? '2/3' : '1/3') : 'vide 0';
      var col = cas === 'j' ? 'var(--vert)' : cas === 'f' ? 'var(--rouge)' : 'var(--gris)';
      h += '<button type="button" data-a="detail" data-v="' + k + '"><span class="rond ' + cas + '" aria-hidden="true">' + (k + 1) + '</span>' +
        '<span class="tt"><span class="visuel-cache">Question ' + (k + 1) + ' : </span>' + esc(ui.titreQ(q)) + '</span>' + (x.t ? '<span class="tm">' + esc(U().duree(x.t)) + '</span>' : '') +
        '<span class="res" style="color:' + col + '">' + res + '</span></button>';
    });
    return h + '</div>';
  };

  /* vue détaillée d'une question de la liste (correction rejouée) */
  ui.detailHtml = function (ids, reponses, k, opts) {
    opts = opts || {};
    var id = ids[k], q = ui.q(id);
    if (!q) return '<p class="texte">Cette question n\'est plus dans la banque.</p>';
    var c = ui.correctionHtml(q, rep(reponses, id), { cb: !!opts.cb });
    return '<div class="rangee" style="justify-content:space-between"><button type="button" class="btn sec moyen" data-a="retour-liste">' + ui.ico('retour', 16) + 'Retour au bilan</button>' +
      '<span class="etiquette">Question ' + (k + 1) + ' sur ' + ids.length + '</span><span class="rangee" style="gap:6px">' +
      (k > 0 ? '<button type="button" class="btn sec petit" data-a="detail" data-v="' + (k - 1) + '">Précédente</button>' : '') +
      (k < ids.length - 1 ? '<button type="button" class="btn sec petit" data-a="detail" data-v="' + (k + 1) + '">Suivante</button>' : '') + '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start"><section class="pile g14" style="flex:999 1 520px">' + c.main + '</section>' +
      '<aside class="pile g14" style="flex:1 1 280px">' + c.aside + '<a class="btn sec moyen" href="#/signaler/' + esc(id) + '">Signaler une erreur</a></aside></div>';
  };

  var detail = null;

  function rendu() {
    var s = ui.app.state, d = s.derniere;
    if (!d) { SFA.router.aller('/', true); return; }
    var ids = d.ids, n = ids.length;
    var res = SFA.scoring.corriger(ui.app.banque, ids, d.reponses);
    var pts = res.points;

    if (detail !== null) {
      ui.monter('<div class="contenu">' + ui.detailHtml(ids, d.reponses, detail) + '</div>', {
        detail: function (el) { detail = +el.getAttribute('data-v'); rendu(); },
        'retour-liste': function () { detail = null; rendu(); },
        'zoom-figure': function () { var q = ui.q(ids[detail]); if (q) ui.zoomFigure(q.figure); }
      }, { actif: 'entrainement', titre: 'Correction · question ' + (detail + 1) });
      return;
    }

    var titre = pts >= n / 2 ? 'Bien joué' : pts > 0 ? 'Pas mal' : 'On s\'y remet';
    var tps = d.temps || 0;
    var cible = ui.tempsCible(ids);
    var delta = (d.noteAvant !== null && d.noteAvant !== undefined && d.noteApres !== null && d.noteApres !== undefined) ? d.noteApres - d.noteAvant : null;
    var h = '<div class="contenu">' +
      '<div class="pile g4"><span class="surtitre">' + (d.mode === 'positionnement' ? 'Test de positionnement · correction' : 'Série terminée') + ' · ' + esc(d.mode === 'positionnement' ? n + ' questions' : ui.titreSerie(d) + ' · ' + n + ' question' + (n > 1 ? 's' : '')) + '</span>' +
      '<h1 class="titre">' + esc(titre + ', ' + ui.points(pts) + ' point' + (Math.abs(pts) > 1 ? 's' : '') + ' sur ' + n) + '</h1></div>' +
      '<div class="grille g180 mini2">' +
      '<div class="stat"><span class="e">Justes</span><span class="v vert" style="font-size:30px">' + res.J + '</span></div>' +
      '<div class="stat"><span class="e">Fausses</span><span class="v rouge" style="font-size:30px">' + res.F + '</span>' + (res.F ? '<span class="p">' + esc(ui.nb(-res.F / 3, 2)) + ' point en tout</span>' : '') + '</div>' +
      '<div class="stat"><span class="e">Sans réponse</span><span class="v gris" style="font-size:30px">' + res.V + '</span></div>' +
      '<div class="stat"><span class="e">Temps</span><span class="v" style="font-size:26px">' + esc(U().duree(tps)) + '</span><span class="p ambre">au concours : ' + esc(U().duree(cible)) + ' pour ' + n + '</span></div>' +
      '<div class="stat sombre"><span class="e">Note prévue</span><span class="v" style="font-size:30px">' + (d.noteApres === null || d.noteApres === undefined ? '–' : d.noteApres) +
      (delta ? ' <span style="font-size:14px;color:#f4c542">' + esc(ui.nb(delta, 0, { signe: true })) + '</span>' : '') + '</span></div></div>';

    // ce qu'on retient
    var ratees = {}, reussies = {}, rapides = [], aRefaire = [];
    ids.forEach(function (id, k) {
      var q = ui.q(id), x = rep(d.reponses, id);
      if (!q) return;
      var no = (q.notions && q.notions[0]) || ui.type(q.type).toLowerCase();
      if (x.r === q.bonne) reussies[no] = (reussies[no] || 0) + 1;
      else {
        aRefaire.push(id);
        if (x.r !== -1) { ratees[no] = (ratees[no] || 0) + 1; if (x.t && x.t < 30) rapides.push(k + 1); }
      }
    });
    var nr = Object.keys(ratees).sort(function (a, b) { return ratees[b] - ratees[a]; });
    var nok = Object.keys(reussies).filter(function (x) { return !ratees[x]; });
    var retient = '';
    if (nr.length) {
      retient += '<p class="texte">' + (res.F > 1 ? 'Tes ' + res.F + ' erreurs portent sur ' : 'Ton erreur porte sur ') + nr.slice(0, 3).map(function (x) { return '<b>' + esc(x) + '</b>'; }).join(', ') + '.' +
        (nok.length ? ' ' + esc(ui.majuscule(nok[0])) + ', tu le maîtrises.' : '') + '</p>';
    } else if (res.J) {
      retient += '<p class="texte">Aucune erreur sur cette série' + (res.V ? ', mais ' + res.V + ' question' + (res.V > 1 ? 's' : '') + ' laissée' + (res.V > 1 ? 's' : '') + ' vide' + (res.V > 1 ? 's' : '') : '') + '. Continue comme ça.</p>';
    }
    if (rapides.length) {
      retient += '<p class="texte">' + (rapides.length > 1 ? 'Les questions ' + rapides.slice(0, -1).join(', ') + ' et ' + rapides[rapides.length - 1] + ' ont été répondues en moins de 30 secondes, et elles sont fausses'
        : 'La question ' + rapides[0] + ' a été répondue en moins de 30 secondes, et elle est fausse') + ' : prends le temps de relire l\'énoncé et de poser le calcul.</p>';
    }
    if (res.V) retient += '<p class="texte">' + res.V + ' question' + (res.V > 1 ? 's' : '') + ' sans réponse : dès que tu élimines une proposition sur quatre, répondre rapporte en moyenne.</p>';
    if (!retient) retient = '<p class="texte">Regarde la correction de chaque question : elle nomme l\'erreur qui mène à chaque mauvaise proposition.</p>';

    var res0 = [];
    ids.forEach(function (id) { var q = ui.q(id); (q && q.ressources || []).forEach(function (r) { if (r && r.url && res0.length < 1) res0.push(r); }); });

    h += '<div class="grille g360"><div class="carte" style="gap:6px"><span class="h" style="margin-bottom:6px">Question par question</span>' +
      ui.listeQuestionsHtml(ids, d.reponses) + '<span class="petit" style="margin-top:6px">Touche une question pour revoir sa correction.</span></div>' +
      '<div class="pile" style="gap:16px"><div class="carte"><span class="h">Ce qu\'on retient</span>' + retient + '</div>' +
      '<div class="carte"><span class="h">Et maintenant ?</span>' +
      (d.mode === 'positionnement' ? '<a class="btn grand plein" href="#/positionnement">Voir mon résultat et mon plan</a>' : '') +
      (aRefaire.length && d.mode !== 'positionnement' ? '<button type="button" class="btn grand plein" data-a="refaire">Refaire mes ' + aRefaire.length + ' question' + (aRefaire.length > 1 ? 's' : '') + ' ratée' + (aRefaire.length > 1 ? 's' : '') + ' maintenant</button>' : '') +
      '<a class="btn sec plein" href="#/entrainement">Nouvelle série sur un autre chapitre</a>' +
      (res0.length ? ui.lien(res0[0].url, 'Ouvrir la simulation : ' + esc(res0[0].titre || ''), 'lien-fort" style="text-align:center') : '') +
      '</div></div></div>';

    if (ui.limiteAtteinte()) {
      h += '<div class="bandeau ambre"><div class="corps"><span class="t">Tu as utilisé tes ' + SFA.config.LIMITE_GRATUITE + ' questions gratuites du jour</span>' +
        '<span class="d">Elles reviennent demain matin. Avec la prépa SFA, l\'entraînement est illimité.</span></div><a class="btn ambre" href="#/offre">Passer à l\'illimité</a></div>';
    }
    h += '</div>';
    ui.monter(h, {
      detail: function (el) { detail = +el.getAttribute('data-v'); rendu(); },
      refaire: function () { ui.lancer('erreurs', aRefaire, { titre: 'Mes questions ratées' }); }
    }, { actif: 'entrainement', titre: 'Série terminée' });
  }

  ui.ecrans.fin = function () { detail = null; rendu(); };
})(typeof window !== 'undefined' ? window : globalThis);
