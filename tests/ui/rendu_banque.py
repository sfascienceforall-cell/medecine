"""Rend CHAQUE question de la vraie banque (data/banque.js) dans l'interface, à 360 et 1280 px :
énoncé, figure, cas, propositions et correction (réponse fausse). Signale les erreurs JS, les débordements horizontaux
et les figures SVG mal formées.

Usage : python3 tests/ui/rendu_banque.py [URL] [SORTIE_JSON]
  URL par défaut http://127.0.0.1:8765/ (sers le dépôt avec `python3 -m http.server 8765`)."""
import json, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
SORTIE = sys.argv[2] if len(sys.argv) > 2 else None

JS = """(ids) => {
  const B = window.SFA_BANQUE, ui = SFA.ui, out = [];
  const parId = {}; B.questions.forEach(q => parId[q.id] = q);
  let zone = document.getElementById('zone-test');
  if (!zone) { zone = document.createElement('div'); zone.id = 'zone-test'; zone.className = 'contenu';
    zone.style.cssText = 'position:absolute;left:0;top:0;width:100%;background:#fff;z-index:9999'; document.body.appendChild(zone); }
  for (const id of ids) {
    const q = parId[id]; const pb = [];
    try {
      const faux = (q.bonne + 1) % 4;
      zone.innerHTML = '<div class="carte">' + ui.casHtml(q) + ui.enonceHtml(q) + ui.propositionsHtml(q, faux) + '</div>';
      const c = ui.correctionHtml(q, {r: faux, c: 0, t: 30});
      zone.innerHTML += '<div class="carte">' + (c.main || '') + '</div><div class="carte">' + (c.aside || '') + '</div>';
      const W = zone.clientWidth;
      zone.querySelectorAll('*').forEach(el => {
        if (el.closest('.visuel-cache')) return;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > W + 2 || r.left < -2)) pb.push('déborde ' + el.tagName + '.' + String(el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 30) + ' ' + Math.round(r.right) + '>' + W);
      });
      if (q.figure) {
        const svg = zone.querySelector('svg');
        if (!svg) pb.push('figure absente du rendu');
        else { const b = svg.getBoundingClientRect(); if (b.height < 40) pb.push('figure trop petite ' + Math.round(b.height) + ' px'); }
      }
      if (/undefined|NaN|\\[object/.test(zone.innerText)) pb.push('texte suspect (undefined/NaN)');
    } catch (e) { pb.push('erreur ' + e.message); }
    if (pb.length) out.push({id, pb: pb.slice(0, 3)});
  }
  zone.innerHTML = '';
  return out;
}"""

res = {}
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for largeur in (360, 1280):
        ctx = nav.new_context(viewport={'width': largeur, 'height': 900}, locale='fr-BE')
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '#/parametres')
        pg.wait_for_function('window.SFA && SFA.ui && window.SFA_BANQUE')
        ids = pg.evaluate('SFA_BANQUE.questions.map(q => q.id)')
        pbs = []
        for i in range(0, len(ids), 200):
            pbs += pg.evaluate(JS, ids[i:i + 200])
        res[largeur] = {'questions': len(ids), 'problemes': pbs, 'erreurs_js': errs}
        print(largeur, 'px :', len(ids), 'questions,', len(pbs), 'avec problème,', len(errs), 'erreur(s) JS')
        for x in pbs[:25]:
            print('  ', x['id'], ' | '.join(x['pb']))
        ctx.close()
    nav.close()
if SORTIE:
    json.dump(res, open(SORTIE, 'w'), ensure_ascii=False, indent=1)
sys.exit(1 if any(r['problemes'] or r['erreurs_js'] for r in res.values()) else 0)
