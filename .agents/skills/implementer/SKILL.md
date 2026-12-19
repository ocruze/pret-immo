---
name: implementer
description: Implémente un plan validé en TDD, le relit, puis prépare la PR. Lancée seulement par l'utilisateur.
disable-model-invocation: true
argument-hint: "[rien pour le plan de la conversation, ou #issue]"
---

Le plan est celui de la conversation, ou celui de l'issue donnée (`gh issue view <n> --json title,body,comments`). Sans plan clair, propose la skill `besoin` et arrête-toi.

## 1. Implémenter

Crée une branche depuis `origin/main`, sauf si tu es déjà sur celle du besoin. Si l'arbre Git contient des changements sans rapport, demande d'abord à l'utilisateur quoi en faire.

Les règles de la boucle rouge → vert sont dans [tdd.md](tdd.md).

- Une seule tranche : code toi-même en suivant ces règles.
- Plusieurs tranches : lance un sous-agent `developpeur` par tranche, l'un après l'autre (voir « Sous-agents » dans `AGENTS.md`). Donne à chacun le plan complet, sa tranche et les interfaces à tester. Vérifie le diff et les tests avant la tranche suivante.

Si un fait contredit le plan, arrête et reviens vers l'utilisateur.

Si la tranche change ce que l'utilisateur voit ou manipule, teste-la avec Playwright sur le serveur de dev. Saisis un exemple chiffré du plan et compare le résultat affiché. Un calcul pur reste testé avec Vitest. Si tu n'as pas Playwright, utilise un autre navigateur ou demande à l'utilisateur de regarder.

**Fini quand** chaque comportement du plan a un test qui passe ou une vérification dans le navigateur.

## 2. Relire

Suis la skill `revue` avec le plan ou l'issue comme spécification. Corrige les points « Bloquant » et « À corriger », en TDD pour un bug.

**Fini quand** aucun de ces points ne reste et que les vérifications d'`AGENTS.md` passent.

## 3. Conclure

Résume : ce qui change, ce qui reste ouvert, ce que tu n'as pas vérifié. Fais le commit local. Montre le titre et la description de la PR, puis attends l'accord de l'utilisateur avant de pousser et de la créer.

Si le changement crée un écran ou refait un formulaire, propose un audit complet avec la skill `rgaa`, si elle est installée.
