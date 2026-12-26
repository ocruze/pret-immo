# Prêt immo — simulateur de capacité d’emprunt (France)

SPA React (Vite + TypeScript + Mantine) pour estimer une capacité d’emprunt immobilier.

Le projet est **à but éducatif** : les résultats dépendent d’hypothèses simplifiées et ne remplacent pas une étude bancaire.

## Fonctionnalités

- Capacité d’emprunt à partir d’un **revenu** et des crédits en cours, ou d’un **budget mensuel** (mensualité de crédit + assurance)
- Taux d’endettement d’un **montant précis** (objectif « Un montant précis », adresse `?objectif=montant`) : taux, verdict sous ou au-dessus de la limite de 35 %, marge ou dépassement, jauge, capacité d’emprunt et revenu nécessaire pour revenir à 35 %
- Assurance emprunteur :
    - soit **prime mensuelle fixe** (€/mois)
    - soit **taux annuel** (%/an) appliqué au capital (capital initial ou capital restant dû)
- Frais de dossier et de courtage, et garantie (caution ou hypothèque) : impact sur une estimation de TAEG, qui nomme les éléments non saisis
- Financement d’un **achat** (objectif « Financer un achat », adresse `?objectif=achat`) : carte de la mensualité de crédit et des intérêts selon l’apport et la durée, avec un apport et une durée libres, et résumé du réglage choisi (mensualité, « Votre épargne », puis « Votre prêt »)
- Panneau de résultat, qui reste à l’écran en cas d’erreur : capacité ou taux d’endettement, origine du résultat (« D’où vient ce montant », « D’où vient ce taux ») et « Votre prêt »
- Bloc « Votre prêt », à la fin du résultat des trois objectifs : capital emprunté, taux d’endettement, coût total et TAEG, sans répéter une ligne écrite plus haut. En partant du budget, le taux d’endettement n’est pas calculé, car il dépend du revenu
- Écran « Votre prêt en détail » : bouton « Voir ce prêt en détail » (adresse `?ecran=detail`) sous un résultat de « Ma capacité maximale » ou d’« Un montant précis », et sous le réglage choisi de « Financer un achat ». L’écran rappelle le prêt. Il montre, de haut en bas, les coûts du prêt, la simulation, le graphique, le tableau d’amortissement et « Comment c’est calculé ». L’adresse ajoute `objectif=montant` depuis « Un montant précis » et `objectif=achat` depuis « Financer un achat ». L’écran ne remplace aucune saisie. Sans emprunt, les boutons sont absents
- Coûts du prêt, en haut du détail : ce que vous remboursez (capital, intérêts et assurance) avec une barre, ce que le prêt coûte (intérêts, assurance, frais et coût total), TAEG et taux effectif hors assurance. Avec une simulation, deux barres à la même échelle et des colonnes « Sans » et « Avec » comparent le prêt, indemnités comprises
- Graphique « Votre prêt, année par année », dans le détail : capital remboursé, intérêts et assurance de chaque année. Le survol ou le toucher d’une année donne ses montants et le capital restant dû
- Comparaison d’un prêt : sous un résultat de « Ma capacité maximale » ou d’« Un montant précis », le bouton « Comparer avec un autre apport ou une autre durée » ouvre « Financer un achat ». Il remplace le prix du bien et le taux de la durée du prêt, ou remplit « Autre durée », et choisit la case de ce prêt. Le bouton est absent si aucun prix ne donne ce prêt, si l’apport disponible ou les frais d’achat sont en erreur, ou si la capacité part de « mon budget »
- Tableau d’amortissement, dans le détail, par année ou mois par mois : capital remboursé, intérêts, assurance, total remboursé et capital restant dû
- Remboursements anticipés : dans le détail, l’interrupteur « Simuler des remboursements anticipés » active la simulation. Le bouton du même nom, sous un résultat ou sous le réglage choisi d’un achat, ouvre le détail avec la simulation activée (adresse `?ecran=remboursements`). La saisie a trois blocs : « Début du prêt », la hausse de la mensualité et les versements en une fois. Quand la simulation est désactivée, la saisie est gardée. La simulation compte une hausse de la mensualité et des versements en une fois, avec « Finir plus tôt » ou « Payer moins chaque mois » et les indemnités. Elle donne la nouvelle fin du prêt et l’économie, dans « Ce que vous gagnez ». Les coûts, le graphique et le tableau montrent alors le prêt simulé. Sans hausse ni versement compté, ou avec une saisie fausse, ils montrent le prêt d’origine
- Section « Comment c’est calculé » : dix-sept points qui expliquent chaque règle et chaque arrondi
- Saisies gardées : après un rechargement, la page montre les mêmes saisies et le même résultat. Les saisies restent dans l’onglet du navigateur (`sessionStorage`). L’adresse ne les contient pas. Un nouvel onglet commence avec les valeurs de départ. L’affichage n’est pas gardé, par exemple les sections ouvertes. Si le navigateur refuse le stockage, le simulateur marche sans garder les saisies
- Bouton « Réinitialiser », à la fin des trois formulaires : il remet toutes les saisies à leur valeur de départ, simulation comprise. Le début du prêt revient au mois du clic. Le bouton « Revenir en arrière » remet les saisies d’avant le clic. Il reste jusqu’à la saisie suivante. Si toutes les saisies ont leur valeur de départ, un clic ne fait rien

## Hypothèses

Ces hypothèses sont aussi dans la section « Comment c’est calculé » du site. Les règles officielles et leurs sources sont dans [docs/reglementation.md](docs/reglementation.md).

- Sans remboursement anticipé, la mensualité de crédit est constante
- Conversion du taux annuel nominal en taux mensuel par division par 12
- Revenu : net avant impôt, sans les revenus exceptionnels. La banque ne retient qu’une partie des loyers
- Crédits en cours : toutes les mensualités, assurance comprise. Un prêt relais ne compte pas s’il finance au plus 80 % de la valeur nette du bien vendu
- Limite d’endettement : 35 % du revenu net avant impôt, crédits en cours et assurance compris (si saisie par revenu)
- Taux d’endettement d’un capital : (mensualité de crédit + assurance du mois le plus élevé + crédits en cours) ÷ revenu. Le taux dépasse la limite si le total dépasse 35 % du revenu de plus d’un demi-centime
- Le revenu nécessaire est le total des crédits par mois ÷ 0,35. Il est affiché à l’euro supérieur, après avoir enlevé le résidu de calcul flottant
- Le taux d’endettement est affiché au dixième le plus proche, sans contredire le verdict : au-dessus de la limite il vaut au moins 35,1 %, sous la limite au plus 35,0 %
- Le simulateur n’applique pas la dérogation du HCSF : il la signale seulement. Une banque peut l’accorder pour une part réduite de ses prêts
- Le budget mensuel est un plafond : il couvre la mensualité de crédit et l’assurance
- Le mois le plus élevé sert de limite, alors que le HCSF retient l’année la plus élevée
- Garantie : une caution passe par un organisme, une hypothèque porte sur le bien et a des frais d’inscription. L’hypothèque légale spéciale du prêteur de deniers remplace le privilège de prêteur de deniers (PPD) depuis le 1er janvier 2022
- TAEG estimé via un calcul d’IRR sur des flux mensuels, avec les frais de dossier, de courtage et de garantie payés au départ. Les frais de notaire de l’achat sont exclus. Les frais de compte bancaire et d’évaluation du bien ne sont pas comptés
- Toute l’assurance saisie compte dans le TAEG, même la part que la banque n’exige pas
- La capacité d’emprunt et la somme qui reste pour votre projet sont affichées à l’euro inférieur, pour ne jamais dépasser le budget mensuel
- Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est possible
- Les montants du tableau d’amortissement sont arrondis au centime : leur somme peut différer de quelques centimes du total affiché
- Achat : le coût de l’achat est le prix du bien plus les frais d’achat. Le capital emprunté est le coût de l’achat, plus la garantie payée avec le prêt, moins l’apport utilisé. Si l’apport utilisé atteint le coût de l’achat, il n’y a pas d’emprunt
- Comparaison d’un prêt : le prix du bien est le capital emprunté, moins la garantie payée avec le prêt, plus l’apport disponible, moins les frais d’achat. Pour la capacité, le capital est arrondi à l’euro inférieur : la mensualité de « Financer un achat » peut différer d’un centime
- Achat : l’épargne conservée est l’apport disponible, moins l’apport utilisé, les frais de dossier et de courtage et la garantie payée comptant. Sans emprunt, ces frais ne sont pas déduits
- Achat : les 5 teintes de la carte sont relatives aux intérêts les plus élevés des cases calculées. Une case au-dessus de la limite de 35 % est hachurée, sans teinte, avec un coin foncé
- Achat : la carte part des taux moyens de novembre 2026 de l’Observatoire Crédit Logement/CSA (3,44 % sur 15 ans, 3,69 % sur 20 ans, 3,72 % sur 25 ans), sans assurance ni garantie. La mise à jour est manuelle. Après plus de 6 mois, l’écran demande de les vérifier
- Remboursement anticipé : la hausse de la mensualité s’ajoute à la mensualité de crédit à partir du numéro saisi. La hausse dépend du contrat
- Remboursement anticipé : un versement en une fois réduit le capital restant dû juste après la mensualité du numéro saisi. « Finir plus tôt » garde la mensualité de crédit
- Remboursement anticipé : « Payer moins chaque mois » baisse la mensualité de crédit dans la même proportion que le capital restant dû. La date de fin prévue juste avant ce versement ne change pas
- Remboursement anticipé : le contrat peut refuser un versement de 10 % ou moins du capital emprunté, sauf si ce versement solde le prêt
- Remboursement anticipé : l’assurance s’arrête à la nouvelle fin du prêt. Un taux d’assurance sur le capital restant dû suit le nouveau capital
- Remboursement anticipé : sur le graphique, une année en pointillés a la hauteur de 12 mensualités de crédit d’origine, sans l’assurance
- Indemnités de remboursement anticipé : elles sont dues seulement si le contrat les prévoit. Le maximum légal est de six mois d’intérêts sur le capital remboursé, sans dépasser 3 % du capital restant dû avant le versement. Le simulateur propose ce maximum, modifiable
- Le simulateur ne compte pas d’indemnités pour une hausse de la mensualité. La loi supprime les indemnités dans certains cas : vente après un changement de lieu de travail, décès, fin forcée de l’activité professionnelle. Dans ces cas, saisissez 0 €
- L’économie finale est égale aux intérêts en moins, plus l’assurance en moins, moins les indemnités
- Le montant qui suffit pour solder le prêt est affiché à l’euro supérieur. Les indemnités maximales sont arrondies à l’affichage seulement

## Développement

Le projet demande Node 26 (voir `.nvmrc`).

```bash
npm install
npm run dev
```

## Qualité

```bash
npm run lint
npm run format:check
npm run build
```

Avant chaque commit, un hook (husky et lint-staged) formate les fichiers indexés avec Prettier et contrôle le code avec oxlint. Une erreur oxlint bloque le commit. Pour corriger le format de tout le dépôt, lance `npm run format`.

## Tests

Les tests unitaires (Vitest) couvrent le moteur de calcul (Node, sans React) :

```bash
npm run test
npm run test:run
```

Les tests de bout en bout (Playwright, Chromium) ouvrent le site construit. Les tests sont dans `e2e/`. Ils vérifient :

- les montants affichés et les graphiques
- l’agencement des zones, l’alignement des champs voisins et les liens vers les champs en erreur
- la section « Comment c’est calculé »
- la police, chargée depuis le site
- le focus au clavier
- l’absence de défilement horizontal aux largeurs 320, 768 et 1280 px
- l’accessibilité (axe), dans les trois états du simulateur (résultat, saisie en erreur, aucune capacité) et sur la page des mentions légales

Avant le premier lancement, installe le navigateur :

```bash
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` construit toujours le site avant les tests, sur un port dédié (4318). Après un échec, le rapport est dans `playwright-report/`.

## Charte graphique

Les couleurs, la police et les règles d’emploi sont dans [docs/design-system.md](docs/design-system.md).

## Licence

Le code est sous licence MIT (voir [LICENSE](LICENSE)). La police Archivo est sous licence OFL (voir `public/fonts/OFL.txt`).

## Déploiement

Le projet est configuré pour un déploiement statique (ex: GitHub Pages) avec un `base` Vite adapté.

La CI (`.github/workflows/ci.yml`) lance le format, le lint, les tests unitaires et les tests Playwright sur chaque PR. Le déploiement (`deploy.yml`) appelle la CI et ne publie le site que si elle réussit.
