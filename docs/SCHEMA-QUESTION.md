# Format d'une question SFA (banque QCM concours médecine)

Une banque = un fichier JSON par lot : un tableau d'objets « question ». Encodage UTF-8, français de Belgique,
virgule décimale, unités SI, on tutoie l'élève. Référentiel des chapitres : /home/claude/medecine/data/referentiel.json

```json
{
  "id": "bi-b5-0001",
  "matiere": "biologie",
  "chapitre": "B5",
  "notions": ["arbre généalogique", "hérédité autosomique récessive"],
  "type": "lecture-graphe",
  "niveau": 2,
  "enonce": "Texte de l'énoncé. HTML léger autorisé : <b>, <i>, <sup>, <sub>, <br>.",
  "figure": null,
  "texte_long": null,
  "propositions": ["…", "…", "…", "…"],
  "bonne": 2,
  "correction": ["Étape 1 courte.", "Étape 2 courte.", "Conclusion : …"],
  "pourquoi": {"0": "Erreur qui mène à A.", "1": "Erreur qui mène à B.", "3": "Erreur qui mène à D."},
  "methode_flash": "Une phrase à retenir.",
  "temps_cible": 90,
  "ressources": [],
  "origine": {"type": "remodelee", "modele": "f-3a9c1e07b2"},
  "statut": "brouillon",
  "controles": {"science": false, "calcul": false, "avocat": false},
  "version": 1
}
```

Règles :
- `id` : préfixe matière (ma, ph, ch, bi, p2) + chapitre en minuscules + numéro sur 4 chiffres. Unique. Le préfixe de numéro
  t'est donné dans ta consigne (ex. ta plage 0001-0299) pour éviter les doublons entre agents.
- `matiere` ∈ maths, physique, chimie, biologie, partie2. `chapitre` = un id du référentiel.
- `type` ∈ definition, calcul-mental, lecture-graphe, piege, vrai-faux-combine, raisonnement, mise-en-situation.
- `niveau` : 1 facile, 2 moyen, 3 niveau concours.
- Exactement 4 `propositions`, une seule juste (`bonne` = index 0 à 3). Même forme, même unité, longueur proche.
  Ne mets PAS les lettres « A. » dans les propositions (l'app les ajoute).
- `pourquoi` : une entrée par mauvaise proposition (clé = index en chaîne), l'erreur d'élève qui y mène.
- `correction` : 2 à 4 étapes courtes, la dernière donne la réponse.
- `figure` : null, ou `{"type":"svg","svg":"<svg viewBox='0 0 W H' ...>…</svg>","alt":"description"}`. SVG dessiné
  par toi (jamais une figure recopiée) ; couleurs sobres, texte ≥ 12 px, attributs en guillemets simples, pas de script,
  pas d'image externe. Pour les vrai/faux combinés, les affirmations I, II, III vont dans l'énoncé (`<br>`).
- `texte_long` : seulement pour les mises en situation de partie 2 (le cas), sinon null.
- Faisable sans calculatrice en moins de 2 min (sciences) ou 1 min 30 (partie 2) ; `temps_cible` en secondes.
- `origine.type` : `remodelee` (une par modèle), `variante` (autres valeurs/contexte/forme), `neuve` (sans modèle).
  `origine.modele` = famille opaque `f-` + 10 caractères (ou null). Dans le dépôt public, jamais l'id interne du modèle :
  il est anonymisé à la copie (hors dépôt) et `construire_banque.py` refuse un id `m-…`. Il sert seulement à éviter
  plus de 2 questions d'une même famille dans une série. Aucun nom d'université, de cours, d'année
  d'examen ni de source dans les champs visibles.
- Répartis la bonne réponse à peu près également entre 0, 1, 2 et 3.
- `hors_programme` : facultatif, `true` si la question sort du référentiel SFA (44 chapitres, 28/09/2026). Elle garde son id et
  sa correction, mais n'est plus tirée, ni en série ni en concours blanc.
- `ressources` : facultatif, `[{"type":"simulation","titre":"…","url":"https://sfascienceforall-cell.github.io/simulation-test/…"}]`
  seulement si tu connais une URL réelle du site (sinon laisse []).
