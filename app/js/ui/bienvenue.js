/* SFA QCM médecine · écran Bienvenue (D02) : 3 questions de profil, puis test ou « je commence ». */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;

  var ETAPES = [
    {
      q: 'Tu prépares quel concours ?', a: 'On adapte le vocabulaire et les conseils, le programme est le même.', champ: 'concours',
      o: [['medecine', 'Médecine', 'Concours ARES, fin août'], ['dentisterie', 'Dentisterie', 'Même épreuve, autre classement'], ['indecis', 'Je ne sais pas encore', 'Tu pourras changer plus tard']]
    },
    {
      q: 'Où en es-tu ?', a: 'Pour savoir par où commencer.', champ: 'situation',
      o: [['rheto', 'En rhéto', 'Je découvre le concours'], ['retente', 'Déjà tenté une fois', 'Je veux faire mieux'], ['autre', 'Dans une autre filière', 'Je me réoriente']]
    },
    {
      q: 'Combien de temps par jour ?', a: 'On règle la taille de ta série du jour.', champ: 'tempsJour',
      o: [[15, '15 minutes', '10 QCM par jour'], [30, '30 minutes', '20 QCM par jour'], [60, '1 heure ou plus', '40 QCM et une révision']]
    }
  ];

  var etape = 0;

  function ecran(garder) {
    var s = ui.app.state, p = s.profil;
    var e = ETAPES[etape];
    var h = '<div class="accueil-double"><aside>' +
      '<div class="rangee"><span class="logo grand">SFA</span><span style="font-size:17px;font-weight:900">QCM médecine</span></div>' +
      '<h1>Entraîne-toi au concours de médecine et de dentisterie, question après question.</h1>' +
      '<div class="pile g14">' +
      '<div class="rangee" style="align-items:flex-start;flex-wrap:nowrap;gap:12px"><span class="numero">1</span><span style="font-size:15px;line-height:1.5;color:#dbe3ee">Des QCM écrits par SFA sur tout le programme : maths, physique, chimie, biologie et partie 2.</span></div>' +
      '<div class="rangee" style="align-items:flex-start;flex-wrap:nowrap;gap:12px"><span class="numero">2</span><span style="font-size:15px;line-height:1.5;color:#dbe3ee">Une correction qui nomme ton erreur, et la simulation pour la comprendre.</span></div>' +
      '<div class="rangee" style="align-items:flex-start;flex-wrap:nowrap;gap:12px"><span class="numero">3</span><span style="font-size:15px;line-height:1.5;color:#dbe3ee">Ta note prévue sur 160, avec la vraie cotation (−1/3 par erreur).</span></div>' +
      '</div><span style="margin-top:auto;font-size:13px;color:#cbd5e1">Gratuit, sans compte. Ta progression reste sur cet appareil.</span></aside>' +
      '<main id="contenu">' +
      '<div class="etapes-pts" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<i class="' + (i === etape ? 'cour' : i < etape ? 'fait' : '') + '"></i>'; }).join('') +
      '<span class="etiquette" style="margin-left:6px">Étape ' + (etape + 1) + ' sur 3</span></div>' +
      '<div class="pile" style="gap:8px"><h2 style="font-size:28px" id="q-titre">' + esc(e.q) + '</h2><span style="font-size:15px;color:var(--texte2)">' + esc(e.a) + '</span></div>' +
      '<div class="grille g220" role="group" aria-labelledby="q-titre">';
    e.o.forEach(function (o) {
      var on = p[e.champ] === o[0];
      h += '<button type="button" class="choix-grand" data-a="choisir" data-v="' + esc(o[0]) + '" aria-pressed="' + on + '"><b>' + esc(o[1]) + '</b><span>' + esc(o[2]) + '</span></button>';
    });
    h += '</div><div class="rangee" style="gap:12px">';
    if (etape > 0) h += '<button type="button" class="btn sec grand" data-a="retour" style="font-size:15px">Retour</button>';
    if (etape < 2) h += '<button type="button" class="btn grand" data-a="suivant">Continuer</button>';
    else {
      h += '<button type="button" class="btn grand" data-a="test">Faire le test de positionnement · 20 QCM, 25 min</button>' +
        '<button type="button" class="lien-btn" data-a="passer">Passer, je commence directement</button>';
    }
    h += '</div><div class="carte r16" style="margin-top:auto;flex-direction:row;flex-wrap:wrap;align-items:center;gap:14px">' +
      '<span style="flex:1 1 260px;font-size:14px;color:var(--texte2)">Tu as déjà commencé sur un autre appareil ? Exporte ta progression là-bas, puis importe le fichier ici.</span>' +
      '<a class="btn sec moyen" href="#/parametres">Importer ma progression</a></div></main></div>';

    ui.monter(h, {
      choisir: function (el) {
        var v = el.getAttribute('data-v');
        p[e.champ] = e.champ === 'tempsJour' ? +v : v;
        ui.sauver();
        ecran(true);
      },
      suivant: function () { etape = Math.min(2, etape + 1); ecran(); },
      retour: function () { etape = Math.max(0, etape - 1); ecran(); },
      test: function () {
        var ids = [];
        try { ids = SFA.engine.positionnement(ui.app.banque) || []; } catch (er) { ids = []; }
        if (!ids.length) { ui.toast('Le test n\'est pas encore disponible : on commence directement.'); passer(); return; }
        ui.lancer('positionnement', ids, { titre: 'Test de positionnement' });
      },
      passer: passer
    }, { plein: true, titre: 'Bienvenue', garderFocus: !!garder });
  }

  function passer() {
    var s = ui.app.state;
    s.profil.onboarded = true;
    ui.sauver();
    SFA.router.aller('/');
  }

  ui.ecrans.bienvenue = function () { etape = 0; ecran(); };
})(typeof window !== 'undefined' ? window : globalThis);
