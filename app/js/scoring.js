/* SFA QCM médecine · cotation, maîtrise et note prévue.
   Cotation du concours : juste +1 question, faux −1/3, vide 0 ; une question vaut 2 points, total sur 160.
   Script classique : window.SFA.scoring (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  var BLOCS = ['maths', 'physique', 'chimie', 'biologie', 'partie2'];
  var N_CONCOURS = { maths: 10, physique: 10, chimie: 10, biologie: 10, partie2: 40 };
  var DEFAUT = { j: 0.5, f: 0.25, v: 0.25 };

  function cfg(k, d) { var c = SFA.config; return c && c[k] !== undefined && c[k] !== null ? c[k] : d; }
  function idx(banque) { return SFA.util.index(banque); }
  function borne(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function estVide(t) { return t.r === -1 || t.r === null || t.r === undefined; }

  /* Une question correspond-elle au filtre ? filtre : fonction(q) ou objet
     {matiere, bloc:'sciences'|'partie2', chapitre, chapitres[], notion, type, types[], niveau}. */
  function correspond(q, f) {
    if (!f) return true;
    if (typeof f === 'function') return !!f(q);
    if (f.matiere && q.matiere !== f.matiere) return false;
    if (f.bloc && (f.bloc === 'partie2') !== (q.matiere === 'partie2')) return false;
    if (f.chapitre && q.chapitre !== f.chapitre) return false;
    if (f.chapitres && f.chapitres.length && f.chapitres.indexOf(q.chapitre) < 0) return false;
    if (f.notion && (!q.notions || q.notions.indexOf(f.notion) < 0)) return false;
    if (f.type && q.type !== f.type) return false;
    if (f.types && f.types.length && f.types.indexOf(q.type) < 0) return false;
    if (f.niveau && typeof f.niveau === 'number' && q.niveau !== f.niveau) return false;
    return true;
  }

  function compter(tentatives) {
    var c = { J: 0, F: 0, V: 0, n: 0 };
    (tentatives || []).forEach(function (t) {
      c.n++;
      if (t.ok) c.J++; else if (estVide(t)) c.V++; else c.F++;
    });
    return c;
  }

  function points(tentatives) { var c = compter(tentatives); return c.J - c.F / 3; }
  function noteConcours(J, F) { return 2 * (J - F / 3); }

  /* Test de positionnement : (J − F/3) / n × 160, borné et arrondi. */
  function notePositionnement(J, F, n) {
    n = n || 20;
    return Math.round(borne((J - F / 3) / n * 160, 0, 160));
  }

  function facteurNiveau(nv) { return nv === 3 ? 1.2 : nv === 1 ? 0.8 : 1; }

  /* Maîtrise 0..1 sur les 30 dernières tentatives du filtre (la plus récente pèse 1, puis 0,93^k).
     Une réussite vaut 1,2 au niveau 3, 1 au niveau 2, 0,8 au niveau 1 ; résultat plafonné à 1.
     null s'il y a moins de 5 tentatives. */
  function maitrise(tentatives, banque, filtre) {
    var I = idx(banque), fen = cfg('MAITRISE_FENETRE', 30), dec = cfg('MAITRISE_DECROISSANCE', 0.93);
    var num = 0, den = 0, k = 0;
    for (var i = (tentatives || []).length - 1; i >= 0 && k < fen; i--) {
      var t = tentatives[i], q = I[t.q];
      if (!q || !correspond(q, filtre)) continue;
      var w = Math.pow(dec, k);
      den += w;
      if (t.ok) num += w * facteurNiveau(q.niveau);
      k++;
    }
    if (k < cfg('MAITRISE_MIN', 5)) return null;
    return Math.min(1, num / den);
  }

  function taux(sel) {
    var c = compter(sel), n = c.n || 1;
    return { j: c.J / n, f: c.F / n, v: c.V / n, n: c.n };
  }

  /* Note prévue sur 160. */
  function notePrevue(state, banque) {
    var I = idx(banque);
    var T = (state && state.tentatives) || [];
    var fen = cfg('NOTE_FENETRE', 100), min = cfg('NOTE_MIN_BLOC', 20);
    var parBloc = {}, posit = {}, total = 0;
    BLOCS.forEach(function (b) { parBloc[b] = []; posit[b] = []; });
    for (var i = T.length - 1; i >= 0; i--) {
      var t = T[i], q = I[t.q];
      if (!q || !parBloc[q.matiere]) continue;
      total++;
      if (parBloc[q.matiere].length < fen) parBloc[q.matiere].push(t);
      if (t.m === 'positionnement') posit[q.matiere].push(t);
    }
    var nc = {};
    ((banque && banque.referentiel && banque.referentiel.matieres) || []).forEach(function (m) {
      if (typeof m.n_concours === 'number') nc[m.id] = m.n_concours;
    });
    var p = state && state.profil && state.profil.positionnement;
    var aPosit = false, large = false, note = 0, blocs = {};
    BLOCS.forEach(function (b) {
      var r, source;
      if (parBloc[b].length >= min) { r = taux(parBloc[b]); source = 'tentatives'; }
      else {
        large = true;
        if (posit[b].length) { r = taux(posit[b]); r.n = parBloc[b].length; source = 'positionnement'; aPosit = true; }
        else if (p && (p.J + p.F + p.V) > 0) {
          var s = p.J + p.F + p.V;
          r = { j: p.J / s, f: p.F / s, v: p.V / s, n: parBloc[b].length }; source = 'positionnement'; aPosit = true;
        } else { r = { j: DEFAUT.j, f: DEFAUT.f, v: DEFAUT.v, n: parBloc[b].length }; source = 'defaut'; }
      }
      var n = nc[b] || N_CONCOURS[b];
      r.points = 2 * n * (r.j - r.f / 3);
      r.sur = 2 * n;
      r.source = source;
      blocs[b] = r;
      note += r.points;
    });
    return {
      note: Math.round(borne(note, 0, 160)),
      large: large,
      blocs: blocs,
      n: total,
      reponsesManquantes: (aPosit || (p && p.note != null)) ? 0 : Math.max(0, min - total)
    };
  }

  /* Gain moyen (en questions) à répondre au hasard parmi k propositions restantes. */
  function gainAbstention(k) {
    if (!(k >= 1)) return 0;
    return (4 - k) / (3 * k);
  }

  function hesitations(tentatives) {
    return (tentatives || []).filter(function (t) { return t.c === 1 && !estVide(t); });
  }

  /* Bilan des réponses données avec « j'hésite » : bilan en questions (×2 pour des points). */
  function bilanHesitations(tentatives) {
    var c = compter(hesitations(tentatives));
    return { n: c.n, J: c.J, F: c.F, bilan: c.J - c.F / 3, points: 2 * (c.J - c.F / 3) };
  }

  /* Ce qu'auraient rapporté (en questions, ×2 pour des points) nVides réponses données au taux
     de réussite des hésitations. null s'il y a moins de 15 hésitations. */
  function gainVides(tentatives, nVides) {
    var h = hesitations(tentatives);
    if (h.length < 15) return null;
    var r = compter(h).J / h.length;
    return (nVides || 0) * (4 * r - 1) / 3;
  }

  /* Correction d'une série ou d'un sujet. reponses : {qid: {r, c, t}} ou {qid: r} ; une question
     sans réponse compte vide. Renvoie {J, F, V, n, points, note, parBloc, couts}. */
  function corriger(banque, ids, reponses) {
    var I = idx(banque);
    reponses = reponses || {};
    var res = { J: 0, F: 0, V: 0, n: 0, points: 0, note: 0, parBloc: {}, couts: [] };
    var couts = {};
    (ids || []).forEach(function (id) {
      var q = I[id];
      if (!q) return;
      var x = reponses[id];
      var r = x === undefined || x === null ? -1 : (typeof x === 'object' ? x.r : x);
      if (r === null || r === undefined) r = -1;
      var b = res.parBloc[q.matiere] || (res.parBloc[q.matiere] = { j: 0, f: 0, v: 0, n: 0, points: 0, note: 0 });
      res.n++; b.n++;
      if (r === -1) { res.V++; b.v++; }
      else if (r === q.bonne) { res.J++; b.j++; }
      else {
        res.F++; b.f++;
        var c = couts[q.chapitre] || (couts[q.chapitre] = { chapitre: q.chapitre, matiere: q.matiere, n: 0, notions: {} });
        c.n++;
        (q.notions || []).forEach(function (no) { c.notions[no] = (c.notions[no] || 0) + 1; });
      }
    });
    Object.keys(res.parBloc).forEach(function (k) {
      var b = res.parBloc[k];
      b.points = b.j - b.f / 3;
      b.note = noteConcours(b.j, b.f);
    });
    res.points = res.J - res.F / 3;
    res.note = noteConcours(res.J, res.F);
    res.couts = Object.keys(couts).map(function (k) {
      var c = couts[k];
      var notions = Object.keys(c.notions).sort(function (a, b) { return c.notions[b] - c.notions[a] || (a < b ? -1 : 1); });
      return { chapitre: c.chapitre, matiere: c.matiere, n: c.n, notions: notions, points: -2 * c.n / 3 };
    }).sort(function (a, b) { return b.n - a.n || (a.chapitre < b.chapitre ? -1 : 1); });
    return res;
  }

  var scoring = {
    BLOCS: BLOCS,
    correspond: correspond, compter: compter,
    points: points, noteConcours: noteConcours, notePositionnement: notePositionnement,
    maitrise: maitrise, notePrevue: notePrevue,
    gainAbstention: gainAbstention, bilanHesitations: bilanHesitations, gainVides: gainVides,
    corriger: corriger
  };

  SFA.scoring = scoring;
  if (typeof module !== 'undefined' && module.exports) module.exports = scoring;
})(typeof window !== 'undefined' ? window : globalThis);
