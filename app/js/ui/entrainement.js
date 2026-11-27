/* SFA QCM médecine · écran S'entraîner (D04) : matière, chapitres, types, difficulté, mode, taille. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;

  var MODES = [
    ['libre', 'Série libre', 'correction après chaque question'],
    ['chrono', 'Chrono', 'au rythme du concours, correction à la fin'],
    ['erreurs', 'Mes erreurs', 'les questions ratées, espacées dans le temps'],
    ['concours', 'Concours blanc', '80 QCM, deux parties, sur 160']
  ];
  var TAILLES = [10, 20, 40, 80];
  var NIVEAUX = [['facile', 'Facile'], ['melange', 'Mélangée'], ['concours', 'Niveau concours']];

  function etat() {
    if (!ui.etatEntrainement) ui.etatEntrainement = { mat: 'maths', sel: {}, types: {}, niveau: 'melange', jamaisVues: true, mode: 'libre', n: 10, etroit: null };
    return ui.etatEntrainement;
  }

  function nomMatCourt(m) { return m.id === 'maths' ? 'Maths' : m.nom; }

  function rendu(garder) {
    var e = etat(), s = ui.app.state, b = ui.app.banque, T = s.tentatives || [];
    var m = ui.mat(e.mat);
    var h = '<div class="contenu" style="max-width:1280px">' + 
      '<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start">' +
      '<div class="pile" style="flex:999 1 520px;gap:18px"><h1 class="titre">S\'entraîner</h1>';

    // matières
    h += '<div class="pastilles" role="group" aria-label="Matière">';
    ui.matieres().forEach(function (x) {
      var on = x.id === e.mat;
      var mt = null;
      try { mt = SFA.scoring.maitrise(T, b, { matiere: x.id }); } catch (er) { mt = null; }
      h += '<button type="button" class="choix-pilule" data-a="mat" data-v="' + esc(x.id) + '" aria-pressed="' + on + '" style="' + (on ? 'background:' + x.couleur + ';' : 'color:' + ui.encre(x.id) + ';') + '">' +
        esc(nomMatCourt(x)) + (mt !== null ? ' <span class="pct">' + ui.pct(mt) + '</span>' : '') + '</button>';
    });
    h += '</div>';

    // chapitres
    var nomMat = m.id === 'partie2' ? 'partie 2' : m.nom.toLowerCase();
    var tous = (m.chapitres || []).every(function (c) { return e.sel[c.id]; });
    h += '<div class="h-sec" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px"><h2 style="font-size:17px">Chapitres de ' + esc(nomMat) + '</h2>' +
      '<button type="button" class="lien-btn" style="font-size:13px" data-a="tout">' + (tous ? 'Tout décocher' : 'Tout cocher') + '</button></div>' +
      '<div class="grille" style="gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))">';
    (m.chapitres || []).forEach(function (c) {
      var on = !!e.sel[c.id];
      var stt = { total: 0, faites: 0 };
      try { stt = SFA.engine.stats(s, b, { chapitre: c.id }); } catch (er) { /* rien */ }
      var mt = null;
      try { mt = SFA.scoring.maitrise(T, b, { chapitre: c.id }); } catch (er) { mt = null; }
      var bas = mt !== null && mt < 0.5;
      h += '<button type="button" class="chap" data-a="chap" data-v="' + esc(c.id) + '" aria-pressed="' + on + '" style="' + (on ? 'border-color:' + m.couleur : '') + '">' +
        '<span class="haut"><span class="code" style="color:' + ui.encre(m.id) + '">' + esc(c.id) + '</span>' + (on ? '<span class="choisi" style="background:' + m.couleur + '">choisi</span>' : '') + '</span>' +
        '<span class="t">' + esc(c.titre) + '</span>' +
        '<span class="chap-rangee"><span class="barre h6" aria-hidden="true"><i style="width:' + Math.round((mt || 0) * 100) + '%;background:' + (bas ? 'var(--rouge)' : m.couleur) + '"></i></span>' +
        '<span style="font-size:12px;font-weight:800;color:' + (bas ? 'var(--rouge)' : 'var(--gris)') + '">' + (mt === null ? '–' : ui.pct(mt)) + '</span></span>' +
        '<span class="petit">' + (stt.total ? stt.total + ' question' + (stt.total > 1 ? 's' : '') + ' · ' + stt.faites + ' faite' + (stt.faites > 1 ? 's' : '') : 'bientôt des questions') + '</span></button>';
    });
    h += '</div>';

    // types
    h += '<div class="pile"><h2 style="font-size:17px">Type de question</h2><div class="pastilles" role="group" aria-label="Type de question">';
    (ui.ref().types || []).forEach(function (t) {
      h += '<button type="button" class="choix-type" data-a="type" data-v="' + esc(t.id) + '" aria-pressed="' + !!e.types[t.id] + '">' + esc(t.nom) + '</button>';
    });
    h += '</div><span class="petit">Aucun type coché : tous les types.</span></div>';

    // difficulté + jamais vues
    h += '<div class="rangee" style="gap:24px;align-items:flex-start"><div class="pile"><h2 style="font-size:17px" id="t-niv">Difficulté</h2><div class="segments" role="group" aria-labelledby="t-niv">';
    NIVEAUX.forEach(function (nv) { h += '<button type="button" data-a="niveau" data-v="' + nv[0] + '" aria-pressed="' + (e.niveau === nv[0]) + '">' + nv[1] + '</button>'; });
    h += '</div></div><div class="pile"><h2 style="font-size:17px">Questions</h2><label class="case"><input type="checkbox" data-c="jamais"' + (e.jamaisVues ? ' checked' : '') + '>Jamais vues en priorité</label></div></div>';
    h += '</div>';

    // panneau « Ta série »
    var nSel = (m.chapitres || []).filter(function (c) { return e.sel[c.id]; }).length;
    var tSel = (ui.ref().types || []).filter(function (t) { return e.types[t.id]; }).map(function (t) { return t.nom.toLowerCase(); });
    var resume = e.n + ' questions de ' + nomMat + ' · ' + (nSel ? nSel + ' chapitre' + (nSel > 1 ? 's' : '') : 'tous les chapitres') + ' · ' +
      (tSel.length ? tSel.join(', ') : 'tous les types') + ' · environ ' + Math.round(e.n * 1.5) + ' min';
    if (e.mode === 'erreurs') resume = 'Jusqu\'à ' + e.n + ' de tes erreurs en ' + nomMat + (nSel ? ' (' + nSel + ' chapitre' + (nSel > 1 ? 's' : '') + ')' : '') + ', la plus en retard d\'abord.';
    if (e.mode === 'concours') resume = '80 QCM en deux parties (sciences puis partie 2), sur 160. Les filtres ne s\'appliquent pas.';
    h += '<aside class="carte" style="flex:1 1 300px;align-self:flex-start;gap:16px" aria-label="Ta série"><span class="h" style="font-size:18px">Ta série</span>' +
      '<div class="pile" style="gap:8px"><span class="etiquette">Mode</span>';
    MODES.forEach(function (x) {
      h += '<button type="button" class="choix-bloc" data-a="mode" data-v="' + x[0] + '" aria-pressed="' + (e.mode === x[0]) + '"><b>' + esc(x[1]) + '</b><span>' + esc(x[2]) + '</span></button>';
    });
    h += '</div>';
    if (e.mode !== 'concours') {
      h += '<div class="pile" style="gap:8px"><span class="etiquette" id="t-taille">Nombre de questions</span><div class="tailles" role="group" aria-labelledby="t-taille">';
      TAILLES.forEach(function (n) { h += '<button type="button" data-a="taille" data-v="' + n + '" aria-pressed="' + (e.n === n) + '">' + n + '</button>'; });
      h += '</div></div>';
    }
    if (e.etroit) {
      var et = e.etroit;
      if (!et.n) {
        h += '<div class="encart-ambre" role="status"><b style="display:block;font-size:15px;margin-bottom:4px">' + esc(et.titre || 'Aucune question ne correspond') + '</b>' + esc(et.detail || '') + '</div>' +
          '<button type="button" class="btn sec" data-a="elargir">Élargir le filtre</button>';
      } else {
        h += '<div class="encart-ambre" role="status"><b style="display:block;font-size:15px;margin-bottom:4px">Seulement ' + et.n + ' question' + (et.n > 1 ? 's' : '') + ' correspond' + (et.n > 1 ? 'ent' : '') + '</b>' + esc(resume) + '</div>' +
          '<div class="rangee"><button type="button" class="btn" data-a="lancer-etroit">Lancer les ' + et.n + '</button><button type="button" class="btn sec" data-a="elargir">Élargir le filtre</button></div>';
      }
    } else {
      h += '<div class="note-info">' + esc(resume) + '</div>';
    }
    h += '<button type="button" class="btn grand plein" data-a="lancer">' + (e.mode === 'concours' ? 'Préparer le concours blanc' : 'Lancer la série') + '</button>' +
      '<span class="petit" style="text-align:center">' + (SFA.config.ILLIMITE ? 'Toutes les questions sont gratuites et illimitées' : 'Gratuit : ' + SFA.config.LIMITE_GRATUITE + ' questions par jour' + (isFinite(ui.restantGratuit()) ? ' (encore ' + ui.restantGratuit() + ' aujourd\'hui)' : '') + ' · illimité avec la prépa') + '</span></aside>';
    h += '</div></div>';

    function redessiner() { e.etroit = null; rendu(true); }
    ui.monter(h, {
      mat: function (el) { e.mat = el.getAttribute('data-v'); e.sel = {}; redessiner(); },
      chap: function (el) { var c = el.getAttribute('data-v'); e.sel[c] = !e.sel[c]; redessiner(); },
      tout: function () {
        var all = (m.chapitres || []).every(function (c) { return e.sel[c.id]; });
        e.sel = {};
        if (!all) (m.chapitres || []).forEach(function (c) { e.sel[c.id] = true; });
        redessiner();
      },
      type: function (el) { var t = el.getAttribute('data-v'); e.types[t] = !e.types[t]; redessiner(); },
      niveau: function (el) { e.niveau = el.getAttribute('data-v'); redessiner(); },
      mode: function (el) { e.mode = el.getAttribute('data-v'); redessiner(); },
      taille: function (el) { e.n = +el.getAttribute('data-v'); redessiner(); },
      elargir: function () { e.types = {}; e.niveau = 'melange'; e.sel = {}; redessiner(); },
      lancer: function () { lancer(false); },
      'lancer-etroit': function () { lancer(true); }
    }, {
      actif: 'entrainement', titre: 'S\'entraîner', garderFocus: !!garder,
      change: { jamais: function (el) { e.jamaisVues = !!el.checked; redessiner(); } }
    });
  }

  function lancer(accepterCourt) {
    var e = etat(), s = ui.app.state, b = ui.app.banque, m = ui.mat(e.mat);
    var chapitres = (m.chapitres || []).filter(function (c) { return e.sel[c.id]; }).map(function (c) { return c.id; });
    var types = Object.keys(e.types).filter(function (t) { return e.types[t]; });
    var titreChap = chapitres.length === 1 ? ' ' + chapitres[0] : '';
    var titreType = types.length === 1 ? ' · ' + ui.type(types[0]).toLowerCase() : '';
    if (e.mode === 'concours') { SFA.router.aller('/concours'); return; }
    if (!ui.peutCommencer()) { SFA.router.aller('/offre'); return; }
    if (e.mode === 'erreurs') {
      var r0 = SFA.engine.serieErreurs(s, b, { matiere: m.id, chapitres: chapitres }, e.n, ui.jour());
      if (!r0.ids.length) {
        e.etroit = { n: 0, titre: 'Aucune erreur à revoir ici', detail: 'Tu n\'as pas d\'erreur en cours dans ce choix. Change de matière ou lance une série libre.' };
        rendu(true);
        return;
      }
      ui.lancer('erreurs', r0.ids, { titre: 'Mes erreurs · ' + nomMatCourt(m) + titreChap, matiere: m.id, chapitres: chapitres });
      return;
    }
    var f = { matiere: m.id, chapitres: chapitres, types: types, niveau: e.niveau, jamaisVues: e.jamaisVues, date: ui.jour() };
    if (accepterCourt && e.etroit && e.etroit.ids) {
      ui.lancer(e.mode, e.etroit.ids, { titre: (e.mode === 'chrono' ? 'Chrono · ' : 'Série libre · ') + nomMatCourt(m) + titreChap + titreType, matiere: m.id, chapitres: chapitres, types: types });
      return;
    }
    var r = SFA.engine.serieLibre(s, b, f, e.n);
    if (!r.ids.length) {
      e.etroit = { n: 0, titre: 'Aucune question ne correspond', detail: r.disponibles === 0 ? 'Pas encore de question pour ce choix dans la banque.' : 'Tu as vu toutes les questions de ce choix ces 14 derniers jours.' };
      rendu(true);
      return;
    }
    if (r.manque > 0) {
      e.etroit = { n: r.ids.length, ids: r.ids };
      rendu(true);
      return;
    }
    ui.lancer(e.mode, r.ids, { titre: (e.mode === 'chrono' ? 'Chrono · ' : 'Série libre · ') + nomMatCourt(m) + titreChap + titreType + (e.mode === 'chrono' ? ' · ' + r.ids.length + ' questions' : ''), matiere: m.id, chapitres: chapitres, types: types });
  }

  ui.ecrans.entrainement = function (p) {
    var e = etat();
    if (p && p.matiere && ui.mat(p.matiere).chapitres.length) { if (e.mat !== p.matiere) e.sel = {}; e.mat = p.matiere; }
    e.etroit = null;
    rendu(false);
  };
})(typeof window !== 'undefined' ? window : globalThis);
