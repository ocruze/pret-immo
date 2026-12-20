---
name: besoin
description: Point d'entrée d'un nouveau besoin. Discussion, choix des traces, plan validé.
disable-model-invocation: true
argument-hint: "[besoin en une phrase, ou #issue]"
---

Le besoin est le texte qui accompagne l'appel de cette skill. Sans texte, demande-le.

Si le besoin est un numéro d'issue, lis-la avec `gh issue view <n> --json title,body,comments`. Si l'utilisateur confirme que le plan de l'issue est validé, passe à l'étape 4. Sinon, commence à l'étape 1.

## 1. Comprendre

Cherche d'abord les faits toi-même : code, ADR, `docs/glossaire.md`, issues ouvertes, sources officielles pour les règles bancaires. Pose à l'utilisateur seulement les questions de **décision**.

Interroge l'utilisateur par tours :

- Un tour contient toutes les questions auxquelles on peut répondre maintenant. Une question qui dépend d'une autre réponse attend le tour suivant.
- Numérote chaque question et donne ta recommandation, pour que « oui » suffise comme réponse.
- Teste les réponses avec des cas chiffrés (« revenu 2 600 €, assurance 0,3 % sur le capital restant dû : qu'affiche-t-on ? »).
- Signale toute contradiction avec le code, un ADR ou le glossaire.
- Si un terme est flou ou désigne deux choses, propose un seul terme précis.
- Demande si une version plus petite suffit.

Un besoin déjà clair peut demander zéro question.

Si le besoin crée ou refait un écran, dessine la maquette de cet écran avant le plan :

- Pars de la section « Maquette » de l'issue et de `docs/design-system.md`, s'ils existent.
- Montre l'écran complet à 320, 768 et 1280 px, avec chaque état qui change l'affichage (résultat, erreur, aucun résultat).
- Utilise les vrais textes et des montants calculés par `src/lib/`.
- Quand l'utilisateur a validé la maquette, écris dans l'issue son lien et le nom des planches retenues. L'issue doit suffire sans la maquette : écris-y aussi les décisions.

**Fini quand** aucune décision ouverte ne peut changer le plan.

## 2. Choisir les traces

Choisis la taille la plus petite qui convient. Annonce ton choix en une ligne.

| Taille | Critère                                      | Trace                                                                                 |
| ------ | -------------------------------------------- | ------------------------------------------------------------------------------------- |
| Petit  | Une tranche, aucune règle métier nouvelle    | Aucune : le plan reste dans la conversation                                           |
| Moyen  | Règle métier nouvelle, ou plusieurs tranches | Une issue, dont le corps est le plan validé                                           |
| Grand  | Plusieurs parties livrables séparément       | Une issue par partie, traitée ensuite par un nouvel appel de `besoin` avec son numéro |

Ajoute, quelle que soit la taille :

- **Un ADR** si la décision est à la fois coûteuse à annuler, surprenante sans contexte, et issue d'un vrai compromis. Format : `docs/adr/NNNN-titre.md`, un titre et un paragraphe (contexte, décision, raison).
- **Une entrée de glossaire** si la discussion a fixé le sens d'un terme métier. Définis ce que le terme est, en une ou deux phrases, avec les mots à éviter. Suis le format de `docs/glossaire.md`.

## 3. Planifier

Petit : le plan tient en deux phrases. Moyen ou grand : écris le plan complet.

- **But** : ce que l'utilisateur de l'application pourra faire.
- **Comportements** : liste vérifiable, avec au moins un exemple chiffré par règle de calcul et la source du chiffre.
- **Tranches** : étapes verticales, chacune testable. Pour chaque tranche, l'interface publique à tester.
- **Hors périmètre**.
- **Traces** : issues, ADR et glossaire à écrire.

Si la taille est moyenne ou grande, ou si le plan touche une formule, lance un sous-agent `relecteur` sur l'axe « Plan » (voir « Sous-agents » dans `AGENTS.md`). Corrige le plan, puis montre à l'utilisateur les remarques que tu as écartées.

**Fini quand** l'utilisateur a validé le plan explicitement. Écris ensuite l'ADR et le glossaire. Montre le texte complet de chaque issue et attends l'accord de l'utilisateur avant de la créer.

Si la taille est grande, arrête-toi ici : donne la liste des issues et la première à traiter.

## 4. Passer la main

Quand la compréhension est commune et le plan validé, propose à l'utilisateur de lancer la skill `implementer`. Ne la lance pas toi-même et ne code pas. Arrête-toi ici.
