/* SFA QCM médecine · Paramètres (D19) et menu « Plus » (téléphone). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  var doc = root.document;
  function U() { return SFA.util; }

  var confirmer = false, message = null;

  ui.appliquerTheme = function () {
    var s = ui.app.state;
    var sombre = !!(s && s.reglages && s.reglages.theme === 'sombre');
    doc.body.classList.toggle('theme-sombre', sombre);
    var m = doc.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', sombre ? '#0b1320' : '#0f1b2d');
  };

  function rendu(garder) {
    var s = ui.app.state, p = s.profil, r = s.reglages;
    var T = s.tentatives || [], nErr = (SFA.srs.erreurs(s) || []).length, nCB = (s.cb.historique || []).length;
    var dc = SFA.config.DATE_CONCOURS;
    var h = '<div class="contenu etroit">' + '<h1 class="titre">Paramètres</h1>';
    if (message) h += '<div class="' + (message.ok ? 'encart-vert' : 'encart-rouge') + '" role="status"><b>' + esc(message.t) + '</b></div>';

    h += '<section class="carte" aria-labelledby="t-concours"><h2 class="h" id="t-concours">Mon concours</h2><div class="grille g220" style="gap:14px">' +
      '<label class="champ">Je prépare<select data-c="concours">' + [['medecine', 'Médecine'], ['dentisterie', 'Dentisterie'], ['indecis', 'Pas encore décidé']].map(function (o) {
        return '<option value="' + o[0] + '"' + (p.concours === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label>' +
      '<label class="champ">Où j\'en suis<select data-c="situation">' + [['rheto', 'En rhéto'], ['retente', 'Déjà tenté une fois'], ['autre', 'Dans une autre filière']].map(function (o) {
        return '<option value="' + o[0] + '"' + (p.situation === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label>' +
      '<label class="champ">Date du concours<input type="text" readonly value="' + esc(dc ? ui.periodeMois(dc) + ' ' + String(dc).slice(0, 4) + ' (à confirmer)' : 'à confirmer') + '"></label>' +
      '<label class="champ">Mon prénom (facultatif)<input type="text" maxlength="30" autocomplete="given-name" data-c="prenom" value="' + esc(p.prenom || '') + '" placeholder="Pour te dire bonjour"></label></div></section>';

    h += '<section class="carte" aria-labelledby="t-rythme"><h2 class="h" id="t-rythme">Mon rythme</h2><div class="pile" style="gap:8px"><span class="etiquette" style="color:var(--texte2)" id="t-tps">Temps par jour</span>' +
      '<div class="creneaux" role="group" aria-labelledby="t-tps">' + [[15, '15 min · 10 questions'], [30, '30 min · 20 questions'], [60, '1 h · 40 questions']].map(function (o) {
        return '<button type="button" data-a="temps" data-v="' + o[0] + '" aria-pressed="' + (p.tempsJour === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div></div>' +
      '<label class="champ" style="max-width:260px">Mon objectif (sur 160)<input type="number" inputmode="numeric" min="0" max="160" step="1" data-c="objectif" value="' + esc(p.objectif || 110) + '"></label></section>';

    var TG = [['chrono', 'Afficher le chrono', 'pendant les séries libres'], ['raccourcis', 'Raccourcis clavier', 'A, B, C, D, 0, M et Entrée'], ['sons', 'Sons', 'un petit son juste ou faux'], ['theme', 'Thème sombre', 'pour réviser le soir']];
    h += '<section class="carte" style="gap:6px" aria-labelledby="t-aff"><h2 class="h" id="t-aff" style="margin-bottom:6px">Affichage</h2>';
    TG.forEach(function (t) {
      var on = t[0] === 'theme' ? r.theme === 'sombre' : !!r[t[0]];
      h += '<div class="reglage"><div class="corps"><b id="lb-' + t[0] + '">' + esc(t[1]) + '</b><span>' + esc(t[2]) + '</span></div>' +
        '<button type="button" class="interrupteur" role="switch" data-a="bascule" data-v="' + t[0] + '" aria-checked="' + on + '" aria-labelledby="lb-' + t[0] + '"><i></i></button></div>';
    });
    h += '</section>';

    h += '<section class="carte" aria-labelledby="t-don"><h2 class="h" id="t-don">Mes données</h2>' +
      '<span class="texte">Sans compte, ta progression vit dans ce navigateur. Exporte-la pour la garder ou la passer sur un autre appareil.</span>' +
      '<div class="rangee"><button type="button" class="btn sec" data-a="exporter">Exporter ma progression</button>' +
      '<label class="btn sec" for="fichier-import" style="cursor:pointer">Importer un fichier</label><input type="file" id="fichier-import" accept="application/json,.json" data-c="importer" class="visuel-cache">' +
      '<a class="btn" href="#/compte">Créer un compte</a></div>';
    if (!confirmer) {
      h += '<button type="button" class="lien-btn rouge" style="align-self:flex-start;min-height:44px" data-a="demander">Tout effacer et recommencer</button>';
    } else {
      h += '<div class="bandeau rouge" style="flex-direction:column;align-items:stretch;gap:10px;padding:16px;border-radius:14px" role="alert">' +
        '<b style="font-size:15px;color:var(--rouge-texte)">Effacer ' + esc(ui.nb(T.length)) + ' réponse' + (T.length > 1 ? 's' : '') + ', ' + nErr + ' erreur' + (nErr > 1 ? 's' : '') + ' et ' + nCB + ' concours blanc' + (nCB > 1 ? 's' : '') + ' ?</b>' +
        '<span style="font-size:13px">C\'est définitif sur cet appareil. Exporte d\'abord si tu veux garder une copie.</span>' +
        '<div class="rangee"><button type="button" class="btn sec moyen" data-a="annuler">Annuler</button><button type="button" class="btn rouge moyen" data-a="effacer">Oui, tout effacer</button></div></div>';
    }
    h += '<span class="petit">Version ' + esc(SFA.config.VERSION_APP || '') + ' · banque ' + esc((ui.app.banque && ui.app.banque.version) || '') + ' · ' + ((ui.app.banque && ui.app.banque.questions) || []).length + ' questions</span></section></div>';

    ui.monter(h, {
      temps: function (el) { p.tempsJour = +el.getAttribute('data-v'); ui.sauver(); message = null; rendu(true); },
      bascule: function (el) {
        var k = el.getAttribute('data-v');
        if (k === 'theme') { r.theme = r.theme === 'sombre' ? 'clair' : 'sombre'; ui.appliquerTheme(); }
        else r[k] = !r[k];
        ui.sauver(); message = null; rendu(true);
      },
      exporter: function () { ui.exporter(); },
      demander: function () { confirmer = true; message = null; rendu(true); var b = doc.querySelector('[data-a="annuler"]'); if (b) b.focus(); },
      annuler: function () { confirmer = false; rendu(true); },
      effacer: function () {
        ui.app.state = SFA.store.effacer ? SFA.store.effacer() : SFA.store.nouveau();
        ui.etatSerie = null; ui.etatEntrainement = null;
        ui.sauver();
        ui.appliquerTheme();
        confirmer = false; message = null;
        SFA.router.aller('/bienvenue');
      }
    }, {
      actif: 'parametres', titre: 'Paramètres', garderFocus: !!garder,
      change: {
        concours: function (el) { p.concours = el.value; ui.sauver(); ui.coque('parametres'); },
        situation: function (el) { p.situation = el.value; ui.sauver(); },
        prenom: function (el) { p.prenom = String(el.value || '').trim().slice(0, 30); ui.sauver(); ui.coque('parametres'); },
        objectif: function (el) {
          var v = Math.round(+el.value);
          if (!isFinite(v)) v = 110;
          p.objectif = Math.max(0, Math.min(160, v));
          el.value = p.objectif;
          ui.sauver();
          ui.toast('Objectif : ' + p.objectif + ' / 160.');
        },
        importer: function (el) {
          var f = el.files && el.files[0];
          if (!f) return;
          if (f.size > 20 * 1024 * 1024) { message = { ok: false, t: 'Ce fichier est trop gros pour être une progression SFA.' }; rendu(true); return; }
          var lecteur = new root.FileReader();
          lecteur.onload = ui.garde(function () {
            try {
              var st = SFA.store.importer(String(lecteur.result || ''));
              ui.app.state = st;
              ui.etatSerie = null;
              ui.sauver();
              ui.appliquerTheme();
              message = { ok: true, t: 'Progression importée : ' + ui.nb((st.tentatives || []).length) + ' réponses.' };
            } catch (er) {
              message = { ok: false, t: (er && er.message) || 'Ce fichier n\'est pas une progression SFA.' };
            }
            rendu(true);
          });
          lecteur.onerror = ui.garde(function () { message = { ok: false, t: 'Impossible de lire ce fichier.' }; rendu(true); });
          lecteur.readAsText(f);
        }
      }
    });
  }

  ui.ecrans.parametres = function () { confirmer = false; message = null; rendu(false); };

  ui.ecrans.plus = function () {
    var h = '<div class="contenu etroit">' + '<h1 class="titre">Plus</h1><div class="carte plus-liste" style="gap:0;padding:4px 18px">' +
      [['#/progression', 'progression', 'Ma progression'], ['#/parametres', 'parametres', 'Paramètres'], ['#/compte', 'compte', 'Mon compte'], ['#/offre', 'etoile', 'La prépa SFA'],
        ['#/positionnement', 'cible', 'Test de positionnement']].map(function (x) {
        return '<a href="' + x[0] + '">' + ui.ico(x[1]) + '<span>' + esc(x[2]) + '</span>' + ui.ico('suite', 18) + '</a>';
      }).join('') + '</div></div>';
    ui.monter(h, {}, { actif: 'plus', titre: 'Plus' });
  };
})(typeof window !== 'undefined' ? window : globalThis);
