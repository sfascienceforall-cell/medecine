/* SFA QCM médecine · Offre (D17) et Compte (D18). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  function U() { return SFA.util; }

  var creneau = 0;

  function offre(garder) {
    var c = SFA.config, lim = ui.limiteAtteinte();
    var reset = '';
    try { var r = SFA.limites.prochainReset(new Date()); reset = (U().ecartJours(ui.jour(), U().jour(r)) >= 1 ? 'demain' : 'aujourd\'hui') + ' à ' + r.getHours() + ' h'; } catch (e) { reset = 'demain à ' + c.HEURE_RESET + ' h'; }
    var illi = !!c.ILLIMITE;
    var h = '<div class="contenu">' + (illi ?
      '<div class="bandeau ambre"><div class="corps"><span class="t" style="font-size:18px">Toutes les questions sont gratuites et illimitées</span>' +
      '<span class="d" style="font-size:14px">Entraînement, concours blancs, corrections : tout est ouvert, sans compte.</span></div>' +
      '<a class="btn sec" style="border-color:#c99a4f;color:var(--ambre-texte);background:transparent" href="#/progression">Voir ma progression</a></div>' : 
      '<div class="bandeau ambre"><div class="corps"><span class="t" style="font-size:18px">' +
      (lim ? 'Tu as fait tes ' + c.LIMITE_GRATUITE + ' questions gratuites d\'aujourd\'hui' : 'Le gratuit, c\'est ' + c.LIMITE_GRATUITE + ' questions par jour (encore ' + ui.restantGratuit() + ' aujourd\'hui)') + '</span>' +
      '<span class="d" style="font-size:14px">' + (lim ? 'Elles reviennent ' + esc(reset) + '. Tes erreurs et ta progression restent accessibles.' : 'Le compteur repart ' + esc(reset) + '. Une série commencée se termine toujours.') + '</span></div>' +
      '<a class="btn sec" style="border-color:#c99a4f;color:var(--ambre-texte);background:transparent" href="#/progression">Voir ma progression</a></div>') +
      '<div class="pile" style="gap:6px"><h1 class="titre">' + (illi ? 'Va plus loin avec la prépa SFA' : 'Continue sans limite avec la prépa SFA') + '</h1><span style="font-size:15px;color:var(--texte2)">' + (illi ? 'Des profs en direct, des groupes de 20, deux concours blancs corrigés avec toi.' : 'Les QCM illimités font partie de la prépa : des profs en direct, des groupes de 20, deux concours blancs corrigés.') + '</span></div>';
    var G = [[1, illi ? 'Questions illimitées' : c.LIMITE_GRATUITE + ' questions par jour'], [1, 'Correction détaillée et simulations'], [1, 'Mes erreurs et note prévue'], [1, 'Concours blanc libre, quand tu veux'], [0, 'Concours blanc national (bientôt, avec un compte)'], [0, 'Pas de question à un prof']];
    var P = [illi ? 'Tout ce qui est gratuit, plus :' : 'Questions et concours blancs illimités', 'Cours en direct, groupes de 20', 'Question à un prof, réponse vidéo sous 24 h', '2 concours blancs corrigés en direct', 'Camps intensifs à prix réduit', 'Suivi de ta progression par un prof'];
    h += '<div class="grille g300"><div class="formule-prix gratuit"><span class="surtitre" style="color:var(--gris);font-size:13px">Gratuit</span><span class="prix">0 €</span>' +
      G.map(function (g) { return '<div class="l"><b style="color:' + (g[0] ? 'var(--vert)' : 'var(--rouge)') + '">' + (g[0] ? 'oui' : 'non') + '</b><span>' + esc(g[1]) + '</span></div>'; }).join('') +
      '<span class="btn" style="margin-top:auto;background:var(--neutre);color:var(--gris);font-weight:800;font-size:14px" aria-disabled="true">Ta formule actuelle</span></div>' +
      '<div class="formule-prix prepa"><div class="rangee" style="justify-content:space-between"><span class="surtitre" style="color:#ff9a3d;font-size:13px">Prépa SFA ' + esc(ui.anneeConcours()) + '</span><span class="puce" style="background:#ff9a3d;color:#0f1b2d">recommandé</span></div>' +
      (c.PRIX && c.PRIX !== '[PRIX]' ? '<span class="prix">' + esc(c.PRIX) + '</span>' : '<span class="prix" style="font-size:20px">Tarifs sur le site SFA</span>') + P.map(function (p) { return '<div class="l"><b style="color:#ff9a3d">oui</b><span>' + esc(p) + '</span></div>'; }).join('') +
      ui.lien(c.URL_PREPA === '#/offre' ? '#/compte' : c.URL_PREPA, 'Rejoindre la prépa', 'btn or grand') + '</div></div>';

    var cr = (c.CRENEAUX_BILAN || []).filter(function (x) { return x && x.titre; });
    h += '<div class="carte" style="gap:14px"><div class="pile g4"><span class="h" style="font-size:18px">Pas encore sûr(e) ? Parle 15 minutes avec un prof</span><span class="texte">Bilan gratuit en visio : on regarde tes résultats et on te dit honnêtement si la prépa t\'aidera.</span></div>';
    if (cr.length) {
      creneau = Math.min(creneau, cr.length - 1);
      h += '<div class="creneaux" role="group" aria-label="Créneaux">' + cr.map(function (x, i) { return '<button type="button" data-a="creneau" data-v="' + i + '" aria-pressed="' + (i === creneau) + '">' + esc(x.titre) + '</button>'; }).join('') + '</div>' +
        '<div class="rangee" style="gap:12px">' + ui.lien(cr[creneau].url || c.URL_BILAN, 'Réserver ' + esc(cr[creneau].titre), 'btn') + '<span class="etiquette" style="font-weight:600">On te demande seulement ton prénom et ton e-mail.</span></div>';
    } else {
      h += '<p class="texte">Les créneaux de bilan seront bientôt ouverts ici. En attendant, la prépa SFA te répond via son site.</p>' +
        (c.URL_BILAN && c.URL_BILAN !== '#/offre' ? '<div class="rangee">' + ui.lien(c.URL_BILAN, 'Demander un bilan', 'btn') + '</div>' : '');
    }
    h += '</div></div>';
    ui.monter(h, { creneau: function (el) { creneau = +el.getAttribute('data-v'); offre(true); } }, { actif: 'plus', titre: 'La prépa SFA', garderFocus: !!garder });
  }

  function compteConnecte() {
    var s = ui.app.state, T = s.tentatives || [], u = SFA.pont.utilisateur || {};
    var nErr = (SFA.srs.erreurs(s) || []).length, nCB = (s.cb.historique || []).length;
    var h = '<div class="contenu"><div class="carte" style="max-width:640px;gap:14px"><span class="surtitre">Mon compte SFA</span>' +
      '<h1 class="titre" style="font-size:26px">' + esc(u.prenom ? 'Bonjour ' + u.prenom : 'Tu es connecté') + '</h1>' +
      (u.email ? '<p class="texte">Connecté avec <b>' + esc(u.email) + '</b>.</p>' : '') +
      '<p class="texte">Ta progression est gardée sur ton compte SFA : tu la retrouves sur tous tes appareils, dès que tu te connectes.</p>' +
      '<div class="carte" style="gap:6px"><span class="texte"><b>' + esc(ui.nb(T.length)) + '</b> réponse' + (T.length > 1 ? 's' : '') + ' · <b>' + nErr + '</b> erreur' + (nErr > 1 ? 's' : '') + ' à revoir · <b>' + nCB + '</b> concours blanc' + (nCB > 1 ? 's' : '') + '</span></div>' +
      '<div class="rangee"><button type="button" class="btn sec" data-a="exporter">Exporter une copie</button><button type="button" class="btn sec" data-a="deconnexion">Me déconnecter</button></div>' +
      '<a class="lien-fort" href="#/">Revenir à mon tableau de bord</a></div></div>';
    ui.monter(h, { exporter: function () { ui.exporter(); }, deconnexion: function () { SFA.pont.vider(); SFA.pont.deconnecter(); } }, { titre: 'Mon compte' });
  }

  function compte() {
    if (SFA.pont && SFA.pont.actif()) { compteConnecte(); return; }
    var s = ui.app.state, T = s.tentatives || [];
    var nErr = (SFA.srs.erreurs(s) || []).length, nCB = (s.cb.historique || []).length;
    var h = '<div class="accueil-double"><aside><a class="rangee" href="#/" style="color:#fff"><span class="logo grand">SFA</span><span style="font-size:17px;font-weight:900">QCM médecine</span></a>' +
      '<h1 style="font-size:30px;line-height:1.25">Garde ta progression sur tous tes appareils</h1>' +
      '<div class="pile g14" style="font-size:15px;line-height:1.5;color:#dbe3ee">' +
      '<span><b style="color:#fff">Tes ' + esc(ui.nb(T.length)) + ' réponse' + (T.length > 1 ? 's' : '') + '</b> sont aujourd\'hui gardées dans ce navigateur seulement. Un compte les mettra à l\'abri.</span>' +
      '<span><b style="color:#fff">Le concours blanc national</b> et le classement demanderont un compte.</span>' +
      '<span><b style="color:#fff">Pas de mot de passe :</b> tu recevras un lien de connexion par e-mail.</span></div>' +
      '<span style="margin-top:auto;font-size:13px;color:#cbd5e1">Tu es élève de la prépa SFA ? Tu utiliseras la même adresse que pour tes cours.</span></aside>' +
      '<main style="max-width:760px"><div class="pile g4"><span class="surtitre" style="color:var(--ambre)">Bientôt disponible</span><h2 style="font-size:26px">Les comptes arrivent bientôt</h2></div>' +
      '<p class="texte" style="font-size:15px">Pour l\'instant, l\'application marche sans compte : tout reste sur cet appareil, rien n\'est envoyé. Quand les comptes ouvriront, tes réponses actuelles y seront ajoutées, rien ne sera perdu.</p>' +
      (!ui.persistant() ? '<div class="encart-ambre">Ce navigateur refuse d\'enregistrer ta progression (navigation privée ?). Elle sera perdue en fermant l\'onglet : exporte-la avant.</div>' : '') +
      '<div class="pile g14" style="opacity:.75" aria-hidden="true"><label class="champ" style="font-size:14px">Ton prénom<input type="text" disabled tabindex="-1" placeholder="Prénom"></label>' +
      '<label class="champ" style="font-size:14px">Ton adresse e-mail<input type="email" disabled tabindex="-1" placeholder="adresse@exemple.be"></label></div>' +
      '<button type="button" class="btn grand" disabled aria-disabled="true">Recevoir mon lien de connexion · bientôt</button>' +
      '<div class="carte" style="gap:12px"><span class="h">En attendant, garde une copie</span><span class="texte">Exporte ta progression dans un fichier (' + esc(ui.nb(T.length)) + ' réponses, ' + nErr + ' erreur' + (nErr > 1 ? 's' : '') + ' à revoir, ' + nCB + ' concours blanc' + (nCB > 1 ? 's' : '') + '), puis importe-le sur un autre appareil.</span>' +
      '<div class="rangee"><button type="button" class="btn sec" data-a="exporter">Exporter ma progression</button><a class="btn sec" href="#/parametres">Importer un fichier</a></div></div>' +
      '<a class="lien-fort" href="#/">Revenir à mon tableau de bord</a></main></div>';
    ui.monter(h, { exporter: function () { ui.exporter(); } }, { plein: true, titre: 'Mon compte' });
  }

  ui.exporter = function () {
    var txt = SFA.store.exporter(ui.app.state);
    ui.telecharger('sfa-qcm-progression-' + ui.jour() + '.json', txt, 'application/json');
    ui.toast('Ta progression est exportée dans un fichier.');
  };

  ui.ecrans.offre = function () { offre(false); };
  ui.ecrans.compte = compte;
})(typeof window !== 'undefined' ? window : globalThis);
