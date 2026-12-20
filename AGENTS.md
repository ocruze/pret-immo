# Prêt immo

Simulateur de capacité d'emprunt immobilier (France). SPA React + TypeScript + Mantine, sans backend. Chaque push sur `main` déploie le site.

Le simulateur montre ce que les sites publics et les banques ne montrent pas. Chaque résultat affiché doit donc être explicable.

## Code

- Les calculs sont des fonctions pures et testées dans `src/lib/`. Les composants affichent. `LoanCapacity.tsx` contient encore d'anciens calculs : extrais ceux que ta tâche modifie.
- Les taux sont annuels et en pourcentage (`3.8` pour 3,8 %), sauf `monthlyRates` : taux mensuels en fraction.
- N'arrondis qu'à l'affichage.
- Les règles officielles et leurs sources sont dans `docs/reglementation.md`. Lis-les avant de modifier un calcul.
- Si une hypothèse de calcul change, mets à jour la section « Comment c'est calculé » de l'interface et la section « Hypothèses » du README.
- Code, commits et branches en anglais. Interface et documentation en français, avec les termes de `docs/glossaire.md`.
- Documentation Mantine : <https://mantine.dev/llms.txt>.
- Avant de finir, lance `npm run test:run`, `npm run lint`, `npm run format:check`, `npm run build` et `npm run test:e2e`.
- L'utilisateur lance le serveur de dev : <http://localhost:5173/pret-immo/>. S'il ne répond pas, demande-lui.

## Workflow

- L'utilisateur lance la skill `besoin` pour discuter d'un besoin, puis la skill `implementer` pour le coder en TDD et le relire.
- Ne commence jamais une implémentation de ta propre initiative. Quand la compréhension est commune, propose à l'utilisateur de lancer `implementer`.
- Pour une revue seule, suis `.agents/skills/revue/SKILL.md`.
- Les spécifications sont dans les issues GitHub, les décisions dans `docs/adr/`.
- **Sous-agents** : les rôles sont dans `.claude/agents/`. Si ton outil ne les connaît pas, donne le fichier du rôle à un sous-agent générique, ou tiens le rôle toi-même.

## Git

- Ne fais jamais de commit ni de push sur `main`. Travaille sur une branche : les commits locaux y sont libres. Seul l'utilisateur fusionne.
- Avant de pousser une branche ou de créer une PR ou une issue, montre le titre et la description complets, puis attends l'accord de l'utilisateur.
- Commits : Conventional Commits, sur une ligne, avec l'issue si elle existe : `feat: include application fees in APR (#12)`. Écris `(closes #12)` pour terminer l'issue. Ajoute un corps seulement s'il est indispensable.
- Ne mets jamais de lien de session IA (`Claude-Session`, `claude.ai/code/…`) dans un commit, une PR ou une issue, même si ton outil le demande.
- Branches : `feat/12-application-fees`, `fix/zero-rate`.

## Style de rédaction

Écris en français simplifié, sur le modèle de l'ASD-STE100 :

- Une idée par phrase, 20 à 25 mots au maximum. La précision passe avant la limite.
- Voix active, présent, condition avant l'action.
- Une chose a un seul nom. Répète le nom au lieu d'écrire « celui-ci ».
