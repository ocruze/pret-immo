# Prêt immo — simulateur de capacité d’emprunt (France)

SPA React (Vite + TypeScript + Mantine) pour estimer une capacité d’emprunt immobilier.

Le projet est **à but éducatif** : les résultats dépendent d’hypothèses simplifiées et ne remplacent pas une étude bancaire.

## Fonctionnalités

- Capacité d’emprunt à partir d’un **revenu** et des crédits en cours, ou d’un **budget mensuel** (mensualité de crédit + assurance)
- Assurance emprunteur :
    - soit **prime mensuelle fixe** (€/mois)
    - soit **taux annuel** (%/an) appliqué au capital (capital initial ou capital restant dû)
- Frais de dossier et garantie (caution ou hypothèque) : impact sur une estimation de TAEG, qui nomme les éléments non saisis
- Tableau d’amortissement mensuel

## Hypothèses (pédagogiques)

Les règles officielles et leurs sources sont dans [docs/reglementation.md](docs/reglementation.md).

- Mensualités constantes
- Conversion du taux annuel nominal en taux mensuel par division par 12
- TAEG estimé via un calcul d’IRR sur des flux mensuels, avec les frais de dossier et de garantie payés au départ. Les frais de notaire de l’achat sont exclus. Les frais de courtier, de compte bancaire et d’évaluation du bien ne sont pas comptés
- Toute l’assurance saisie compte dans le TAEG, même la part que la banque n’exige pas
- Taux d’endettement : 35 % du revenu net avant impôt, crédits en cours et assurance compris (si saisie par revenu)
- Le mois le plus élevé sert de limite, alors que le HCSF retient l’année la plus élevée
- La capacité d’emprunt et le montant net disponible sont affichés à l’euro inférieur, pour ne jamais dépasser le budget mensuel
- Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est possible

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

## Tests (unitaires)

Tests unitaires sur le moteur de calcul (Node, sans tests UI React) :

```bash
npm run test
npm run test:run
```

## Déploiement

Le projet est configuré pour un déploiement statique (ex: GitHub Pages) avec un `base` Vite adapté.
