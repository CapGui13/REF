#!/usr/bin/env python3
"""Régénère la page REF et le service worker à partir des 18 fiches originales."""
from pathlib import Path
import hashlib
import html
import json
import re

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "fiches"
OUTPUT.mkdir(exist_ok=True)
SOURCES = {
    "annonces": ("Code international — lois 17 à 39", "https://comite-du-hurepoix.club.ffbridge.fr/en-savoir-plus/code-international-lois-17-a-39-183998", "Code 2017"),
    "jeu": ("Code international — lois 40 à 64", "https://comite-du-hurepoix.club.ffbridge.fr/en-savoir-plus/code-international-lois-40-a-64-183999", "Code 2017"),
    "ethique": ("Code international — lois 65 à 93", "https://comite-du-hurepoix.club.ffbridge.fr/en-savoir-plus/code-international-lois-65-a-93-184000", "Code 2017"),
    "ecrans": ("Règlement national des compétitions FFB — écrans", "https://comite-orleanais-bridge.club.ffbridge.fr/document-download/6aec5f129e752_RNCjuillet2026.pdf#page=52", "Édition juillet 2026"),
}
WBF = "https://www.worldbridge.org/regulations/2017-laws-of-duplicate-bridge/"
PATTON = ("00_Patton_Suisse_Feuille_de_route.svg", "Patton_Suisse_FDR_B.svg")
GROUPS = ("Annonces", "Jeu de la carte", "Écrans")
GROUP_IDS = dict(zip(GROUPS, ("annonces", "jeu-de-la-carte", "ecrans")))

def e(value):
    return html.escape(str(value), quote=True)

data = json.loads((ROOT / "fiches.json").read_text(encoding="utf-8"))
assert len(data) == 18 and len({d["id"] for d in data}) == 18
for d in data:
    assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", d["id"])
    assert d["group"] in GROUPS and d["source"] in SOURCES
    assert all(str(d[k]).strip() for k in ("title", "laws", "immediate", "nuances", "example"))
    assert 2 <= len(d["decision"]) <= 4 and all(b["label"].strip() and b["text"].strip() for b in d["decision"])
for f in PATTON:
    assert (ROOT / f).is_file()
ordered = [(i + 1, d) for i, d in enumerate(data)]
def law_label(d):
    return d["laws"] if d["laws"].startswith("RNC") else "Lois " + d["laws"]

def nav_item(n, d):
    return f'<li class="index-item" data-index-id="{e(d["id"])}"><a class="index-link" href="#{e(d["id"])}"><span class="index-number">{n:02}</span><span class="index-copy"><span class="index-title">{e(d["title"])}</span><span class="index-law">{e(law_label(d))}</span></span></a></li>'

def sheet(n, d):
    id_ = e(d["id"])
    label, url, edition = SOURCES[d["source"]]
    decisions = "".join(f'<li><h4>{e(b["label"])}</h4><p>{e(b["text"])}</p></li>' for b in d["decision"])
    return f"""
<article class="sheet" id="{id_}" data-title="{e(d["title"])}" data-laws="{e(d["laws"])}" data-group="{e(d["group"])}" aria-labelledby="{id_}-title">
  <header class="sheet-head">
    <div class="sheet-kicker"><span>Fiche {n:02}</span><span>{e(d["group"])}</span><span class="law-tag">{e(law_label(d))}</span></div>
    <div class="sheet-title-row"><h2 id="{id_}-title" tabindex="-1">{e(d["title"])}</h2><button class="button button-quiet print-sheet" data-print-sheet="{id_}" type="button">Imprimer cette fiche</button></div>
  </header>
  <div class="first-action"><h3>Premier réflexe</h3><p>{e(d["immediate"])}</p></div>
  <section class="decisions" aria-labelledby="{id_}-decision"><h3 id="{id_}-decision">Décision</h3><ol>{decisions}</ol></section>
  <details class="nuances"><summary>Points de vigilance et cas particuliers</summary><div class="details-body"><p>{e(d["nuances"])}</p></div></details>
  <section class="example" aria-labelledby="{id_}-example"><h3 id="{id_}-example">Exemple</h3><p>{e(d["example"])}</p></section>
  <footer class="sheet-source"><span>Références : </span><a href="{e(url)}">{e(label)}</a><span> · {e(edition)} · </span><a href="{e(WBF)}">Code WBF</a><span class="source-date"> · Revue documentaire : 23 décembre 2026</span></footer>
</article>"""

groups = "".join(f'<section class="index-group" data-index-group="{e(g)}" aria-labelledby="index-{GROUP_IDS[g]}"><h3 id="index-{GROUP_IDS[g]}">{e(g)}</h3><ul>{"".join(nav_item(n,d) for n,d in ordered if d["group"]==g)}</ul></section>' for g in GROUPS)
filters = "".join(f'<button class="filter" type="button" aria-pressed="false" data-group-filter="{e(g)}">{e(g)}</button>' for g in GROUPS)
sheets = "".join(sheet(n,d) for n,d in ordered)
index = f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#263b4a">
  <meta name="description" content="Fiches pratiques originales et références pour l’arbitrage du bridge.">
  <title>REF — Aide à l’arbitrage du bridge</title>
  <link rel="stylesheet" href="ref.css">
  <script src="ref.js" defer></script>
</head>
<body>
<a class="skip-link" href="#recherche">Aller à la recherche</a>
<header class="site-header">
  <div class="header-inner"><a class="brand" href="./" aria-label="REF, accueil">REF</a><span class="brand-separator"></span><span class="header-label">Aide à l’arbitrage du bridge</span><nav aria-label="Navigation principale"><a href="#fiches">Les fiches</a><a href="#patton">Patton suisse</a></nav></div>
</header>
<main id="contenu">
  <section class="intro" aria-labelledby="page-title">
    <p class="eyebrow">Mémento d’arbitrage</p><h1 id="page-title">Les bons réflexes à la table.</h1>
    <p class="intro-text">18 fiches pratiques pour identifier l’incident, décider avec méthode et retrouver la règle applicable.</p>
    <div class="intro-meta"><span>18 fiches originales</span><span>3 thèmes</span><span>Code 2017 · RNC 2026</span></div>
  </section>
  <section id="recherche" class="finder" aria-labelledby="search-title">
    <div class="finder-heading"><div><p class="eyebrow">Trouver une règle</p><h2 id="search-title">Recherche rapide</h2></div><button id="print-all" class="button button-outline" type="button">Imprimer toutes les fiches</button></div>
    <form class="search-form" role="search" onsubmit="return false"><label for="search">Rechercher par thème, titre ou numéro de loi</label><div class="search-row"><input id="search" type="search" autocomplete="off" placeholder="Ex. renonce, écran, 27"><button id="clear-search" class="button button-quiet" type="button">Effacer</button></div></form>
    <div class="filters" role="group" aria-label="Filtrer par thème"><button class="filter" data-group-filter="" type="button" aria-pressed="true">Tous</button>{filters}</div>
    <p class="result-count" id="result-count" role="status" aria-live="polite">18 fiches disponibles</p>
    <div id="no-results" class="no-results" hidden><strong>Aucune fiche ne correspond à cette recherche.</strong><p>Essayez un autre mot ou numéro de loi.</p><button id="reset-results" class="button button-outline" type="button">Afficher toutes les fiches</button></div>
  </section>
  <section id="index" class="index-panel" aria-label="Sommaire des fiches">{groups}</section>
  <section id="fiches" class="sheets" aria-label="Fiches pratiques">{sheets}</section>
  <section id="patton" class="patton" aria-labelledby="patton-title"><p class="eyebrow">Documents de tournoi</p><h2 id="patton-title">Patton suisse</h2><p>Les deux feuilles de route d’origine restent accessibles dans leur format SVG.</p><ul><li><a href="{PATTON[0]}">Feuille de route Patton suisse</a></li><li><a href="{PATTON[1]}">Patton suisse — FDR B</a></li></ul></section>
  <footer class="site-footer"><p>REF · aide-mémoire pratique. Les textes réglementaires et les conditions propres à l’épreuve restent applicables.</p><a href="#contenu">Retour en haut</a></footer>
</main>
</body>
</html>
"""
(OUTPUT / "index.html").write_text(index, encoding="utf-8")
# Keep identical copies scoped to the alternative page for offline SVG navigation.
for name in ("ref.css", "ref.js", *PATTON):
    (OUTPUT / name).write_bytes((ROOT / name).read_bytes())
assets = ["index.html", "ref.css", "ref.js", *PATTON]
fingerprint = hashlib.sha256(b"".join((OUTPUT / n).read_bytes() for n in assets)).hexdigest()[:16]
cached = json.dumps(["./", *assets], ensure_ascii=False)
sw = f"""// Cache REF autonome; aucun ancien scan ni ressource tierce.
const OWN_SCOPE = new URL(self.registration.scope).pathname === '/REF/fiches/';
const PREFIX = 'ref-fiches-/REF/fiches/-';
const CACHE = PREFIX + '{fingerprint}';
const ASSETS = {cached}.map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {{
  if (!OWN_SCOPE) {{ event.waitUntil(Promise.reject(new Error('Invalid REF fiches scope'))); return; }}
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', event => {{
  if (!OWN_SCOPE) return;
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', event => {{
  if (!OWN_SCOPE || event.request.method !== 'GET' || !ASSETS.includes(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {{
    const cache = await caches.open(CACHE);
    return await cache.match(event.request) || Response.error();
  }}));
}});
"""
(OUTPUT / "sw.js").write_text(sw, encoding="utf-8")
print(f"REF: {len(data)} fiches, {len(GROUPS)} thèmes, cache {fingerprint}.")
