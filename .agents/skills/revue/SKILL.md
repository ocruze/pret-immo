---
name: revue
description: Revue des changements du dépôt sur quatre axes (exactitude, conformité, simplicité, interface). À utiliser après une implémentation ou quand l'utilisateur demande une revue.
argument-hint: "[point de départ ou #issue]"
---

## 1. Fixer le périmètre

1. Lance `git add -N .` pour que le diff montre aussi les fichiers neufs. Leur contenu n'est pas indexé.
2. Relis `git diff $(git merge-base origin/main HEAD)` : les commits de la branche et les changements non commités. Si l'utilisateur donne un autre point de départ, utilise-le pour tous les axes, `code-review` compris.

La spécification est le plan de la conversation ou l'issue liée. Sans spécification, saute l'axe « Conformité » et dis-le.

Si le diff est vide, arrête-toi et dis-le.

## 2. Relire

Lance les axes en parallèle, avec des sous-agents (voir « Sous-agents » dans `AGENTS.md`). Chaque axe a son propre contexte, pour qu'un axe ne masque pas un autre.

- **Exactitude** : dans Claude Code, appelle la skill intégrée `code-review`. Dans un autre outil, lance l'agent `relecteur` sur l'axe « Exactitude ».
- **Conformité** : agent `relecteur`, avec le texte complet de la spécification.
- **Simplicité** : agent `relecteur`.
- **Interface** : agent `relecteur`, seulement si le diff change ce que l'utilisateur voit ou manipule.

Donne à chaque `relecteur` le nom de son axe et la commande de diff. Les critères sont dans [axes.md](axes.md).

Si le diff fait moins de 50 lignes et ne touche aucun calcul, applique toi-même les axes, sans sous-agent.

Pour l'axe « Interface », contrôle aussi la page toi-même dans le navigateur : clavier, largeur de 320 px, zoom à 200 %. Sans navigateur, classe ces points dans « non vérifié ».

## 3. Trier

Vérifie chaque remarque dans le code avant de la rapporter. Retire les remarques fausses et les doublons. Présente le reste avec une numérotation unique :

- **Bloquant** : résultat faux, exigence absente, faille, perte de données, fonction inutilisable au clavier ou au lecteur d'écran.
- **À corriger** : calcul risqué sans test, code inutile, duplication, règle d'`AGENTS.md` non suivie.
- **Optionnel** : gain mineur.

Termine par `Verdict : prêt` ou `Verdict : corriger 1 et 3`, puis par ce que la revue n'a pas vérifié.

Si l'utilisateur a seulement demandé une revue, ne modifie pas le code.
