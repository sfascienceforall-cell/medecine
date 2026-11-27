/* SFA QCM médecine · routeur (#/…). Chaque écran est appelé dans un try/catch :
   une erreur montre l'état « Quelque chose a coincé » au lieu d'un écran blanc. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  var routes = [];
  var courante = null;
  var avantChaque = [];

  /* motif : '/chapitre/:id' ; fn(params, chemin) */
  function ajouter(motif, fn, opts) {
    var noms = [];
    var re = '^' + motif.replace(/\//g, '\\/').replace(/:([a-z0-9_]+)/gi, function (m, n) {
      noms.push(n);
      return '([^/]+)';
    }) + '\\/?$';
    routes.push({ motif: motif, re: new RegExp(re), noms: noms, fn: fn, opts: opts || {} });
  }

  function chemin() {
    var h = root.location.hash || '';
    if (h.indexOf('#') === 0) h = h.slice(1);
    if (!h) h = '/';
    var q = h.indexOf('?');
    if (q >= 0) h = h.slice(0, q);
    return h;
  }

  function trouver(ch) {
    for (var i = 0; i < routes.length; i++) {
      var m = routes[i].re.exec(ch);
      if (m) {
        var p = {};
        for (var k = 0; k < routes[i].noms.length; k++) {
          try { p[routes[i].noms[k]] = decodeURIComponent(m[k + 1]); } catch (e) { p[routes[i].noms[k]] = m[k + 1]; }
        }
        return { route: routes[i], params: p };
      }
    }
    return null;
  }

  function resoudre() {
    var ch = chemin();
    var t = trouver(ch);
    try {
      for (var i = 0; i < avantChaque.length; i++) {
        var r = avantChaque[i](ch, t);
        if (typeof r === 'string' && r !== ch) { aller(r, true); return; }
      }
      if (!t) { aller('/', true); return; }
      courante = { chemin: ch, motif: t.route.motif, params: t.params };
      t.route.fn(t.params, ch);
    } catch (e) {
      if (SFA.ui && SFA.ui.coince) SFA.ui.coince(e);
    }
  }

  /* aller('/fin') ; remplacer=true : sans nouvelle entrée d'historique */
  function aller(ch, remplacer) {
    if (ch.indexOf('#') === 0) ch = ch.slice(1);
    var h = '#' + ch;
    if (root.location.hash === h) { resoudre(); return; }
    if (remplacer && root.history && root.history.replaceState) {
      root.history.replaceState(null, '', h);
      resoudre();
    } else {
      root.location.hash = h;
    }
  }

  function demarrer() {
    root.addEventListener('hashchange', resoudre);
    resoudre();
  }

  SFA.router = {
    ajouter: ajouter,
    aller: aller,
    demarrer: demarrer,
    resoudre: resoudre,
    chemin: chemin,
    avant: function (fn) { avantChaque.push(fn); },
    courante: function () { return courante; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
