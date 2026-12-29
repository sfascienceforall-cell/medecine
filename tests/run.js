#!/usr/bin/env node
/* Tests unitaires du cœur SFA QCM médecine. Sans dépendance : node tests/run.js */
'use strict';
process.env.TZ = 'Europe/Brussels'; // heure locale belge, changements d'heure compris

var path = require('path');
var fs = require('fs');
var vm = require('vm');
var RACINE = path.join(__dirname, '..');
var JS = path.join(RACINE, 'app', 'js');

['config', 'util', 'store', 'scoring', 'srs', 'engine'].forEach(function (f) { require(path.join(JS, f + '.js')); });
var SFA = globalThis.SFA;
var U = SFA.util, ST = SFA.store, SC = SFA.scoring, SR = SFA.srs, E = SFA.engine, L = SFA.limites;
var REF = JSON.parse(fs.readFileSync(path.join(RACINE, 'data', 'referentiel.json'), 'utf8'));

/* ---------- mini harnais ---------- */
var nOk = 0, echecs = [];
function test(nom, fn) {
  try { fn(); nOk++; }
  catch (e) { echecs.push(nom + ' : ' + (e && e.message ? e.message : e)); }
}
function eq(a, b, msg) {
  var x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error((msg ? msg + ' : ' : '') + 'obtenu ' + x + ', attendu ' + y);
}
function vrai(c, msg) { if (!c) throw new Error(msg || 'condition fausse'); }
function proche(a, b, eps, msg) {
  if (typeof a !== 'number' || Math.abs(a - b) > (eps || 1e-9)) throw new Error((msg ? msg + ' : ' : '') + 'obtenu ' + a + ', attendu ' + b);
}
function leve(fn, msg) { var ok = false; try { fn(); } catch (e) { ok = true; } if (!ok) throw new Error(msg || 'aucune erreur levée'); }

/* ---------- banque factice ---------- */
var PREF = { maths: 'ma', physique: 'ph', chimie: 'ch', biologie: 'bi', partie2: 'p2' };
var TYPES_SC = ['definition', 'calcul-mental', 'lecture-graphe', 'piege', 'vrai-faux-combine', 'raisonnement'];
var TYPES_P2 = ['mise-en-situation', 'raisonnement', 'lecture-graphe', 'definition', 'piege', 'vrai-faux-combine'];

function fabriquerBanque(opts) {
  opts = opts || {};
  var qs = [];
  REF.matieres.forEach(function (m) {
    m.chapitres.forEach(function (c) {
      var k = m.id === 'partie2' && c.id.charAt(0) === 'K' ? 14 : 6;
      for (var i = 0; i < k; i++) {
        var types = m.id === 'partie2' ? TYPES_P2 : TYPES_SC;
        qs.push({
          id: PREF[m.id] + '-' + c.id.toLowerCase() + '-' + ('000' + (i + 1)).slice(-4),
          matiere: m.id, chapitre: c.id, notions: ['notion ' + c.id + ' ' + (i % 2)],
          type: opts.unType ? 'definition' : types[(i + c.id.length + c.id.charCodeAt(1)) % types.length],
          niveau: 1 + (i % 3), enonce: 'Question factice ' + i, figure: null, texte_long: null,
          propositions: ['a', 'b', 'c', 'd'], bonne: i % 4, correction: ['x'], pourquoi: {},
          methode_flash: '', temps_cible: 60, ressources: [],
          origine: { type: 'variante', modele: opts.unModele ? 'm-unique' : 'm-' + c.id + '-' + Math.floor(i / 3) },
          statut: 'publiee', controles: {}, version: 1
        });
      }
    });
  });
  qs.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  var sujets = [];
  if (opts.sujet) {
    var s = [];
    ['maths', 'physique', 'chimie', 'biologie'].forEach(function (m) {
      s = s.concat(qs.filter(function (q) { return q.matiere === m; }).slice(0, 10).map(function (q) { return q.id; }));
    });
    s = s.concat(qs.filter(function (q) { return q.chapitre.charAt(0) === 'K'; }).slice(0, 30).map(function (q) { return q.id; }));
    s = s.concat(qs.filter(function (q) { return q.chapitre.charAt(0) === 'R'; }).slice(0, 10).map(function (q) { return q.id; }));
    var set = {};
    s.forEach(function (id) { set[id] = true; });
    qs.forEach(function (q) { if (set[q.id]) q.cb = 1; });
    sujets.push(s);
  }
  return { version: 'test', genere: '2026-11-27T10:00:00+01:00', referentiel: REF, questions: qs, sujets: sujets };
}

function tentative(q, ok, d, extra) {
  var t = { q: q.id, v: 1, r: ok === null ? -1 : (ok ? q.bonne : (q.bonne + 1) % 4), ok: !!ok, c: 0, t: 40, d: d, h: d + 'T10:00:00.000Z', m: 'libre' };
  for (var k in extra || {}) t[k] = extra[k];
  return t;
}
function T(n, ok) { var a = []; for (var i = 0; i < n; i++) a.push({ q: 'x', ok: ok, r: ok ? 0 : 1 }); return a; }

/* ---------- util ---------- */
test('util.jour : date locale YYYY-MM-DD', function () {
  eq(U.jour(new Date(2026, 10, 27, 0, 30)), '2026-11-27');
  eq(U.jour(new Date(2026, 10, 27, 23, 59)), '2026-11-27');
  eq(U.jour('2026-11-27'), '2026-11-27');
});
test('util.ajouterJours : mois, années, bissextile, négatif', function () {
  eq(U.ajouterJours('2026-12-31', 1), '2027-01-01');
  eq(U.ajouterJours('2028-02-28', 1), '2028-02-29');
  eq(U.ajouterJours('2026-03-01', -1), '2026-02-28');
  eq(U.ajouterJours('2026-11-27', 21), '2026-12-18');
});
test('util.ecartJours : insensible au changement d\'heure', function () {
  eq(U.ecartJours('2027-03-27', '2027-03-29'), 2);
  eq(U.ecartJours('2026-10-24', '2026-10-26'), 2);
  eq(U.ecartJours('2026-11-27', '2026-11-13'), -14);
});
test('util.lundi et jourDecale', function () {
  eq(U.lundi('2026-11-27'), '2026-11-23');
  eq(U.lundi('2026-11-23'), '2026-11-23');
  eq(U.lundi('2026-11-29'), '2026-11-23');
  eq(U.jourDecale(new Date(2026, 10, 28, 3, 59), 4), '2026-11-27');
  eq(U.jourDecale(new Date(2026, 10, 28, 4, 0), 4), '2026-11-28');
});
test('util.melanger : déterministe, permutation, graine différente', function () {
  var a = []; for (var i = 0; i < 50; i++) a.push(i);
  var m1 = U.melanger(a, 'graine'), m2 = U.melanger(a, 'graine'), m3 = U.melanger(a, 'autre');
  eq(m1, m2);
  vrai(JSON.stringify(m1) !== JSON.stringify(m3), 'graines différentes, même ordre');
  eq(m1.slice().sort(function (x, y) { return x - y; }), a);
  eq(a[0], 0, 'le tableau d\'origine est intact');
  var r = U.rng(42), x = r();
  vrai(x >= 0 && x < 1);
});
test('util.nombre / pourcent / duree / chrono : virgule décimale', function () {
  eq(U.nombre(2.64, 1), '2,6');
  eq(U.nombre(-2.6667, 1), '−2,7');
  eq(U.nombre(5, 1), '5');
  eq(U.nombre(5, 1, { fixe: true }), '5,0');
  eq(U.nombre(2, 0, { signe: true }), '+2');
  eq(U.nombre(0, 1, { signe: true }), '0');
  eq(U.nombre(-0.01, 1), '0');
  eq(U.nombre(1284), '1 284');
  eq(U.nombre(NaN), '–');
  eq(U.pourcent(0.36), '36 %');
  eq(U.duree(45), '45 s');
  eq(U.duree(102), '1 min 42');
  eq(U.duree(780), '13 min');
  eq(U.duree(4320), '1 h 12');
  eq(U.chrono(4360), '1:12:40');
  eq(U.chrono(75), '1:15');
});
test('util.dateLongue', function () {
  eq(U.dateLongue('2026-11-26'), 'jeudi 26 novembre');
  eq(U.dateLongue('2027-08-01', false), '1er août');
});

/* ---------- store ---------- */
function fauxStockage(casse) {
  var d = {};
  return {
    getItem: function (k) { if (casse === 'lecture') throw new Error('x'); return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
    setItem: function (k, v) { if (casse) throw new Error('QuotaExceeded'); d[k] = String(v); },
    removeItem: function (k) { delete d[k]; },
    _d: d
  };
}
test('store : nouveau, sauver, charger', function () {
  globalThis.localStorage = fauxStockage();
  var s = ST.charger();
  eq(ST.persistant, true);
  eq(s.v, 1); eq(s.profil.onboarded, false); eq(s.tentatives, []); eq(s.cb, { historique: [], enCours: null });
  s.profil.onboarded = true; s.tentatives.push({ q: 'a' });
  vrai(ST.sauver(s));
  vrai(localStorage._d.sfa_qcm_v1, 'clé sfa_qcm_v1');
  var t = ST.charger();
  eq(t.profil.onboarded, true); eq(t.tentatives.length, 1);
});
test('store : sauvegarde illisible → état neuf, copie gardée', function () {
  globalThis.localStorage = fauxStockage();
  localStorage.setItem('sfa_qcm_v1', '{pas du json');
  var s = ST.charger();
  eq(ST.corrompu, true); eq(s.tentatives, []);
  eq(localStorage._d.sfa_qcm_v1_illisible, '{pas du json');
});
test('store : stockage refusé → état en mémoire, persistant false', function () {
  globalThis.localStorage = fauxStockage(true);
  var s = ST.charger();
  eq(ST.persistant, false);
  s.profil.objectif = 120;
  eq(ST.sauver(s), false);
  eq(ST.persistant, false);
  eq(ST.charger().profil.objectif, 120, 'l\'état en mémoire est gardé');
  Object.defineProperty(globalThis, 'localStorage', { get: function () { throw new Error('SecurityError'); }, configurable: true });
  ST.charger();
  eq(ST.persistant, false);
  eq(ST.sauver(s), false);
  delete globalThis.localStorage;
  globalThis.localStorage = fauxStockage();
});
test('store : exporter / importer / normaliser / effacer', function () {
  var s = ST.nouveau();
  s.tentatives.push({ q: 'a', ok: true });
  var t = ST.importer(ST.exporter(s));
  eq(t.tentatives, s.tentatives);
  leve(function () { ST.importer('{"v":2,"tentatives":[],"profil":{}}'); }, 'version 2 refusée');
  leve(function () { ST.importer('pas du json'); });
  leve(function () { ST.importer('[]'); });
  var partiel = ST.importer('{"v":1,"tentatives":[],"profil":{"objectif":130},"inconnu":5}');
  eq(partiel.profil.objectif, 130); eq(partiel.profil.tempsJour, 30); eq(partiel.reglages.chrono, true);
  eq(partiel.inconnu, 5, 'clé inconnue gardée'); eq(partiel.gratuit, { jour: '', n: 0 });
  ST.sauver(s);
  var e = ST.effacer();
  eq(e.tentatives, []);
  eq(localStorage.getItem('sfa_qcm_v1'), null);
});

/* ---------- scoring ---------- */
test('scoring.points : 6 justes, 3 fausses, 1 vide → +5', function () {
  var t = T(6, true).concat(T(3, false)).concat([{ q: 'x', ok: false, r: -1 }]);
  proche(SC.points(t), 5);
  eq(SC.compter(t), { J: 6, F: 3, V: 1, n: 10 });
});
test('scoring.noteConcours(24, 12) = 40 et positionnement', function () {
  proche(SC.noteConcours(24, 12), 40);
  proche(SC.noteConcours(80, 0), 160);
  eq(SC.notePositionnement(11, 6), 72);
  eq(SC.notePositionnement(0, 20), 0);
});
test('scoring.gainAbstention : 3 → 1/9, 2 → 1/3, 4 → 0, 1 → 1', function () {
  proche(SC.gainAbstention(3), 1 / 9);
  proche(SC.gainAbstention(2), 1 / 3);
  proche(SC.gainAbstention(4), 0);
  proche(SC.gainAbstention(1), 1);
});
test('scoring.maitrise : null sous 5 tentatives, pondérations', function () {
  var b = fabriquerBanque(), I = U.index(b);
  var q2 = b.questions.filter(function (q) { return q.chapitre === 'C7' && q.niveau === 2; })[0];
  var q1 = b.questions.filter(function (q) { return q.chapitre === 'C7' && q.niveau === 1; })[0];
  var q3 = b.questions.filter(function (q) { return q.chapitre === 'C7' && q.niveau === 3; })[0];
  var t = [];
  for (var i = 0; i < 4; i++) t.push(tentative(q2, true, '2026-11-20'));
  eq(SC.maitrise(t, b, { chapitre: 'C7' }), null, '4 tentatives');
  t.push(tentative(q2, true, '2026-11-20'));
  proche(SC.maitrise(t, b, { chapitre: 'C7' }), 1);
  eq(SC.maitrise(t, b, { chapitre: 'C6' }), null, 'autre chapitre');
  var t1 = []; for (i = 0; i < 5; i++) t1.push(tentative(q1, true, '2026-11-20'));
  proche(SC.maitrise(t1, b, { matiere: 'chimie' }), 0.8, 'niveau 1 : ×0,8');
  var t3 = []; for (i = 0; i < 5; i++) t3.push(tentative(q3, true, '2026-11-20'));
  proche(SC.maitrise(t3, b, { chapitre: 'C7' }), 1, 'niveau 3 : plafonné à 1');
  // récence : 4 justes anciennes puis 1 fausse récente < 1 fausse ancienne puis 4 justes récentes
  var a = [tentative(q2, true), tentative(q2, true), tentative(q2, true), tentative(q2, true), tentative(q2, false)];
  var c = [tentative(q2, false), tentative(q2, true), tentative(q2, true), tentative(q2, true), tentative(q2, true)];
  vrai(SC.maitrise(a, b, { chapitre: 'C7' }) < SC.maitrise(c, b, { chapitre: 'C7' }), 'la plus récente pèse plus');
  var w = [1, 0.93, 0.93 * 0.93, Math.pow(0.93, 3), Math.pow(0.93, 4)], s = w.reduce(function (x, y) { return x + y; });
  proche(SC.maitrise(a, b, { chapitre: 'C7' }), (s - 1) / s, 1e-12, 'formule');
  // 30 dernières seulement
  var lg = []; for (i = 0; i < 40; i++) lg.push(tentative(q2, i < 10 ? false : true));
  proche(SC.maitrise(lg, b, { chapitre: 'C7' }), 1, 1e-12, 'fenêtre de 30');
  vrai(I[q2.id] === q2);
});
test('scoring.notePrevue : large sans données (j ,5 f ,25 v ,25)', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  var np = SC.notePrevue(s, b);
  eq(np.large, true);
  eq(np.note, 67);
  eq(np.reponsesManquantes, 20);
  eq(np.blocs.partie2.source, 'defaut');
  proche(np.blocs.maths.points, 20 * (0.5 - 0.25 / 3), 1e-9);
});
test('scoring.notePrevue : 20 justes par bloc → 160, non large', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  ['maths', 'physique', 'chimie', 'biologie', 'partie2'].forEach(function (m) {
    b.questions.filter(function (q) { return q.matiere === m; }).slice(0, 20).forEach(function (q) {
      s.tentatives.push(tentative(q, true, '2026-11-20'));
    });
  });
  var np = SC.notePrevue(s, b);
  eq(np.large, false); eq(np.note, 160); eq(np.n, 100);
  // partie 2 : encore 10 justes et 10 fausses
  var p2 = b.questions.filter(function (q) { return q.matiere === 'partie2'; });
  for (var i = 0; i < 20; i++) s.tentatives.push(tentative(p2[i], i < 10, '2026-11-21'));
  np = SC.notePrevue(s, b);
  proche(np.blocs.partie2.points, 80 * (0.75 - 0.25 / 3), 1e-9, '40 tentatives : 30 justes, 10 fausses');
  eq(np.blocs.partie2.n, 40);
  eq(np.note, Math.round(80 + 80 * (0.75 - 0.25 / 3)), 'sur les 100 dernières : 30 justes, 10 fausses');
});
test('scoring.notePrevue : positionnement utilisé sous 20 réponses', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  E.positionnement(b).forEach(function (id) { s.tentatives.push(tentative(U.index(b)[id], true, '2026-11-20', { m: 'positionnement' })); });
  var np = SC.notePrevue(s, b);
  eq(np.large, true); eq(np.blocs.maths.source, 'positionnement'); eq(np.note, 160); eq(np.reponsesManquantes, 0);
  var s2 = ST.nouveau();
  s2.profil.positionnement = { date: '2026-11-20', J: 10, F: 5, V: 5, note: 67 };
  eq(SC.notePrevue(s2, b).blocs.chimie.source, 'positionnement');
  eq(SC.notePrevue(s2, b).note, Math.round(160 * (0.5 - 0.25 / 3)));
});
test('scoring.bilanHesitations et gainVides', function () {
  var t = [];
  for (var i = 0; i < 5; i++) t.push({ ok: true, r: 0, c: 1 });
  for (i = 0; i < 9; i++) t.push({ ok: false, r: 1, c: 1 });
  t.push({ ok: false, r: -1, c: 1 }); t.push({ ok: true, r: 0, c: 0 });
  var h = SC.bilanHesitations(t);
  eq(h.n, 14); eq(h.J, 5); eq(h.F, 9); proche(h.bilan, 2); proche(h.points, 4);
  eq(SC.gainVides(t, 9), null, '14 hésitations : pas assez');
  t.push({ ok: true, r: 0, c: 1 }); // 15 hésitations, 6 justes : r = 0,4
  proche(SC.gainVides(t, 9), 9 * (4 * 0.4 - 1) / 3, 1e-12);
});
test('scoring.corriger : sujet, blocs, coût des erreurs', function () {
  var b = fabriquerBanque(), qs = b.questions.filter(function (q) { return q.matiere === 'chimie'; }).slice(0, 6);
  var rep = {};
  rep[qs[0].id] = { r: qs[0].bonne }; rep[qs[1].id] = qs[1].bonne; rep[qs[2].id] = { r: (qs[2].bonne + 1) % 4 };
  rep[qs[3].id] = { r: -1 }; rep[qs[4].id] = { r: (qs[4].bonne + 2) % 4 };
  var c = SC.corriger(b, qs.map(function (q) { return q.id; }), rep);
  eq([c.J, c.F, c.V, c.n], [2, 2, 2, 6]);
  proche(c.note, 2 * (2 - 2 / 3)); proche(c.parBloc.chimie.note, c.note);
  eq(c.couts[0].chapitre, 'C1'); proche(c.couts[0].points, -4 / 3);
});

/* ---------- srs ---------- */
test('srs : paliers J+1, J+3, J+7, acquise, contrôle J+21', function () {
  var s = ST.nouveau(), d = '2026-11-27';
  var e = SR.apresReponse(s, 'q1', false, 0, d);
  eq([e.palier, e.due, e.acquise, e.e], [0, '2026-11-28', false, 1]);
  e = SR.apresReponse(s, 'q1', true, 0, '2026-11-28');
  eq([e.palier, e.due, e.acquise], [1, '2026-12-01', false]);
  e = SR.apresReponse(s, 'q1', true, 0, '2026-12-01');
  eq([e.palier, e.due, e.acquise], [2, '2026-12-08', false]);
  e = SR.apresReponse(s, 'q1', true, 0, '2026-12-08');
  eq([e.palier, e.due, e.acquise], [3, '2026-12-29', true]);
  e = SR.apresReponse(s, 'q1', true, 0, '2026-12-29');
  eq([e.palier, e.due, e.acquise], [3, '2027-01-19', true]);
  e = SR.apresReponse(s, 'q1', false, 0, '2027-01-19');
  eq([e.palier, e.due, e.acquise, e.e], [0, '2027-01-20', false, 2], 'erreur au contrôle : retour au début');
});
test('srs : juste du premier coup, « j\'hésite », vide', function () {
  var s = ST.nouveau();
  var e = SR.apresReponse(s, 'a', true, 0, '2026-11-27');
  eq([e.palier, e.due, e.acquise], [3, '2026-12-18', true]);
  e = SR.apresReponse(s, 'b', true, 1, '2026-11-27');
  eq([e.palier, e.due, e.acquise], [1, '2026-11-30', false]);
  SR.apresReponse(s, 'c', false, 0, '2026-11-20');
  SR.apresReponse(s, 'c', true, 0, '2026-11-21');
  SR.apresReponse(s, 'c', true, 0, '2026-11-24');
  e = SR.apresReponse(s, 'c', true, 1, '2026-12-01');
  eq(e.palier, 1, 'hésitation : redescend au palier 1');
  e = SR.apresReponse(s, 'd', false, 0, '2026-11-27'); // vide = faux
  eq(e.palier, 0);
});
test('srs.dues / erreursDues / erreurs / acquises / prochaines', function () {
  var s = ST.nouveau();
  SR.apresReponse(s, 'x', false, 0, '2026-11-25'); // due 26
  SR.apresReponse(s, 'y', false, 0, '2026-11-26'); // due 27
  SR.apresReponse(s, 'z', false, 0, '2026-11-28'); // due 29
  SR.apresReponse(s, 'w', true, 0, '2026-11-01'); // acquise, contrôle 22
  eq(SR.dues(s, '2026-11-27'), ['w', 'x', 'y']);
  eq(SR.erreursDues(s, '2026-11-27'), ['x', 'y']);
  eq(SR.erreurs(s), ['x', 'y', 'z']);
  eq(SR.acquises(s), []);
  eq(SR.prochaines(s, '2026-11-27'), { date: '2026-11-29', n: 1 });
  ['2026-11-29', '2026-12-02', '2026-12-09'].forEach(function (d) { SR.apresReponse(s, 'z', true, 0, d); });
  eq(SR.acquises(s), ['z']);
});

/* ---------- engine ---------- */
function verifierSerie(ids, b, n) {
  var I = U.index(b), vus = {}, mod = {};
  eq(ids.length, n, 'taille');
  ids.forEach(function (id) {
    vrai(!vus[id], 'doublon ' + id); vus[id] = 1;
    var q = I[id]; vrai(q, 'id inconnu ' + id);
    vrai(!q.cb, 'question de sujet ' + id);
    var m = q.origine.modele; mod[m] = (mod[m] || 0) + 1;
    vrai(mod[m] <= 2, 'plus de 2 questions du modèle ' + m);
  });
  for (var s = 0; s + 1 < ids.length; s += 5) {
    var t = {};
    ids.slice(s, s + 5).forEach(function (id) { t[I[id].type] = 1; });
    vrai(Object.keys(t).length >= 2, 'tranche ' + s + ' : un seul type');
  }
}
test('engine.serieDuJour : sans doublon, sans sujet, ≤ 2 par modèle, 2 types par tranche, déterministe', function () {
  var b = fabriquerBanque({ sujet: true }), s = ST.nouveau();
  [10, 20, 40].forEach(function (n) { verifierSerie(E.serieDuJour(s, b, n, '2026-11-27'), b, n); });
  eq(E.serieDuJour(s, b, 10, '2026-11-27'), E.serieDuJour(s, b, 10, '2026-11-27'));
  vrai(JSON.stringify(E.serieDuJour(s, b, 10, '2026-11-27')) !== JSON.stringify(E.serieDuJour(s, b, 10, '2026-11-28')));
  eq(E.serieDuJour(s, b, undefined, '2026-11-27').length, 20, 'tempsJour 30 → 20');
});
test('engine.serieDuJour : erreurs dues incluses, questions vues depuis < 14 j écartées', function () {
  var b = fabriquerBanque({ sujet: true }), s = ST.nouveau(), I = U.index(b), pool = E.utilisables(b);
  var recentes = pool.slice(0, 60), erreurs = pool.slice(60, 63);
  recentes.forEach(function (q) { E.enregistrer(s, b, { q: q.id, r: q.bonne, m: 'libre', t: 30 }, '2026-11-20'); });
  erreurs.forEach(function (q) { E.enregistrer(s, b, { q: q.id, r: (q.bonne + 1) % 4, m: 'libre', t: 30 }, '2026-11-24'); });
  var ids = E.serieDuJour(s, b, 10, '2026-11-27');
  verifierSerie(ids, b, 10);
  erreurs.forEach(function (q) { vrai(ids.indexOf(q.id) >= 0, 'erreur due absente ' + q.id); });
  recentes.forEach(function (q) { vrai(ids.indexOf(q.id) < 0, 'vue il y a 7 jours ' + q.id); });
  vrai(I[ids[0]]);
});
test('engine.serieDuJour : au plus 2 du même modèle même si la banque n\'a qu\'un modèle', function () {
  var b = fabriquerBanque({ unModele: true }), ids = E.serieDuJour(ST.nouveau(), b, 10, '2026-11-27');
  eq(ids.length, 2);
});
test('engine : jamais deux questions d\'un même groupe « proches » dans une série', function () {
  var b = fabriquerBanque(), C = SFA.config, avant = C.GROUPES_PROCHES;
  var c1 = b.questions.filter(function (q) { return q.chapitre === 'C1'; }).map(function (q) { return q.id; });
  C.GROUPES_PROCHES = [c1.slice(0, 4)];
  try {
    for (var g = 1; g <= 5; g++) {
      var r = E.serieLibre(ST.nouveau(), b, { chapitres: ['C1'], graine: g }, 10);
      eq(r.ids.filter(function (id) { return c1.slice(0, 4).indexOf(id) >= 0; }).length <= 1, true, 'graine ' + g);
    }
  } finally { C.GROUPES_PROCHES = avant; }
});
test('engine.serieDuJour : banque à un seul type, pas de boucle infinie', function () {
  var b = fabriquerBanque({ unType: true }), ids = E.serieDuJour(ST.nouveau(), b, 10, '2026-11-27');
  eq(ids.length, 10);
});
test('engine.serieLibre : filtres, « manque » quand le filtre est trop étroit', function () {
  var b = fabriquerBanque({ sujet: true }), s = ST.nouveau(), I = U.index(b);
  var r = E.serieLibre(s, b, { matiere: 'chimie', chapitres: ['C9'], types: [], niveau: 'concours', graine: 1 }, 10);
  eq(r.ids.length, 2); eq(r.manque, 8); eq(r.disponibles, 2);
  r.ids.forEach(function (id) { eq([I[id].chapitre, I[id].niveau], ['C9', 3]); });
  r = E.serieLibre(s, b, { matiere: 'physique', niveau: 'melange', graine: 2 }, 20);
  eq(r.manque, 0); verifierSerie(r.ids, b, 20);
  r.ids.forEach(function (id) { eq(I[id].matiere, 'physique'); });
  r = E.serieLibre(s, b, { matiere: 'maths', niveau: 'facile', graine: 3 }, 80);
  vrai(r.manque > 0 && r.ids.length + r.manque === 80);
  r.ids.forEach(function (id) { eq(I[id].niveau, 1); vrai(!I[id].cb); });
});
test('engine.serieLibre : jamais vues en priorité', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  var c1 = b.questions.filter(function (q) { return q.chapitre === 'C1'; });
  c1.slice(0, 3).forEach(function (q) { E.enregistrer(s, b, { q: q.id, r: q.bonne }, '2026-10-01'); });
  // les 3 jamais vues partagent un modèle : au plus 2 d'entre elles dans la série
  var r = E.serieLibre(s, b, { chapitres: ['C1'], jamaisVues: true, graine: 9, date: '2026-11-27' }, 2);
  eq(r.jamaisVues, 3);
  r.ids.forEach(function (id) { vrai(c1.slice(3).some(function (q) { return q.id === id; }), 'déjà vue ' + id); });
});
test('engine.serieErreurs', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  var qs = b.questions.filter(function (q) { return /-0001$/.test(q.id); }).slice(0, 4);
  qs.forEach(function (q, i) { E.enregistrer(s, b, { q: q.id, r: (q.bonne + 1) % 4 }, '2026-11-2' + i); });
  var r = E.serieErreurs(s, b, {}, 10, '2026-11-27');
  eq(r.ids.length, 4); eq(r.manque, 6);
});
test('engine.positionnement : 20 questions, 4 par bloc, niveaux 1 à 3', function () {
  var b = fabriquerBanque({ sujet: true }), I = U.index(b), ids = E.positionnement(b);
  eq(ids.length, 20);
  eq(ids, E.positionnement(b), 'ordre fixe');
  ['maths', 'physique', 'chimie', 'biologie', 'partie2'].forEach(function (m, k) {
    var bloc = ids.slice(4 * k, 4 * k + 4).map(function (id) { return I[id]; });
    bloc.forEach(function (q) { eq(q.matiere, m); vrai(!q.cb); });
    eq(bloc.map(function (q) { return q.niveau; }), [1, 2, 2, 3]);
    // partie 2 : après réservation du sujet, il ne reste que 3 chapitres (K3, R2, R3)
    eq(Object.keys(bloc.reduce(function (o, q) { o[q.chapitre] = 1; return o; }, {})).length, m === 'partie2' ? 3 : 4, 'chapitres variés');
  });
});
test('engine.sujet : sujet réservé et sujet improvisé', function () {
  var b = fabriquerBanque({ sujet: true }), I = U.index(b), s = E.sujet(b, 1);
  eq([s.partie1.length, s.partie2.length, s.complet, s.improvise], [40, 40, true, false]);
  eq(s.partie2.filter(function (id) { return I[id].chapitre.charAt(0) === 'K'; }).length, 30);
  s.partie1.concat(s.partie2).forEach(function (id) { eq(I[id].cb, 1); });
  eq(E.nombreSujets(b), 1);
  var b2 = fabriquerBanque(), s2 = E.sujet(b2, 2);
  eq([s2.partie1.length, s2.partie2.length, s2.complet, s2.improvise], [40, 40, false, true]);
  var I2 = U.index(b2);
  eq(s2.partie1.filter(function (id) { return I2[id].matiere === 'biologie'; }).length, 10);
  eq(Object.keys(s2.partie1.filter(function (id) { return I2[id].matiere === 'maths'; })
    .reduce(function (o, id) { o[I2[id].chapitre] = 1; return o; }, {})).length, 8, 'les 8 chapitres de maths');
});
test('engine.prioriteChapitres : poids × (1 − maîtrise) × 1,3', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  var p = E.prioriteChapitres(s, b, '2026-11-27');
  eq(p.length, 38);
  vrai(p.every(function (x, i) { return i === 0 || p[i - 1].priorite >= x.priorite; }), 'tri décroissant');
  var m1 = p.filter(function (x) { return x.chapitre === 'M1'; })[0];
  proche(m1.priorite, 10 / 8 * 0.5 * 1.3, 1e-12);
  proche(p.filter(function (x) { return x.chapitre === 'K1'; })[0].poids, 10);
  proche(p.filter(function (x) { return x.chapitre === 'R2'; })[0].poids, 10 / 3, 1e-12);
  b.questions.filter(function (q) { return q.chapitre === 'M1'; }).forEach(function (q) {
    E.enregistrer(s, b, { q: q.id, r: q.bonne }, '2026-11-25');
  });
  m1 = E.prioriteChapitres(s, b, '2026-11-27').filter(function (x) { return x.chapitre === 'M1'; })[0];
  eq(m1.maitrise, 1); proche(m1.priorite, 0);
});
test('engine.plan : 4 semaines', function () {
  var b = fabriquerBanque(), pl = E.plan(ST.nouveau(), b, '2026-11-27');
  eq(pl.length, 4);
  eq(pl.map(function (x) { return x.semaine; }), [1, 2, 3, 4]);
  eq(pl[0].chapitres.length, 3);
  var tous = pl[0].chapitres.concat(pl[1].chapitres, pl[2].chapitres);
  eq(tous.length, Object.keys(tous.reduce(function (o, c) { o[c] = 1; return o; }, {})).length, 'pas de chapitre répété');
  vrai(typeof pl[0].texte === 'string' && pl[0].texte.indexOf('20 questions') > 0);
});
test('engine.niveauCible : monte au-dessus de 80 %, descend sous 40 %', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  eq(E.niveauCible(s, b, 'P2'), 2);
  var q2 = b.questions.filter(function (q) { return q.chapitre === 'P2' && q.niveau === 2; });
  for (var i = 0; i < 10; i++) s.tentatives.push(tentative(q2[i % q2.length], true, '2026-11-20'));
  eq(E.niveauCible(s, b, 'P2'), 3);
  for (i = 0; i < 10; i++) s.tentatives.push(tentative(q2[i % q2.length], false, '2026-11-21'));
  eq(E.niveauCible(s, b, 'P2'), 1);
});
test('engine.enregistrer : tentative, srs, note du jour', function () {
  var b = fabriquerBanque(), s = ST.nouveau(), q = b.questions[0];
  var t = E.enregistrer(s, b, { q: q.id, r: null, c: 1, t: 12.4, m: 'jour' }, new Date(2026, 10, 27, 9, 0));
  eq([t.q, t.r, t.ok, t.c, t.t, t.d, t.m, t.v], [q.id, -1, false, 1, 12, '2026-11-27', 'jour', 1]);
  eq(s.srs[q.id].due, '2026-11-28');
  eq(s.notesJour['2026-11-27'], 67);
  eq(E.enregistrer(s, b, { q: 'inconnue', r: 0 }), null);
});
test('engine.stats / ficheChapitre / joursAffilee / semaine / estimationObjectif', function () {
  var b = fabriquerBanque(), s = ST.nouveau();
  var c6 = b.questions.filter(function (q) { return q.chapitre === 'C6'; });
  E.enregistrer(s, b, { q: c6[0].id, r: c6[0].bonne, t: 60 }, '2026-11-25');
  E.enregistrer(s, b, { q: c6[1].id, r: (c6[1].bonne + 1) % 4, t: 120 }, '2026-11-26');
  E.enregistrer(s, b, { q: c6[1].id, r: (c6[1].bonne + 1) % 4, t: 30 }, '2026-11-27');
  var st = E.stats(s, b, { chapitre: 'C6' });
  eq([st.n, st.J, st.F, st.faites, st.total, st.jamaisVues], [3, 1, 2, 2, 6, 4]);
  proche(st.tempsMoyen, 70);
  var f = E.ficheChapitre(s, b, 'C6');
  eq(f.chapitre.titre, 'Vitesse de réaction et équilibres');
  eq(f.erreursNotions[0], { notion: c6[1].notions[0], n: 2 });
  eq(f.maitrise, null);
  eq(E.joursAffilee(s, '2026-11-27'), 3);
  eq(E.joursAffilee(s, '2026-11-28'), 3, 'pas encore joué aujourd\'hui');
  eq(E.joursAffilee(s, '2026-11-29'), 0);
  var sem = E.semaine(s, '2026-11-27');
  eq(sem.length, 7); eq(sem[0].jour, '2026-11-23'); eq(sem[2].n, 1); eq(sem[4].n, 1);
  s.notesJour = { '2026-11-13': 50 };
  s.profil.objectif = 110;
  var es = E.estimationObjectif(s, b, '2026-11-27');
  proche(es.parSemaine, (es.note - 50) / 2);
  eq(es.manque, 110 - es.note);
  vrai(es.date > '2026-11-27');
});

/* ---------- limites ---------- */
test('limites : 20 questions par jour, remise à zéro à 4 h', function () {
  var illiAvant = SFA.config.ILLIMITE; SFA.config.ILLIMITE = false;
  var s = ST.nouveau(), midi = new Date(2026, 10, 27, 12, 0);
  vrai(L.peutCommencer(s, midi)); eq(L.restant(s, midi), 20);
  L.compter(s, 15, midi);
  eq(L.restant(s, midi), 5); vrai(L.peutCommencer(s, midi));
  eq(L.compter(s, 5, midi), 20);
  eq(L.peutCommencer(s, midi), false);
  eq(L.peutCommencer(s, new Date(2026, 10, 28, 3, 59)), false, '3 h 59 : encore la veille');
  eq(L.peutCommencer(s, new Date(2026, 10, 28, 4, 0)), true, '4 h : remis à zéro');
  eq(L.compter(s, 1, new Date(2026, 10, 28, 4, 0)), 1);
  eq(s.gratuit.jour, '2026-11-28');
  eq(L.compter(s, undefined, new Date(2026, 10, 28, 23, 0)), 2);
  eq(U.jour(L.prochainReset(new Date(2026, 10, 28, 3, 0))), '2026-11-28');
  eq(U.jour(L.prochainReset(new Date(2026, 10, 28, 5, 0))), '2026-11-29');
  eq(L.prochainReset(new Date(2026, 10, 28, 5, 0)).getHours(), 4);
  SFA.config.ILLIMITE = true;
  eq(L.peutCommencer(s, new Date(2026, 10, 28, 23, 0)), true);
  SFA.config.ILLIMITE = illiAvant;
});

/* ---------- banque de démonstration et règles du dépôt ---------- */
test('data/banque.js : chargeable, cohérente, utilisable par le moteur', function () {
  var f = path.join(RACINE, 'data', 'banque.js');
  if (!fs.existsSync(f)) return;
  var ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(f, 'utf8'), ctx);
  var b = ctx.window.SFA_BANQUE;
  vrai(b && Array.isArray(b.questions) && Array.isArray(b.sujets) && b.referentiel, 'structure');
  var ids = b.questions.map(function (q) { return q.id; });
  eq(ids, ids.slice().sort(), 'triée par id');
  b.questions.forEach(function (q) { vrai(q.propositions.length === 4 && q.bonne >= 0 && q.bonne <= 3, q.id); });
  var s = ST.nouveau();
  var serie = E.serieDuJour(s, b, 10, '2026-11-27');
  vrai(serie.length === Math.min(10, E.utilisables(b).length));
  vrai(E.positionnement(b).length > 0);
  var su = E.sujet(b, 1);
  vrai(su.partie1.length + su.partie2.length > 0);
  vrai(E.plan(s, b).length === 4);
});
test('app/js : pas de console.log, alert, confirm, prompt ; cœur sans localStorage hors de store.js', function () {
  var COEUR = ['config.js', 'util.js', 'store.js', 'scoring.js', 'srs.js', 'engine.js'];
  (function parcourir(dir) {
    fs.readdirSync(dir).forEach(function (f) {
      var p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) return parcourir(p);
      if (!/\.js$/.test(f)) return;
      var t = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      var rel = path.relative(JS, p);
      vrai(!/console\.log|\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(/.test(t), rel + ' : appel interdit');
      if (COEUR.indexOf(rel) >= 0 && rel !== 'store.js') vrai(!/localStorage/.test(t), rel + ' : localStorage hors de store.js');
    });
  })(JS);
});

test('questions hors programme : à l’entraînement, jamais en concours blanc', function () {
  var ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(RACINE, 'data', 'banque.js'), 'utf8'), ctx);
  var B = ctx.window.SFA_BANQUE, hp = {}, u = {};
  B.questions.forEach(function (q) { if (q.hors_programme) hp[q.id] = true; });
  E.utilisables(B).forEach(function (q) { u[q.id] = true; });
  vrai(Object.keys(hp).length > 0, 'aucune question marquée');
  Object.keys(hp).forEach(function (id) { vrai(u[id], 'absente de l’entraînement : ' + id); });
  B.sujets.forEach(function (su, k) { eq(su.length, 80, 'sujet ' + (k + 1)); su.forEach(function (id) { vrai(!hp[id], 'sujet ' + (k + 1) + ' : ' + id); }); });
  var im = E.sujet(B, B.sujets.length + 1); vrai(im.improvise);
  im.partie1.concat(im.partie2).forEach(function (id) { vrai(!hp[id], 'sujet improvisé : ' + id); });
});

test('question retirée : sa correction reste, mais elle ne revient plus', function () {
  var B = fabriquerBanque(), q = B.questions[0], st = ST.nouveau(); q.retiree = true;
  vrai(E.utilisables(B).every(function (x) { return x.id !== q.id; }));
  st.tentatives.push({ q: q.id, r: 1, ok: false, c: 0, t: 30, d: '2026-12-20', m: 'jour' });
  SR.apresReponse(st, q.id, false, 0, '2026-12-20');
  vrai(E.serieDuJour(st, B, 40, '2026-12-29').indexOf(q.id) < 0, 'série du jour');
  eq(E.serieErreurs(st, B, {}, 10, '2026-12-29').ids.length, 0, 'série d’erreurs');
});

/* ---------- bilan ---------- */
echecs.forEach(function (e) { process.stdout.write('ÉCHEC  ' + e + '\n'); });
process.stdout.write(nOk + ' test(s) réussi(s), ' + echecs.length + ' échec(s)\n');
process.exit(echecs.length ? 1 : 0);
