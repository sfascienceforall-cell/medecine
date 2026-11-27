# SFA QCM médecine · spécification de l'application (v1, statique)

Référence complète des règles : la fiche « SFA QCM médecine · logique métier de l'application » (claude.ai). Ce document en est le résumé technique et fait foi pour le code.
Design : les planches du canevas, copiées dans `/home/claude/qcm/design/*.dc.html` (HTML lisible : couleurs, textes,
dispositions). On reprend leur look : fond #f6f7f9, cartes blanches bord #e3e7ed rayon 14-18 px, encre #0f1b2d,
gris #5f6b7a, bleu SFA #185fa5, vert #0F6E56, rouge #b3261e, ambre #9a5f10 / #fdf3e2, or #f4c542, couleurs matières
dans `data/referentiel.json`. Police : pile système (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`),
**aucune ressource externe** (pas de Google Fonts, CDN, bibliothèque, image distante). Icônes en SVG inline.

## Architecture
- Application monopage statique servie par GitHub Pages à la racine du dépôt : `index.html`.
- Pas de build, pas de modules ES : des `<script>` classiques qui s'enregistrent dans `window.SFA` (marche aussi en file://).
- `data/banque.js` (généré par `pipeline/construire_banque.py` à partir de `data/questions/*.json`) définit
  `window.SFA_BANQUE = {version, genere, referentiel, questions:[…], sujets:[[ids…],…]}`.
- `app/js/config.js` : constantes modifiables (LIMITE_GRATUITE=20, HEURE_RESET=4, URL_PREPA, URL_BILAN,
  DATE_CONCOURS="2027-08-26" à confirmer, URL_SIGNALEMENT = lien « nouvelle issue » du dépôt GitHub).
- Cœur (sans DOM, testable avec node) : `app/js/store.js`, `scoring.js`, `srs.js`, `engine.js`, `util.js`.
- Interface : `app/js/ui/*.js` (un module par écran) + `app/js/router.js` (routes `#/…`) + `app/js/main.js`.
- Styles : `app/css/app.css` (responsive : menu latéral sur ordinateur ≥ 960 px, barre d'onglets en bas sur téléphone).
- Tests : `tests/` (node, sans dépendance) + parcours navigateur (Playwright Python, Chrome /usr/bin/google-chrome).
- Interdits : `alert`, `confirm`, `prompt`, `console.log`. Toute erreur est rattrapée et montre l'état « Quelque chose a coincé ».

## Contrat du cœur (window.SFA)
```
SFA.store.charger() -> state          // lit localStorage['sfa_qcm_v1'] (try/catch ; si indisponible : état en mémoire + flag)
SFA.store.sauver(state)               // try/catch ; SFA.store.persistant === false si impossible
SFA.store.exporter(state) -> string   // JSON
SFA.store.importer(texte) -> state    // valide la version
SFA.store.nouveau() -> state
state = {
  v:1, cree:'ISO',
  profil:{concours:'medecine'|'dentisterie'|'indecis', situation:'rheto'|'retente'|'autre', tempsJour:15|30|60,
          objectif:110, onboarded:false, positionnement:null|{date, J, F, V, note}},
  reglages:{chrono:true, raccourcis:true, sons:false, theme:'clair'|'sombre'},
  tentatives:[{q:'id', v:1, r:-1|0..3, ok:bool, c:0|1, t:sec, d:'YYYY-MM-DD', h:'ISO', m:'jour'|'libre'|'chrono'|'erreurs'|'cb'|'positionnement'}],
  srs:{ [qid]: {palier:0..3, due:'YYYY-MM-DD', acquise:bool} },
  notesJour:{ 'YYYY-MM-DD': note },
  serie:null|{mode, ids:[], i, reponses:{qid:{r,c,t}}, debut:'ISO', filtres},
  cb:{historique:[{num, date, J, F, V, note, parBloc}], enCours:null|{num, partie:1|2, ids1:[], ids2:[], reponses:{}, marquees:[], fin1:'ISO', fin2:'ISO', rendu1:bool}},
  gratuit:{jour:'YYYY-MM-DD', n:0}, ctaFermes:{}, marquees:[], signalements:[]
}
SFA.scoring.points(tentatives) -> J - F/3
SFA.scoring.noteConcours(J, F) -> 2*(J - F/3)
SFA.scoring.maitrise(tentatives, banque, filtre) -> null (moins de 5) | 0..1   // 30 dernières, poids 0.93^k, niveau 3 ×1.2, niveau 1 ×0.8
SFA.scoring.notePrevue(state, banque) -> {note, large:bool, blocs:{maths,physique,chimie,biologie,partie2:{j,f,v,n}}}
      // par bloc : 100 dernières tentatives ; moins de 20 → positionnement sinon (j .5, f .25, v .25) et large=true
      // note = Σ 2·n·(j − f/3), n = 10 par matière de sciences, 40 pour la partie 2 ; bornée 0..160, arrondie
SFA.scoring.gainAbstention(k) -> (4-k)/(3k)
SFA.scoring.bilanHesitations(tentatives) -> {n, J, F, bilan: J - F/3}
SFA.scoring.gainVides(tentatives, nVides) -> nVides * (4r-1)/3 avec r = taux de réussite quand « j'hésite » (null si < 15 hésitations)
SFA.srs.apresReponse(state, qid, ok, certitude, date)   // faux/vide → palier 0 due J+1 ; juste → palier+1 (J+1→J+3→J+7) ; après 3 réussites : acquise, contrôle à J+21 ; juste du premier coup : contrôle J+21 ; juste mais « j'hésite » : palier 1
SFA.srs.dues(state, date) -> [qid]
SFA.engine.serieDuJour(state, banque, n, date) -> [qid]   // 40 % chapitres prioritaires, 30 % erreurs dues, 20 % jamais vues, 10 % maîtrisé
SFA.engine.serieLibre(state, banque, {matiere, chapitres[], types[], niveau:'facile'|'melange'|'concours', jamaisVues:bool}, n) -> {ids, manque}
SFA.engine.positionnement(banque) -> [20 ids : 4 par bloc, niveaux 1 à 3]
SFA.engine.sujet(banque, num) -> {partie1:[40 ids : 10 par matière], partie2:[40 ids : 30 K, 10 R]}
SFA.engine.prioriteChapitres(state, banque) -> [{chapitre, priorite}] // poids × (1 − maîtrise) × (1,3 si pas travaillé depuis 10 j)
SFA.engine.plan(state, banque) -> 4 semaines [{semaine, chapitres[], texte}]
Règles de tirage : pas de question vue depuis 14 jours (sauf erreurs), jamais une question de sujet de concours blanc,
au plus 2 questions du même modèle par série, au moins 2 types par tranche de 5, niveau adaptatif par chapitre
(>80 % sur 10 dernières : monte ; <40 % : descend).
SFA.limites.peutCommencer(state, date) / compter(state, n)  // 20 questions par jour, reset à 4 h ; une série commencée se termine
```

## Écrans (routes) et ce qu'ils font
| Route | Écran (planche) | Logique clé |
|---|---|---|
| `#/bienvenue` | D02 | 3 questions de profil, puis test de positionnement ou « je commence » ; affiché si !onboarded |
| `#/positionnement` | (question) puis D03 | 20 questions, correction à la fin, note = (J − F/3)/20 × 160, plan 4 semaines, CTA bilan |
| `#/` | D01 | note prévue (ou « encore x réponses »), objectif + date estimée, aujourd'hui (série, erreurs dues, jours d'affilée), maîtrise par matière, 3 chapitres prioritaires, semaine (barres), dernier concours blanc, CTA concours blanc / prépa selon règles |
| `#/entrainement` | D04 | onglets matières, chapitres cochables avec maîtrise, types, difficulté, jamais vues, mode (libre, chrono, erreurs, concours blanc), taille 10/20/40/80, résumé, lancer |
| `#/chapitre/<id>` | D05 | maîtrise, questions faites/total, temps moyen, notions (maîtrise par notion), erreurs fréquentes (notions ratées), lancer série chapitre / mes erreurs du chapitre |
| `#/serie` | D06, D07, D08 | une question à la fois : énoncé (+ figure SVG, + texte_long en colonne à gauche sur ordinateur), 4 propositions A-D, certitude, valider / je ne réponds pas, raccourcis A B C D 0 M Entrée, navigation (grille), chrono, tableau périodique (20 premiers éléments + quelques usuels), brouillon, marquer, signaler ; en mode libre/jour/erreurs → correction après chaque question, en chrono → à la fin |
| `#/correction` (dans la série) | D09 | bandeau juste/faux/vide, 4 propositions marquées, étapes, méthode flash, pourquoi des autres, stats locales, ressources, revision prévue, CTA prof (max 1 fois/jour après une erreur), suivante |
| `#/fin` | D10 | J/F/V, points, temps, note prévue avant/après, liste question par question (rejouer la correction), ce qu'on retient (notions ratées, réponses trop rapides < 30 s fausses), refaire les ratées, CTA illimité si limite atteinte |
| `#/erreurs` | D11 | onglets aujourd'hui / semaine / toutes / acquises, tableau, revoir les dues |
| `#/progression` | D12 | totaux, courbe note prévue (SVG) 8 semaines, carte des chapitres, réussite par type |
| `#/concours` | D13 | libre ou national (national = bientôt, nécessite un compte), règles, case à cocher, historique |
| `#/concours/epreuve` | D14, D15 | 40 questions, grille par matière, filtres, marquer, effacer, chrono par partie (durée config), rendre (confirmation en page, pas de confirm()), pause, partie 2, rendu d'office à 0 |
| `#/concours/resultats/<n>` | D16 | note /160, par bloc (J F V points), stratégie d'abstention, coût des erreurs par chapitre, évolution, revoir erreurs ; pas de classement sans serveur (texte « classement avec le concours national ») ; CTA bilan |
| `#/offre` | D17 | limite atteinte, gratuit vs prépa ([PRIX] dans config), créneaux de bilan (liens config) |
| `#/compte` | D18 | comptes pas encore disponibles : explique et propose export/import ; garde le design |
| `#/parametres` | D19 | profil, rythme, objectif, affichage (switches), export, import (input file), tout effacer (confirmation en page) |
| `#/signaler/<qid>` | D20 | motifs, commentaire ≤ 500, stocké localement + bouton qui ouvre une issue GitHub pré-remplie (URL_SIGNALEMENT) |
| états | D21 | vide, chargement, hors ligne (navigator.onLine), stockage impossible (bandeau), filtre trop étroit, chapitre épuisé, reprise d'une série, erreur inattendue |

Accessibilité : vrais boutons et liens, focus visible, contraste ≥ 4,5, juste/faux doublés d'un mot, lisible à 360-420 px.
Sur téléphone : barre d'onglets en bas (Accueil, S'entraîner, Concours blanc, Mes erreurs, Plus).
