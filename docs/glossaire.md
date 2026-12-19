# Glossaire

Vocabulaire métier du simulateur. Un concept a un seul nom, dans l'interface, les issues et les échanges. L'identifiant est le nom du concept dans le code.

Ce fichier définit les termes. Les règles de calcul sont dans les tests et les issues, les décisions dans `adr/`.

## Budget et mensualité

**Budget mensuel** (`monthlyBudget`) :
Somme maximale que l'emprunteur paie chaque mois, assurance comprise.
_À éviter_ : mensualité maximale

**Mensualité de crédit** (`installment`) :
Somme payée chaque mois pour rembourser le capital et les intérêts, sans l'assurance.
_À éviter_ : mensualité seule, échéance

**Taux d'endettement** (`DEBT_TO_INCOME_RATIO`) :
Part du revenu mensuel que l'emprunteur consacre au budget mensuel.

## Prêt

**Capacité d'emprunt** (`maxLoanPrincipal`) :
Capital emprunté le plus élevé que le budget mensuel permet de rembourser sur la durée choisie.

**Capital emprunté** (`principal`) :
Somme prêtée par la banque au départ.
_À éviter_ : montant du prêt, capital initial (sauf pour la base de l'assurance)

**Capital restant dû** (`capitalAfter`) :
Part du capital emprunté qui reste à rembourser après une mensualité.

**Amortissement** (`amortization`) :
Part de la mensualité de crédit qui rembourse le capital.

**Montant net disponible** (`netProjectAmount`) :
Capital emprunté, moins les frais payés avec le prêt.

## Assurance et garantie

**Assurance emprunteur** (`insurance`) :
Contrat qui rembourse le prêt à la place de l'emprunteur dans les cas prévus, comme le décès ou l'invalidité.

**Base de l'assurance** (`insuranceBasis`) :
Capital auquel le taux d'assurance s'applique : capital initial (`initial`) ou capital restant dû (`remaining`).

**Garantie** (`guarantee`) :
Sûreté qui protège la banque si l'emprunteur ne paie plus : caution ou hypothèque.
_À éviter_ : assurance

## Taux et coûts

**Taux nominal** (`interestRate`) :
Taux annuel qui sert à calculer les intérêts, sans l'assurance ni les frais.
_À éviter_ : taux du prêt, TAEG

**TAEG** (`annualEffectiveRate`) :
Taux annuel qui exprime le coût complet du prêt : intérêts, assurance et frais.

**Coût total** (`totalCost`) :
Somme des intérêts et de l'assurance sur la durée du prêt. Les frais de garantie sont ajoutés seulement si le libellé le dit.
_À éviter_ : total remboursé, qui contient aussi le capital
