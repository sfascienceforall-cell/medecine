"""Parcours navigateur de l'interface SFA QCM médecine (Playwright Python + Chrome).

Usage : python3 tests/ui/parcours_ui.py [URL] [DOSSIER_CAPTURES]
  URL par défaut http://127.0.0.1:8765/ (sers le dépôt avec `python3 -m http.server 8765`).
La banque est remplacée par tests/fixtures/banque-demo.js (banque FACTICE de test) via une interception réseau.
Vérifie : 0 erreur JS, aucun débordement horizontal à 360, 420 et 1280 px, et prend les captures."""
import json, os, sys, pathlib
from playwright.sync_api import sync_playwright

RACINE = pathlib.Path(__file__).resolve().parents[2]
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
SORTIE = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/qcm/rapports/captures-ui')
SORTIE.mkdir(parents=True, exist_ok=True)
FIX = (RACINE / 'tests' / 'fixtures' / 'banque-demo.js').read_text(encoding='utf-8')

erreurs, debords, etapes = [], [], []

DEBORD_JS = """() => {
  const W = document.documentElement.clientWidth, bad = [];
  if (document.documentElement.scrollWidth > W + 1) bad.push('page ' + document.documentElement.scrollWidth + ' > ' + W);
  document.querySelectorAll('body *').forEach(el => {
    if (el.closest('.visuel-cache') || el.closest('.tableau') || el.closest('.lien-evitement') || el.closest('#toast')) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const st = getComputedStyle(el);
    if (st.position === 'fixed' && el.closest('.voile')) return;
    if (r.right > W + 1 || r.left < -1) bad.push((el.tagName + '.' + (el.className || '')).slice(0, 60) + ' ' + Math.round(r.left) + '→' + Math.round(r.right));
  });
  return bad.slice(0, 6);
}"""


def noter(msg):
    etapes.append(msg)
    print('·', msg)


def page_neuve(nav, largeur, etat=None):
    ctx = nav.new_context(viewport={'width': largeur, 'height': 900}, accept_downloads=True, locale='fr-BE')
    pg = ctx.new_page()
    pg.on('console', lambda m: erreurs.append('[%d] console %s : %s' % (largeur, m.type, m.text)) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: erreurs.append('[%d] pageerror : %s' % (largeur, e)))
    pg.route('**/data/banque.js', lambda r: r.fulfill(status=200, content_type='application/javascript; charset=utf-8', body=FIX))
    pg.goto(BASE + '#/')
    pg.wait_for_function('window.SFA && SFA.app && SFA.app.state')
    if etat is not None:
        pg.evaluate('(t) => { localStorage.setItem("sfa_qcm_v1", t); }', etat)
        pg.goto(BASE + '#/')
        pg.reload()
        pg.wait_for_function('window.SFA && SFA.app && SFA.app.state')
    return ctx, pg


def verifier(pg, nom):
    pg.wait_for_timeout(120)
    t = pg.inner_text('#vue')
    if 'Quelque chose a coincé' in t:
        erreurs.append('écran « coincé » sur %s : %s' % (nom, pg.evaluate('SFA.ui.dernierProbleme')))
    b = pg.evaluate(DEBORD_JS)
    if b:
        debords.append('%s @%d : %s' % (nom, pg.viewport_size['width'], '; '.join(b)))


def capture(pg, nom):
    verifier(pg, nom)
    pg.screenshot(path=str(SORTIE / ('%s-%d.png' % (nom, pg.viewport_size['width']))), full_page=True)


def aller(pg, route):
    pg.goto(BASE + route)
    pg.wait_for_timeout(200)


def cle(pg, nom):
    pg.locator(nom).locator('visible=true').first.click()
    pg.wait_for_timeout(80)


def bonne(pg):
    return pg.evaluate('(() => { var s = SFA.app.state.serie; return SFA.ui.q(s.ids[s.i]).bonne; })()')


def bonne_cb(pg, k):
    return pg.evaluate('(k) => { var e = SFA.app.state.cb.enCours; var ids = SFA.ui.idsPartie(e); return SFA.ui.q(ids[k]).bonne; }', k)


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])

    # ------------------------------------------------------------ ordinateur 1280
    ctx, pg = page_neuve(nav, 1280)
    pg.evaluate('localStorage.clear()')
    pg.reload()
    pg.wait_for_function('window.SFA && SFA.app && SFA.app.state')
    pg.wait_for_timeout(200)
    assert '#/bienvenue' in pg.url, pg.url
    noter('première visite → #/bienvenue')
    capture(pg, '01-bienvenue')
    cle(pg, '[data-a="choisir"][data-v="medecine"]'); cle(pg, '[data-a="suivant"]')
    cle(pg, '[data-a="choisir"][data-v="rheto"]'); cle(pg, '[data-a="suivant"]')
    cle(pg, '[data-a="choisir"][data-v="30"]')
    capture(pg, '02-bienvenue-etape3')
    prof = pg.evaluate('SFA.app.state.profil')
    assert prof['concours'] == 'medecine' and prof['tempsJour'] == 30, prof
    noter('profil enregistré : %s' % json.dumps(prof, ensure_ascii=False))
    cle(pg, '[data-a="test"]')
    assert '#/serie' in pg.url
    n = pg.evaluate('SFA.app.state.serie.ids.length')
    noter('test de positionnement lancé : %d questions' % n)
    for k in range(n):
        b = bonne(pg)
        if k % 5 == 3:
            cle(pg, '[data-a="laisser"]') if k < n - 1 else None
            continue
        choix = (b + 1) % 4 if k % 4 == 0 else b
        cle(pg, '[data-a="choisir"][data-v="%d"]' % choix)
        if k == 1:
            cle(pg, '[data-a="doute"]')
        if k == 0:
            capture(pg, '03-positionnement-question')
        if k < n - 1:
            cle(pg, '[data-a="suiv"]')
    cle(pg, '[data-a="terminer"]')
    if pg.locator('[data-dlg="confirmer"]').count():
        capture(pg, '04-positionnement-terminer')
        cle(pg, '[data-dlg="confirmer"]')
    pg.wait_for_timeout(200)
    assert '#/positionnement' in pg.url, pg.url
    pos = pg.evaluate('SFA.app.state.profil.positionnement')
    noter('positionnement : %s' % json.dumps(pos))
    # contrôle : note = (J − F/3)/20 × 160
    attendu = round(max(0, (pos['J'] - pos['F'] / 3) / n * 160))
    assert pos['note'] == attendu, (pos, attendu)
    capture(pg, '05-positionnement-resultat')
    pg.click('text=Commencer mon plan')
    pg.wait_for_timeout(200)
    capture(pg, '06-accueil')
    noter('accueil : note prévue affichée = %s' % pg.evaluate('SFA.ui.notePrevue().note'))

    # série libre
    aller(pg, '#/entrainement')
    cle(pg, '[data-a="mat"][data-v="chimie"]')
    cle(pg, '[data-a="chap"][data-v="C1"]')
    cle(pg, '[data-a="chap"][data-v="C2"]')
    cle(pg, '[data-a="type"][data-v="calcul-mental"]')
    cle(pg, '[data-a="type"][data-v="calcul-mental"]')
    capture(pg, '07-entrainement')
    cle(pg, '[data-a="lancer"]')
    assert '#/serie' in pg.url
    n = pg.evaluate('SFA.app.state.serie.ids.length')
    noter('série libre chimie C1-C2 : %d questions' % n)
    b = bonne(pg)
    cle(pg, '[data-a="choisir"][data-v="%d"]' % b)
    capture(pg, '08-serie-question')
    cle(pg, '[data-a="valider"]')
    capture(pg, '09-correction-juste')
    cle(pg, '[data-a="suivante"]')
    b = bonne(pg)
    cle(pg, '[data-a="choisir"][data-v="%d"]' % ((b + 2) % 4))
    cle(pg, '[data-a="valider"]')
    capture(pg, '10-correction-faux')
    cle(pg, '[data-a="suivante"]')
    cle(pg, '[data-a="doute"]')
    cle(pg, '[data-a="vide"]')
    capture(pg, '11-correction-vide')
    cle(pg, '[data-a="suivante"]')
    # le reste au clavier : lettre puis Entrée (valider), Entrée (suivante)
    pg.mouse.click(5, 300)
    for k in range(3, n):
        b = bonne(pg)
        pg.keyboard.press('ABCD'[b] if k % 3 else 'ABCD'[(b + 1) % 4])
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(60)
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(60)
    pg.wait_for_timeout(200)
    assert '#/fin' in pg.url, pg.url
    der = pg.evaluate('SFA.app.state.derniere')
    noter('fin de série : J=%d F=%d V=%d' % (der['J'], der['F'], der['V']))
    capture(pg, '12-fin-serie')
    cle(pg, '[data-a="detail"][data-v="1"]')
    capture(pg, '13-fin-detail')
    cle(pg, '[data-a="retour-liste"]')

    aller(pg, '#/erreurs')
    capture(pg, '14-erreurs')
    cle(pg, '[data-a="onglet"][data-v="2"]')
    nerr = pg.locator('[data-a="refaire"]').count()
    noter('mes erreurs (toutes) : %d lignes' % nerr)
    capture(pg, '15-erreurs-toutes')
    aller(pg, '#/progression')
    capture(pg, '16-progression')
    aller(pg, '#/chapitre/C1')
    capture(pg, '17-chapitre')

    # concours blanc
    aller(pg, '#/concours')
    capture(pg, '18-concours-consignes')
    pg.check('input[data-c="lu"]')
    pg.wait_for_timeout(100)
    cle(pg, '[data-a="commencer"][data-v="0"]')
    assert '#/concours/epreuve' in pg.url, pg.url
    n1 = pg.evaluate('SFA.ui.idsPartie(SFA.app.state.cb.enCours).length')
    for k in range(30):
        b = bonne_cb(pg, k)
        cle(pg, '[data-a="choisir"][data-v="%d"]' % (b if k % 3 else (b + 1) % 4))
        if k % 7 == 0:
            cle(pg, '[data-a="doute"]')
        if k in (5, 12):
            cle(pg, '[data-a="marquer"]')
        cle(pg, '[data-a="suiv"]')
    capture(pg, '19-concours-epreuve-p1')
    pg.click('header a[href="#/concours/rendre"]')
    pg.wait_for_timeout(200)
    capture(pg, '20-concours-rendre')
    cle(pg, '[data-a="rendre"]')
    assert '#/concours/pause' in pg.url, pg.url
    capture(pg, '21-concours-pause')
    noter('partie 1 rendue (%d questions, 30 répondues), pause affichée' % n1)
    cle(pg, '[data-a="p2"]')
    for k in range(25):
        b = bonne_cb(pg, k)
        cle(pg, '[data-a="choisir"][data-v="%d"]' % (b if k % 4 else (b + 2) % 4))
        if k == 0:
            capture(pg, '22-concours-epreuve-p2')
        cle(pg, '[data-a="suiv"]')
    pg.click('header a[href="#/concours/rendre"]')
    pg.wait_for_timeout(150)
    cle(pg, '[data-a="rendre"]')
    pg.wait_for_timeout(200)
    assert '#/concours/resultats/1' in pg.url, pg.url
    h = pg.evaluate('SFA.app.state.cb.historique[0]')
    attendu = round(2 * (h['J'] - h['F'] / 3), 1)
    assert abs(h['note'] - attendu) < 0.06, (h['note'], attendu)
    noter('concours blanc n° 1 rendu : J=%d F=%d V=%d note=%s / 160 (contrôle 2(J−F/3) = %s)' % (h['J'], h['F'], h['V'], h['note'], attendu))
    capture(pg, '23-concours-resultats')
    pg.click('text=Voir toute la correction')
    pg.wait_for_timeout(150)
    capture(pg, '24-concours-correction')

    # paramètres : export
    aller(pg, '#/parametres')
    with pg.expect_download() as dl:
        cle(pg, '[data-a="exporter"]')
    chemin = '/tmp/sfa-export-test.json'
    dl.value.save_as(chemin)
    exp = json.load(open(chemin, encoding='utf-8'))
    assert exp['v'] == 1 and len(exp['tentatives']) > 0
    noter('export : %s, %d tentatives, %d concours blanc' % (dl.value.suggested_filename, len(exp['tentatives']), len(exp['cb']['historique'])))
    capture(pg, '25-parametres')
    cle(pg, '[data-a="bascule"][data-v="theme"]')
    capture(pg, '26-parametres-sombre')
    aller(pg, '#/')
    capture(pg, '27-accueil-sombre')
    aller(pg, '#/parametres')
    cle(pg, '[data-a="bascule"][data-v="theme"]')
    # import du fichier exporté
    pg.set_input_files('input[data-c="importer"]', chemin)
    pg.wait_for_timeout(300)
    assert 'Progression importée' in pg.inner_text('#vue')
    noter('import du fichier exporté : ok')

    aller(pg, '#/offre'); capture(pg, '28-offre')
    aller(pg, '#/compte'); capture(pg, '29-compte')
    qid = exp['tentatives'][-1]['q']
    aller(pg, '#/signaler/' + qid)
    pg.fill('textarea[data-i="texte"]', 'Test de signalement.')
    capture(pg, '30-signaler')
    cle(pg, '[data-a="envoyer"]')
    capture(pg, '31-signaler-merci')
    noter('signalement stocké : %d' % pg.evaluate('SFA.app.state.signalements.length'))

    # états
    aller(pg, '#/entrainement')
    cle(pg, '[data-a="mat"][data-v="chimie"]')
    cle(pg, '[data-a="chap"][data-v="C9"]')
    cle(pg, '[data-a="type"][data-v="vrai-faux-combine"]')
    cle(pg, '[data-a="niveau"][data-v="concours"]')
    cle(pg, '[data-a="taille"][data-v="40"]')
    cle(pg, '[data-a="lancer"]')
    capture(pg, '32-etat-filtre-etroit')
    illi = pg.evaluate('!!SFA.config.ILLIMITE')
    pg.evaluate('(() => { SFA.config.ILLIMITE = false; var s = SFA.app.state; s.gratuit = {jour: SFA.limites.jour(new Date()), n: 20}; SFA.ui.sauver(); })()')
    aller(pg, '#/')
    capture(pg, '33-etat-limite-accueil')
    cle(pg, '[data-a="serie-jour"]')
    assert '#/offre' in pg.url, pg.url
    noter('limite atteinte (ILLIMITE forcé à false pour le test) : la série du jour renvoie vers #/offre')
    pg.evaluate('SFA.config.ILLIMITE = %s' % ('true' if illi else 'false'))
    pg.evaluate('(() => { var s = SFA.app.state; s.gratuit = {jour: "", n: 0}; s.srs = {}; SFA.ui.sauver(); })()')
    aller(pg, '#/erreurs')
    capture(pg, '34-etat-erreurs-vide')
    pg.evaluate('SFA.ui.coince(new Error("test volontaire"))')
    assert 'Quelque chose a coincé' in pg.inner_text('#vue')
    pg.screenshot(path=str(SORTIE / '35-etat-coince-1280.png'), full_page=True)
    etat = pg.evaluate('localStorage.getItem("sfa_qcm_v1")')
    ctx.close()

    # ------------------------------------------------------------ téléphone 420 (et contrôle 360)
    for largeur in (420, 360):
        ctx, pg = page_neuve(nav, largeur, etat)
        routes = ['#/', '#/entrainement', '#/chapitre/C1', '#/fin', '#/erreurs', '#/progression', '#/concours', '#/concours/resultats/1',
                  '#/offre', '#/compte', '#/parametres', '#/plus', '#/positionnement', '#/signaler/' + qid]
        for i, r in enumerate(routes):
            aller(pg, r)
            if largeur == 420:
                capture(pg, 'm%02d-%s' % (i + 1, r.strip('#/').replace('/', '-') or 'accueil'))
            else:
                verifier(pg, r)
        # série (question + correction) et épreuve sur téléphone
        aller(pg, '#/entrainement')
        cle(pg, '[data-a="mat"][data-v="partie2"]')
        cle(pg, '[data-a="chap"][data-v="K3"]')
        cle(pg, '[data-a="lancer"]')
        b = bonne(pg)
        cle(pg, '[data-a="choisir"][data-v="%d"]' % ((b + 1) % 4))
        (capture if largeur == 420 else verifier)(pg, 'm20-serie-question')
        cle(pg, '.seul-mobile [data-a="valider"]' if pg.locator('.seul-mobile [data-a="valider"]').count() else '[data-a="valider"]')
        (capture if largeur == 420 else verifier)(pg, 'm21-correction')
        cle(pg, '[data-a="quitter"]')
        aller(pg, '#/concours')
        pg.check('input[data-c="lu"]')
        cle(pg, '[data-a="commencer"][data-v="1"]')
        cle(pg, '[data-a="choisir"][data-v="0"]')
        cle(pg, '[data-a="tp"]')
        (capture if largeur == 420 else verifier)(pg, 'm22-concours-epreuve')
        pg.goto(BASE + '#/concours/rendre'); pg.wait_for_timeout(150)
        (capture if largeur == 420 else verifier)(pg, 'm23-concours-rendre')
        cle(pg, '[data-a="rendre"]')
        pg.wait_for_timeout(200)
        (capture if largeur == 420 else verifier)(pg, 'm24-concours-resultats-partie1')
        noter('téléphone %d px : %d écrans contrôlés, concours blanc partie 1 seule rendue' % (largeur, len(routes) + 5))
        ctx.close()
    nav.close()

print()
print('ÉTAPES : %d' % len(etapes))
print('ERREURS JS : %d' % len(erreurs))
for e in erreurs: print('  ', e)
print('DÉBORDEMENTS : %d' % len(debords))
for d in debords: print('  ', d)
print('Captures :', SORTIE)
sys.exit(1 if erreurs or debords else 0)
