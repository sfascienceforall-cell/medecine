#!/usr/bin/env python3
"""Construit la banque de l'application à partir de data/questions/*.json.

Usage :
  python3 pipeline/construire_banque.py                     # banque réelle : statut publiee ou verifiee
  python3 pipeline/construire_banque.py --tout              # toutes les questions, quel que soit le statut
  python3 pipeline/construire_banque.py --tout --inclure-exemples   # banque de démonstration (avec _exemple.json)

Règles :
- les fichiers dont le nom commence par « _ » sont ignorés (sauf --inclure-exemples) ;
- une question invalide (pipeline/valider.py) ou dont l'id est en double est écartée, avec un message ;
- les questions sont triées par id ;
- une question marquée "hors_programme": true reste dans la banque avec "retiree": true : l'élève qui l'a déjà faite
  retrouve sa correction, mais elle n'est plus jamais tirée (ni en série, ni dans un sujet) ;
- jusqu'à N_SUJETS sujets de concours blanc complets sont réservés (10 par matière de sciences, 30 K + 10 R),
  chapitres variés, graine fixe ; une question réservée porte "cb": n et n'est jamais tirée à l'entraînement ;
- les sujets sont figés dans data/sujets.json (écrit seulement pour la banque réelle) : une nouvelle construction
  reprend les sujets existants tant que toutes leurs questions sont encore dans la banque.

Sorties : data/banque.js (window.SFA_BANQUE = {...};) et data/banque-stats.json.
"""
import argparse, collections, datetime, glob, hashlib, json, os, random, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
DATA = os.path.join(RACINE, 'data')
sys.dont_write_bytecode = True  # pas de __pycache__ dans le dépôt
sys.path.insert(0, ICI)
import valider  # noqa: E402

SCIENCES = ['maths', 'physique', 'chimie', 'biologie']
STATUTS_OK = {'publiee', 'verifiee'}
GRAINE = 2027
N_SUJETS = 2  # passer à 3 quand la partie 2 (chapitres K) aura environ 300 questions


def lire(args):
    fichiers = sorted(glob.glob(os.path.join(DATA, 'questions', '*.json')))
    gardes, lues, ecartees = [], collections.Counter(), collections.Counter()
    ids = set()
    for fic in fichiers:
        nom = os.path.basename(fic)
        if nom.startswith('_') and not args.inclure_exemples:
            continue
        try:
            data = json.load(open(fic, encoding='utf-8'))
        except Exception as ex:
            print(f'{nom} : JSON illisible ({ex}), fichier ignoré', file=sys.stderr)
            ecartees['illisible'] += 1
            continue
        if not isinstance(data, list):
            print(f'{nom} : le fichier doit contenir un tableau, ignoré', file=sys.stderr)
            ecartees['illisible'] += 1
            continue
        for q in data:
            statut = q.get('statut', '?') if isinstance(q, dict) else '?'
            lues[statut] += 1
            if not isinstance(q, dict):
                ecartees['invalide'] += 1
                continue
            if q.get('id') in ids:
                print(f'{nom} · {q.get("id")} : id en double, écartée', file=sys.stderr)
                ecartees['doublon'] += 1
                continue
            try:
                err = valider.verifier(q, set())
            except Exception as ex:  # champ d'un type inattendu
                err = [f'question illisible ({ex})']
            if err:
                print(f'{nom} · {q.get("id", "?")} : écartée ({"; ".join(err)})', file=sys.stderr)
                ecartees['invalide'] += 1
                continue
            if not args.tout and statut not in STATUTS_OK:
                ecartees['statut ' + statut] += 1
                continue
            ids.add(q['id'])
            q = dict(q)
            q.pop('cb', None)
            if q.pop('hors_programme', False):
                q['retiree'] = True
            gardes.append(q)
    gardes.sort(key=lambda q: q['id'])
    return gardes, lues, ecartees


def groupes(questions):
    """Les 6 groupes d'un sujet et leur taille."""
    g = collections.OrderedDict()
    for m in SCIENCES:
        g[m] = (10, [q for q in questions if q['matiere'] == m])
    g['K'] = (30, [q for q in questions if q['matiere'] == 'partie2' and q['chapitre'].startswith('K')])
    g['R'] = (10, [q for q in questions if q['matiere'] == 'partie2' and q['chapitre'].startswith('R')])
    return g


def modele(q):
    return (q.get('origine') or {}).get('modele')


def choisir_varie(cands, k, rnd):
    """k questions, chapitres tour à tour, en évitant deux fois le même modèle ; niveaux 2-3 d'abord."""
    par_chap = collections.OrderedDict()
    for q in sorted(cands, key=lambda q: q['id']):
        par_chap.setdefault(q['chapitre'], []).append(q)
    chaps = list(par_chap)
    rnd.shuffle(chaps)
    for c in chaps:
        rnd.shuffle(par_chap[c])
        par_chap[c].sort(key=lambda q: 0 if q['niveau'] >= 2 else 1)
    pris, modeles = [], set()
    for passe in (0, 1):  # passe 1 : modèle déjà pris autorisé si nécessaire
        restes = {c: [q for q in par_chap[c] if q['id'] not in {p['id'] for p in pris}] for c in chaps}
        avance = True
        while len(pris) < k and avance:
            avance = False
            for c in chaps:
                if len(pris) >= k:
                    break
                while restes[c]:
                    q = restes[c].pop(0)
                    m = modele(q)
                    if passe == 0 and m and m in modeles:
                        continue
                    pris.append(q)
                    if m:
                        modeles.add(m)
                    avance = True
                    break
        if len(pris) >= k:
            break
    return pris[:k]


def ordonner_sujet(qs):
    ordre = {m: i for i, m in enumerate(SCIENCES + ['partie2'])}
    return sorted(qs, key=lambda q: (ordre[q['matiere']], q['chapitre'][0] != 'K', q['chapitre'], q['id']))


def reserver(questions, args):
    par_id = {q['id']: q for q in questions}
    fichier = os.path.join(DATA, 'sujets.json')
    sujets = []
    if os.path.exists(fichier) and not args.refaire_sujets:
        try:
            anciens = json.load(open(fichier, encoding='utf-8')).get('sujets', [])
        except Exception:
            anciens = []
        deja = set()
        for s in anciens:
            ids = s.get('ids', [])
            if len(ids) == 80 and all(i in par_id and i not in deja and not par_id[i].get('retiree') for i in ids) and len(sujets) < N_SUJETS:
                sujets.append(ids)
                deja.update(ids)
            else:
                print(f'sujet n° {s.get("num")} : questions manquantes, il sera refait', file=sys.stderr)
    libres = [q for q in questions if not q.get('retiree') and q['id'] not in {i for s in sujets for i in s}]
    while len(sujets) < N_SUJETS:
        num = len(sujets) + 1
        g = groupes(libres)
        if any(len(c) < k + args.garder_min for k, c in g.values()):
            break
        rnd = random.Random(f'{args.graine}-{num}')
        choisis = []
        for nom, (k, cands) in g.items():
            choisis += choisir_varie(cands, k, rnd)
        if len(choisis) != 80:
            break
        ids = [q['id'] for q in ordonner_sujet(choisis)]
        sujets.append(ids)
        pris = set(ids)
        libres = [q for q in libres if q['id'] not in pris]
    for n, ids in enumerate(sujets, 1):
        for i in ids:
            par_id[i]['cb'] = n
    return sujets, fichier


def compter(questions):
    c = {k: collections.Counter() for k in ('matiere', 'chapitre', 'type', 'niveau', 'statut')}
    for q in questions:
        for k in c:
            c[k][str(q.get(k))] += 1
    return {('par_' + k): dict(sorted(v.items())) for k, v in c.items()}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tout', action='store_true', help='prendre toutes les questions, quel que soit le statut')
    ap.add_argument('--inclure-exemples', action='store_true', help='inclure les fichiers « _*.json » (démonstration)')
    ap.add_argument('--refaire-sujets', action='store_true', help='ignorer data/sujets.json et retirer les sujets')
    ap.add_argument('--garder-min', type=int, default=0,
                    help='ne réserver un sujet que s\'il reste au moins N questions par groupe pour l\'entraînement')
    ap.add_argument('--graine', default=str(GRAINE))
    args = ap.parse_args()

    ref = json.load(open(os.path.join(DATA, 'referentiel.json'), encoding='utf-8'))
    questions, lues, ecartees = lire(args)
    # Règle du dépôt public : jamais l'id d'un modèle d'examen (il révèle l'année et le numéro de la question).
    fuites = [q['id'] for q in questions if re.match(r'^m-', str((q.get('origine') or {}).get('modele') or ''))]
    if fuites:
        print('ERREUR : origine.modele contient un id de modèle d\'examen (à anonymiser en « f-… ») :', ', '.join(fuites[:10]),
              '…' if len(fuites) > 10 else '', file=sys.stderr)
        return 1
    sujets, fichier_sujets = reserver(questions, args)
    demo = args.tout or args.inclure_exemples

    empreinte = hashlib.sha1(json.dumps([questions, sujets], sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:10]
    genere = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
    banque = {
        'version': empreinte,
        'genere': genere,
        'demo': demo,
        'referentiel': ref,
        'questions': questions,
        'sujets': sujets,
    }
    texte = json.dumps(banque, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(DATA, 'banque.js'), 'w', encoding='utf-8') as f:
        f.write('/* Généré par pipeline/construire_banque.py · ne pas modifier à la main. */\n')
        f.write('window.SFA_BANQUE = ' + texte + ';\n')

    stats = {'version': empreinte, 'genere': genere, 'demo': demo, 'total': len(questions),
             'sujets': len(sujets), 'reservees': sum(len(s) for s in sujets),
             'hors_programme': sum(1 for q in questions if q.get('retiree')),
             'entrainement': sum(1 for q in questions if not q.get('retiree')) - sum(len(s) for s in sujets)}
    stats.update(compter(questions))
    stats['lues_par_statut'] = dict(sorted(lues.items()))
    stats['ecartees'] = dict(sorted(ecartees.items()))
    with open(os.path.join(DATA, 'banque-stats.json'), 'w', encoding='utf-8') as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
        f.write('\n')

    if not demo:
        with open(fichier_sujets, 'w', encoding='utf-8') as f:
            json.dump({'graine': args.graine, 'sujets': [{'num': n, 'ids': s} for n, s in enumerate(sujets, 1)]},
                      f, ensure_ascii=False, indent=1)
            f.write('\n')

    print(f'{len(questions)} questions dans la banque{" (démonstration)" if demo else ""}, '
          f'{len(sujets)} sujet(s) de concours blanc réservé(s), version {empreinte}')
    if ecartees:
        print('écartées : ' + ', '.join(f'{k} {v}' for k, v in sorted(ecartees.items())))
    return 0


if __name__ == '__main__':
    sys.exit(main())
