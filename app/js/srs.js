/* SFA QCM médecine · répétition espacée des erreurs.
   Paliers : 0 → revient à J+1, 1 → J+3, 2 → J+7, 3 → acquise, contrôle à J+21.
   Faux ou vide : palier 0. Juste : palier + 1 (trois réussites d'affilée après une erreur → acquise).
   Juste du premier coup (question jamais vue) : acquise, contrôle à J+21. Juste mais « j'hésite » : palier 1.
   Script classique : window.SFA.srs (et module.exports sous node). */
(function (root) {
  'use strict';
  var SFA = root.SFA = root.SFA || {};

  function intervalles() { return (SFA.config && SFA.config.INTERVALLES_SRS) || [1, 3, 7, 21]; }
  function U() { return SFA.util; }

  /* certitude : 1 (ou true) = l'élève a coché « j'hésite » ; 0 = sûr. date : 'YYYY-MM-DD' ou Date.
     Met à jour state.srs[qid] = {palier, due, acquise, e (erreurs cumulées), vu (dernier jour)} et le renvoie. */
  function apresReponse(state, qid, ok, certitude, date) {
    var d = U().jour(date);
    if (!state.srs) state.srs = {};
    var e = state.srs[qid];
    var hesite = certitude === 1 || certitude === true;
    var palier;
    if (!ok) palier = 0;
    else if (hesite) palier = 1;
    else if (!e) palier = 3;
    else palier = Math.min(3, (e.palier || 0) + 1);
    var n = {
      palier: palier,
      due: U().ajouterJours(d, intervalles()[palier]),
      acquise: palier === 3,
      e: ((e && e.e) || 0) + (ok ? 0 : 1),
      vu: d
    };
    state.srs[qid] = n;
    return n;
  }

  function trierParDue(state, ids) {
    return ids.sort(function (a, b) {
      var x = state.srs[a].due, y = state.srs[b].due;
      return x < y ? -1 : x > y ? 1 : (a < b ? -1 : a > b ? 1 : 0);
    });
  }

  /* Questions à revoir à cette date (erreurs et contrôles des acquises), la plus en retard d'abord. */
  function dues(state, date) {
    var d = U().jour(date), s = (state && state.srs) || {};
    return trierParDue(state, Object.keys(s).filter(function (id) { return s[id] && s[id].due <= d; }));
  }

  /* Erreurs à revoir (non acquises, dues). */
  function erreursDues(state, date) {
    var s = (state && state.srs) || {};
    return dues(state, date).filter(function (id) { return !s[id].acquise; });
  }

  /* Toutes les erreurs en cours (non acquises), dues ou non. */
  function erreurs(state) {
    var s = (state && state.srs) || {};
    return trierParDue(state, Object.keys(s).filter(function (id) { return s[id] && !s[id].acquise; }));
  }

  /* Erreurs devenues acquises (au moins une erreur, puis trois réussites). */
  function acquises(state) {
    var s = (state && state.srs) || {};
    return Object.keys(s).filter(function (id) { return s[id] && s[id].acquise && s[id].e > 0; }).sort();
  }

  /* Prochain retour d'erreurs après date : {date, n} ou null (état « aucune erreur aujourd'hui »). */
  function prochaines(state, date) {
    var d = U().jour(date), s = (state && state.srs) || {}, min = null, n = 0;
    Object.keys(s).forEach(function (id) {
      var x = s[id];
      if (!x || x.acquise || x.due <= d) return;
      if (min === null || x.due < min) { min = x.due; n = 1; } else if (x.due === min) n++;
    });
    return min === null ? null : { date: min, n: n };
  }

  var srs = {
    apresReponse: apresReponse, dues: dues, erreursDues: erreursDues,
    erreurs: erreurs, acquises: acquises, prochaines: prochaines
  };

  SFA.srs = srs;
  if (typeof module !== 'undefined' && module.exports) module.exports = srs;
})(typeof window !== 'undefined' ? window : globalThis);
