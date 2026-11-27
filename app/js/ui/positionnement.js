/* SFA QCM médecine · test de positionnement : lancement puis résultat (D03). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;

  function tentativesPositionnement() {
    var s = ui.app.state, d = s.derniere;
    if (d && d.mode === 'positionnement') {
      return d.ids.map(function (id) { var x = d.reponses[id] || { r: -1, c: 0 }; var q = ui.q(id); return { q: id, r: x.r, c: x.c, ok: q && x.r === q.bonne }; });
    }
    var T = (s.tentatives || []).filter(function (t) { return t.m === 'positionnement'; });
    return T.slice(-20);
  }

  function remarques(T, parMat) {
    var out = [];
    var noms = ui.app.banque.referentiel.matieres;
    var classes = noms.map(function (m) { var x = parMat[m.id] || { j: 0, n: 0 }; return { m: m, r: x.n ? x.j / x.n : -1 }; })
      .filter(function (x) { return x.r >= 0; }).sort(function (a, b) { return b.r - a.r; });
    var notions = {};
    T.forEach(function (t) {
      var q = ui.q(t.q);
      if (!q || t.ok || ui.estVide(t.r)) return;
      (q.notions || []).slice(0, 1).forEach(function (n) { notions[n] = (notions[n] || 0) + 1; });
    });
    var top = Object.keys(notions).sort(function (a, b) { return notions[b] - notions[a]; }).slice(0, 2);
    if (classes.length) {
      var p = '<p class="texte">Ton point fort : <b>' + esc(classes[0].m.nom.toLowerCase()) + '</b>.';
      var faible = classes[classes.length - 1];
      if (classes.length > 1 && faible.r < classes[0].r) p += ' Le bloc à travailler en premier : <b>' + esc(faible.m.nom.toLowerCase()) + '</b>.';
      if (top.length) p += ' Tes erreurs portent surtout sur : ' + top.map(function (n) { return '<b>' + esc(n) + '</b>'; }).join(' et ') + '.';
      out.push(p + '</p>');
    }
    var V = T.filter(function (t) { return ui.estVide(t.r); }).length;
    var h = SFA.scoring.bilanHesitations(T);
    if (h.n) {
      out.push('<p class="texte">Quand tu as hésité (' + h.n + ' fois), tu as eu ' + h.J + ' juste' + (h.J > 1 ? 's' : '') + ' et ' + h.F + ' fausse' + (h.F > 1 ? 's' : '') +
        ' : ' + h.J + ' − ' + h.F + '/3 = ' + esc(ui.points(h.bilan)) + ' question' + (Math.abs(h.bilan) > 1 ? 's' : '') + '. ' + (h.bilan >= 0 ? 'Répondre t\'a rapporté.' : 'Là, t\'abstenir aurait été plus sûr.') + '</p>');
    }
    if (V) {
      out.push('<p class="texte">Tu t\'es abstenu(e) ' + V + ' fois. Dès que tu élimines une proposition sur quatre, répondre rapporte en moyenne plus que laisser vide.</p>');
    }
    if (!out.length) out.push('<p class="texte">Continue avec la série du jour : chaque réponse précise ta note prévue.</p>');
    return out.join('');
  }

  function resultat() {
    var s = ui.app.state, p = s.profil.positionnement;
    var T = tentativesPositionnement();
    var n = (p.J + p.F + p.V) || 20;
    var pts = p.J - p.F / 3;
    var parMat = {};
    var casesMat = {};
    T.forEach(function (t) {
      var q = ui.q(t.q);
      if (!q) return;
      var x = parMat[q.matiere] || (parMat[q.matiere] = { j: 0, n: 0 });
      x.n++; if (t.ok) x.j++;
      (casesMat[q.matiere] = casesMat[q.matiere] || []).push(t.ok ? 'j' : ui.estVide(t.r) ? 'v' : 'f');
    });
    var h = '<div class="contenu">' + 
      '<div class="pile g4"><span class="surtitre">Test de positionnement terminé</span><h1 class="titre">Voilà où tu en es aujourd\'hui</h1></div>' +
      '<div class="grille g280">' +
      '<div class="carte-sombre"><span class="s">Si le concours avait lieu demain</span><span class="gros-chiffre" style="font-size:50px">' + p.note + '<small> / 160</small></span>' +
      '<span style="font-size:13px;line-height:1.5;color:#dbe3ee">' + p.J + ' bonne' + (p.J > 1 ? 's' : '') + ' réponse' + (p.J > 1 ? 's' : '') + ' sur ' + n + ', ' + p.F + ' erreur' + (p.F > 1 ? 's' : '') + ', ' + p.V + ' sans réponse. (' +
      p.J + ' − ' + p.F + ' × 1/3 = ' + esc(ui.nb(pts, 2)) + ' sur ' + n + ', ramené sur 160). C\'est une estimation large : elle se précise à chaque série.</span></div>' +
      '<div class="carte"><span class="h" style="font-size:16px">Par matière</span>';
    ui.app.banque.referentiel.matieres.forEach(function (m) {
      var cs = casesMat[m.id] || [];
      if (!cs.length) return;
      var ok = cs.filter(function (c) { return c === 'j'; }).length;
      h += '<div class="rangee" style="flex-wrap:nowrap;gap:10px"><span style="width:78px;flex:none;font-size:13px;font-weight:900;color:' + ui.encre(m.id) + '">' + esc(m.id === 'maths' ? 'Maths' : m.nom) + '</span>' +
        '<div style="flex:1;display:flex;gap:4px" aria-hidden="true">' + cs.map(function (c) {
          return '<i style="display:block;flex:1;height:14px;border-radius:4px;background:' + (c === 'j' ? m.couleur : c === 'f' ? '#e7b4b0' : 'var(--neutre2)') + '"></i>';
        }).join('') + '</div><span style="font-size:13px;font-weight:900;width:34px;text-align:right">' + ok + '/' + cs.length + '<span class="visuel-cache"> justes</span></span></div>';
    });
    h += '<span class="petit">Couleur : juste · rose : faux · gris : sans réponse</span></div>' +
      '<div class="carte"><span class="h" style="font-size:16px">Ce qu\'on a remarqué</span>' + remarques(T, parMat) + '</div></div>';

    var plan = [];
    try { plan = SFA.engine.plan(s, ui.app.banque) || []; } catch (e) { plan = []; }
    h += '<div class="carte"><div class="h-sec"><span class="h" style="font-size:18px">Ton plan pour les 4 prochaines semaines</span><span class="etiquette" style="font-weight:600">' +
      esc(s.profil.tempsJour === 60 ? '1 heure' : s.profil.tempsJour + ' minutes') + ' par jour · modifiable à tout moment</span></div>';
    if (plan.length) {
      h += '<div class="grille g220">';
      plan.slice(0, 4).forEach(function (w, i) {
        var chs = (w.chapitres || []).map(function (c) { var ch = ui.chap(c); return ch ? ch.titre : c; });
        h += '<div class="carte r16" style="background:var(--carte2);border-color:var(--bord2);gap:8px"><span style="font-size:12px;font-weight:900;color:var(--bleu)">Semaine ' + esc(w.semaine || (i + 1)) + '</span>' +
          '<span style="font-size:16px;font-weight:900">' + esc(w.titre || chs.slice(0, 2).join(' · ') || 'Révision') + '</span>' +
          '<span style="font-size:13px;line-height:1.5;color:var(--texte2)">' + esc(w.texte || '') + '</span></div>';
      });
      h += '</div>';
    } else {
      h += '<p class="texte">Ton plan apparaîtra dès que la banque de questions couvrira tous les chapitres.</p>';
    }
    h += '<div class="rangee" style="gap:12px"><a class="btn grand" href="#/">Commencer mon plan</a><a class="btn sec grand" style="font-size:15px" href="#/entrainement">Je choisis moi-même</a>' +
      (s.derniere && s.derniere.mode === 'positionnement' ? '<a class="lien-fort" href="#/fin">Voir la correction des ' + s.derniere.ids.length + ' questions</a>' : '') + '</div></div>' +
      '<div class="bandeau bleu"><div class="corps"><span class="t">Un prof SFA regarde ton test avec toi</span><span class="d">Bilan gratuit de 15 minutes en visio : on t\'explique ton résultat et la méthode pour gagner les points qui manquent.</span></div>' +
      ui.lien(SFA.config.URL_BILAN, 'Réserver mon bilan gratuit', 'btn nuit') + '</div></div>';
    ui.monter(h, {}, { actif: 'accueil', titre: 'Ton positionnement' });
  }

  ui.ecrans.positionnement = function () {
    var s = ui.app.state;
    if (s.serie && s.serie.mode === 'positionnement') { SFA.router.aller('/serie', true); return; }
    if (s.profil.positionnement) { resultat(); return; }
    var ids = [];
    try { ids = SFA.engine.positionnement(ui.app.banque) || []; } catch (e) { ids = []; }
    if (!ids.length) { ui.toast('Le test n\'est pas encore disponible.'); SFA.router.aller('/', true); return; }
    ui.lancer('positionnement', ids, { titre: 'Test de positionnement' });
  };
})(typeof window !== 'undefined' ? window : globalThis);
