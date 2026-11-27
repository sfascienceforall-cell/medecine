#!/usr/bin/env python3
"""Contrôle « avocat » automatique : distance entre chaque question SFA et les modèles d'annales.

Les modèles (transcriptions d'annales) ne sont JAMAIS dans ce dépôt : on passe leur dossier en argument.

Usage : python3 pipeline/distance.py --modeles /chemin/modeles data/questions/*.json [--seuil 0.35] [--json rapport.json]

Pour chaque question, on compare son texte visible (énoncé, texte long, propositions) à TOUS les modèles et on garde
le plus proche :
- plus longue suite de mots identiques (règle avocat : au plus 6 mots) ;
- similarité de Jaccard sur les trigrammes de mots (seuil 0,35 par défaut) ;
- part des nombres de l'énoncé qui sont aussi dans le modèle le plus proche (toutes les valeurs doivent changer).
Une question est signalée si une de ces règles est dépassée. Code de sortie 1 s'il y a au moins un signalement.
"""
import argparse, glob, json, os, re, sys, unicodedata

MOTS_VIDES = set("le la les un une des de du d l à a au aux et ou en dans par pour sur est sont que qui quel quelle quels quelles ce cet cette ces se sa son ses il elle on ne pas plus avec".split())


def norm(t):
    t = re.sub(r'<[^>]+>', ' ', t or '')
    t = unicodedata.normalize('NFKD', t.lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+(?:[.,][0-9]+)?", t)


def nombres(t):
    return {x.replace(',', '.') for x in re.findall(r'\d+(?:[.,]\d+)?', re.sub(r'<[^>]+>', ' ', t or '')) if len(x) > 1 or x not in '0123456789'}


def plus_longue_suite(a, b):
    # plus longue sous-suite contiguë commune (mots), programmation dynamique compacte
    if not a or not b:
        return 0
    best, prev = 0, [0] * (len(b) + 1)
    for x in a:
        cur = [0] * (len(b) + 1)
        for j, y in enumerate(b, 1):
            if x == y:
                cur[j] = prev[j - 1] + 1
                if cur[j] > best:
                    best = cur[j]
        prev = cur
    return best


def trigrammes(m):
    m = [w for w in m if w not in MOTS_VIDES]
    return {tuple(m[i:i + 3]) for i in range(len(m) - 2)}


def texte_q(q):
    return ' '.join([q.get('enonce', ''), q.get('texte_long') or ''] + list(q.get('propositions', [])))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--modeles', required=True)
    ap.add_argument('--seuil', type=float, default=0.35)
    ap.add_argument('--suite', type=int, default=6)
    ap.add_argument('--json')
    ap.add_argument('fichiers', nargs='+')
    a = ap.parse_args()
    modeles = []
    for f in sorted(glob.glob(os.path.join(a.modeles, '*.json'))):
        for m in json.load(open(f, encoding='utf-8')):
            t = ' '.join([m.get('enonce', '')] + [str(p) for p in m.get('propositions', [])])
            mots = norm(t)
            modeles.append({'id': m.get('id'), 'mots': mots, 'tri': trigrammes(mots), 'nb': nombres(m.get('enonce', ''))})
    rapport, alertes, total = [], 0, 0
    for f in a.fichiers:
        for q in json.load(open(f, encoding='utf-8')):
            total += 1
            mots = norm(texte_q(q))
            tri = trigrammes(mots)
            nbq = nombres(q.get('enonce', ''))
            cible = (q.get('origine') or {}).get('modele')
            meilleur = None
            cible_res = None
            for m in modeles:
                inter = len(tri & m['tri'])
                jac = inter / max(1, len(tri | m['tri']))
                if meilleur is None or jac > meilleur['jaccard'] or m['id'] == cible:
                    suite = plus_longue_suite(mots, m['mots'])
                    nb = len(nbq & m['nb']) / len(nbq) if nbq else 0.0
                    cand = {'modele': m['id'], 'jaccard': round(jac, 3), 'suite': suite, 'nombres': round(nb, 2)}
                    if meilleur is None or jac > meilleur['jaccard']:
                        meilleur = cand
                    if m['id'] == cible:
                        cible_res = cand
            res = {'id': q.get('id'), 'fichier': os.path.basename(f), 'plus_proche': meilleur}
            raisons = []
            for r in [meilleur, cible_res]:
                if not r:
                    continue
                if r['jaccard'] > a.seuil:
                    raisons.append(f"similarité {r['jaccard']} avec {r['modele']}")
                if r['suite'] > a.suite:
                    raisons.append(f"{r['suite']} mots de suite identiques à {r['modele']}")
                if r['nombres'] >= 0.6 and len(nbq) >= 2 and r['jaccard'] > 0.1:
                    raisons.append(f"valeurs numériques reprises de {r['modele']}")
            if raisons:
                alertes += 1
                res['alertes'] = sorted(set(raisons))
                print(f"{res['id']} ({res['fichier']}) : " + ' ; '.join(res['alertes']))
            rapport.append(res)
    print(f'{total} questions comparées à {len(modeles)} modèles, {alertes} signalement(s)')
    if a.json:
        json.dump(rapport, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 1 if alertes else 0


if __name__ == '__main__':
    sys.exit(main())
