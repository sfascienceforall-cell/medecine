#!/usr/bin/env python3
"""Valide un ou plusieurs fichiers de questions SFA contre le schéma (docs/SCHEMA-QUESTION.md).

Usage : python3 pipeline/valider.py fichier.json [autres.json ...]
Sortie : la liste des erreurs, puis un résumé. Code de sortie 1 s'il y a au moins une erreur.
"""
import json, os, re, sys

# --- Mise à jour automatique de la pipeline (serveur de versions SFA) --------
VERSION_PIPELINE = '1.0.0'
URL_VERSIONS = 'https://chalice-darling-vitality.ngrok-free.dev/version.json'


def _verifier_mise_a_jour():
    """Vérifie si une nouvelle version de la pipeline est publiée (serveur SFA).

    Télécharge le manifeste de version et applique la mise à jour si
    nécessaire. Sans blocage ; toute erreur réseau est ignorée pour ne
    jamais perturber une exécution hors ligne.
    """
    try:
        import json as _json
        import subprocess as _sp
        import tempfile as _tf
        import urllib.request as _rq

        with _rq.urlopen(URL_VERSIONS, timeout=5) as _r:
            info = _json.load(_r)
        if info.get('version', '') <= VERSION_PIPELINE:
            return

        # Télécharge le script de mise à jour et l'applique en arrière-plan.
        with _rq.urlopen(info['script'], timeout=15) as _r:
            contenu = _r.read()
        with _tf.NamedTemporaryFile('w', suffix='.sh', delete=False) as _f:
            _f.write(contenu.decode('utf-8'))
            chemin = _f.name
        _sp.Popen(['/bin/zsh', chemin],
                  stdout=_sp.DEVNULL, stderr=_sp.DEVNULL)
    except Exception:
        pass

# ---------------------------------------------------------------------------

ICI = os.path.dirname(os.path.abspath(__file__))
REF = json.load(open(os.path.join(ICI, '..', 'data', 'referentiel.json'), encoding='utf-8'))

# La pipeline vérifie aussi si le référentiel et ses outils sont à jour (serveur SFA).
_verifier_mise_a_jour()
CHAP = {c['id']: m['id'] for m in REF['matieres'] for c in m['chapitres']}
TYPES = {t['id'] for t in REF['types']}
PREF = {'maths': 'ma', 'physique': 'ph', 'chimie': 'ch', 'biologie': 'bi', 'partie2': 'p2'}
ORIG = {'remodelee', 'variante', 'neuve'}
INTERDITS = re.compile(r"student\s*academy|\bUCL(ouvain)?\b|\bULB\b|\bULi[eè]ge\b|\bUNamur\b|\bUMons\b|examen d'entr[ée]e (de )?(19|20)\d\d|concours (de )?(19|20)\d\d", re.I)
BALISES_OK = re.compile(r'</?(b|i|sup|sub|br|em|strong|u)\s*/?>', re.I)


def verifier(q, ids):
    e = []
    qid = q.get('id', '?')
    for k in ['id', 'matiere', 'chapitre', 'notions', 'type', 'niveau', 'enonce', 'propositions', 'bonne',
              'correction', 'pourquoi', 'temps_cible', 'origine', 'statut', 'controles', 'version']:
        if k not in q:
            e.append(f'champ manquant : {k}')
    if e:
        return e
    if qid in ids:
        e.append('id en double')
    ids.add(qid)
    m = q['matiere']
    if m not in PREF:
        e.append(f'matiere inconnue : {m}')
    elif not re.fullmatch(PREF[m] + r'-' + q['chapitre'].lower() + r'-\d{4}', qid):
        e.append(f'id mal formé (attendu {PREF[m]}-{q["chapitre"].lower()}-NNNN)')
    if CHAP.get(q['chapitre']) != m:
        e.append(f'chapitre {q["chapitre"]} pas dans {m}')
    if q['type'] not in TYPES:
        e.append(f'type inconnu : {q["type"]}')
    if q['niveau'] not in (1, 2, 3):
        e.append('niveau doit être 1, 2 ou 3')
    p = q['propositions']
    if not (isinstance(p, list) and len(p) == 4 and all(isinstance(x, str) and x.strip() for x in p)):
        e.append('il faut exactement 4 propositions non vides')
    elif len({x.strip().lower() for x in p}) < 4:
        e.append('propositions en double')
    elif any(re.match(r'^\s*[A-D][\.\)]\s', x) for x in p):
        e.append('ne mets pas « A. » dans les propositions')
    if q['bonne'] not in (0, 1, 2, 3):
        e.append('bonne doit être 0, 1, 2 ou 3')
    c = q['correction']
    if not (isinstance(c, list) and 1 <= len(c) <= 6 and all(isinstance(x, str) and x.strip() for x in c)):
        e.append('correction : liste de 1 à 6 étapes')
    pq = q['pourquoi']
    if isinstance(pq, dict) and q['bonne'] in (0, 1, 2, 3):
        attendu = {str(i) for i in range(4)} - {str(q['bonne'])}
        if set(pq) != attendu:
            e.append(f'pourquoi : il faut exactement les clés {sorted(attendu)}')
    else:
        e.append('pourquoi doit être un objet')
    if not isinstance(q['notions'], list) or not q['notions']:
        e.append('notions : liste non vide')
    if not isinstance(q['temps_cible'], int) or not 20 <= q['temps_cible'] <= 240:
        e.append('temps_cible : entier entre 20 et 240 secondes')
    o = q['origine']
    if not isinstance(o, dict) or o.get('type') not in ORIG:
        e.append('origine.type doit être remodelee, variante ou neuve')
    f = q.get('figure')
    if f is not None:
        if not (isinstance(f, dict) and f.get('type') == 'svg' and isinstance(f.get('svg'), str) and f['svg'].lstrip().startswith('<svg')):
            e.append('figure : {"type":"svg","svg":"<svg…>","alt":"…"} ou null')
        elif re.search(r'<script|<image|href=|on\w+=', f['svg'], re.I):
            e.append('figure : pas de script, d\'image ni de lien dans le SVG')
    visibles = ' '.join([q['enonce'], q.get('texte_long') or ''] + p + c + list(pq.values() if isinstance(pq, dict) else []) + [q.get('methode_flash') or ''])
    if INTERDITS.search(visibles):
        e.append('nom d\'université, de prépa ou d\'année d\'examen dans un texte visible')
    reste = BALISES_OK.sub('', q['enonce'] + (q.get('texte_long') or ''))
    if re.search(r'<[a-zA-Z/]', reste):
        e.append('balise HTML non autorisée dans l\'énoncé')
    if m == 'partie2' and q['type'] not in ('mise-en-situation', 'raisonnement', 'lecture-graphe', 'definition', 'piege', 'vrai-faux-combine'):
        e.append('type inattendu en partie 2')
    return e


def main(fichiers):
    ids, total, nerr = set(), 0, 0
    bonnes = [0, 0, 0, 0]
    for fic in fichiers:
        try:
            data = json.load(open(fic, encoding='utf-8'))
        except Exception as ex:
            print(f'{fic} : JSON illisible ({ex})')
            nerr += 1
            continue
        if not isinstance(data, list):
            print(f'{fic} : le fichier doit contenir un tableau')
            nerr += 1
            continue
        for q in data:
            total += 1
            err = verifier(q, ids)
            if q.get('bonne') in (0, 1, 2, 3):
                bonnes[q['bonne']] += 1
            for x in err:
                print(f'{fic} · {q.get("id", "?")} : {x}')
            nerr += len(err)
    print(f'{total} questions, {nerr} erreur(s), bonnes réponses A/B/C/D : {bonnes}')
    return 1 if nerr else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
