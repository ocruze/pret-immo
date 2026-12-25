# Glossaire

Vocabulaire métier du simulateur. Un concept a un seul nom, dans l'interface, les issues et les échanges. L'identifiant est le nom du concept dans le code.

Ce fichier définit les termes. Les règles de calcul sont dans les tests et les issues, leurs sources officielles dans `reglementation.md`, les décisions dans `adr/`.

## Budget et mensualité

**Budget mensuel** (`monthlyBudget`) :
Somme maximale que l'emprunteur paie chaque mois pour le nouveau prêt, assurance comprise.
_À éviter_ : mensualité maximale

**Mensualité de crédit** (`installment`) :
Somme payée chaque mois pour rembourser le capital et les intérêts, sans l'assurance.
_À éviter_ : mensualité seule, échéance

**Taux d'endettement** (`debtRatio`) :
Part du revenu net avant impôt que l'emprunteur consacre à tous ses crédits, pour un capital donné : total des crédits par mois divisé par le revenu. C'est une valeur calculée, pas un plafond.
_À éviter_ : taux d'effort, sauf pour citer le HCSF

**Limite d'endettement** (`DEBT_TO_INCOME_LIMIT`) :
Plafond du HCSF : 35 % du revenu net avant impôt. La marge est l'écart sous ce plafond, le dépassement l'écart au-dessus.
_À éviter_ : taux d'endettement maximal, taux d'endettement pour parler de 35 %

**Total des crédits par mois** (`totalMonthlyCredits`) :
Somme payée chaque mois pour tous les crédits : mensualité de crédit, assurance du mois le plus élevé et crédits en cours.
_À éviter_ : charges, mensualité totale

**Revenu nécessaire** (`requiredIncome`) :
Revenu le plus bas pour lequel le total des crédits par mois reste sous la limite d'endettement.
_À éviter_ : revenu minimal, salaire nécessaire

**Crédits en cours** (`currentLoanInstallments`) :
Mensualités, assurance comprise, des crédits que l'emprunteur rembourse déjà, quelle que soit leur nature.
_À éviter_ : charges, qui peuvent inclure un loyer ou une pension

## Achat

**Apport** (`contribution`) :
Épargne que l’emprunteur met dans l’achat. L’apport disponible (`availableContribution`) est la somme la plus élevée qu’il peut mettre.
_À éviter_ : mise de fonds

**Apport utilisé** (`contribution`) :
Part de l’apport disponible qu’un réglage met dans l’achat.

**Frais d’achat** (`purchaseFees`) :
Frais de notaire et taxes de l’achat. Le TAEG ne les compte pas.
_À éviter_ : frais de notaire seuls, frais du prêt

**Coût de l’achat** (`purchaseCost`) :
Prix du bien plus les frais d’achat.
_À éviter_ : coût total, qui désigne le coût du prêt

**Réglage** (`setting`) :
Un apport utilisé, une durée et un taux d’intérêt. C’est une case de la carte.
_À éviter_ : scénario, montage

**Épargne conservée** (`keptSavings`) :
Apport disponible, moins l’apport utilisé, les frais de dossier et de courtage et la garantie payée comptant. Sans emprunt, les frais ne sont pas déduits. Négative, elle donne la somme qui manque (`shortfall`).
_À éviter_ : reste à vivre, épargne restante

## Prêt

**Capacité d'emprunt** (`maxLoanPrincipal`) :
Capital emprunté le plus élevé que le budget mensuel permet de rembourser sur la durée choisie. L'écran « montant » l'affiche sous « Emprunter au plus ».
_À éviter_ : capital maximal

**Capital emprunté** (`principal`) :
Somme prêtée par la banque au départ. Le champ de saisie s'appelle « Capital à emprunter ».
_À éviter_ : montant du prêt, capital initial (sauf pour la base de l'assurance)

**Capital restant dû** (`capitalAfter`) :
Part du capital emprunté qui reste à rembourser après une mensualité.

**Amortissement** (`amortization`) :
Part de la mensualité de crédit qui rembourse le capital. L'écran l'appelle « Capital remboursé ».

**Total remboursé** (`totalRepaid`) :
Somme du crédit et de l'assurance payés sur une période : un mois, une année ou la durée du prêt. Il contient le capital, les intérêts et l'assurance. Avec des versements en une fois, il les contient aussi. Les frais de dossier, de courtage et de garantie n'en font pas partie.
_À éviter_ : coût total, qui ne contient pas le capital

**Montant net disponible** (`netProjectAmount`) :
Capital emprunté, moins les frais payés avec le prêt. L’écran n’écrit pas ce nom : il écrit « il vous reste … pour votre projet », et « la somme qui reste pour votre projet » dans « Comment c’est calculé ».

**Début du prêt** (`firstInstallment`) :
Mois et année de la première mensualité. Ils servent à afficher les dates et ne changent aucun montant.
_À éviter_ : première mensualité

## Remboursement anticipé

**Remboursement anticipé** (`earlyRepayment`) :
Somme payée en plus des mensualités prévues, pour réduire le capital restant dû avant la date prévue. C'est une hausse de la mensualité ou un versement en une fois.

**Versement en une fois** (`oneOffPayment`) :
Somme qui rembourse du capital juste après une mensualité donnée. Ensuite, le prêt finit plus tôt ou la mensualité de crédit baisse.
_À éviter_ : apport, versement exceptionnel

**Hausse de la mensualité** (`installmentIncrease`) :
Somme ajoutée à la mensualité de crédit à partir d'une mensualité donnée, si le contrat le permet.
_À éviter_ : modulation, sauf pour citer le contrat

**Indemnités de remboursement anticipé** (`earlyRepaymentFee`) :
Somme que la banque peut demander pour un versement en une fois, si le contrat la prévoit. La loi fixe un maximum.
_À éviter_ : pénalités, frais de remboursement

## Assurance et garantie

**Assurance emprunteur** (`insurance`) :
Contrat qui rembourse le prêt à la place de l'emprunteur dans les cas prévus, comme le décès ou l'invalidité.

**Base de l'assurance** (`insuranceBasis`) :
Capital auquel le taux d'assurance s'applique : capital initial (`initial`) ou capital restant dû (`remaining`).

**Garantie** (`guarantee`) :
Sûreté qui protège la banque si l'emprunteur ne paie plus : caution ou hypothèque.
_À éviter_ : assurance

**Frais de dossier et de courtage** (`applicationFee`) :
Somme que la banque demande pour étudier et mettre en place le prêt, et somme que le courtier demande. C'est un seul champ.
_À éviter_ : frais bancaires, frais de notaire

## Taux et coûts

**Taux nominal** (`interestRate`) :
Taux annuel qui sert à calculer les intérêts, sans l'assurance ni les frais.
_À éviter_ : taux du prêt, TAEG

**TAEG** (`annualEffectiveRate`) :
Taux annuel qui exprime le coût complet du prêt : intérêts, assurance et frais.

**TAEG partiel** :
TAEG calculé alors que l'assurance, les frais de dossier et de courtage ou, avec une caution ou une hypothèque, les frais de garantie ne sont pas saisis. Le libellé nomme les éléments absents. Sans garantie, aucun frais de garantie ne manque.

**Taux effectif hors assurance** (`annualEffectiveRateWithoutInsurance`) :
Taux annuel qui exprime le coût des intérêts et des frais, sans l'assurance.
_À éviter_ : TAEG hors assurance, car le TAEG comprend l'assurance obligatoire

**Coût total** (`totalCost`) :
Somme des intérêts et de l'assurance sur la durée du prêt. Les frais de dossier, de courtage et de garantie sont ajoutés seulement si le libellé, ou le texte sous le libellé, le dit.
_À éviter_ : total remboursé, qui contient aussi le capital
