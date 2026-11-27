/* SFA QCM médecine · fiche d'un chapitre (D05). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  ui.ressourcesHtml = function (liste, court) {
    return (liste || []).map(function (r) {
      var video = r.type === 'video' || r.type === 'capsule';
      return ui.lien(r.url, '<span class="k' + (video ? ' video' : '') + '">' + (video ? 'Capsule vidéo' : 'Simulation SFA') + '</span>' +
        '<span class="t">' + esc(r.titre || 'Ouvrir') + '</span>' + (r.description ? '<span class="petit" style="font-size:13px">' + esc(r.description) + '</span>' : '') +
        (court ? '' : '<span class="lien-fort" style="font-size:13px">' + (video ? 'Voir la capsule' : 'Ouvrir la simulation') + '</span>'), 'carte r16 ressource');
    }).join('');
  };

  ui.ecrans.chapitre = function (p) {
    var s = ui.app.state, b = ui.app.banque, T = s.tentatives || [];
    var ch = ui.chap(p.id);
    if (!ch) { SFA.router.aller('/entrainement', true); return; }
    var m = ui.mat(ch.matiere);
    var f = null;
    try { f = SFA.engine.ficheChapitre(s, b, ch.id); } catch (e) { f = null; }
    f = f || { maitrise: null, faites: 0, total: 0, jamaisVues: 0, tempsMoyen: null, notions: [], erreursNotions: [] };
    var poids = f.chapitre && typeof f.chapitre.poids === 'number' ? f.chapitre.poids : null;
    var qs = (b.questions || []).filter(function (q) { return q.chapitre === ch.id; });
    var tc = 0;
    qs.forEach(function (q) { tc += q.temps_cible || 90; });
    tc = qs.length ? tc / qs.length : 90;
    var erreursCh = [];
    try { erreursCh = SFA.srs.erreurs(s).filter(function (id) { var q = ui.q(id); return q && q.chapitre === ch.id; }); } catch (e) { erreursCh = []; }

    var mtCoul = f.maitrise === null ? 'var(--encre)' : f.maitrise < 0.5 ? 'var(--rouge)' : f.maitrise < 0.7 ? 'var(--ambre)' : 'var(--vert)';
    var h = '<div class="contenu">' +
      '<nav class="miette" aria-label="Fil d\'Ariane"><a href="#/entrainement">S\'entraîner</a><span aria-hidden="true">/</span><a href="#/entrainement/' + esc(m.id) + '">' + esc(m.nom) + '</a><span aria-hidden="true">/</span><span style="color:var(--encre)">' + esc(ch.id) + '</span></nav>' +
      '<div class="entete-page"><div><span class="surtitre" style="color:' + ui.encre(m.id) + '">' + esc(m.nom) + ' · chapitre ' + esc(ch.id) + '</span><h1 class="titre" style="font-size:30px">' + esc(ch.titre) + '</h1></div>' +
      '<div class="rangee">' + (erreursCh.length ? '<button type="button" class="btn sec" data-a="erreurs">Seulement mes ' + erreursCh.length + ' erreur' + (erreursCh.length > 1 ? 's' : '') + '</button>' : '') +
      (f.total ? '<button type="button" class="btn" style="background:' + m.couleur + '" data-a="serie">S\'entraîner sur ce chapitre</button>' : '') + '</div></div>';

    h += '<div class="grille g180">' +
      '<div class="stat"><span class="e">Maîtrise</span><span class="v" style="color:' + mtCoul + '">' + (f.maitrise === null ? '–' : ui.pct(f.maitrise)) + '</span><span class="p">' + (f.maitrise === null ? 'au moins 5 réponses pour la calculer' : 'objectif 70 %') + '</span></div>' +
      '<div class="stat"><span class="e">Questions faites</span><span class="v">' + f.faites + ' / ' + f.total + '</span><span class="p">' + f.jamaisVues + ' jamais vue' + (f.jamaisVues > 1 ? 's' : '') + '</span></div>' +
      '<div class="stat"><span class="e">Temps moyen</span><span class="v">' + (f.tempsMoyen === null ? '–' : esc(U().duree(f.tempsMoyen))) + '</span><span class="p ambre">au concours : environ ' + esc(U().duree(tc)) + '</span></div>' +
      '<div class="stat"><span class="e">Poids au concours</span><span class="v">' + (poids === null ? '–' : '≈ ' + esc(ui.nb(poids, poids < 1 ? 1 : 0)) + ' QCM') + '</span><span class="p">sur les ' + (m.n_concours || 10) + ' de ' + esc(m.id === 'partie2' ? 'la partie 2' : m.nom.toLowerCase()) + '</span></div></div>';

    // notions + erreurs qui reviennent
    h += '<div class="grille g360"><div class="carte"><span class="h">Les notions du chapitre</span>';
    if (!f.notions.length) h += '<p class="texte">Pas encore de question dans ce chapitre.</p>';
    // les notions les plus travaillées d'abord (nombre de questions), les 10 premières visibles, le reste replié
    var nbQ = {};
    qs.forEach(function (q) { (q.notions || []).forEach(function (no) { nbQ[no] = (nbQ[no] || 0) + 1; }); });
    var notionsTri = f.notions.slice().sort(function (a, b2) {
      var vu = (b2.maitrise !== null) - (a.maitrise !== null);
      return vu || (nbQ[b2.notion] || 0) - (nbQ[a.notion] || 0) || String(a.notion).localeCompare(String(b2.notion), 'fr');
    });
    function ligneNotion(n) {
      var v = n.maitrise;
      return '<div class="rangee" style="flex-wrap:nowrap;gap:12px;min-height:36px"><span style="flex:1;font-size:14px;font-weight:700;min-width:0">' + esc(ui.majuscule(n.notion)) + '</span>' +
        '<span class="barre" style="flex:none;width:min(120px,30vw)" aria-hidden="true"><i style="width:' + Math.round((v || 0) * 100) + '%;background:' + (v !== null && v < 0.4 ? 'var(--rouge)' : m.couleur) + '"></i></span>' +
        '<span style="width:40px;text-align:right;font-size:13px;font-weight:900">' + (v === null ? '–' : ui.pct(v)) + '</span></div>';
    }
    notionsTri.slice(0, 10).forEach(function (n) { h += ligneNotion(n); });
    if (notionsTri.length > 10) {
      h += '<details class="autres-notions"><summary style="cursor:pointer;font-size:14px;font-weight:800;color:var(--bleu,#1b5fa8);padding:8px 0">Voir les ' + (notionsTri.length - 10) + ' autres notions</summary>' +
        notionsTri.slice(10).map(ligneNotion).join('') + '</details>';
    }
    h += '</div><div class="carte"><span class="h">Tes erreurs qui reviennent</span>';
    if (!f.erreursNotions.length) h += '<p class="texte">Aucune erreur dans ce chapitre pour l\'instant.</p>';
    f.erreursNotions.slice(0, 4).forEach(function (en) {
      // la dernière erreur sur cette notion, et ce qui y mène
      var expl = '';
      for (var i = T.length - 1; i >= 0; i--) {
        var q = ui.q(T[i].q);
        if (q && q.chapitre === ch.id && !T[i].ok && (q.notions || []).indexOf(en.notion) >= 0) {
          expl = !ui.estVide(T[i].r) && q.pourquoi ? q.pourquoi[String(T[i].r)] : (q.methode_flash || '');
          if (!expl) expl = q.methode_flash || '';
          break;
        }
      }
      h += '<div class="encart-rouge"><b>' + esc(ui.majuscule(en.notion)) + ' · ' + en.n + ' fois</b>' + (expl ? '<span>' + ui.riche(expl) + '</span>' : '') + '</div>';
    });
    h += '</div></div>';

    // ressources
    var res = [], vus = {};
    qs.forEach(function (q) { (q.ressources || []).forEach(function (r) { if (r && r.url && !vus[r.url]) { vus[r.url] = 1; res.push(r); } }); });
    if (res.length) {
      h += '<div class="pile g14"><h2 style="font-size:17px">Pour comprendre avant de t\'entraîner</h2><div class="grille g220">' + ui.ressourcesHtml(res.slice(0, 6), true) + '</div></div>';
    }

    h += '<div class="bandeau sombre"><div class="corps"><span class="surtitre" style="color:#f4c542">Cours en direct · prépa SFA</span>' +
      '<span class="t" style="font-size:17px">' + esc(ch.titre) + ' avec un prof, en direct</span><span class="d">2 heures, groupe de 20, questions en direct.</span></div>' +
      ui.lien(SFA.config.URL_PREPA, 'Découvrir la prépa', 'btn or') + '</div></div>';

    ui.monter(h, {
      serie: function () { ui.lancerChapitre(ch.id, 10); },
      erreurs: function () {
        var r = SFA.engine.serieErreurs(s, b, { chapitres: [ch.id] }, 20, ui.jour());
        ui.lancerErreurs(r.ids, 'Mes erreurs · ' + m.nom + ' ' + ch.id);
      }
    }, { actif: 'entrainement', titre: ch.titre });
  };
})(typeof window !== 'undefined' ? window : globalThis);
