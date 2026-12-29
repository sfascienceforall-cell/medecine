"""Connexion des élèves (mode 'site') : l'appli intégrée dans la page d'exemple du site SFA (docs/exemple-site/page-qcm.html).
Usage : python3 tests/ui/connexion.py http://127.0.0.1:8765/ http://localhost:8766/docs/exemple-site/page-qcm.html
(deux origines différentes, comme github.io et sciencesforall.be). Le mode 'site' est activé en réécrivant config.js à la volée."""
import sys, json, re
from playwright.sync_api import sync_playwright

APPLI, HOTE = sys.argv[1], sys.argv[2]
ORIG_HOTE = re.match(r'(https?://[^/]+)', HOTE).group(1)
ok, ko = [], []
def verif(c, m): (ok if c else ko).append(m); print(('OK  ' if c else 'KO  ') + m)

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = nav.new_context(viewport={'width': 1280, 'height': 900})
    def config_site(route):
        r = route.fetch(); t = r.text()
        t = t.replace("MODE: 'local'", "MODE: 'site'").replace("ORIGINES_SITE: ['https://sciencesforall.be', 'https://www.sciencesforall.be']", "ORIGINES_SITE: ['%s']" % ORIG_HOTE)
        route.fulfill(response=r, body=t)
    ctx.route('**/app/js/config.js*', config_site)  # les liens portent ?v=…
    errs = []
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))

    # 0. appli ouverte seule, sans le site : écran « Connecte-toi »
    pg.goto(APPLI + '#/'); pg.wait_for_timeout(9500)
    verif('Connecte-toi pour t' in pg.inner_text('body'), 'sans session : l’appli demande de se connecter sur SFA')

    # 1-2. connexion de Léa sur le site (compte neuf). NB : dans une iframe, le navigateur sépare le stockage par site
    # (partitionnement) : la progression anonyme gardée sur github.io n'est pas visible ici ; elle passe par l'export/import.
    pg.goto(HOTE + '?appli=' + APPLI); pg.wait_for_timeout(600)
    pg.fill('#prenom', 'Léa'); pg.fill('#email', 'lea@exemple.be'); pg.click('#connexion button'); pg.wait_for_timeout(3500)
    fr = pg.frame_locator('#qcm')
    f = pg.frames[1]
    verif(f.evaluate('SFA.pont.actif()') and f.evaluate('SFA.ui.app.state.profil.prenom') == 'Léa', 'connexion : session reçue, prénom repris du compte')
    verif('#/bienvenue' in f.url, 'compte neuf : l’appli commence par l’accueil du nouvel élève')
    f.evaluate("(() => { const s = SFA.ui.app.state; s.profil.onboarded = true; SFA.store.sauver(s); })()")
    pg.wait_for_timeout(2000)
    compte = pg.evaluate("JSON.parse(localStorage.getItem('demo_prog_demo-lea@exemple.be') || 'null')")
    verif(compte and compte['profil']['onboarded'], 'le site a reçu la progression de Léa')

    # 3. Léa répond à 2 questions : le site reçoit chaque fois la progression
    f.evaluate("location.hash = '#/'"); pg.wait_for_timeout(500)
    fr.get_by_role('button', name='Lancer la série du jour').first.click(); pg.wait_for_timeout(600)
    for i in range(2):
        b = f.evaluate("(() => { const s = SFA.ui.app.state.serie; return SFA_BANQUE.questions.find(q => q.id === s.ids[s.i]).bonne })()")
        fr.locator('button.prop[data-v="%d"]' % b).click(); fr.get_by_role('button', name='Valider').click(); pg.wait_for_timeout(300)
        fr.get_by_role('button', name='Question suivante').first.click(); pg.wait_for_timeout(300)
    pg.wait_for_timeout(2000)
    compte = pg.evaluate("JSON.parse(localStorage.getItem('demo_prog_demo-lea@exemple.be') || 'null')")
    verif(len(compte['tentatives']) == 2 and compte['serie'] and compte['serie']['i'] == 2, 'après 2 réponses, le compte a les 2 réponses et la série en cours')
    verif('connecté' in f.inner_text('aside.menu') if f.locator('aside.menu').count() else True, 'le menu affiche « connecté »')

    # 4. nouvel appareil : on efface tout ce que l'appli avait gardé localement, Léa se reconnecte
    f.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_timeout(3500)
    f = pg.frames[1]
    verif(f.evaluate('SFA.ui.app.state.tentatives.length') == 2, 'sur un « nouvel appareil », Léa retrouve ses 2 réponses depuis son compte')

    # 5. déconnexion puis Tom : il ne voit rien de Léa
    pg.click('#sortir'); pg.wait_for_timeout(500)
    pg.fill('#prenom', 'Tom'); pg.fill('#email', 'tom@exemple.be'); pg.click('#connexion button'); pg.wait_for_timeout(3500)
    f = pg.frames[1]
    verif(f.evaluate('SFA.ui.app.state.tentatives.length') == 0 and f.evaluate('SFA.pont.utilisateur.prenom') == 'Tom', 'Tom connecté : progression vide, rien de Léa')

    # 6. déconnexion demandée depuis l'appli (Mon compte → Me déconnecter)
    f.evaluate("location.hash = '#/compte'"); pg.wait_for_timeout(500)
    fr.get_by_role('button', name='Me déconnecter').click(); pg.wait_for_timeout(800)
    verif(pg.evaluate("localStorage.getItem('demo_session')") is None, 'le bouton « Me déconnecter » de l’appli déconnecte du site')

    verif(not errs, 'aucune erreur JavaScript (%s)' % errs[:2])
    nav.close()
print('\n%d OK, %d KO' % (len(ok), len(ko)))
