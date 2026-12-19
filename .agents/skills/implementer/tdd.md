# Boucle TDD

Travaille par **tranches verticales** : un test, le code minimal, puis le test suivant.

1. **Rouge.** Écris un seul test sur l'interface publique. Lance-le. Il doit échouer pour la raison attendue, pas à cause d'une erreur d'import ou de syntaxe.
2. **Vert.** Écris le code minimal qui fait passer le test. Lance toute la suite.
3. Recommence avec le comportement suivant. Garde le remaniement pour la revue.

Pour un bug, le premier test reproduit le bug. Avant de corriger, cherche tous les appelants de la fonction : corrige la cause une fois, au bon endroit.

## Un bon test

- Il décrit un comportement visible, pas une structure interne. Il survit à un remaniement.
- **Sa valeur attendue vient d'une source indépendante** : exemple chiffré du plan, simulateur officiel, calcul à la main. Un test qui recopie la formule du code ne prouve rien.
- À défaut de valeur connue, il vérifie une propriété : somme des amortissements égale au capital, budget jamais dépassé, résultat croissant avec le budget.
- Il couvre les limites utiles : taux à 0 %, durée minimale et maximale, assurance plus élevée que le budget.
- Il utilise le vrai code. Une fonction pure n'a pas besoin de mock.

## Ce qui se teste ici

Vitest couvre `src/lib/`. Le dépôt n'a pas de tests de composants. Si un composant contient une logique à tester, extrais-la dans `src/lib/`.

Playwright couvre le site construit, dans `e2e/` : parcours, accessibilité et affichage. Lance `npm run test:e2e` pour un changement visible de l'interface.

## Code minimal

Prends la première option qui suffit :

1. Ne rien écrire.
2. Réutiliser le code du dépôt.
3. Utiliser la plateforme ou une dépendance installée.
4. Écrire le minimum de code nouveau.
