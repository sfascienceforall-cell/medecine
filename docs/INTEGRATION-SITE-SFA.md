# Brancher l'appli QCM médecine sur le site SFA (connexion des élèves)

Pour la personne qui développe sciencesforall.be. But : **l'élève se connecte sur le site SFA, puis accède aux QCM** ; sa progression est gardée sur **son compte**, sur tous ses appareils.

L'appli ne gère ni mot de passe ni compte : c'est le site qui sait qui est connecté. L'appli reçoit l'élève et sa progression, et renvoie la progression à chaque changement. Le site la stocke comme il veut (base de données, une ligne par élève).

## 1. Activer le mode « site » dans l'appli

Dans `app/js/config.js`, bloc `CONNEXION` :

| Réglage | Valeur | Rôle |
|---|---|---|
| `MODE` | `'site'` (aujourd'hui `'local'`) | l'appli attend l'élève connecté avant de s'afficher |
| `OBLIGATOIRE` | `true` | sans élève connecté : écran « Connecte-toi pour t'entraîner » |
| `URL_CONNEXION` | `https://sciencesforall.be/login` | page de connexion du site (bouton de cet écran) |
| `ORIGINES_SITE` | `['https://sciencesforall.be', 'https://www.sciencesforall.be']` | seules origines dont l'appli accepte les messages |
| `DELAI_MS` | `8000` | temps d'attente de la session |

Tant que `MODE` vaut `'local'`, rien ne change pour les élèves actuels.

## 2. Deux façons de brancher le site

### A. L'appli dans une iframe (l'appli reste sur son adresse actuelle)

La page « QCM médecine » du site, réservée aux élèves connectés, contient :

```html
<iframe id="qcm" src="https://sfascienceforall-cell.github.io/medecine/" title="SFA QCM médecine"
        style="border:0;width:100%;height:100vh"></iframe>
```

**À régler côté site (vérifié le 29/12/2026)** : ajouter `https://sfascienceforall-cell.github.io` à la règle CSP `frame-src`
du site, sinon l'iframe reste vide.

La page dialogue avec elle par `postMessage`. Les messages ont tous un champ `type` et `version: 1`.

| Sens | `type` | Contenu | Quand |
|---|---|---|---|
| appli → site | `sfa-qcm:pret` | — | au démarrage de l'appli |
| site → appli | `sfa-qcm:session` | `utilisateur: { id, prenom, email }` (ou `null` si personne n'est connecté), `progression` (objet JSON, ou `null` pour un compte neuf) | en réponse à `sfa-qcm:pret` |
| appli → site | `sfa-qcm:sauver` | `utilisateur` (id), `progression` (objet JSON complet) | après chaque changement, au plus une fois toutes les 1,5 s, et à la fermeture de l'onglet |
| appli → site | `sfa-qcm:deconnexion` | — | l'élève clique « Me déconnecter » dans l'appli |
| site → appli | `sfa-qcm:deconnecte` | — | l'élève s'est déconnecté du site (l'appli affiche l'écran de connexion) |

Exemple complet et testé : `docs/exemple-site/page-qcm.html` (connexion et stockage factices, à remplacer par ceux du site).

Règles de sécurité côté site :
- n'accepter un message que si `event.origin` est l'origine de l'appli **et** `event.source === iframe.contentWindow` ;
- envoyer avec l'origine exacte de l'appli, jamais `'*'` ;
- à la réception de `sfa-qcm:sauver`, vérifier que `utilisateur` est bien l'élève connecté (côté serveur aussi) et que `progression.v === 1` ;
- `id` : un identifiant stable et opaque de l'élève (pas l'e-mail si possible).

### B. L'appli copiée sur le site (même page, plus tard)

Si les fichiers de l'appli sont servis par sciencesforall.be, la page définit, **avant** les scripts de l'appli :

```html
<script>
window.SFA_HOTE = {
  utilisateur: { id: '…', prenom: '…', email: '…' },       // l'élève connecté
  charger: function () { return fetch('/api/qcm/progression').then(function (r) { return r.ok ? r.json() : null; }); },
  sauver: function (progression) { return fetch('/api/qcm/progression', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(progression) }); },
  deconnecter: function () { location.href = '/deconnexion'; }
};
</script>
```

**Attention** : la règle CSP de `index.html` (`script-src 'self'`) bloque les scripts écrits dans la page. Mets ce bloc dans un fichier
`.js` servi par le site, chargé avant les scripts de l'appli.

(Dans ce cas, la règle CSP `connect-src 'self'` de `index.html` autorise déjà les appels vers le même domaine.)

## 3. La progression

- Un objet JSON (`v: 1`) : profil, réponses (`tentatives`), répétition espacée (`srs`), concours blancs, réglages. Format : `app/js/store.js` (`nouveau()`).
- Taille : environ 100 octets par réponse ; un élève très actif (6 000 réponses) fait environ 600 Ko. Prévoir une colonne JSON/texte sans limite basse, ou compresser.
- La dernière version reçue remplace la précédente. Si un élève travaille sur deux appareils en même temps, le dernier envoi gagne.
- L'appli garde aussi une copie locale par élève (clé `sfa_qcm_v1_u_<id>`), utilisée seulement si le site renvoie une progression vide.

## 4. Les élèves qui ont déjà de la progression (avant les comptes)

Leur progression est dans le navigateur, sur l'adresse actuelle de l'appli. Dans une iframe, les navigateurs séparent le stockage par site : l'appli intégrée ne la voit pas. Deux chemins :
- **fichier** : sur l'ancienne appli, Paramètres → « Exporter ma progression » ; une fois connecté, Paramètres → « Importer un fichier ». La progression importée part aussitôt sur le compte ;
- **même page (B)** : si l'appli est servie sur le même domaine que celui où l'élève l'utilisait déjà, sa progression locale est reprise automatiquement à la première connexion d'un compte vide.

## 5. Tester

```bash
python3 -m http.server 8765 &                      # l'appli
python3 -m http.server 8766 --bind localhost &     # le « site » (autre origine)
python3 tests/ui/connexion.py http://127.0.0.1:8765/ http://localhost:8766/docs/exemple-site/page-qcm.html
```

10 contrôles : écran de connexion sans session, compte neuf, progression envoyée au site à chaque réponse, progression retrouvée sur un autre appareil, deux élèves séparés, déconnexion depuis l'appli.
