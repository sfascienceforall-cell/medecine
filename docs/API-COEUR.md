# API du cœur (window.SFA) · précisions pour l'interface

Complète le « Contrat du cœur » de `docs/SPEC-APP.md` : tout ce qui y est écrit est respecté. Ce document dit ce que
le contrat laisse ouvert, et liste les fonctions en plus. Tests : `node tests/run.js`.

## Chargement
Scripts classiques, dans cet ordre, avant les écrans :
```html
<script src="data/banque.js"></script>      <!-- window.SFA_BANQUE -->
<script src="app/js/config.js"></script>
<script src="app/js/util.js"></script>
<script src="app/js/store.js"></script>
<script src="app/js/scoring.js"></script>
<script src="app/js/srs.js"></script>
<script src="app/js/engine.js"></script>    <!-- SFA.engine et SFA.limites -->
```
Le cœur ne touche pas au DOM, ne sauve jamais tout seul et ne lit `localStorage` que dans `store.js`.
**Après chaque changement d'état, l'interface appelle `SFA.store.sauver(state)`.**

## Conventions de données
- Dates : `d`, `due`, clés de `notesJour`, `gratuit.jour` = jour **local** `'YYYY-MM-DD'`. `h`, `cree`, `debut` = ISO (UTC).
  Les paramètres `date` acceptent `'YYYY-MM-DD'`, une `Date`, un ISO ou rien (= maintenant).
  Pour `SFA.limites`, passe une `Date` (l'heure compte, remise à zéro à 4 h) ou rien.
- Tentative : `r = -1` pour « je ne réponds pas » ; `c = 1` veut dire **« j'hésite » coché**, `c = 0` sûr (défaut).
  `state.tentatives` est dans l'ordre chronologique (on ajoute à la fin).
- `state.srs[qid] = {palier, due, acquise, e, vu}` : `e` = nombre d'erreurs cumulées sur la question (colonne « Erreurs »),
  `vu` = dernier jour de réponse. Une question réussie du premier coup y entre aussi (acquise, contrôle à J+21, `e = 0`).
- Taille : environ 130 octets par tentative ; 10 000 réponses ≈ 1,3 Mo (localStorage tient ~5 Mo).

## SFA.config
`LIMITE_GRATUITE` 20, `HEURE_RESET` 4, `ILLIMITE` false, `DATE_CONCOURS` '2027-08-26' (à confirmer),
`DUREE_PARTIE1_MIN` / `DUREE_PARTIE2_MIN` 120 (à confirmer), `URL_PREPA` et `URL_BILAN` ('#/offre' tant qu'ils
n'existent pas), `CRENEAUX_BILAN` [{titre, url}], `PRIX` '[PRIX]', `URL_SIGNALEMENT` (nouvelle issue GitHub),
`SERIE_JOUR` {15:10, 30:20, 60:40} (taille de la série du jour selon `profil.tempsJour`), plus les réglages du moteur.

## SFA.util
`jour(x)`, `aujourdhui()`, `ajouterJours(j, n)`, `ecartJours(a, b)` (= b − a), `lundi(j)`, `iso(x)`, `versDate(x)`,
`jourDecale(x, heure)`, `dateLongue('2026-11-26')` → « jeudi 26 novembre » (`false` en 2e argument : sans le jour),
`hash(s)`, `rng(graine)`, `melanger(tab, graine)` (copie, déterministe),
`nombre(x, dec, {signe, fixe})` → '2,6', '−2,7' (vrai signe moins), '+2', '1 284' (espace fine),
`pourcent(0.36)` → '36 %', `duree(102)` → '1 min 42', `chrono(4360)` → '1:12:40', `clone(o)`, `index(banque)` → {id: question}.

## SFA.store
- `charger()` : lit `localStorage['sfa_qcm_v1']`. Si le stockage est refusé : état en mémoire et `SFA.store.persistant === false`
  (bandeau « stockage impossible »). Si la sauvegarde est illisible : état neuf, `SFA.store.corrompu === true`,
  l'ancienne copie est gardée sous `sfa_qcm_v1_illisible`.
- `sauver(state)` → true/false (et met `persistant` à jour).
- `exporter(state)` → texte JSON. `importer(texte)` → état complété, **ne sauve pas** ; lève une `Error` dont le
  `message` est en français et affichable si le fichier n'est pas une progression v1.
- `nouveau()`, `normaliser(obj)` (complète les clés manquantes), `effacer()` (vide la sauvegarde, renvoie un état neuf).
- Profil par défaut : `concours 'indecis'`, `situation 'rheto'`, `tempsJour 30`, `objectif 110`, `onboarded false`.

## SFA.scoring
- `points(tentatives)`, `noteConcours(J, F)` (sans borne), `compter(tentatives)` → {J, F, V, n}.
- `notePositionnement(J, F, n = 20)` → (J − F/3)/n × 160, bornée 0..160 et arrondie.
- `maitrise(tentatives, banque, filtre)` : 30 dernières tentatives du filtre, poids 0,93^k (k = 0 la plus récente) ;
  une réussite vaut 1,2 au niveau 3, 1 au niveau 2, 0,8 au niveau 1 ; résultat plafonné à 1 ; `null` sous 5 tentatives.
  (Donc « tout juste au niveau 1 » donne 80 %.) `filtre` : fonction(q) ou objet
  `{matiere, bloc:'sciences'|'partie2', chapitre, chapitres:[], notion, type, types:[], niveau}`.
- `notePrevue(state, banque)` → `{note, large, n, reponsesManquantes, blocs}` :
  `blocs.<matiere> = {j, f, v, n, points, sur, source}` ; `n` = tentatives du bloc utilisées (≤ 100),
  `points` = 2 × n_concours × (j − f/3), `sur` = 20 ou 80, `source` = 'tentatives' | 'positionnement' | 'defaut'.
  `n` (racine) = nombre total de réponses comptées (« calculée sur 340 réponses »).
  `reponsesManquantes` = réponses qu'il faut encore avant une première estimation (0 dès qu'il y a un positionnement) :
  affiche « encore x réponses » quand > 0. Sous 20 réponses dans un bloc : réponses du test de positionnement de ce bloc,
  sinon `profil.positionnement`, sinon (j 0,5 ; f 0,25 ; v 0,25) ; `large = true` dès qu'un bloc est dans ce cas.
- `gainAbstention(k)` = (4 − k)/(3k), en questions.
- `bilanHesitations(tentatives)` → `{n, J, F, bilan, points}` (réponses données avec « j'hésite », vides exclues ;
  `bilan` en questions, `points` = 2 × bilan).
- `gainVides(tentatives, nVides)` → en **questions** (× 2 pour des points), `null` sous 15 hésitations.
- `corriger(banque, ids, reponses)` → `{J, F, V, n, points, note, parBloc, couts}` pour une fin de série ou un concours
  blanc. `reponses` : `{qid: {r, c, t}}` ou `{qid: r}`, absente = vide. `parBloc.<matiere> = {j, f, v, n, points, note}`.
  `couts = [{chapitre, matiere, n, notions:[…], points: −2n/3}]`, le plus coûteux d'abord (« Ce que tes erreurs t'ont coûté »).

## SFA.srs
`apresReponse(state, qid, ok, certitude, date)` (certitude 1 = « j'hésite »), `dues(state, date)` (erreurs **et**
contrôles des acquises, la plus en retard d'abord), `erreursDues(state, date)` (non acquises seulement : « Erreurs à revoir »),
`erreurs(state)` (toutes les non acquises), `acquises(state)` (erreurs devenues acquises, `e > 0`),
`prochaines(state, date)` → `{date, n}` ou null (« Les prochaines reviennent samedi (3 questions) »).

## SFA.engine
- `enregistrer(state, banque, {q, r, c, t, m}, maintenant)` → la tentative (ou null si l'id est inconnu).
  Ajoute la tentative, met à jour `srs` et `notesJour[jour]` (note prévue). **Ne compte pas la limite gratuite et ne sauve pas.**
  `r` null ou −1 = vide. Utilise-la pour toutes les réponses (série, positionnement, concours blanc).
- `serieDuJour(state, banque, n?, date?)` : n par défaut = `tailleJour(state)`. Déterministe pour un même état et un même jour.
  Parmi les 3 chapitres prioritaires, une matière différente chacun tant que possible. Si la banque manque de questions
  non vues depuis 14 jours, elle complète en dernier recours avec des questions vues récemment (les plus anciennes d'abord) ;
  la règle « 2 par modèle » et l'exclusion des sujets ne sont jamais relâchées : la série peut donc être plus courte que n.
- `serieLibre(state, banque, filtres, n)` → `{ids, manque, disponibles, jamaisVues}`.
  `niveau` : 'facile' = niveau 1, 'concours' = niveau 3, 'melange' (défaut) = tous, ordonnés par niveau adaptatif.
  `jamaisVues: true` = jamais vues **en priorité** (pas un filtre). `disponibles` = questions qui passent le filtre,
  `jamaisVues` (sortie) = combien d'entre elles l'élève n'a jamais vues. Filtre trop étroit : `manque > 0` → état
  « Seulement x questions correspondent · Lancer les x / Élargir ». Champs facultatifs : `graine`, `date`.
  Sert aussi au mode chrono.
- `serieErreurs(state, banque, {matiere, chapitres}, n, date)` → `{ids, manque, disponibles}` : mode « erreurs »
  (et « seulement mes erreurs » d'un chapitre), dues d'abord.
- `positionnement(banque)` → jusqu'à 20 ids, 4 par bloc dans l'ordre maths, physique, chimie, biologie, partie 2,
  niveaux 1, 2, 2, 3. Moins si la banque est petite (banque de démonstration : 12).
  À la fin : `enregistrer(..., m:'positionnement')` pour chaque question, puis
  `profil.positionnement = {date, J, F, V, note: SFA.scoring.notePositionnement(J, F, ids.length)}`.
- `sujet(banque, num)` → `{num, partie1, partie2, complet, improvise}` (num commence à 1). Pris dans `banque.sujets[num − 1]`.
  S'il n'existe pas (banque de démonstration : aucun sujet), sujet **improvisé** tiré de toute la banque :
  `improvise: true`, `complet: false`, parfois moins de 40 questions par partie. `nombreSujets(banque)`.
  Fin d'un concours blanc : `corriger()` sur chaque partie ou sur les 80 ids, `enregistrer(..., m:'cb')` pour chaque question,
  puis `cb.historique.push({num, date, J, F, V, note, parBloc})`. Les modes cb et positionnement ne comptent pas dans la limite.
- `prioriteChapitres(state, banque, date?)` → `[{chapitre, matiere, titre, maitrise, poids, questions, dernier, priorite}]`,
  triée. Seulement les chapitres qui ont au moins une question utilisable. Maîtrise inconnue → 0,5 dans la formule.
  Poids d'un chapitre = QCM attendus au concours : `chapitre.poids` du référentiel s'il existe, sinon n_concours réparti
  (sciences 10 / nombre de chapitres ; partie 2 : 30 / 3 pour K, 10 / 3 pour R). La partie 2 pèse donc lourd, c'est voulu.
- `plan(state, banque, date?)` → 4 × `{semaine, chapitres:[], titre, texte}` ; semaines 1 à 3 : 3 chapitres prioritaires de
  matières différentes ; semaine 4 : révision et concours blanc.
- `niveauCible(state, banque, chapitre)` → 1..3. `tailleJour(state)`. `demarrerSerie(state, mode, ids, filtres, maintenant)`.
- Écrans : `stats(state, banque, filtre)` → `{n, J, F, V, taux, tempsMoyen, faites, total, jamaisVues}` ;
  `ficheChapitre(state, banque, chap)` → stats + `{chapitre:{id, titre, matiere, nomMatiere, couleur, encre, poids},
  maitrise, notions:[{notion, maitrise}], erreursNotions:[{notion, n}]}` ;
  `joursAffilee(state, date)` ; `semaine(state, date)` → 7 × `{jour, n, J}` du lundi au dimanche ;
  `estimationObjectif(state, banque, date)` → `{note, large, objectif, manque, parSemaine, date, avantConcours}`
  (`parSemaine` null tant qu'il n'y a pas 7 jours d'historique de `notesJour`).
- Référentiel : `matiere(banque, id)`, `chapitre(banque, id)`, `utilisables(banque)` (hors sujets et hors questions retirées).

## SFA.limites
`peutCommencer(state, maintenant)` → booléen ; `restant(state, maintenant)` → nombre (Infinity si `ILLIMITE`) ;
`compter(state, n = 1, maintenant)` → total du jour ; `jour(maintenant)` ; `prochainReset(maintenant)` → Date (4 h).
Règle pour l'interface : vérifier `peutCommencer` **avant de lancer** une série (jour, libre, chrono, erreurs) ;
appeler `compter(state, 1)` à chaque question validée (réponse ou « je ne réponds pas ») dans ces modes ;
une série commencée va jusqu'au bout même si la limite est dépassée. Concours blanc et positionnement ne comptent pas.

## La banque (data/banque.js)
`window.SFA_BANQUE = {version, genere, demo, referentiel, questions, sujets}` : questions triées par id, au format
`docs/SCHEMA-QUESTION.md` ; une question réservée à un sujet porte `cb: n` ; `sujets[n − 1]` = 80 ids
(40 sciences dans l'ordre maths, physique, chimie, biologie, puis 30 K et 10 R). `demo: true` = banque de démonstration
(questions d'exemple, statuts non vérifiés) : l'interface peut afficher un bandeau.
- Banque réelle : `python3 pipeline/construire_banque.py` (statuts `publiee` et `verifiee`, fichiers « _* » ignorés,
  questions invalides écartées avec un message). Les sujets sont figés dans `data/sujets.json` et repris tant que
  toutes leurs questions existent. Options : `--tout`, `--inclure-exemples`, `--refaire-sujets`, `--garder-min N`.
- Démonstration : `python3 pipeline/construire_banque.py --tout --inclure-exemples` (n'écrit pas `data/sujets.json`).
- Comptes : `data/banque-stats.json`.
