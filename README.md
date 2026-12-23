# REF — aide à l’arbitrage du bridge

Le site statique contient 18 fiches originales, classées par thème. Les fichiers SVG Patton sont les originaux inchangés. Les anciennes images PNG restent conservées dans le dépôt ; le site ne les charge plus.

## Mise à jour

1. Modifier `fiches.json` en préservant les identifiants des fiches (utilisés par les liens profonds).
2. Exécuter `python3 build_ref.py` pour reconstruire `index.html` et le cache `sw.js`.
3. Prévisualiser sous un serveur HTTP local. Le site fonctionne à la racine d’un sous-chemin comme `/REF/` ; aucun CDN ou service tiers n'est nécessaire pour lire et rechercher les fiches.

Le service worker rend disponibles hors ligne, après une première visite en ligne, la page, ses styles, son JavaScript et les deux SVG. Les liens vers les textes réglementaires restent des liens externes.

## Recette

`tests/ref-smoke.cjs` utilise Playwright (Chromium local), `pdfinfo` et `pdftotext`. Exemple :

```sh
NODE_PATH=/chemin/node_modules CHROMIUM=/chemin/chromium REF_TEST_OUTPUT=/tmp/ref-test-artifacts node tests/ref-smoke.cjs
```

Le test démarre un serveur HTTP local sous `/REF/` et vérifie le contenu exact des 18 fiches, les liens, l'intégrité SHA256 des deux SVG, la recherche sans accents et par numéro de loi, le clavier et le focus, les tailles 320/390/1280, la pagination A4 (18 pages et une fiche seule), la consultation hors ligne et l'absence de requêtes vers les anciens PNG.
