# SFA · QCM concours médecine (dépôt `medecine`)

Application d'entraînement aux QCM du concours de médecine et dentisterie (Belgique, FWB), par SFA.
Servie par GitHub Pages depuis `main`. **Le dépôt est public** : tout ce qui est poussé est visible.

## Règles
1. **Droit d'auteur (avocat SFA)** : aucune question d'examen, aucun énoncé, chiffre ou figure d'annales dans ce dépôt.
   Seules les questions écrites par SFA (remodelées, variantes, neuves) entrent dans `data/questions/`.
   Les modèles transcrits des annales restent hors dépôt. Rien de Student Academy.
   Jamais d'id de modèle (`m-…`) dans le dépôt : `origine.modele` est une famille opaque `f-…`
   (anonymisée à la copie depuis l'espace de travail privé ; `construire_banque.py` refuse un `m-…`).
   Une question n'entre dans la banque qu'au statut `verifiee` (avocat + science + calcul) ou `publiee`.
2. Aucune ressource externe dans l'application (pas de CDN, police distante, bibliothèque, image distante).
3. Aucun secret dans un fichier ou un commit.
4. Les `id` des questions et des chapitres ne changent jamais.
5. Pas de `alert`, `confirm`, `prompt`, `console.log` dans l'application.
6. Français de Belgique, virgule décimale, unités SI, on tutoie l'élève.

## Où sont les choses
- Spécification : `docs/SPEC-APP.md` ; format d'une question : `docs/SCHEMA-QUESTION.md`.
- Application : `index.html`, `app/css`, `app/js` (cœur : store, scoring, srs, engine ; écrans : `app/js/ui`).
- Banque : `data/questions/*.json` → `python3 pipeline/construire_banque.py` → `data/banque.js`.
- Contrôles : `python3 pipeline/valider.py data/questions/*.json` (0 erreur exigée), `node tests/run.js`.
