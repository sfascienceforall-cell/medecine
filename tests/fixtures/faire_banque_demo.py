"""Génère tests/fixtures/banque-demo.js : une banque FACTICE pour les tests d'interface.
Questions de calcul neutres écrites pour les tests (aucun contenu d'examen), plus les exemples SFA de
data/questions/_exemple.json. Chargée seulement par tests/ui/parcours_ui.py (jamais par index.html)."""
import json, pathlib, datetime

RACINE = pathlib.Path(__file__).resolve().parents[2]
ref = json.loads((RACINE / 'data' / 'referentiel.json').read_text(encoding='utf-8'))
exemples = json.loads((RACINE / 'data' / 'questions' / '_exemple.json').read_text(encoding='utf-8'))
PREF = {'maths': 'ma', 'physique': 'ph', 'chimie': 'ch', 'biologie': 'bi', 'partie2': 'p2'}
TYPES_SCI = ['calcul-mental', 'definition', 'lecture-graphe', 'piege', 'vrai-faux-combine', 'raisonnement']
FIG = ("<svg viewBox='0 0 300 160' xmlns='http://www.w3.org/2000/svg'><path d='M40 130H280M40 130V20' stroke='#0f1b2d' stroke-width='2' fill='none'/>"
       "<path d='M40 130L120 50L200 50L260 130' stroke='#1D6FD6' stroke-width='3' fill='none'/>"
       "<text x='150' y='152' font-size='13' text-anchor='middle'>t (s)</text><text x='46' y='16' font-size='13'>v (m/s)</text>"
       "<script>alert(1)</script><rect x='0' y='0' width='10' height='10' onclick='alert(2)' fill='#eee'/></svg>")

def nombre(x):
    return str(x).replace('.', ',')

qs, n = [], 0
for m in ref['matieres']:
    for c in m['chapitres']:
        if m['id'] == 'partie2':
            combien = 20 if c['id'].startswith('K') else 8
        else:
            combien = 10
        for k in range(combien):
            n += 1
            a, b = 3 + (n % 7), 4 + (n % 5)
            juste = a * b
            bonne = n % 4
            props = [juste + d for d in (-2, -1, 1, 2)]
            props[bonne] = juste
            props = [p if i == bonne else (p if p != juste else p + 3) for i, p in enumerate(props)]
            if m['id'] == 'partie2':
                ty = ('mise-en-situation' if k % 2 == 0 else 'definition') if c['id'].startswith('K') else ('raisonnement' if k % 2 == 0 else 'lecture-graphe')
            else:
                ty = TYPES_SCI[k % len(TYPES_SCI)]
            q = {
                'id': '%s-%s-%04d' % (PREF[m['id']], c['id'].lower(), 8000 + n),
                'matiere': m['id'], 'chapitre': c['id'],
                'notions': ['notion de test %s-%d' % (c['id'], k % 3), 'calcul de test'],
                'type': ty, 'niveau': 1 + (k % 3),
                'enonce': 'Question <b>de test</b> n° %d : combien vaut %d × %d ?<script>alert(3)</script><img src=x onerror=alert(4)>' % (n, a, b),
                'figure': {'type': 'svg', 'svg': FIG, 'alt': 'Graphe de test : la vitesse monte, reste constante puis redescend'} if k == 2 else None,
                'texte_long': ('Situation de test n° %d. Une personne dit : « Je ne comprends pas ce qui m\'arrive. » '
                               'Le texte continue sur deux phrases pour tester la mise en page du cas.' % n) if ty == 'mise-en-situation' else None,
                'propositions': [nombre(p) if i != 3 or k % 5 else 'une proposition plus longue pour tester le retour à la ligne : %s' % nombre(p) for i, p in enumerate(props)],
                'bonne': bonne,
                'correction': ['On multiplie %d par %d.' % (a, b), 'Le résultat est %d.' % juste],
                'pourquoi': {str(i): 'Erreur de test qui mène à %s.' % 'ABCD'[i] for i in range(4) if i != bonne},
                'methode_flash': 'Décompose le produit en sommes simples.',
                'temps_cible': 60, 'ressources': [{'type': 'simulation', 'titre': 'Simulation de test', 'url': 'https://sfascienceforall-cell.github.io/simulation-test/'}] if k == 1 else [],
                'origine': {'type': 'neuve', 'modele': None}, 'statut': 'publiee',
                'controles': {'science': True, 'calcul': True, 'avocat': True}, 'version': 1
            }
            qs.append(q)
qs += [q for q in exemples if q.get('statut') != 'brouillon']

# un sujet de concours blanc : 10 par matière de sciences, 30 K, 10 R
sujet = []
for mat in ['maths', 'physique', 'chimie', 'biologie']:
    sujet += [q['id'] for q in qs if q['matiere'] == mat and q['id'][-4:].startswith('8')][:10]
sujet += [q['id'] for q in qs if q['chapitre'].startswith('K') and q['id'][-4:].startswith('8')][:30]
sujet += [q['id'] for q in qs if q['chapitre'].startswith('R') and q['id'][-4:].startswith('8')][:10]

banque = {'version': 'demo-tests', 'genere': datetime.datetime.now().isoformat(timespec='seconds'), 'demo': True,
          'referentiel': ref, 'questions': qs, 'sujets': [sujet]}
out = RACINE / 'tests' / 'fixtures' / 'banque-demo.js'
out.write_text('/* Banque FACTICE pour les tests d\'interface, générée par faire_banque_demo.py. */\nwindow.SFA_BANQUE = '
               + json.dumps(banque, ensure_ascii=False) + ';\n', encoding='utf-8')
print(out, len(qs), 'questions, sujet', len(sujet))
