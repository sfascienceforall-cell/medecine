/* SFA QCM médecine · moteur de séries, plan, sujets de concours blanc, limite gratuite.
   Sans DOM. Script classique : window.SFA.engine et window.SFA.limites (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  var BLOCS = ['maths', 'physique', 'chimie', 'biologie', 'partie2'];
  var SCIENCES = ['maths', 'physique', 'chimie', 'biologie'];
  var MODES_LIBRES = ['jour', 'libre', 'chrono', 'erreurs'];

  function cfg(k, d) { var c = SFA.config; return c && c[k] !== undefined && c[k] !== null ? c[k] : d; }
  function U() { return SFA.util; }
  function S() { return SFA.scoring; }
  function idx(banque) { return U().index(banque); }
  function modele(q) { return (q && q.origine && q.origine.modele) || null; }

  /* ---------- banque ---------- */

  function reservees(banque) {
    var r = {};
    ((banque && banque.sujets) || []).forEach(function (s) { (s || []).forEach(function (id) { r[id] = true; }); });
    return r;
  }

  /* Questions utilisables à l'entraînement : jamais une question de sujet de concours blanc, ni une retirée. */
  function utilisables(banque) {
    var r = reservees(banque);
    return ((banque && banque.questions) || []).filter(function (q) {
      return !q.cb && !r[q.id] && q.statut !== 'retiree' && !q.retiree;
    });
  }

  function matiere(banque, id) {
    var ms = (banque && banque.referentiel && banque.referentiel.matieres) || [];
    for (var i = 0; i < ms.length; i++) if (ms[i].id === id) return ms[i];
    return null;
  }

  function chapitre(banque, id) {
    var ms = (banque && banque.referentiel && banque.referentiel.matieres) || [];
    for (var i = 0; i < ms.length; i++) {
      for (var j = 0; j < ms[i].chapitres.length; j++) {
        var c = ms[i].chapitres[j];
        if (c.id === id) {
          return { id: c.id, titre: c.titre, matiere: ms[i].id, nomMatiere: ms[i].nom,
            couleur: ms[i].couleur, encre: ms[i].encre, poids: poidsChapitre(ms[i], c) };
        }
      }
    }
    return null;
  }

  /* Poids d'un chapitre = nombre de QCM attendus au concours : chapitre.poids s'il existe,
     sinon n_concours réparti entre les chapitres (partie 2 : 30 pour les K, 10 pour les R). */
  function poidsChapitre(m, c) {
    if (typeof c.poids === 'number') return c.poids;
    if (m.id === 'partie2') {
      var fam = c.id.charAt(0);
      var nFam = m.chapitres.filter(function (x) { return x.id.charAt(0) === fam; }).length || 1;
      return (fam === 'K' ? 30 : fam === 'R' ? 10 : (m.n_concours || 40) / m.chapitres.length) / nFam;
    }
    return (m.n_concours || 10) / (m.chapitres.length || 1);
  }

  /* ---------- historique ---------- */

  function derniereVue(state) {
    var v = {};
    ((state && state.tentatives) || []).forEach(function (t) { if (!v[t.q] || t.d > v[t.q]) v[t.q] = t.d; });
    return v;
  }

  /* Niveau visé dans un chapitre : niveau moyen des 10 dernières tentatives (2 sans données),
     +1 si plus de 80 % de réussite, −1 si moins de 40 % (au moins 5 tentatives). */
  function niveauCible(state, banque, chap) {
    var I = idx(banque), T = (state && state.tentatives) || [], sel = [];
    for (var i = T.length - 1; i >= 0 && sel.length < 10; i--) {
      var q = I[T[i].q];
      if (q && q.chapitre === chap) sel.push({ ok: T[i].ok, nv: q.niveau || 2 });
    }
    if (!sel.length) return 2;
    var somme = 0, ok = 0;
    sel.forEach(function (x) { somme += x.nv; if (x.ok) ok++; });
    var cur = Math.round(somme / sel.length), tx = ok / sel.length;
    if (sel.length >= 5) { if (tx > 0.8) cur++; else if (tx < 0.4) cur--; }
    return Math.max(1, Math.min(3, cur));
  }

  /* ---------- outils de tirage ---------- */

  // Questions trop proches l'une de l'autre (même idée, même piège) : jamais deux du même groupe dans une série.
  function groupeProche(q) {
    var G = cfg('GROUPES_PROCHES', []) || [];
    for (var i = 0; i < G.length; i++) if (G[i].indexOf(q.id) >= 0) return 'proche-' + i;
    return null;
  }

  function Selection(n) {
    this.n = n; this.ids = []; this.pris = {}; this.mod = {}; this.proches = {};
    this.max = cfg('MAX_PAR_MODELE', 2);
  }
  Selection.prototype.peut = function (q) {
    if (!q || this.pris[q.id]) return false;
    var g = groupeProche(q);
    if (g && this.proches[g]) return false;
    var m = modele(q);
    return !(m && (this.mod[m] || 0) >= this.max);
  };
  Selection.prototype.ajouter = function (q) {
    if (this.ids.length >= this.n || !this.peut(q)) return false;
    this.ids.push(q.id); this.pris[q.id] = true;
    var m = modele(q);
    if (m) this.mod[m] = (this.mod[m] || 0) + 1;
    var g = groupeProche(q);
    if (g) this.proches[g] = true;
    return true;
  };
  Selection.prototype.remplir = function (liste, limite) {
    var avant = this.ids.length, k = 0;
    for (var i = 0; i < liste.length && this.ids.length < this.n; i++) {
      if (limite !== undefined && k >= limite) break;
      if (this.ajouter(liste[i])) k++;
    }
    return this.ids.length - avant;
  };
  Selection.prototype.plein = function () { return this.ids.length >= this.n; };

  /* Mélange puis trie par écart au niveau visé de chaque chapitre (tri stable). */
  function trierAdaptatif(qs, state, banque, rng) {
    var cible = {};
    var a = U().melanger(qs, rng).map(function (q, i) {
      if (cible[q.chapitre] === undefined) cible[q.chapitre] = niveauCible(state, banque, q.chapitre);
      return { q: q, i: i, d: Math.abs((q.niveau || 2) - cible[q.chapitre]) };
    });
    a.sort(function (x, y) { return x.d - y.d || x.i - y.i; });
    return a.map(function (x) { return x.q; });
  }

  /* Au moins 2 types de question par tranche de 5 (quand la série le permet). */
  function diversifierTypes(ids, banque) {
    var I = idx(banque), a = ids.slice();
    function ty(k) { return I[a[k]] ? I[a[k]].type : ''; }
    function nbTypes(s, e, rempl, t) {
      var vu = {}, n = 0;
      for (var k = s; k < e; k++) { var x = k === rempl ? t : ty(k); if (!vu[x]) { vu[x] = 1; n++; } }
      return n;
    }
    for (var s = 0; s < a.length; s += 5) {
      var e = Math.min(s + 5, a.length);
      if (e - s < 2 || nbTypes(s, e) >= 2) continue;
      var t0 = ty(s), j, fait = false;
      for (j = e; j < a.length && !fait; j++) {
        if (ty(j) !== t0) { var x = a[j]; a[j] = a[e - 1]; a[e - 1] = x; fait = true; }
      }
      for (j = 0; j < s && !fait; j++) {
        if (ty(j) === t0) continue;
        var ts = Math.floor(j / 5) * 5, te = Math.min(ts + 5, a.length);
        if (nbTypes(ts, te, j, t0) >= 2) { var y = a[j]; a[j] = a[e - 1]; a[e - 1] = y; fait = true; }
      }
    }
    return a;
  }

  /* Choix varié : tour à tour dans chaque chapitre (ordre des chapitres et des questions mélangé). */
  function choisirVarie(qs, k, rng, sel) {
    var parChap = {}, chaps = [];
    U().melanger(qs, rng).forEach(function (q) {
      if (!parChap[q.chapitre]) { parChap[q.chapitre] = []; chaps.push(q.chapitre); }
      parChap[q.chapitre].push(q);
    });
    sel = sel || new Selection(k);
    var limite = sel.ids.length + k, encore = true;
    while (encore && sel.ids.length < limite && !sel.plein()) {
      encore = false;
      for (var i = 0; i < chaps.length && sel.ids.length < limite; i++) {
        var l = parChap[chaps[i]];
        while (l.length) { var q = l.shift(); if (sel.ajouter(q)) { encore = true; break; } }
        if (l.length) encore = true;
      }
    }
    return sel;
  }

  function tailleJour(state) {
    var t = state && state.profil && state.profil.tempsJour;
    var m = cfg('SERIE_JOUR', {});
    return m[t] || cfg('SERIE_JOUR_DEFAUT', 10);
  }

  /* ---------- priorités et plan ---------- */

  function prioriteChapitres(state, banque, date) {
    date = U().jour(date);
    var I = idx(banque), dernier = {}, dispo = {};
    ((state && state.tentatives) || []).forEach(function (t) {
      var q = I[t.q];
      if (q && (!dernier[q.chapitre] || t.d > dernier[q.chapitre])) dernier[q.chapitre] = t.d;
    });
    utilisables(banque).forEach(function (q) { dispo[q.chapitre] = (dispo[q.chapitre] || 0) + 1; });
    var abandon = cfg('JOURS_ABANDON_CHAPITRE', 10), out = [];
    ((banque && banque.referentiel && banque.referentiel.matieres) || []).forEach(function (m) {
      m.chapitres.forEach(function (c) {
        if (!dispo[c.id]) return;
        var mt = S().maitrise((state && state.tentatives) || [], banque, { chapitre: c.id });
        var poids = poidsChapitre(m, c);
        var vieux = !dernier[c.id] || U().ecartJours(dernier[c.id], date) >= abandon;
        out.push({
          chapitre: c.id, matiere: m.id, titre: c.titre, maitrise: mt, poids: poids,
          questions: dispo[c.id], dernier: dernier[c.id] || null,
          priorite: poids * (1 - (mt === null ? 0.5 : mt)) * (vieux ? 1.3 : 1)
        });
      });
    });
    out.sort(function (a, b) { return b.priorite - a.priorite || (a.chapitre < b.chapitre ? -1 : 1); });
    return out;
  }

  /* Les k premiers chapitres prioritaires, une seule fois chaque matière tant que possible. */
  function topVarie(prio, k, exclus) {
    exclus = exclus || {};
    var out = [], mats = {};
    prio.forEach(function (p) {
      if (out.length < k && !exclus[p.chapitre] && !mats[p.matiere]) { out.push(p); mats[p.matiere] = 1; }
    });
    prio.forEach(function (p) {
      if (out.length < k && !exclus[p.chapitre] && out.indexOf(p) < 0) out.push(p);
    });
    return out;
  }

  function plan(state, banque, date) {
    var prio = prioriteChapitres(state, banque, date), pris = {}, semaines = [];
    var parJour = tailleJour(state);
    for (var s = 1; s <= 3; s++) {
      var ch = topVarie(prio, 3, pris);
      ch.forEach(function (p) { pris[p.chapitre] = 1; });
      var noms = ch.map(function (p) { return p.titre + ' (' + p.chapitre + ')'; });
      semaines.push({
        semaine: s,
        chapitres: ch.map(function (p) { return p.chapitre; }),
        titre: ch.length ? ch.map(function (p) { return p.titre; }).join(' · ') : 'Série du jour',
        texte: ch.length
          ? 'Environ ' + parJour + ' questions par jour sur ' + listeFr(noms) + ', puis tes erreurs à revoir.'
          : 'Environ ' + parJour + ' questions par jour avec la série du jour.'
      });
    }
    semaines.push({
      semaine: 4, chapitres: [],
      titre: 'Révision et concours blanc',
      texte: 'Tes erreurs des trois semaines jusqu’à ce qu’elles soient acquises, puis un concours blanc complet.'
    });
    return semaines;
  }

  function listeFr(l) {
    if (l.length <= 1) return l.join('');
    return l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
  }

  /* ---------- séries ---------- */

  /* Série du jour : 40 % chapitres prioritaires, 30 % erreurs dues, 20 % jamais vues, 10 % maîtrisé.
     Déterministe pour un même état et un même jour. */
  function serieDuJour(state, banque, n, date) {
    n = n || tailleJour(state);
    date = U().jour(date);
    var T = (state && state.tentatives) || [];
    var rng = U().rng('jour|' + date + '|' + T.length);
    var I = idx(banque), pool = utilisables(banque), dansPool = {};
    pool.forEach(function (q) { dansPool[q.id] = true; });
    var vues = derniereVue(state), jours = cfg('JOURS_SANS_REVOIR', 14);
    var srs = (state && state.srs) || {};
    function recente(q) { return vues[q.id] && U().ecartJours(vues[q.id], date) < jours; }
    var frais = pool.filter(function (q) { return !recente(q); });

    var qErr = Math.round(n * 0.3), qPrio = Math.round(n * 0.4), qNeuf = Math.round(n * 0.2);
    var qMait = Math.max(0, n - qErr - qPrio - qNeuf);
    var sel = new Selection(n);

    // 30 % erreurs dues (exemptées de la règle des 14 jours), la plus en retard d'abord
    var dues = SFA.srs.dues(state || {}, date).filter(function (id) { return dansPool[id]; })
      .map(function (id) { return I[id]; });
    sel.remplir(dues, qErr);

    // 40 % chapitres prioritaires (un par matière tant que possible), tour à tour, niveau adaptatif
    var top = topVarie(prioriteChapitres(state, banque, date), 3);
    var listes = top.map(function (p) {
      return trierAdaptatif(frais.filter(function (q) { return q.chapitre === p.chapitre; }), state, banque, rng);
    });
    var k = 0, avance = true;
    while (k < qPrio && avance && !sel.plein()) {
      avance = false;
      for (var i = 0; i < listes.length && k < qPrio; i++) {
        while (listes[i].length) {
          if (sel.ajouter(listes[i].shift())) { k++; avance = true; break; }
        }
      }
    }

    // 20 % jamais vues
    var neuves = trierAdaptatif(pool.filter(function (q) { return !vues[q.id]; }), state, banque, rng);
    sel.remplir(neuves, qNeuf);

    // 10 % maîtrisé : déjà vues, pas en cours d'erreur, chapitres les mieux maîtrisés d'abord
    var mt = {};
    var acquis = U().melanger(frais.filter(function (q) {
      return vues[q.id] && !(srs[q.id] && !srs[q.id].acquise);
    }), rng).map(function (q, j) {
      if (mt[q.chapitre] === undefined) mt[q.chapitre] = S().maitrise(T, banque, { chapitre: q.chapitre }) || 0;
      return { q: q, j: j };
    });
    acquis.sort(function (a, b) { return mt[b.q.chapitre] - mt[a.q.chapitre] || a.j - b.j; });
    sel.remplir(acquis.map(function (x) { return x.q; }), qMait);

    // Compléter : autres erreurs dues, chapitres prioritaires, jamais vues, tout le reste non récent,
    // puis en dernier recours des questions vues récemment (les plus anciennes d'abord).
    sel.remplir(dues);
    listes.forEach(function (l) { sel.remplir(l); });
    sel.remplir(neuves);
    sel.remplir(trierAdaptatif(frais, state, banque, rng));
    if (!sel.plein()) {
      var recentes = U().melanger(pool.filter(recente), rng);
      recentes.sort(function (a, b) { return vues[a.id] < vues[b.id] ? -1 : vues[a.id] > vues[b.id] ? 1 : 0; });
      sel.remplir(recentes);
    }
    return diversifierTypes(U().melanger(sel.ids, rng), banque);
  }

  /* Série libre (aussi pour le mode chrono). f = {matiere, chapitres[], types[],
     niveau:'facile'(1)|'melange'(tous, adaptatif)|'concours'(3), jamaisVues:bool (en priorité),
     graine?, date?}. Renvoie {ids, manque, disponibles, jamaisVues}. */
  function serieLibre(state, banque, f, n) {
    f = f || {};
    n = n || 10;
    var date = U().jour(f.date);
    var niveaux = f.niveau === 'facile' ? [1] : f.niveau === 'concours' ? [3] : null;
    var pool = utilisables(banque).filter(function (q) {
      return S().correspond(q, { matiere: f.matiere, chapitres: f.chapitres, types: f.types }) &&
        (!niveaux || niveaux.indexOf(q.niveau) >= 0);
    });
    var rng = U().rng(f.graine !== undefined && f.graine !== null ? f.graine : Date.now() + ':' + Math.random());
    var vues = derniereVue(state), jours = cfg('JOURS_SANS_REVOIR', 14);
    function recente(q) { return vues[q.id] && U().ecartJours(vues[q.id], date) < jours; }
    function ordonner(l) { return niveaux ? U().melanger(l, rng) : trierAdaptatif(l, state, banque, rng); }
    var sel = new Selection(n);
    var nonVues = pool.filter(function (q) { return !vues[q.id]; });
    if (f.jamaisVues) sel.remplir(ordonner(nonVues));
    sel.remplir(ordonner(pool.filter(function (q) { return !recente(q); })));
    var rec = U().melanger(pool.filter(recente), rng);
    rec.sort(function (a, b) { return vues[a.id] < vues[b.id] ? -1 : vues[a.id] > vues[b.id] ? 1 : 0; });
    sel.remplir(rec);
    return {
      ids: diversifierTypes(U().melanger(sel.ids, rng), banque),
      manque: Math.max(0, n - sel.ids.length),
      disponibles: pool.length,
      jamaisVues: nonVues.length
    };
  }

  /* Mode « erreurs » : erreurs non acquises, dues d'abord. f = {matiere, chapitres[]}. */
  function serieErreurs(state, banque, f, n, date) {
    f = f || {};
    n = n || 10;
    var I = idx(banque), u = {};
    utilisables(banque).forEach(function (q) { u[q.id] = true; });
    var ids = SFA.srs.erreurs(state || {}).filter(function (id) {
      return u[id] && S().correspond(I[id], { matiere: f.matiere, chapitres: f.chapitres });
    });
    var sel = new Selection(n);
    sel.remplir(ids.map(function (id) { return I[id]; }));
    return { ids: diversifierTypes(sel.ids, banque), manque: Math.max(0, n - sel.ids.length), disponibles: ids.length };
  }

  /* Test de positionnement : 4 questions par bloc (niveaux 1, 2, 2, 3), chapitres variés, ordre fixe. */
  function positionnement(banque) {
    var rng = U().rng('positionnement'), pool = utilisables(banque), out = [];
    BLOCS.forEach(function (b) {
      var cands = U().melanger(pool.filter(function (q) { return q.matiere === b; }), rng);
      var pris = {}, chaps = {};
      [1, 2, 2, 3].forEach(function (nv) {
        var best = null, score = Infinity;
        cands.forEach(function (q) {
          if (pris[q.id]) return;
          var s = Math.abs((q.niveau || 2) - nv) * 2 + (chaps[q.chapitre] ? 1 : 0);
          if (s < score) { score = s; best = q; }
        });
        if (best) { pris[best.id] = true; chaps[best.chapitre] = true; out.push(best.id); }
      });
    });
    return out;
  }

  /* Sujet de concours blanc n° num (1, 2, 3…). Pris dans banque.sujets[num − 1] ; si la banque n'en a pas,
     un sujet « improvisé » (complet:false, improvise:true) est tiré de toute la banque, même s'il est court. */
  function sujet(banque, num) {
    num = num || 1;
    var I = idx(banque), s = banque && banque.sujets && banque.sujets[num - 1];
    var p1 = [], p2 = [];
    if (s && s.length) {
      s.forEach(function (id) {
        var q = I[id];
        if (!q) return;
        (q.matiere === 'partie2' ? p2 : p1).push(id);
      });
      return { num: num, partie1: p1, partie2: p2, complet: p1.length === 40 && p2.length === 40, improvise: false };
    }
    var rng = U().rng('sujet|' + num);
    var qs = ((banque && banque.questions) || []).filter(function (q) { return q.statut !== 'retiree' && !q.retiree && !q.hors_programme; });
    SCIENCES.forEach(function (m) {
      p1 = p1.concat(choisirVarie(qs.filter(function (q) { return q.matiere === m; }), 10, rng).ids);
    });
    var sel = new Selection(40);
    choisirVarie(qs.filter(function (q) { return q.matiere === 'partie2' && q.chapitre.charAt(0) === 'K'; }), 30, rng, sel);
    choisirVarie(qs.filter(function (q) { return q.matiere === 'partie2' && q.chapitre.charAt(0) === 'R'; }), 10, rng, sel);
    p2 = sel.ids;
    return { num: num, partie1: p1, partie2: p2, complet: false, improvise: true };
  }

  function nombreSujets(banque) { return ((banque && banque.sujets) || []).length; }

  /* ---------- enregistrement d'une réponse ---------- */

  /* rep = {q:'id', r:-1|0..3 (null = vide), c:0|1 (1 = « j'hésite »), t:secondes, m:mode}.
     Ajoute la tentative, met à jour la répétition espacée et state.notesJour[jour] (note prévue).
     Ne compte PAS la limite gratuite : appelle SFA.limites.compter(state, 1) toi-même. Ne sauve pas. */
  function enregistrer(state, banque, rep, maintenant) {
    var q = idx(banque)[rep && rep.q];
    if (!q) return null;
    var r = (rep.r === null || rep.r === undefined || rep.r < 0) ? -1 : rep.r;
    var d = U().jour(maintenant);
    var t = {
      q: q.id, v: q.version || 1, r: r, ok: r === q.bonne, c: rep.c ? 1 : 0,
      t: Math.max(0, Math.round(rep.t || 0)), d: d, h: U().iso(maintenant), m: rep.m || 'libre'
    };
    if (!Array.isArray(state.tentatives)) state.tentatives = [];
    state.tentatives.push(t);
    SFA.srs.apresReponse(state, q.id, t.ok, t.c, d);
    if (!state.notesJour) state.notesJour = {};
    state.notesJour[d] = S().notePrevue(state, banque).note;
    return t;
  }

  /* Démarre une série (state.serie) ; l'interface remplit ensuite serie.reponses et serie.i. */
  function demarrerSerie(state, mode, ids, filtres, maintenant) {
    state.serie = { mode: mode, ids: ids.slice(), i: 0, reponses: {}, debut: U().iso(maintenant), filtres: filtres || null };
    return state.serie;
  }

  /* ---------- statistiques pour les écrans ---------- */

  /* Totaux sur un filtre (voir SFA.scoring.correspond) : {n, J, F, V, taux, tempsMoyen, faites, total, jamaisVues}. */
  function stats(state, banque, filtre) {
    var I = idx(banque), sel = [], faites = {}, temps = 0;
    ((state && state.tentatives) || []).forEach(function (t) {
      var q = I[t.q];
      if (!q || !S().correspond(q, filtre)) return;
      sel.push(t); faites[t.q] = true; temps += t.t || 0;
    });
    var c = S().compter(sel), total = 0, nf = 0;
    utilisables(banque).forEach(function (q) {
      if (!S().correspond(q, filtre)) return;
      total++;
      if (faites[q.id]) nf++;
    });
    return {
      n: c.n, J: c.J, F: c.F, V: c.V,
      taux: c.n ? c.J / c.n : null,
      tempsMoyen: c.n ? temps / c.n : null,
      faites: nf, total: total, jamaisVues: total - nf
    };
  }

  /* Fiche d'un chapitre : stats, maîtrise, maîtrise par notion, notions ratées (les plus fréquentes d'abord). */
  function ficheChapitre(state, banque, chap) {
    var T = (state && state.tentatives) || [], I = idx(banque);
    var st = stats(state, banque, { chapitre: chap });
    var notions = {}, ratees = {};
    utilisables(banque).forEach(function (q) {
      if (q.chapitre === chap) (q.notions || []).forEach(function (no) { notions[no] = true; });
    });
    T.forEach(function (t) {
      var q = I[t.q];
      if (!q || q.retiree || q.chapitre !== chap || t.ok) return;
      (q.notions || []).forEach(function (no) { ratees[no] = (ratees[no] || 0) + 1; });
    });
    st.chapitre = chapitre(banque, chap);
    st.maitrise = S().maitrise(T, banque, { chapitre: chap });
    st.notions = Object.keys(notions).sort().map(function (no) {
      return { notion: no, maitrise: S().maitrise(T, banque, { chapitre: chap, notion: no }) };
    });
    st.erreursNotions = Object.keys(ratees).map(function (no) { return { notion: no, n: ratees[no] }; })
      .sort(function (a, b) { return b.n - a.n || (a.notion < b.notion ? -1 : 1); });
    return st;
  }

  /* Jours d'affilée avec au moins une réponse (aujourd'hui pas encore fait : on compte jusqu'à hier). */
  function joursAffilee(state, date) {
    date = U().jour(date);
    var jours = {};
    ((state && state.tentatives) || []).forEach(function (t) { jours[t.d] = true; });
    var d = jours[date] ? date : U().ajouterJours(date, -1), n = 0;
    while (jours[d]) { n++; d = U().ajouterJours(d, -1); }
    return n;
  }

  /* Semaine en cours, du lundi au dimanche : [{jour, n, J}]. */
  function semaine(state, date) {
    var l = U().lundi(date), out = [], pos = {};
    for (var i = 0; i < 7; i++) { var j = U().ajouterJours(l, i); pos[j] = i; out.push({ jour: j, n: 0, J: 0 }); }
    ((state && state.tentatives) || []).forEach(function (t) {
      if (pos[t.d] === undefined) return;
      out[pos[t.d]].n++;
      if (t.ok) out[pos[t.d]].J++;
    });
    return out;
  }

  /* Objectif : {note, objectif, manque, parSemaine (null si pas assez d'historique), date (null si le rythme
     ne progresse pas), avantConcours}. Le rythme compare la note prévue d'aujourd'hui à celle d'il y a ≥ 7 jours. */
  function estimationObjectif(state, banque, date) {
    date = U().jour(date);
    var np = S().notePrevue(state, banque), obj = (state && state.profil && state.profil.objectif) || 110;
    var manque = Math.max(0, obj - np.note), nj = (state && state.notesJour) || {};
    var limite = U().ajouterJours(date, -7), ref = null;
    Object.keys(nj).forEach(function (j) { if (j <= limite && (ref === null || j > ref)) ref = j; });
    var parSemaine = null, cible = null;
    if (ref !== null) {
      var jours = Math.max(7, U().ecartJours(ref, date));
      parSemaine = (np.note - nj[ref]) / jours * 7;
      if (manque === 0) cible = date;
      else if (parSemaine > 0) cible = U().ajouterJours(date, Math.ceil(manque / parSemaine * 7));
    }
    var dc = cfg('DATE_CONCOURS', null);
    return {
      note: np.note, large: np.large, objectif: obj, manque: manque, parSemaine: parSemaine, date: cible,
      avantConcours: cible !== null && (!dc || cible <= dc)
    };
  }

  var engine = {
    BLOCS: BLOCS, SCIENCES: SCIENCES,
    utilisables: utilisables, reservees: reservees, matiere: matiere, chapitre: chapitre, poidsChapitre: poidsChapitre,
    niveauCible: niveauCible, diversifierTypes: diversifierTypes,
    serieDuJour: serieDuJour, serieLibre: serieLibre, serieErreurs: serieErreurs, tailleJour: tailleJour,
    positionnement: positionnement, sujet: sujet, nombreSujets: nombreSujets,
    prioriteChapitres: prioriteChapitres, plan: plan,
    enregistrer: enregistrer, demarrerSerie: demarrerSerie,
    stats: stats, ficheChapitre: ficheChapitre, joursAffilee: joursAffilee, semaine: semaine,
    estimationObjectif: estimationObjectif
  };

  /* ---------- limite gratuite ---------- */

  function jourLimite(maintenant) { return U().jourDecale(maintenant, cfg('HEURE_RESET', 4)); }

  var limites = {
    MODES: MODES_LIBRES, // modes qui comptent (le concours blanc et le positionnement ne comptent pas)
    jour: jourLimite,
    restant: function (state, maintenant) {
      var L = cfg('LIMITE_GRATUITE', 20);
      if (cfg('ILLIMITE', false) || !L) return Infinity;
      var g = (state && state.gratuit) || {};
      var pris = g.jour === jourLimite(maintenant) ? (g.n || 0) : 0;
      return Math.max(0, L - pris);
    },
    /* Une nouvelle série peut-elle commencer ? (une série commencée se termine toujours) */
    peutCommencer: function (state, maintenant) { return limites.restant(state, maintenant) > 0; },
    /* Compte n questions (1 par défaut) ; remet à zéro si le jour de limite a changé. Renvoie le total du jour. */
    compter: function (state, n, maintenant) {
      var j = jourLimite(maintenant);
      if (!state.gratuit || state.gratuit.jour !== j) state.gratuit = { jour: j, n: 0 };
      state.gratuit.n += (n === undefined || n === null) ? 1 : n;
      return state.gratuit.n;
    },
    /* Prochaine remise à zéro (Date locale, HEURE_RESET h). */
    prochainReset: function (maintenant) {
      var d = U().versDate(maintenant), h = cfg('HEURE_RESET', 4);
      var r = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0, 0);
      if (d.getTime() >= r.getTime()) r = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, h, 0, 0, 0);
      return r;
    }
  };

  SFA.engine = engine;
  SFA.limites = limites;
  if (typeof module !== 'undefined' && module.exports) module.exports = { engine: engine, limites: limites };
})(typeof window !== 'undefined' ? window : globalThis);
