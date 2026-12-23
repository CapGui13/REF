# REF — aide à l’arbitrage du bridge

- `/REF/` : page historique restaurée à l’identique.
- `/REF/fiches/` : version alternative, les 18 fiches originales, classées par thème, accessibles et imprimables.

Les anciens fichiers PNG et les SVG Patton restent inchangés à la racine. Leur affichage dépend des droits détenus ; l'autorisation de réexposer les fiches historiques doit être confirmée avant publication. Les deux SVG Patton sont aussi copiés à l’identique dans le sous-dossier pour la consultation hors ligne.

## Mise à jour des fiches originales

1. Modifier `fiches.json` en préservant les identifiants des fiches (liens profonds).
2. Exécuter `python3 build_ref.py` pour reconstruire uniquement `fiches/index.html`, ses copies d’assets et `fiches/sw.js`. Ne pas réécrire `index.html`.
3. Prévisualiser sous un serveur HTTP local à `/REF/` et `/REF/fiches/`.

Le service worker de `/REF/fiches/` rend disponibles après première visite en ligne la page alternative, ses styles, son JavaScript et les deux SVG. La page historique retrouve son fonctionnement antérieur ; le service worker auparavant enregistré à la racine se retire à la première mise à jour en ligne, sans toucher le cache de la version alternative.

## Recette

`tests/ref-smoke.cjs` utilise Playwright (Chromium local), `pdfinfo` et `pdftotext`. Exemple :

```sh
NODE_PATH=/chemin/node_modules CHROMIUM=/chemin/chromium REF_TEST_OUTPUT=/tmp/ref-test-artifacts node tests/ref-smoke.cjs
```

Le test vérifie les deux URLs, la transition de l'ancien service worker racine, la conservation de caches non concernés, les 18 fiches exactes de l'alternative, la recherche/ancres, les SVG, les tailles 320/390/1280, la pagination A4 et sa consultation hors ligne, sans requête réelle externe ni ancien PNG.
