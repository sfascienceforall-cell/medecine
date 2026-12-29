/* SFA QCM médecine · démarrage : état, banque, thème, routes. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var doc = root.document;
  var demarre = false;

  /* routes ouvertes avant la fin de l'accueil (profil) */
  var LIBRES = /^\/(bienvenue|positionnement|serie|correction|fin|compte|parametres|signaler\/.+)$/;

  function routes() {
    var R = SFA.router, E = ui.ecrans;
    R.ajouter('/', function () { E.accueil(); });
    R.ajouter('/bienvenue', function () { E.bienvenue(); });
    R.ajouter('/positionnement', function () { E.positionnement(); });
    R.ajouter('/entrainement', function () { E.entrainement({}); });
    R.ajouter('/entrainement/:matiere', function (p) { E.entrainement(p); });
    R.ajouter('/chapitre/:id', function (p) { E.chapitre(p); });
    R.ajouter('/serie', function () { E.serie(); });
    R.ajouter('/correction', function () { E.correction(); });
    R.ajouter('/fin', function () { E.fin(); });
    R.ajouter('/erreurs', function () { E.erreurs(); });
    R.ajouter('/progression', function () { E.progression(); });
    R.ajouter('/concours', function () { E.concours(); });
    R.ajouter('/concours/epreuve', function () { E.epreuve(); });
    R.ajouter('/concours/rendre', function () { E.rendre(); });
    R.ajouter('/concours/pause', function () { E.pause(); });
    R.ajouter('/concours/resultats/:n', function (p) { E.resultats(p); });
    R.ajouter('/concours/correction/:n', function (p) { E.correctionCB(p); });
    R.ajouter('/offre', function () { E.offre(); });
    R.ajouter('/compte', function () { E.compte(); });
    R.ajouter('/parametres', function () { E.parametres(); });
    R.ajouter('/signaler/:qid', function (p) { E.signaler(p); });
    R.ajouter('/plus', function () { E.plus(); });

    R.avant(function (ch) {
      ui.reinitialiser();
      var s = ui.app.state;
      if (!s.profil.onboarded && !LIBRES.test(ch)) return '/bienvenue';
      if (s.profil.onboarded && ch === '/bienvenue') return '/';
      return null;
    });
  }

  function banqueAbsente() {
    var v = doc.getElementById('vue');
    v.innerHTML = '<div class="contenu"><div class="carte coince" role="alert"><h1 class="titre" style="font-size:24px">Quelque chose a coincé</h1>' +
      '<p class="texte">Les questions n\'ont pas pu être chargées. Vérifie ta connexion, puis recharge la page.</p>' +
      '<div class="rangee"><button type="button" class="btn moyen" id="btn-recharger">Recharger</button></div></div></div>';
    doc.getElementById('btn-recharger').addEventListener('click', function () { root.location.reload(); });
  }

  function demarrer() {
    try {
      ui.brancher();
      ui.actionsGlobales.evitement = function () {
        var v = doc.getElementById('vue');
        var h = v && v.querySelector('h1, h2');
        var c = h || v;
        if (c) { c.setAttribute('tabindex', '-1'); c.focus(); }
      };
      var b = root.SFA_BANQUE;
      if (!b || !b.questions) { banqueAbsente(); return; }
      if (!b.referentiel) b.referentiel = { matieres: [], types: [] };
      ui.app.banque = b;
      var P = SFA.pont;
      if (P && SFA.config.CONNEXION && SFA.config.CONNEXION.MODE === 'site') {
        // l'élève doit être connecté sur le site SFA : on attend la session avant d'afficher quoi que ce soit
        P.ouvrir(function (session) {
          try {
            if (!session) {
              if (SFA.config.CONNEXION.OBLIGATOIRE) { porteConnexion(); return; }
              suite(SFA.store.charger());
              return;
            }
            var r = SFA.store.ouvrirCompte(session.progression);
            if (!r.etat.profil.prenom && session.utilisateur.prenom) r.etat.profil.prenom = session.utilisateur.prenom;
            suite(r.etat);
            if (r.repris) { SFA.store.sauver(r.etat); root.setTimeout(function () { ui.toast('Ta progression de cet appareil est maintenant gardée sur ton compte SFA.'); }, 500); }
            P.surDeconnexion = function () { porteConnexion(); };
          } catch (e) { ui.coince(e); }
        });
        return;
      }
      suite(SFA.store.charger());
    } catch (e) {
      ui.coince(e);
    }
  }

  /* sans session (mode 'site') : on invite à se connecter sur le site SFA */
  function porteConnexion() {
    var v = doc.getElementById('vue'), c = SFA.config.CONNEXION || {};
    var m = doc.getElementById('menu'), o = doc.getElementById('onglets');
    if (m) m.innerHTML = ''; if (o) o.innerHTML = '';
    v.innerHTML = '<div class="contenu"><div class="carte" role="region" aria-labelledby="titre-porte" style="max-width:560px;margin:40px auto;gap:14px">' +
      '<span class="logo grand">SFA</span><h1 class="titre" id="titre-porte" style="font-size:26px">Connecte-toi pour t\'entraîner</h1>' +
      '<p class="texte">Les QCM du concours de médecine sont réservés aux élèves connectés sur SFA. Ta progression sera gardée sur ton compte, sur tous tes appareils.</p>' +
      (c.URL_CONNEXION ? '<div class="rangee"><button type="button" class="btn grand" id="btn-connexion">Me connecter sur SFA</button></div>' : '') +
      '</div></div>';
    var btn = doc.getElementById('btn-connexion');
    if (btn) btn.addEventListener('click', function () { SFA.pont.allerConnexion(); });
  }

  function suite(etat) {
    try {
      ui.app.state = etat;
      // Demande au navigateur de ne pas effacer la progression quand il fait de la place (sans fenêtre ni message).
      try {
        var nav = root.navigator;
        if (SFA.store.persistant && nav && nav.storage && typeof nav.storage.persist === 'function') {
          nav.storage.persisted().then(function (deja) { if (!deja) return nav.storage.persist(); }).catch(function () {});
        }
      } catch (e) { /* rien : la progression reste dans le stockage habituel */ }
      if (SFA.store.corrompu) {
        root.setTimeout(function () { ui.toast('Ta sauvegarde était illisible : on repart d\'une progression neuve (une copie est gardée).'); }, 400);
      }
      ui.appliquerTheme();
      routes();
      demarre = true;
      SFA.router.demarrer();
    } catch (e) {
      ui.coince(e);
    }
  }

  /* toute erreur non rattrapée montre « Quelque chose a coincé » plutôt qu'un écran figé */
  root.addEventListener('error', function (ev) {
    if (!demarre) return;
    var f = (ev && ev.filename) || '';
    if (f && f.indexOf(root.location.origin) !== 0 && f.indexOf('file:') !== 0) return;
    ui.coince(ev.error || ev.message);
  });
  root.addEventListener('unhandledrejection', function (ev) { if (demarre) ui.coince(ev.reason); });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})(typeof window !== 'undefined' ? window : globalThis);
