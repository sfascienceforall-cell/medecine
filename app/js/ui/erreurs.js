/* SFA QCM médecine · Mes erreurs (D11) : aujourd'hui, cette semaine, toutes, acquises. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  var onglet = 0;

  ui.quand = function (due) {
    var j = ui.jour(), e = U().ecartJours(j, due);
    if (e <= 0) return 'aujourd\'hui';
    if (e === 1) return 'demain';
    if (e < 7) return U().JOURS[U().versDate(due).getDay()];
    return U().dateLongue(due, false);
  };

  function rendu(garder) {
    var s = ui.app.state, srs = s.srs || {};
    var j = ui.jour(), dans7 = U().ajouterJours(j, 7);
    var dues = ui.dues();
    var toutes = (SFA.srs.erreurs(s) || []).filter(function (id) { return !!ui.q(id); });
    var semaine = toutes.filter(function (id) { return srs[id].due <= dans7; });
    // contrôles des acquises dus aujourd'hui : dans « aujourd'hui » aussi
    var acquises = (SFA.srs.acquises(s) || []).filter(function (id) { return !!ui.q(id); });
    var listes = [dues, semaine, toutes, acquises];
    var noms = ['Aujourd\'hui', 'Cette semaine', 'Toutes', 'Acquises'];
    var liste = listes[onglet];

    var h = '<div class="contenu" style="max-width:1280px">' + 
      '<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start"><div class="pile" style="flex:999 1 560px;gap:16px">' +
      '<div class="entete-page"><div><h1 class="titre">Mes erreurs</h1><span style="font-size:14px;color:var(--gris)">Chaque question ratée revient jusqu\'à ce que tu la réussisses trois fois de suite.</span></div>' +
      (dues.length ? '<button type="button" class="btn" data-a="revoir">Revoir les ' + dues.length + ' du jour</button>' : '') + '</div>' +
      '<div class="segments" role="tablist" aria-label="Période">';
    noms.forEach(function (n, i) {
      h += '<button type="button" role="tab" data-a="onglet" data-v="' + i + '" aria-selected="' + (i === onglet) + '">' + esc(n) + ' (' + listes[i].length + ')</button>';
    });
    h += '</div>';

    if (!liste.length) {
      var pro = SFA.srs.prochaines(s, j);
      var msg = onglet === 3 ? ['Pas encore d\'erreur devenue acquise', 'Une erreur devient acquise après trois réussites d\'affilée.']
        : onglet === 0 ? ['Aucune erreur à revoir aujourd\'hui', pro ? 'Les prochaines reviennent ' + ui.quand(pro.date) + ' (' + pro.n + ' question' + (pro.n > 1 ? 's' : '') + ').' : 'Rien n\'est prévu : continue tes séries.']
          : ['Aucune erreur ici', 'Tes erreurs apparaissent ici dès que tu rates une question.'];
      h += '<div class="carte"><div class="vide-etat"><span class="rond">' + ui.ico('coche', 26, 2.6).replace('currentColor', 'var(--vert)') + '</span><b>' + esc(msg[0]) + '</b>' +
        '<span class="petit" style="font-size:13px">' + esc(msg[1]) + '</span><a class="btn moyen" href="#/entrainement">Lancer une nouvelle série</a></div></div>';
    } else {
      h += '<div class="tableau empile"><table><thead><tr><th scope="col">Question</th><th scope="col">Matière</th><th scope="col">Type</th><th scope="col">Erreurs</th><th scope="col">' + (onglet === 3 ? 'Contrôle' : 'Prochaine fois') + '</th><th scope="col"><span class="visuel-cache">Action</span></th></tr></thead><tbody>';
      liste.forEach(function (id) {
        var q = ui.q(id), x = srs[id] || {}, m = ui.mat(q.matiere);
        var auj = x.due <= j;
        h += '<tr><td class="q">' + esc(ui.titreQ(q)) + '<span class="petit" style="display:block;font-weight:600">' + esc(ui.court(q.enonce, 80)) + '</span></td>' +
          '<td><span class="fort" style="font-size:13px;color:' + ui.encre(m.id) + '">' + esc(m.nom) + '</span></td>' +
          '<td style="font-size:13px;color:var(--texte2)">' + esc(ui.type(q.type)) + '</td>' +
          '<td class="fort">' + (x.e ? x.e + '×' : 'hésitée') + '</td>' +
          '<td class="quand" style="font-size:13px;font-weight:800;color:' + (auj ? 'var(--rouge)' : 'var(--texte2)') + '">' + esc(x.due ? ui.quand(x.due) : '–') + '</td>' +
          '<td class="act"><button type="button" class="btn contour petit" data-a="refaire" data-v="' + esc(id) + '">Refaire</button></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';

    // colonne
    var parMat = {};
    toutes.forEach(function (id) { var q = ui.q(id); parMat[q.matiere] = (parMat[q.matiere] || 0) + 1; });
    var lundi = U().lundi(j), acqSem = acquises.filter(function (id) { return (srs[id].vu || '') >= lundi; }).length;
    h += '<aside class="pile g14" style="flex:1 1 280px">' +
      '<div class="carte"><span class="fort" style="font-size:15px">Comment ça marche</span><div class="rangee" style="flex-wrap:nowrap;gap:6px" aria-label="Erreur, puis J+1, J+3, J+7, J+21">' +
      '<span class="puce" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;background:var(--rouge-clair);color:var(--rouge-texte)">Erreur</span>' +
      '<span class="puce" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;background:var(--ambre-clair);color:var(--ambre-texte2)">J+1</span>' +
      '<span class="puce" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;background:var(--ambre-clair);color:var(--ambre-texte2)">J+3</span>' +
      '<span class="puce" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;background:var(--bleu-clair);color:var(--bleu-texte)">J+7</span>' +
      '<span class="puce" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;background:var(--vert-clair);color:var(--vert-texte)">J+21</span></div>' +
      '<span class="texte" style="font-size:13px">Une nouvelle erreur remet la question au début. Une question réussie mais en hésitant revient aussi, pour vérifier.</span></div>' +
      '<div class="carte"><span class="fort" style="font-size:15px">Tes erreurs par matière</span>';
    var mats = ui.matieres().slice().sort(function (a, b) { return (parMat[b.id] || 0) - (parMat[a.id] || 0); });
    mats.forEach(function (m) {
      h += '<div class="ligne-val" style="font-size:14px"><span class="fort" style="color:' + ui.encre(m.id) + '">' + esc(m.nom) + '</span><b>' + (parMat[m.id] || 0) + '</b></div>';
    });
    h += '</div><div class="carte" style="background:var(--vert-clair);border-color:var(--vert-clair);gap:4px"><span class="fort" style="font-size:15px;color:var(--vert-texte)">' + acquises.length + ' erreur' + (acquises.length > 1 ? 's' : '') + ' devenue' + (acquises.length > 1 ? 's' : '') + ' acquise' + (acquises.length > 1 ? 's' : '') + '</span>' +
      '<span style="font-size:13px;color:var(--vert-texte)">depuis le début, dont ' + acqSem + ' cette semaine.</span></div></aside></div></div>';

    ui.monter(h, {
      onglet: function (el) { onglet = +el.getAttribute('data-v'); rendu(true); },
      revoir: function () { ui.lancerErreurs(dues, 'Mes erreurs du jour'); },
      refaire: function (el) { ui.lancerErreurs([el.getAttribute('data-v')], 'Refaire une erreur'); }
    }, { actif: 'erreurs', titre: 'Mes erreurs', garderFocus: !!garder });
  }

  ui.ecrans.erreurs = function () { rendu(false); };
})(typeof window !== 'undefined' ? window : globalThis);
