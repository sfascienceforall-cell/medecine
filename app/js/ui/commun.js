/* SFA QCM médecine · interface : outils communs à tous les écrans.
   Rendu (échappement, HTML léger assaini, figures SVG assainies), coque (menu latéral, onglets),
   actions déléguées, minuteurs, raccourcis, notifications, état « Quelque chose a coincé ». */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui = SFA.ui || {};
  ui.ecrans = ui.ecrans || {};
  var doc = root.document;

  function U() { return SFA.util; }
  function C() { return SFA.config || {}; }
  ui.app = SFA.app = SFA.app || { state: null, banque: null };

  /* ------------------------------------------------------------------ texte */
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }
  ui.esc = esc;

  /* HTML léger des énoncés : seulement b, i, sup, sub, br, em, strong, u (sans attribut).
     Tout autre élément est remplacé par son texte ; scripts, styles et commentaires disparaissent. */
  var PERMIS = { B: 1, I: 1, SUP: 1, SUB: 1, BR: 1, EM: 1, STRONG: 1, U: 1 };
  var MUETS = { SCRIPT: 1, STYLE: 1, TEMPLATE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, NOSCRIPT: 1, SVG: 1, MATH: 1, HEAD: 1, TITLE: 1 };
  function serialiser(n) {
    var out = '';
    for (var c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) out += esc(c.nodeValue);
      else if (c.nodeType === 1) {
        var t = c.nodeName.toUpperCase();
        if (MUETS[t]) continue;
        if (PERMIS[t]) {
          var tag = t.toLowerCase();
          out += tag === 'br' ? '<br>' : '<' + tag + '>' + serialiser(c) + '</' + tag + '>';
        } else {
          if (t === 'P' || t === 'DIV' || t === 'LI') out += serialiser(c) + '<br>';
          else out += serialiser(c);
        }
      }
    }
    return out;
  }
  function riche(html) {
    if (html === null || html === undefined) return '';
    var s = String(html);
    if (!/[<&]/.test(s)) return esc(s);
    try {
      var tpl = doc.createElement('template');
      tpl.innerHTML = s;
      return serialiser(tpl.content).replace(/(<br>)+$/, '');
    } catch (e) {
      return esc(s.replace(/<[^>]*>/g, ''));
    }
  }
  ui.riche = riche;

  function texteBrut(html) {
    if (!html) return '';
    try {
      var tpl = doc.createElement('template');
      tpl.innerHTML = String(html).replace(/<br\s*\/?>/gi, ' ');
      return (tpl.content.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (e) { return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  }
  ui.texteBrut = texteBrut;
  ui.majuscule = function (t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  ui.court = function (html, n) {
    var t = texteBrut(html);
    n = n || 70;
    return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;
  };

  /* --------------------------------------------------------------- figures SVG */
  var SVG_EL = {
    svg: 1, g: 1, path: 1, rect: 1, circle: 1, ellipse: 1, line: 1, polyline: 1, polygon: 1,
    text: 1, tspan: 1, defs: 1, marker: 1, title: 1, desc: 1, lineargradient: 1, radialgradient: 1,
    stop: 1, clippath: 1, pattern: 1, use: 1, symbol: 1, mask: 1
  };
  var NS_SVG = 'http://www.w3.org/2000/svg';
  function nettoyerSvgNoeud(el) {
    var enfants = Array.prototype.slice.call(el.childNodes);
    enfants.forEach(function (c) {
      if (c.nodeType === 1) {
        var nom = (c.localName || c.nodeName).toLowerCase();
        if (!SVG_EL[nom]) { el.removeChild(c); return; }
        nettoyerSvgNoeud(c);
      } else if (c.nodeType !== 3) {
        el.removeChild(c);
      }
    });
    if (el.attributes) {
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        var n = a.name.toLowerCase(), v = String(a.value);
        var mauvais = n.indexOf('on') === 0 ||
          /javascript:|data:|vbscript:/i.test(v) ||
          ((n === 'href' || n === 'xlink:href') && v.charAt(0) !== '#') ||
          (/url\(/i.test(v) && !/url\(\s*['"]?#/i.test(v)) ||
          (n === 'style' && /@import|expression|url\(\s*['"]?[^#'"\s]/i.test(v));
        if (mauvais) el.removeAttribute(a.name);
      });
    }
  }
  function svgSur(src) {
    try {
      var p = new root.DOMParser();
      var d = p.parseFromString(String(src), 'image/svg+xml');
      var s = d.documentElement;
      if (!s || s.nodeName.toLowerCase() !== 'svg' || d.getElementsByTagName('parsererror').length) return '';
      if (s.namespaceURI !== NS_SVG) return '';
      nettoyerSvgNoeud(s);
      s.removeAttribute('width');
      s.removeAttribute('height');
      s.setAttribute('focusable', 'false');
      s.setAttribute('aria-hidden', 'true');
      return new root.XMLSerializer().serializeToString(s);
    } catch (e) { return ''; }
  }
  ui.svgSur = svgSur;

  /* figure de question → <figure> cliquable (agrandir) ; opts.zoom=false sans bouton */
  ui.figure = function (fig, opts) {
    if (!fig || fig.type !== 'svg' || !fig.svg) return '';
    opts = opts || {};
    var svg = svgSur(fig.svg);
    var alt = fig.alt || 'Figure de la question';
    if (!svg) return '<figure class="figure"><div class="note-info">' + esc(alt) + '</div></figure>';
    if (opts.zoom === false) {
      return '<figure class="figure"><div class="cadre-fig" role="img" aria-label="' + esc(alt) + '">' + svg + '</div></figure>';
    }
    return '<figure class="figure"><button type="button" class="cadre-fig" data-a="zoom-figure" aria-label="Agrandir la figure : ' + esc(alt) + '">' + svg +
      '</button><figcaption>Clique sur la figure pour l\'agrandir.</figcaption></figure>';
  };

  ui.zoomFigure = function (fig) {
    var svg = svgSur(fig && fig.svg);
    if (!svg) return;
    ui.dialogue('<div class="entete"><h2 id="dlg-t">Figure</h2>' +
      '<button type="button" class="icone-btn" data-dlg="fermer" aria-label="Fermer">' + ico('croix', 16) + '</button></div>' +
      '<div class="cadre-fig" role="img" aria-label="' + esc(fig.alt || '') + '" style="cursor:default">' + svg + '</div>' +
      '<p class="petit">' + esc(fig.alt || '') + '</p>', { large: true });
  };

  /* --------------------------------------------------------------- icônes */
  var ICO = {
    accueil: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    cible: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2',
    concours: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
    erreurs: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    progression: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    parametres: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
    plus: 'M5 12h.01M12 12h.01M19 12h.01',
    croix: 'M6 6l12 12M18 6L6 18',
    retour: 'M15 5l-7 7 7 7',
    suite: 'M9 5l7 7-7 7',
    lecture: 'M8 5l11 7-11 7z',
    horloge: 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l3 2M9 2h6',
    tableau: 'M3 4h18v16H3zM3 9h18M9 4v16',
    crayon: 'M4 20l4-1 11-11-3-3L5 16z',
    calendrier: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',
    coche: 'M5 12l5 5L19 7',
    fiole: 'M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9',
    horsligne: 'M2 8a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M9 16a4 4 0 0 1 6 0M3 3l18 18',
    compte: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21a8 8 0 0 1 16 0',
    etoile: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
    drapeau: 'M5 21V4M5 4h11l-2 4 2 4H5'
  };
  function ico(nom, taille, trait) {
    taille = taille || 20;
    return '<svg width="' + taille + '" height="' + taille + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
      (trait || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + ICO[nom] + '"/></svg>';
  }
  ui.ico = ico;

  /* --------------------------------------------------------------- référentiel */
  var PALE = {
    maths: ['#efe6fa', '#5a2d99'], physique: ['#e3edfb', '#164f99'], chimie: ['#f6e3d8', '#8a3c15'],
    biologie: ['#dcf1e6', '#145e3c'], partie2: ['#fbe4e2', '#8e1d17']
  };
  ui.ref = function () {
    var b = ui.app.banque;
    return (b && b.referentiel) || { matieres: [], types: [] };
  };
  ui.matieres = function () { return ui.ref().matieres || []; };
  ui.mat = function (id) {
    var m = ui.matieres();
    for (var i = 0; i < m.length; i++) if (m[i].id === id) return m[i];
    return { id: id, nom: id || '?', couleur: '#5f6b7a', encre: '#5f6b7a', chapitres: [], n_concours: 10 };
  };
  ui.chap = function (id) {
    var m = ui.matieres();
    for (var i = 0; i < m.length; i++) {
      var ch = m[i].chapitres || [];
      for (var k = 0; k < ch.length; k++) if (ch[k].id === id) {
        var o = {}; for (var x in ch[k]) o[x] = ch[k][x];
        o.matiere = m[i].id;
        return o;
      }
    }
    return null;
  };
  ui.type = function (id) {
    var t = ui.ref().types || [];
    for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i].nom;
    return id || '';
  };
  ui.pale = function (matId) { return PALE[matId] || ['#e7ecf3', '#2c3a4e']; };
  ui.pastilleMat = function (q, long) {
    var m = ui.mat(q.matiere), ch = ui.chap(q.chapitre), p = ui.pale(q.matiere);
    var t = m.nom + (ch ? ' · ' + ch.id + (long === false ? '' : ' ' + ch.titre) : '');
    return '<span class="pastille" style="background:' + p[0] + ';color:' + p[1] + '">' + esc(t) + '</span>';
  };
  ui.encre = function (matId) {
    var m = ui.mat(matId);
    if (doc.body.classList.contains('theme-sombre')) return m.couleur;
    return m.encre;
  };

  ui.q = function (id) { var i = U().index(ui.app.banque); return i[id] || null; };
  /* question encore posée aux élèves (une question retirée garde sa correction, mais ne revient plus) */
  ui.posee = function (id) { var q = ui.q(id); return !!q && q.statut !== 'retiree' && !q.retiree; };
  /* titre court d'une question : sa première notion, sinon le début de l'énoncé */
  ui.titreQ = function (q) {
    if (!q) return 'Question retirée';
    if (q.notions && q.notions.length) { var n = q.notions[0]; return n.charAt(0).toUpperCase() + n.slice(1); }
    return ui.court(q.enonce, 60);
  };

  /* --------------------------------------------------------------- nombres */
  ui.nb = function (x, dec, opts) { return U().nombre(x, dec, opts); };
  ui.pct = function (x) { return x === null || x === undefined ? '–' : U().pourcent(x); };
  ui.points = function (p) { return U().nombre(p, 2, { signe: true }); };
  ui.jour = function () { return U().aujourdhui(); };
  var MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  ui.dateCourte = function (j) { var d = U().versDate(j); return d.getDate() + ' ' + MOIS_C[d.getMonth()]; };

  /* --------------------------------------------------------------- rendu et actions */
  var actions = {};
  var changements = {};
  var minuteurs = [];
  var toucheEcran = null;
  ui.vue = function () { return doc.getElementById('vue'); };

  /* Monte un écran : html dans #vue, actions {nom: fn(el, ev)} appelées par data-a="nom".
     opts : {plein:bool, actif:'accueil'…, titre:'…', change:{nom: fn}, touches: fn(ev), garderFocus:bool} */
  /* Typographie française : « ? », « ! », « : », « ; » et les guillemets ne passent jamais seuls à la ligne.
     Ne touche que le texte, jamais l'intérieur des balises. */
  function insecables(html) {
    return String(html).replace(/>[^<]+/g, function (t) { return t.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0'); });
  }

  ui.monter = function (html, acts, opts) {
    opts = opts || {};
    var v = ui.vue();
    var cle = null;
    if (opts.garderFocus) {
      var a = doc.activeElement;
      if (a && v.contains(a)) cle = a.getAttribute('data-k') || (a.getAttribute('data-a') ? a.getAttribute('data-a') + '|' + (a.getAttribute('data-v') || '') : null) || (a.id ? '#' + a.id : null);
    }
    actions = acts || {};
    changements = opts.change || {};
    toucheEcran = opts.touches || null;
    doc.body.classList.toggle('plein', !!opts.plein);
    ui.coque(opts.actif || null);
    v.innerHTML = insecables(html);
    if (opts.titre) doc.title = opts.titre + ' · SFA QCM médecine';
    ui.bandeaux();
    if (cle) {
      var cible = null;
      if (cle.charAt(0) === '#') cible = doc.getElementById(cle.slice(1));
      else {
        var tous = v.querySelectorAll('[data-k],[data-a]');
        for (var i = 0; i < tous.length; i++) {
          var k = tous[i].getAttribute('data-k') || (tous[i].getAttribute('data-a') + '|' + (tous[i].getAttribute('data-v') || ''));
          if (k === cle) { cible = tous[i]; break; }
        }
      }
      if (cible) { try { cible.focus({ preventScroll: true }); } catch (e) { cible.focus(); } }
    } else if (!opts.garderFocus) {
      root.scrollTo(0, 0);
      var h = v.querySelector('h1, h2');
      if (h && ui._navClavier) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
    }
  };

  /* Nettoyage à chaque changement de route */
  ui.reinitialiser = function () {
    minuteurs.forEach(function (m) { root.clearInterval(m); });
    minuteurs = [];
    toucheEcran = null;
    ui.fermerDialogue();
  };
  ui.intervalle = function (fn, ms) {
    var id = root.setInterval(function () { ui.garde(fn)(); }, ms);
    minuteurs.push(id);
    return id;
  };

  ui.garde = function (fn) {
    return function () {
      try { return fn.apply(this, arguments); } catch (e) { ui.coince(e); }
    };
  };

  function trouverAction(el, attr) {
    while (el && el !== doc.body && el.nodeType === 1) {
      if (el.hasAttribute && el.hasAttribute(attr)) return el;
      el = el.parentNode;
    }
    return null;
  }

  function surClic(ev) {
    var dl = trouverAction(ev.target, 'data-dlg');
    if (dl) { ui.garde(function () { dialogueAction(dl, ev); })(); return; }
    var el = trouverAction(ev.target, 'data-a');
    if (!el) return;
    var nom = el.getAttribute('data-a');
    var fn = actions[nom] || ui.actionsGlobales[nom];
    if (!fn) return;
    if (el.tagName === 'A' || el.tagName === 'BUTTON') ev.preventDefault();
    ui.garde(fn)(el, ev);
  }
  function surChangement(ev) {
    var el = trouverAction(ev.target, 'data-c');
    if (!el) return;
    var fn = changements[el.getAttribute('data-c')];
    if (fn) ui.garde(fn)(el, ev);
  }
  function surTouche(ev) {
    ui._navClavier = true;
    if (ev.key === 'Escape' && dlg) { ev.preventDefault(); ui.fermerDialogue(); return; }
    if (!toucheEcran || dlg) return;
    var t = ev.target;
    var tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ui.garde(toucheEcran)(ev);
  }

  /* actions disponibles partout */
  ui.actionsGlobales = {
    'aller': function (el) { SFA.router.aller(el.getAttribute('data-v') || '/'); },
    'recharger': function () { root.location.reload(); },
    'fermer-cta': function (el) {
      var st = ui.app.state;
      st.ctaFermes = st.ctaFermes || {};
      st.ctaFermes[el.getAttribute('data-v')] = ui.jour();
      ui.sauver();
      var b = trouverAction(el, 'data-cta');
      if (b && b.parentNode) b.parentNode.removeChild(b);
    }
  };

  /* --------------------------------------------------------------- dialogue en page */
  var dlg = null, dlgActions = {}, dlgRetourFocus = null;
  ui.dialogue = function (html, opts) {
    opts = opts || {};
    ui.fermerDialogue();
    dlgRetourFocus = doc.activeElement;
    dlgActions = opts.actions || {};
    dlg = doc.createElement('div');
    dlg.className = 'voile' + (opts.nuit ? ' nuit' : '');
    dlg.innerHTML = '<div class="dialogue' + (opts.large ? ' large' : '') + '" role="dialog" aria-modal="true" aria-labelledby="dlg-t">' + html + '</div>';
    dlg.addEventListener('click', function (ev) {
      if (ev.target === dlg && opts.fermerDehors !== false) ui.fermerDialogue();
    });
    doc.body.appendChild(dlg);
    var f = dlg.querySelector('[autofocus], button, a, input, textarea');
    if (f) f.focus();
    return dlg;
  };
  ui.fermerDialogue = function () {
    if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg);
    dlg = null;
    if (dlgRetourFocus && dlgRetourFocus.focus && doc.body.contains(dlgRetourFocus)) dlgRetourFocus.focus();
    dlgRetourFocus = null;
  };
  function dialogueAction(el, ev) {
    var nom = el.getAttribute('data-dlg');
    if (nom === 'fermer') { ev.preventDefault(); ui.fermerDialogue(); return; }
    if (dlgActions[nom]) { ev.preventDefault(); dlgActions[nom](el, ev); }
  }
  /* piège de focus simple dans le dialogue */
  doc.addEventListener('keydown', function (ev) {
    if (!dlg || ev.key !== 'Tab') return;
    var f = dlg.querySelectorAll('button, a[href], input, textarea, select, [tabindex="0"]');
    if (!f.length) return;
    var p = f[0], d = f[f.length - 1];
    if (ev.shiftKey && doc.activeElement === p) { ev.preventDefault(); d.focus(); }
    else if (!ev.shiftKey && doc.activeElement === d) { ev.preventDefault(); p.focus(); }
  });

  /* --------------------------------------------------------------- notifications */
  var toastId = null;
  ui.toast = function (msg) {
    var t = doc.getElementById('toast');
    if (!t) {
      t = doc.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      doc.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.remove('cache');
    if (toastId) root.clearTimeout(toastId);
    toastId = root.setTimeout(function () { t.classList.add('cache'); }, 3200);
  };

  /* petit son (réglage « Sons ») : oscillateur WebAudio, aucun fichier */
  var audio = null;
  ui.son = function (ok) {
    try {
      var st = ui.app.state;
      if (!st || !st.reglages || !st.reglages.sons) return;
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      audio = audio || new AC();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine';
      o.frequency.value = ok ? 880 : 220;
      g.gain.setValueAtTime(0.0001, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, audio.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.25);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.27);
    } catch (e) { /* pas de son */ }
  };

  /* --------------------------------------------------------------- sauvegarde */
  ui.sauver = function () {
    try {
      if (SFA.store && SFA.store.sauver) SFA.store.sauver(ui.app.state);
    } catch (e) { /* le bandeau « stockage impossible » prévient l'élève */ }
    ui.bandeaux();
  };
  ui.persistant = function () { return !(SFA.store && SFA.store.persistant === false); };

  /* --------------------------------------------------------------- bandeaux globaux */
  ui.bandeaux = function () {
    var z = doc.getElementById('bandeaux');
    if (!z) return;
    var h = '';
    if (root.navigator && root.navigator.onLine === false) {
      h += '<div class="bandeau gris" role="status">' + ico('horsligne', 18, 2.2).replace('currentColor', '#ff9a3d') +
        '<span>Hors ligne : tu peux continuer, tout est gardé sur cet appareil.</span></div>';
    }
    if (!ui.persistant()) {
      h += '<div class="bandeau ambre petit-b" role="status"><span class="fort" style="flex:1 1 220px;font-size:14px">Ta progression ne sera pas gardée dans ce navigateur.</span>' +
        '<a class="lien-fort" href="#/compte">Pourquoi ?</a></div>';
    }
    z.innerHTML = h;
  };

  /* --------------------------------------------------------------- coque */
  var MENU = [
    { id: 'accueil', label: 'Accueil', href: '#/', ico: 'accueil' },
    { id: 'entrainement', label: 'S\'entraîner', href: '#/entrainement', ico: 'cible' },
    { id: 'concours', label: 'Concours blanc', href: '#/concours', ico: 'concours' },
    { id: 'erreurs', label: 'Mes erreurs', href: '#/erreurs', ico: 'erreurs' },
    { id: 'progression', label: 'Ma progression', href: '#/progression', ico: 'progression' },
    { id: 'parametres', label: 'Paramètres', href: '#/parametres', ico: 'parametres' }
  ];
  var ONGLETS = [
    { id: 'accueil', label: 'Accueil', href: '#/', ico: 'accueil' },
    { id: 'entrainement', label: 'S\'entraîner', href: '#/entrainement', ico: 'cible' },
    { id: 'concours', label: 'Concours blanc', href: '#/concours', ico: 'concours' },
    { id: 'erreurs', label: 'Mes erreurs', href: '#/erreurs', ico: 'erreurs' },
    { id: 'plus', label: 'Plus', href: '#/plus', ico: 'plus' }
  ];
  ui.prenom = function () {
    var p = ui.app.state && ui.app.state.profil;
    return (p && p.prenom) ? String(p.prenom).slice(0, 30) : '';
  };
  ui.initiale = function () { var p = ui.prenom(); return p ? p.charAt(0).toUpperCase() : 'S'; };
  ui.nomConcours = function () {
    var c = ui.app.state && ui.app.state.profil && ui.app.state.profil.concours;
    return c === 'dentisterie' ? 'Dentisterie' : c === 'indecis' ? 'Médecine ou dentisterie' : 'Médecine';
  };
  ui.anneeConcours = function () { return String(C().DATE_CONCOURS || '2027').slice(0, 4); };

  ui.coque = function (actif) {
    var menu = doc.getElementById('menu'), ong = doc.getElementById('onglets');
    if (!menu || !ong) return;
    var nErr = 0;
    try { nErr = ui.nbDues(); } catch (e) { nErr = 0; }
    var h = '<a class="menu-marque" href="#/"><span class="logo">SFA</span><span><b>QCM médecine</b><small>Concours ' + esc(ui.anneeConcours()) + '</small></span></a><nav aria-label="Menu principal">';
    MENU.forEach(function (m) {
      var badge = '';
      if (m.id === 'erreurs' && nErr) badge = '<span class="menu-badge rouge">' + nErr + '<span class="visuel-cache"> à revoir</span></span>';
      h += '<a class="menu-lien' + (m.id === actif ? ' actif' : '') + '" href="' + m.href + '"' + (m.id === actif ? ' aria-current="page"' : '') + '>' +
        ico(m.ico) + '<span class="l">' + esc(m.label) + '</span>' + badge + '</a>';
    });
    h += '</nav><div class="menu-prepa"><span class="t">Prépa SFA ' + esc(ui.anneeConcours()) + '</span><span class="d">Des profs en direct, 2 concours blancs corrigés, des groupes de 20.</span>' +
      '<a class="btn or petit" href="#/offre">Découvrir la prépa</a></div>' +
      '<a class="menu-profil" href="#/parametres"><span class="avatar">' + esc(ui.initiale()) + '</span><span><b>' + esc(ui.prenom() || 'Mon profil') + '</b><small>' +
      esc(ui.nomConcours()) + (SFA.pont && SFA.pont.actif() ? ' · connecté' : ' · sans compte') + '</small></span></a>';
    menu.innerHTML = h;
    var actifOnglet = (actif === 'progression' || actif === 'parametres' || actif === 'plus') ? 'plus' : actif;
    var o = '';
    ONGLETS.forEach(function (m) {
      var on = m.id === actifOnglet;
      o += '<a class="onglet' + (on ? ' actif' : '') + '" href="' + m.href + '"' + (on ? ' aria-current="page"' : '') + '>' + ico(m.ico, 22) +
        '<span>' + esc(m.label) + '</span>' + (m.id === 'erreurs' && nErr ? '<span class="pastille-num">' + nErr + '<span class="visuel-cache"> à revoir</span></span>' : '') + '</a>';
    });
    ong.innerHTML = o;
  };

  /* en-tête téléphone (titre + avatar), caché sur ordinateur */
  ui.enteteMobile = function (titre, sur) {
    return '<div class="entete-mobile"><div class="pile g4" style="gap:2px"><span class="surtitre">' + esc(sur || 'SFA · Concours médecine') + '</span>' +
      '<h1 class="titre">' + esc(titre) + '</h1></div>' +
      '<a class="avatar grand" href="#/parametres" aria-label="Paramètres">' + esc(ui.initiale()) + '</a></div>';
  };

  /* --------------------------------------------------------------- tableau périodique */
  var ELEMENTS = [
    [1, 'H', '1,0'], [2, 'He', '4,0'], [3, 'Li', '6,9'], [4, 'Be', '9,0'], [5, 'B', '10,8'],
    [6, 'C', '12,0'], [7, 'N', '14,0'], [8, 'O', '16,0'], [9, 'F', '19,0'], [10, 'Ne', '20,2'],
    [11, 'Na', '23,0'], [12, 'Mg', '24,3'], [13, 'Al', '27,0'], [14, 'Si', '28,1'], [15, 'P', '31,0'],
    [16, 'S', '32,1'], [17, 'Cl', '35,5'], [18, 'Ar', '39,9'], [19, 'K', '39,1'], [20, 'Ca', '40,1']
  ];
  var USUELS = [
    [24, 'Cr', '52,0'], [25, 'Mn', '54,9'], [26, 'Fe', '55,8'], [29, 'Cu', '63,5'], [30, 'Zn', '65,4'],
    [35, 'Br', '79,9'], [47, 'Ag', '107,9'], [53, 'I', '126,9'], [56, 'Ba', '137,3'], [79, 'Au', '197,0'],
    [80, 'Hg', '200,6'], [82, 'Pb', '207,2']
  ];
  ui.ELEMENTS = ELEMENTS.concat(USUELS);
  function cases(l) {
    return l.map(function (e) {
      return '<div class="el" title="Z = ' + e[0] + ', masse molaire ' + e[2] + ' g/mol"><span class="z">' + e[0] + '</span><span class="s">' + e[1] + '</span><span class="m">' + e[2] + '</span></div>';
    }).join('');
  }
  ui.tableauPeriodique = function () {
    return '<div class="pile g6" role="region" aria-label="Tableau périodique : numéro atomique, symbole, masse molaire en g/mol">' +
      '<span class="tp-titre">Z · symbole · masse molaire (g/mol)</span><div class="tp">' + cases(ELEMENTS) + '</div>' +
      '<span class="tp-titre">Éléments usuels</span><div class="tp">' + cases(USUELS) + '</div></div>';
  };

  /* --------------------------------------------------------------- erreur inattendue */
  ui.coince = function (err) {
    try {
      ui.reinitialiser();
      ui.dernierProbleme = err && (err.stack || err.message || String(err));
      var v = ui.vue();
      if (!v) return;
      doc.body.classList.remove('plein');
      v.innerHTML = '<div class="contenu"><div class="carte coince" role="alert"><h1 class="titre" style="font-size:24px">Quelque chose a coincé</h1>' +
        '<p class="texte">Tes réponses sont gardées. Recharge la page pour reprendre là où tu étais.</p>' +
        '<div class="rangee"><button type="button" class="btn moyen" id="btn-recharger">Recharger</button>' +
        '<a class="btn sec moyen" href="#/">Revenir à l\'accueil</a></div>' +
        '<details><summary class="petit">Détail technique</summary><pre class="petit" style="white-space:pre-wrap">' + esc(String(ui.dernierProbleme || '').slice(0, 600)) + '</pre></details></div></div>';
      var b = doc.getElementById('btn-recharger');
      if (b) b.addEventListener('click', function () { root.location.reload(); });
      doc.title = 'Quelque chose a coincé · SFA QCM médecine';
    } catch (e) { /* dernier recours : rien */ }
  };

  /* --------------------------------------------------------------- écoute globale */
  ui.brancher = function () {
    doc.addEventListener('click', surClic);
    doc.addEventListener('change', surChangement);
    doc.addEventListener('input', function (ev) {
      var el = trouverAction(ev.target, 'data-i');
      if (!el) return;
      var fn = changements[el.getAttribute('data-i')];
      if (fn) ui.garde(fn)(el, ev);
    });
    doc.addEventListener('keydown', surTouche);
    doc.addEventListener('mousedown', function () { ui._navClavier = false; });
    root.addEventListener('online', function () { ui.bandeaux(); });
    root.addEventListener('offline', function () { ui.bandeaux(); });
  };

  /* téléchargement d'un texte (export) sans ressource externe */
  ui.telecharger = function (nom, texte, type) {
    var blob = new root.Blob([texte], { type: type || 'application/json' });
    var url = root.URL.createObjectURL(blob);
    var a = doc.createElement('a');
    a.href = url;
    a.download = nom;
    a.rel = 'noopener';
    doc.body.appendChild(a);
    a.click();
    root.setTimeout(function () { root.URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 500);
  };

  /* lien externe (prépa, bilan, simulation) : nouvel onglet ; lien interne #/… : même onglet */
  ui.lien = function (url, texte, classe) {
    url = String(url || '#/offre');
    var ext = !/^#/.test(url);
    if (ext && !/^https:\/\//.test(url)) { url = '#/offre'; ext = false; }
    return '<a class="' + (classe || '') + '" href="' + esc(url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + texte +
      (ext ? '<span class="visuel-cache"> (nouvel onglet)</span>' : '') + '</a>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
