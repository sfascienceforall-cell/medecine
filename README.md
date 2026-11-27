# SFA · QCM concours médecine

Application gratuite d'entraînement aux QCM du concours d'entrée en médecine et dentisterie (Belgique, FWB), par **Sciences For All**.

En ligne : https://sfascienceforall-cell.github.io/medecine/

## Ce que fait l'application
- **Série du jour** et **entraînement par chapitre** (maths, physique, chimie, biologie, partie 2 : communication, éthique, raisonnement).
- **Correction détaillée** de chaque question, avec la raison de chaque mauvaise réponse et une méthode flash.
- **Cotation du concours** (−1/3 par erreur), **note prévue sur 160** et **maîtrise par chapitre**.
- **Mes erreurs** : révision espacée (le lendemain, 3 jours, une semaine, puis contrôle à 3 semaines).
- **Concours blanc** en conditions réelles : 2 h + 2 h, analyse de ce qui a coûté des points.
- **Sans compte** : la progression reste dans le navigateur (`localStorage`, clé `sfa_qcm_v1`) ; export et import possibles.
- Aucune ressource externe, aucun traceur.

## Les questions
Toutes les questions sont **écrites par SFA**. Aucune question d'examen, aucun énoncé, chiffre ou figure d'annales ne se trouve dans ce dépôt.
Chaque question passe deux contrôles avant d'entrer dans la banque :
1. **contrôle juridique** (`controles.avocat`) : distance aux modèles mesurée par `pipeline/distance.py` et comparaison à la main ;
2. **contrôle scientifique** (`controles.science`, `controles.calcul`) : question résolue à l'aveugle, chaque valeur recalculée.

Seules les questions au statut `verifiee` ou `publiee` sont publiées.

Une erreur ? Le bouton « Signaler une erreur » sous chaque correction ouvre une issue sur ce dépôt.

## Développement
```bash
python3 pipeline/valider.py data/questions/*.json     # 0 erreur exigée
python3 pipeline/construire_banque.py                 # data/questions/*.json → data/banque.js
node tests/run.js                                     # tests du cœur
```
Spécification : `docs/SPEC-APP.md` · format d'une question : `docs/SCHEMA-QUESTION.md` · API du cœur : `docs/API-COEUR.md`.

© Sciences For All. Les questions et corrections sont la propriété de SFA ; merci de ne pas les reproduire sans autorisation.
