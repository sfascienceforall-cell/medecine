/* SFA QCM médecine · utilitaires sans DOM : dates locales, hasard déterministe, formatage.
   Script classique : window.SFA.util (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
    'septembre', 'octobre', 'novembre', 'décembre'];
  var RE_JOUR = /^(\d{4})-(\d{2})-(\d{2})$/;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* Date | 'YYYY-MM-DD' (midi local) | ISO | nombre (ms) | rien (maintenant) → Date. */
  function versDate(x) {
    if (x === undefined || x === null || x === '') return new Date();
    if (x instanceof Date) return new Date(x.getTime());
    if (typeof x === 'number') return new Date(x);
    if (typeof x === 'string') {
      var m = RE_JOUR.exec(x);
      if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0, 0);
      var d = new Date(x);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date(NaN);
  }

  /* Date locale 'YYYY-MM-DD' (jamais l'UTC). */
  function jour(x) {
    var d = versDate(x);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function ajouterJours(j, n) {
    var d = versDate(jour(j));
    d.setDate(d.getDate() + (n || 0));
    return jour(d);
  }

  /* Nombre de jours de a à b (b − a), insensible aux changements d'heure. */
  function ecartJours(a, b) {
    var da = versDate(jour(a)), db = versDate(jour(b));
    return Math.round((db.getTime() - da.getTime()) / 864e5);
  }

  /* Lundi de la semaine qui contient j. */
  function lundi(j) {
    var d = versDate(jour(j));
    var k = (d.getDay() + 6) % 7;
    return ajouterJours(jour(d), -k);
  }

  function iso(x) { return versDate(x).toISOString(); }

  /* Jour « de limite » : avant heureReset (heure locale), on est encore sur la veille. */
  function jourDecale(x, heureReset) {
    var d = versDate(x);
    var j = jour(d);
    return d.getHours() < (heureReset || 0) ? ajouterJours(j, -1) : j;
  }

  function dateLongue(j, avecJour) {
    var d = versDate(jour(j));
    var t = d.getDate() + (d.getDate() === 1 ? 'er' : '') + ' ' + MOIS[d.getMonth()];
    return avecJour === false ? t : JOURS[d.getDay()] + ' ' + t;
  }

  /* ---- hasard déterministe ---- */
  function hash(s) {
    s = String(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* Générateur (mulberry32) à partir d'une graine nombre ou texte ; renvoie une fonction → [0, 1[. */
  function rng(graine) {
    if (typeof graine === 'function') return graine;
    var a = (typeof graine === 'number' ? graine : hash(graine)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Copie mélangée (Fisher-Yates). graine : nombre, texte ou générateur rng(). */
  function melanger(tab, graine) {
    var r = rng(graine === undefined ? 0 : graine);
    var a = (tab || []).slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  /* ---- formatage (virgule décimale, espace fine pour les milliers, vrai signe moins) ---- */
  function nombre(x, dec, opts) {
    opts = opts || {};
    if (typeof x !== 'number' || !isFinite(x)) return '–';
    if (dec === undefined || dec === null) dec = 0;
    var neg = x < 0;
    var t = Math.abs(x).toFixed(dec);
    if (!opts.fixe && t.indexOf('.') >= 0) t = t.replace(/0+$/, '').replace(/\.$/, '');
    var p = t.split('.');
    var ent = p[0];
    if (ent.length > 3) ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    t = ent + (p[1] ? ',' + p[1] : '');
    if (/^0(,0*)?$/.test(t)) neg = false;
    if (neg) return '−' + t;
    return (opts.signe && t !== '0' ? '+' : '') + t;
  }

  /* 0,36 → '36 %' */
  function pourcent(x, dec) {
    if (typeof x !== 'number' || !isFinite(x)) return '–';
    return nombre(x * 100, dec || 0) + ' %';
  }

  /* secondes → '45 s', '1 min 42', '13 min', '1 h 12' */
  function duree(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    if (sec < 60) return sec + ' s';
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return h + ' h ' + pad(m);
    return m + ' min' + (s ? ' ' + pad(s) : '');
  }

  /* secondes → '1:12:40' ou '12:40' (chrono) */
  function chrono(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + pad(m) : m) + ':' + pad(s);
  }

  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }

  /* Index id → question de la banque (mis en cache, non énumérable). */
  function index(banque) {
    if (!banque || !banque.questions) return {};
    var c = banque.__index;
    if (c && c.n === banque.questions.length && c.ref === banque.questions) return c.map;
    var m = {};
    for (var i = 0; i < banque.questions.length; i++) m[banque.questions[i].id] = banque.questions[i];
    try {
      Object.defineProperty(banque, '__index', {
        value: { n: banque.questions.length, ref: banque.questions, map: m },
        enumerable: false, configurable: true, writable: true
      });
    } catch (e) { /* banque gelée : pas de cache */ }
    return m;
  }

  var util = {
    versDate: versDate, jour: jour, aujourdhui: function () { return jour(new Date()); },
    ajouterJours: ajouterJours, ecartJours: ecartJours, lundi: lundi, iso: iso,
    jourDecale: jourDecale, dateLongue: dateLongue, JOURS: JOURS, MOIS: MOIS,
    hash: hash, rng: rng, melanger: melanger,
    nombre: nombre, pourcent: pourcent, duree: duree, chrono: chrono,
    clone: clone, index: index
  };

  SFA.util = util;
  if (typeof module !== 'undefined' && module.exports) module.exports = util;
})(typeof window !== 'undefined' ? window : globalThis);
