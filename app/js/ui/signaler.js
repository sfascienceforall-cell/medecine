/* SFA QCM médecine · Signaler une erreur (D20) : stocké sur l'appareil + issue GitHub pré-remplie. */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;

  var MOTIFS = ['La bonne réponse est fausse', 'Plusieurs réponses sont justes', 'L\'énoncé est ambigu', 'Faute de frappe ou de chiffre', 'C\'est hors programme', 'Autre chose'];
  var etat = { qid: null, motif: 0, texte: '', envoye: null };

  function retour() {
    var s = ui.app.state;
    if (s.serie && s.serie.ids.indexOf(etat.qid) >= 0) return '#/serie';
    if (s.cb && s.cb.enCours) return '#/concours/epreuve';
    if (s.derniere && s.derniere.ids.indexOf(etat.qid) >= 0) return '#/fin';
    return '#/';
  }

  function urlIssue(sig, q) {
    var base = SFA.config.URL_SIGNALEMENT;
    if (!base || !/^https:\/\//.test(base)) return null;
    var titre = '[Signalement] ' + q.id + ' · ' + MOTIFS[sig.motif];
    var corps = 'Question : ' + q.id + ' (version ' + (q.version || 1) + ')\nChapitre : ' + q.chapitre + '\nMotif : ' + MOTIFS[sig.motif] +
      '\nRéponse donnée : ' + (sig.r === -1 || sig.r === null || sig.r === undefined ? 'aucune' : 'ABCD'.charAt(sig.r)) +
      '\n\nCommentaire :\n' + (sig.texte || '(aucun)') + '\n\n(Envoyé depuis l\'application SFA QCM médecine.)';
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'title=' + encodeURIComponent(titre) + '&body=' + encodeURIComponent(corps) + '&labels=signalement';
  }

  function derniereReponse(qid) {
    var s = ui.app.state;
    if (s.serie && s.serie.reponses && s.serie.reponses[qid]) return s.serie.reponses[qid].r;
    var T = ui.tentativesDe(qid);
    return T.length ? T[T.length - 1].r : null;
  }

  function rendu(garder) {
    var q = ui.q(etat.qid);
    if (!q) { SFA.router.aller('/', true); return; }
    var ch = ui.chap(q.chapitre), m = ui.mat(q.matiere);
    var h = '<div class="voile" style="position:static;min-height:100vh"><div class="dialogue" role="dialog" aria-modal="true" aria-labelledby="sig-titre">';
    if (!etat.envoye) {
      h += '<div class="entete"><div class="pile g4"><h2 id="sig-titre">Signaler une erreur</h2><span class="etiquette" style="font-weight:600">' + esc(m.nom + (ch ? ' ' + ch.id : '') + ' · question ' + q.id + ' · version ' + (q.version || 1)) + '</span></div>' +
        '<a class="icone-btn" href="' + retour() + '" aria-label="Fermer">' + ui.ico('croix', 16, 2.4) + '</a></div>' +
        '<fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:8px"><legend class="fort" style="font-size:14px;margin-bottom:8px">Qu\'est-ce qui ne va pas ?</legend><div role="radiogroup" class="pile" style="gap:8px" aria-label="Motif">';
      MOTIFS.forEach(function (t, i) {
        h += '<button type="button" class="motif" role="radio" data-a="motif" data-v="' + i + '" aria-checked="' + (i === etat.motif) + '"><i aria-hidden="true"></i>' + esc(t) + '</button>';
      });
      h += '</div></fieldset><label class="champ" style="font-size:14px;color:var(--encre)">Explique-nous (facultatif)<textarea rows="4" maxlength="500" data-i="texte" id="sig-texte">' + esc(etat.texte) + '</textarea>' +
        '<span class="petit" id="sig-compte" style="font-weight:600">' + etat.texte.length + ' / 500</span></label>' +
        '<span class="petit">On joint ta réponse et la version de la question. Rien n\'est envoyé : le signalement est gardé sur cet appareil.</span>' +
        '<div class="rangee fin"><a class="btn sec" href="' + retour() + '">Annuler</a><button type="button" class="btn" data-a="envoyer">Enregistrer le signalement</button></div>';
    } else {
      var url = urlIssue(etat.envoye, q);
      h += '<div class="pile g14" style="align-items:flex-start"><h2 id="sig-titre">Merci, c\'est noté</h2>' +
        '<p class="texte" style="font-size:15px;line-height:1.6">' + (url ? 'Ton signalement est gardé sur cet appareil. Pour qu\'un prof SFA relise la question, envoie-le à l\'équipe : la page GitHub s\'ouvre avec le message déjà rempli.' : 'Ton signalement est gardé sur cet appareil, avec ta réponse et la version de la question.') + '</p>' +
        '<div class="rangee">' + (url ? '<a class="btn sec" href="' + esc(url) + '" target="_blank" rel="noopener">Envoyer à l\'équipe SFA (GitHub)<span class="visuel-cache"> (nouvel onglet)</span></a>' : '') +
        '<a class="btn" href="' + retour() + '">' + (retour() === '#/' ? 'Revenir à l\'accueil' : 'Continuer ma série') + '</a></div></div>';
    }
    h += '</div></div>';
    ui.monter(h, {
      motif: function (el) { etat.motif = +el.getAttribute('data-v'); rendu(true); },
      envoyer: function () {
        var s = ui.app.state;
        var sig = { q: q.id, v: q.version || 1, motif: etat.motif, texte: etat.texte.slice(0, 500), r: derniereReponse(q.id), h: new Date().toISOString() };
        s.signalements = s.signalements || [];
        s.signalements.push({ q: sig.q, v: sig.v, motif: MOTIFS[sig.motif], texte: sig.texte, r: sig.r, h: sig.h });
        ui.sauver();
        etat.envoye = sig;
        rendu(false);
      }
    }, {
      plein: true, titre: 'Signaler une erreur', garderFocus: !!garder,
      change: {
        texte: function (el) {
          etat.texte = String(el.value || '').slice(0, 500);
          var c = root.document.getElementById('sig-compte');
          if (c) c.textContent = etat.texte.length + ' / 500';
        }
      }
    });
  }

  ui.ecrans.signaler = function (p) {
    etat = { qid: p.qid, motif: 0, texte: '', envoye: null };
    rendu(false);
  };
})(typeof window !== 'undefined' ? window : globalThis);
