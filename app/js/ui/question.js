/* SFA QCM médecine · rendu d'une question et de sa correction (réutilisé par la série,
   le bilan de fin de série, le concours blanc et sa correction). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};
  var ui = SFA.ui;
  var esc = ui.esc;
  var L = ['A', 'B', 'C', 'D'];
  ui.LETTRES = L;
  function U() { return SFA.util; }

  ui.propsLongues = function (q) {
    return (q.propositions || []).some(function (p) { return ui.texteBrut(p).length > 42; });
  };

  /* pastilles au-dessus de l'énoncé */
  ui.pastillesQ = function (q, extra) {
    var h = '<div class="pastilles">' + (extra || '') + ui.pastilleMat(q) + '<span class="pastille">' + esc(ui.type(q.type)) + '</span>' +
      '<span class="pastille">Niveau ' + (q.niveau || 2) + ' sur 3</span>';
    var T = ui.tentativesDe(q.id);
    if (!T.length) h += '<span class="pastille">Jamais vue</span>';
    else {
      var x = ui.app.state.srs && ui.app.state.srs[q.id];
      if (x && !x.acquise) h += '<span class="pastille" style="background:var(--rouge-clair);color:var(--rouge-texte)">Erreur à revoir</span>';
      else h += '<span class="pastille">Déjà vue ' + T.length + ' fois</span>';
    }
    return h + '</div>';
  };

  /* énoncé (+ figure à droite) ; le cas (texte_long) est rendu à part par ui.casHtml */
  ui.enonceHtml = function (q) {
    var fig = ui.figure(q.figure);
    return '<div class="enonce' + (fig ? '' : ' seul') + '"><div class="txt"><p>' + ui.riche(q.enonce) + '</p></div>' + fig + '</div>';
  };

  ui.casHtml = function (q, etat) {
    if (!q.texte_long) return '';
    etat = etat || {};
    var corps = etat.casHtml || ('<p>' + ui.riche(q.texte_long) + '</p>');
    return '<article class="cas' + (etat.surligne === false ? ' sans-surligne' : '') + '" aria-label="Mise en situation"><div class="rangee" style="justify-content:space-between">' +
      '<span class="surtitre" style="color:var(--rouge)">Mise en situation</span>' +
      '<span class="rangee" style="gap:6px"><button type="button" class="btn sec petit" data-a="surligner">Surligner la sélection</button>' +
      (etat.casHtml ? '<button type="button" class="btn sec petit" data-a="effacer-surligne">Effacer le surlignage</button>' : '') + '</span></div>' +
      '<div class="corps-cas" id="corps-cas">' + corps + '</div>' +
      '<div class="note-info">Astuce de lecture : repère d\'abord l\'émotion exprimée, puis ce que la personne attend.</div></article>';
  };

  /* propositions A-D ; choix : index choisi ou null */
  ui.propositionsHtml = function (q, choix, raccourcis) {
    var h = '<div class="propositions' + (ui.propsLongues(q) ? ' longues' : '') + '" role="group" aria-label="Propositions">';
    (q.propositions || []).forEach(function (p, i) {
      var on = choix === i;
      h += '<button type="button" class="prop" data-a="choisir" data-v="' + i + '" aria-pressed="' + on + '"><span class="lettre" aria-hidden="true">' + L[i] + '</span>' +
        '<span class="t"><span class="visuel-cache">' + L[i] + ' : </span>' + ui.riche(p) + '</span>' + (raccourcis ? '<span class="touche" aria-hidden="true">touche ' + L[i] + '</span>' : '') + '</button>';
    });
    return h + '</div>';
  };

  ui.certitudeHtml = function (c, court) {
    return '<div class="certitude" role="group" aria-label="Ta certitude"><span class="etiquette">' + (court ? 'Ta certitude' : 'Ta certitude') + '</span>' +
      '<button type="button" class="sur" data-a="sur" aria-pressed="' + (c !== ui.HESITE) + '">Sûr(e)</button>' +
      '<button type="button" class="doute" data-a="doute" aria-pressed="' + (c === ui.HESITE) + '">J\'hésite</button>' +
      (court ? '' : '<span class="petit seul-bureau">sert à analyser ta stratégie d\'abstention</span>') + '</div>';
  };

  ui.outilsHtml = function (etat, q) {
    var chimie = !q || q.matiere !== 'partie2';
    return '<div class="carte r16" style="gap:10px"><span class="fort" style="font-size:14px">Outils autorisés au concours</span>' +
      (chimie ? '<button type="button" class="outil" data-a="tp" aria-pressed="' + !!etat.tp + '" aria-expanded="' + !!etat.tp + '">' + ui.ico('tableau', 18) + 'Tableau périodique</button>' +
        (etat.tp ? ui.tableauPeriodique() : '') : '') +
      '<label class="champ" style="font-size:13px">Brouillon<textarea class="brouillon" id="brouillon" data-i="brouillon" rows="4" placeholder="Pose ton calcul ici.">' + esc(etat.brouillon || '') + '</textarea></label>' +
      '<span class="petit">Pas de calculatrice, comme le jour du concours.</span></div>';
  };

  /* ------------------------------------------------------------------ correction */
  function txtProp(q, i) { return ui.court(q.propositions[i], 60); }

  /* rep = {r, c, t} ; opts = {cb:bool, revision:bool, ctaProf:bool, suivant:'Question suivante', signaler:true, entete:''} */
  ui.correctionHtml = function (q, rep, opts) {
    opts = opts || {};
    rep = rep || { r: -1, c: 0, t: 0 };
    var r = ui.estVide(rep.r) ? -1 : rep.r;
    var cas = r === -1 ? 'vide' : r === q.bonne ? 'juste' : 'faux';
    var bon = q.bonne;
    var x = opts.cb ? 2 : 1;
    var titre, sous, icone;
    var srsE = ui.app.state.srs && ui.app.state.srs[q.id];
    if (cas === 'juste') {
      titre = 'Juste : +' + x; icone = '✓';
      sous = 'Tu as répondu ' + L[r] + ', ' + txtProp(q, r) + '.';
      if (rep.c === ui.HESITE) sous += ' Tu hésitais : elle reviendra bientôt pour vérifier.';
      else if (opts.revision && srsE && srsE.acquise) sous += ' Et tu étais sûr(e) de toi : c\'est acquis.';
    } else if (cas === 'faux') {
      titre = 'Faux : −' + (opts.cb ? '2/3' : '1/3'); icone = '✕';
      sous = 'Tu as répondu ' + L[r] + ', ' + txtProp(q, r) + '. La bonne réponse est ' + L[bon] + ', ' + txtProp(q, bon) + '.';
    } else {
      titre = 'Sans réponse : 0'; icone = '–';
      sous = (rep.c === ui.HESITE ? 'Tu avais dit « J\'hésite ». ' : '') + 'La bonne réponse est ' + L[bon] + ', ' + txtProp(q, bon) + '. ' +
        'Si tu pouvais éliminer une proposition, répondre au hasard entre les 3 autres rapportait en moyenne +' + '1/9 ; avec deux éliminées, +1/3.';
    }
    var main = '<div class="verdict ' + cas + '" role="status"><span class="ico" aria-hidden="true">' + icone + '</span><div class="pile" style="gap:3px;flex:1">' +
      '<span class="t">' + esc(titre) + '</span><span class="d">' + esc(sous) + '</span></div></div>';

    main += (q.texte_long ? '<details class="carte" style="padding:14px 18px"><summary class="fort" style="cursor:pointer">Relire la mise en situation</summary><div class="texte" style="margin-top:10px">' + ui.riche(q.texte_long) + '</div></details>' : '');
    main += '<div class="carte"><p class="texte" style="font-size:16px;color:var(--encre);font-weight:600">' + ui.riche(q.enonce) + '</p>' +
      (q.figure ? ui.figure(q.figure) : '') +
      '<div class="opts-corr' + (ui.propsLongues(q) ? ' longues' : '') + '">';
    (q.propositions || []).forEach(function (p, i) {
      var good = i === bon, mine = i === r;
      var cl = good ? ' bonne' : mine ? ' mienne' : '';
      var tag = good ? (mine ? 'ta réponse, juste' : 'bonne réponse') : (mine ? 'ta réponse' : '');
      main += '<div class="opt-c' + cl + '"><b>' + L[i] + '</b><span class="t">' + ui.riche(p) + '</span>' + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</div>';
    });
    main += '</div></div>';

    main += '<div class="carte"><span class="surtitre">La correction</span>';
    (q.correction || []).forEach(function (e, i) {
      main += '<div class="etape"><span class="num" aria-hidden="true">' + (i + 1) + '</span><p>' + ui.riche(e) + '</p></div>';
    });
    if (q.methode_flash) main += '<div class="encart-vert"><b>Méthode flash :</b> ' + ui.riche(q.methode_flash) + '</div>';
    main += '</div>';

    var pq = q.pourquoi || {};
    var cles = Object.keys(pq).filter(function (k) { return +k !== bon && pq[k]; }).sort();
    if (cles.length) {
      main += '<div class="carte"><span class="surtitre" style="color:var(--ambre)">' + (cas === 'faux' ? 'Pourquoi tu as pu répondre ' + L[r] + ', et les autres pièges' : 'Pourquoi les autres propositions sont fausses') + '</span>';
      cles.forEach(function (k) {
        main += '<div class="pourquoi' + (+k === r ? ' mienne' : '') + '"><b>' + L[+k] + '</b><span>' + ui.riche(pq[k]) + '</span></div>';
      });
      main += '</div>';
    }

    // colonne de droite
    var T = ui.tentativesDe(q.id), okN = T.filter(function (t) { return t.ok; }).length;
    var aside = '<div class="carte r16" style="gap:10px"><span class="fort" style="font-size:14px">Cette question</span>' +
      '<div class="ligne-val"><span>Tes essais</span><b>' + T.length + (T.length ? ' · ' + okN + ' juste' + (okN > 1 ? 's' : '') : '') + '</b></div>' +
      '<div class="ligne-val"><span>Temps conseillé</span><b>' + esc(U().duree(q.temps_cible || 90)) + '</b></div>' +
      (rep.t ? '<div class="ligne-val"><span>Ton temps</span><b>' + esc(U().duree(rep.t)) + '</b></div>' : '') +
      '<div class="ligne-val"><span>Type</span><b style="text-align:right">' + esc(ui.type(q.type).toLowerCase() + (q.notions && q.notions[0] ? ' · ' + q.notions[0] : '')) + '</b></div></div>';
    if (q.ressources && q.ressources.length) aside += ui.ressourcesHtml(q.ressources.slice(0, 2));
    if (opts.revision) {
      var rv;
      if (cas === 'juste' && srsE && srsE.acquise) rv = ['ok', 'Pas de révision prévue', 'Cette question reviendra dans 3 semaines pour vérifier que c\'est bien ancré.'];
      else if (cas === 'juste' && srsE) rv = ['', 'Prochaine révision : ' + U().dateLongue(srsE.due), 'Encore ' + Math.max(1, 3 - srsE.palier) + ' réussite' + (3 - srsE.palier > 1 ? 's' : '') + ' et elle est acquise.'];
      else if (cas === 'faux') rv = ['', 'Ajoutée à tes erreurs', 'Elle revient demain, puis dans 3 jours, puis dans une semaine.'];
      else rv = ['', 'Ajoutée à tes erreurs', 'Une question laissée vide revient comme une erreur.'];
      aside += '<div class="rev ' + rv[0] + '"><b>' + esc(rv[1]) + '</b><span>' + esc(rv[2]) + '</span></div>';
    }
    if (opts.ctaProf) {
      aside += '<div class="cta-prof"><b>Pas convaincu(e) par la correction ?</b><span>Avec la prépa SFA, tu poses ta question à un prof et il te répond en vidéo sous 24 h.</span>' +
        ui.lien(SFA.config.URL_PREPA, 'Voir la prépa', 'btn or petit') + '</div>';
    }
    return { main: main, aside: aside, cas: cas };
  };
})(typeof window !== 'undefined' ? window : globalThis);
