/* SFA QCM médecine · Ma progression (D12) : totaux, courbe de la note prévue, carte des chapitres, types. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  var periode = 1; // 0 : 7 jours, 1 : 8 semaines, 2 : depuis le début

  function points(s, j) {
    var nj = s.notesJour || {}, cles = Object.keys(nj).sort(), out = [];
    if (periode === 0) {
      for (var i = 6; i >= 0; i--) {
        var d = U().ajouterJours(j, -i);
        var v = null;
        cles.forEach(function (k) { if (k <= d) v = nj[k]; });
        out.push({ lab: U().JOURS[U().versDate(d).getDay()].slice(0, 3) + '.', v: cles.length && cles[0] <= d ? v : null });
      }
      return out;
    }
    var l = U().lundi(j);
    var nSem = 8;
    if (periode === 2 && cles.length) nSem = Math.max(2, Math.ceil((U().ecartJours(U().lundi(cles[0]), l) + 7) / 7));
    nSem = Math.min(nSem, 52);
    for (var w = nSem - 1; w >= 0; w--) {
      var fin = U().ajouterJours(l, -7 * w + 6);
      var val = null;
      cles.forEach(function (k) { if (k <= fin) val = nj[k]; });
      out.push({ lab: 'S' + (nSem - w), v: cles.length && cles[0] <= fin ? val : null });
    }
    return out;
  }

  function courbe(pts, objectif) {
    var vals = pts.filter(function (p) { return p.v !== null; }).map(function (p) { return p.v; });
    if (vals.length < 2) return '<div class="note-info">La courbe apparaît après quelques jours d\'entraînement : chaque série met ta note prévue à jour.</div>';
    var min = Math.min.apply(null, vals.concat([objectif])), max = Math.max.apply(null, vals.concat([objectif]));
    var bas = Math.max(0, Math.floor((min - 10) / 20) * 20), haut = Math.min(160, Math.ceil((max + 10) / 20) * 20);
    if (haut - bas < 40) haut = Math.min(160, bas + 40);
    var X0 = 60, X1 = 770, Y0 = 210, Y1 = 24;
    function y(v) { return Y0 - (v - bas) / (haut - bas) * (Y0 - Y1); }
    function x(i) { return pts.length === 1 ? X0 : X0 + i * (X1 - X0) / (pts.length - 1); }
    var g = '', lab = '';
    for (var v = bas; v <= haut; v += 20) {
      g += '<path d="M50 ' + y(v).toFixed(1) + 'H780" stroke="var(--bord2)"/>';
      lab += '<text x="42" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + v + '</text>';
    }
    var d = '', dots = '', dernier = null;
    pts.forEach(function (p, i) {
      if (p.v === null) return;
      d += (d ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1);
      dots += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="5"/>';
      dernier = { x: x(i), y: y(p.v), v: p.v };
    });
    var pas = Math.ceil(pts.length / 8);
    pts.forEach(function (p, i) { if (i % pas === 0 || i === pts.length - 1) lab += '<text x="' + x(i).toFixed(1) + '" y="232" text-anchor="middle">' + esc(p.lab) + '</text>'; });
    var premier = vals[0];
    var desc = 'Note prévue passée de ' + premier + ' à ' + dernier.v + ' sur 160, objectif ' + objectif;
    return '<svg class="svg-courbe" viewBox="0 0 800 240" style="width:100%;height:auto" role="img" aria-label="' + esc(desc) + '">' +
      '<g>' + g + '</g><path d="M50 ' + Y0 + 'H780" stroke="var(--bord-fort)"/>' +
      '<path d="M50 ' + y(objectif).toFixed(1) + 'H780" stroke="var(--ambre)" stroke-width="2" stroke-dasharray="6 6"/>' +
      '<path d="' + d + '" stroke="var(--bleu)" stroke-width="3.5" fill="none" stroke-linejoin="round"/>' +
      '<g fill="var(--bleu)">' + dots + '<circle cx="' + dernier.x.toFixed(1) + '" cy="' + dernier.y.toFixed(1) + '" r="7"/></g>' +
      '<g font-size="13" font-weight="700" fill="var(--gris)">' + lab +
      '<text x="' + dernier.x.toFixed(1) + '" y="' + (dernier.y - 14).toFixed(1) + '" text-anchor="middle" fill="var(--bleu)" font-weight="900">' + dernier.v + '</text>' +
      '<text x="64" y="' + (y(objectif) - 8).toFixed(1) + '" fill="var(--ambre)">objectif ' + objectif + '</text></g></svg>';
  }

  function rendu(garder) {
    var s = ui.app.state, b = ui.app.banque, j = ui.jour();
    var debut = periode === 0 ? U().ajouterJours(j, -6) : periode === 1 ? U().ajouterJours(U().lundi(j), -49) : '0000-00-00';
    var T = (s.tentatives || []).filter(function (t) { return t.d >= debut; });
    var ok = 0, tps = 0, jours = {};
    T.forEach(function (t) { if (t.ok) ok++; tps += t.t || 0; jours[t.d] = 1; });
    var obj = s.profil.objectif || 110;

    var h = '<div class="contenu">' + 
      '<div class="entete-page"><div><h1 class="titre">Ma progression</h1></div><div class="segments" role="group" aria-label="Période">';
    ['7 jours', '8 semaines', 'Depuis le début'].forEach(function (n, i) { h += '<button type="button" data-a="periode" data-v="' + i + '" aria-pressed="' + (i === periode) + '">' + n + '</button>'; });
    h += '</div></div><div class="grille g180 mini2">' +
      '<div class="stat"><span class="e">Questions faites</span><span class="v">' + esc(ui.nb(T.length)) + '</span></div>' +
      '<div class="stat"><span class="e">Réussite</span><span class="v">' + (T.length ? ui.pct(ok / T.length) : '–') + '</span></div>' +
      '<div class="stat"><span class="e">Temps par question</span><span class="v">' + (T.length ? esc(U().duree(tps / T.length)) : '–') + '</span></div>' +
      '<div class="stat"><span class="e">Jours d\'entraînement</span><span class="v">' + Object.keys(jours).length + '</span></div></div>';

    h += '<div class="carte"><div class="h-sec"><span class="h">Ta note prévue, ' + (periode === 0 ? 'jour après jour' : 'semaine après semaine') + '</span><span class="etiquette" style="font-weight:600">objectif ' + obj + ' en pointillé</span></div>' +
      courbe(points(s, j), obj) + '</div>';

    // carte des chapitres
    h += '<div class="grille g360"><div class="carte"><span class="h">La carte de tes chapitres</span>';
    ui.matieres().forEach(function (m) {
      h += '<div class="carte-chap"><span class="nom" style="color:' + ui.encre(m.id) + '">' + esc(m.id === 'maths' ? 'Maths' : m.nom) + '</span><div class="cases">';
      (m.chapitres || []).forEach(function (c) {
        var mt = null;
        try { mt = SFA.scoring.maitrise(s.tentatives, b, { chapitre: c.id }); } catch (e) { mt = null; }
        var cl = mt === null ? 'nd' : mt < 0.5 ? 'bas' : mt < 0.7 ? 'moy' : 'haut';
        h += '<a class="case-chap ' + cl + '" href="#/chapitre/' + esc(c.id) + '" title="' + esc(c.titre + (mt === null ? ' · pas encore assez de réponses' : ' · ' + ui.pct(mt))) + '">' + esc(c.id) +
          '<span class="visuel-cache"> ' + esc(c.titre) + (mt === null ? ', pas encore de maîtrise' : ', maîtrise ' + ui.pct(mt)) + '</span></a>';
      });
      h += '</div></div>';
    });
    h += '<div class="legende" style="font-size:12px"><span style="color:#8e1d17">moins de 50 %</span><span style="color:var(--ambre-texte2)">50 à 70 %</span><span style="color:var(--vert)">plus de 70 %</span><span>gris : pas encore assez de réponses</span></div></div>';

    // réussite par type
    var parType = {};
    T.forEach(function (t) {
      var q = ui.q(t.q);
      if (!q) return;
      var x = parType[q.type] || (parType[q.type] = { n: 0, J: 0 });
      x.n++; if (t.ok) x.J++;
    });
    h += '<div class="carte"><span class="h">Réussite par type de question</span>';
    var pire = null;
    (ui.ref().types || []).forEach(function (ty) {
      var x = parType[ty.id];
      var v = x && x.n ? x.J / x.n : null;
      if (v !== null && x.n >= 3 && (pire === null || v < pire.v)) pire = { nom: ty.nom, v: v, id: ty.id };
      h += '<div class="rangee" style="flex-wrap:nowrap;gap:10px"><span style="width:min(170px,42%);flex:none;font-size:13px;font-weight:800">' + esc(ty.nom) + '</span>' +
        '<span class="barre h10" aria-hidden="true"><i style="width:' + Math.round((v || 0) * 100) + '%;background:' + (v !== null && v < 0.5 ? 'var(--rouge)' : 'var(--bleu)') + '"></i></span>' +
        '<span style="width:44px;text-align:right;font-size:13px;font-weight:900">' + (v === null ? '–' : ui.pct(v)) + '</span></div>';
    });
    var conseils = {
      piege: 'relis l\'énoncé jusqu\'au bout avant de répondre.', 'calcul-mental': 'écris chaque étape au brouillon, puissances de 10 comprises.',
      'lecture-graphe': 'lis d\'abord les axes et les unités.', 'vrai-faux-combine': 'juge chaque affirmation seule, puis cherche la proposition.',
      definition: 'revois les définitions mot à mot.', raisonnement: 'pars des prémisses, pas de ce qui te paraît vrai.', 'mise-en-situation': 'repère l\'émotion exprimée, puis ce que la personne attend.'
    };
    h += '<span class="texte" style="font-size:13px">' + (pire ? 'Les questions « ' + esc(pire.nom.toLowerCase()) + ' » te coûtent le plus : ' + esc(conseils[pire.id] || 'entraîne-toi sur ce type.') : 'Réponds à quelques séries pour voir quel type de question te coûte le plus.') + '</span></div></div></div>';

    ui.monter(h, {
      periode: function (el) { periode = +el.getAttribute('data-v'); rendu(true); }
    }, { actif: 'progression', titre: 'Ma progression', garderFocus: !!garder });
  }

  ui.ecrans.progression = function () { rendu(false); };
})(typeof window !== 'undefined' ? window : globalThis);
