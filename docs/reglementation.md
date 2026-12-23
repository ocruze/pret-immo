# Réglementation

Règles officielles que le simulateur applique. Les définitions des termes sont dans [glossaire.md](glossaire.md).

Avant de modifier une règle de calcul, relis sa source. Si la source a changé, mets à jour cette page, les tests, la section « Comment c'est calculé » de l'interface et la date « Règles vérifiées en … » du pied de page (`src/components/Footer/Footer.tsx`).

Ce document n'est pas un avis juridique.

## Capacité d'emprunt

| Règle                                                                                                                                                                                       | Référence                                | Source lue                                                                                                                              | Vérifié le |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Le taux d'endettement ne dépasse pas 35 %. Il compte le nouveau prêt et tous les crédits en cours, assurance comprise. La règle s'applique aussi à un capital saisi (objectif « montant »). | Décision D-HCSF-2021-7, art. 1 et 4      | [PDF signé](https://www.economie.gouv.fr/files/files/directions_services/hcsf/D-HCSF-2021-7%20sign%C3%A9e.pdf)                          | 2026-12-19 |
| Le revenu est le revenu net avant impôt, sans les revenus exceptionnels. La banque applique une décote aux loyers.                                                                          | Même décision, art. 4                    | Même PDF                                                                                                                                | 2026-12-19 |
| Le HCSF retient l'année où les charges d'emprunt sont les plus élevées.                                                                                                                     | Même décision, art. 4                    | Même PDF                                                                                                                                | 2026-12-19 |
| La durée ne dépasse pas 25 ans. Elle peut atteindre 27 ans avec un différé, par exemple pour un achat sur plan.                                                                             | Même décision, art. 1                    | Même PDF                                                                                                                                | 2026-12-19 |
| Un prêt relais ne compte pas s'il finance au plus 80 % de la valeur nette du bien vendu.                                                                                                    | Décision D-HCSF-2023-6, art. 1           | [PDF signé](https://www.economie.gouv.fr/files/files/directions_services/hcsf/Decision_D-HCSF-2023-6%20-%20ECOT2333556S_2023-12-18.pdf) | 2026-12-19 |
| Une banque peut déroger à ces critères pour 20 % de sa production trimestrielle.                                                                                                            | Décisions D-HCSF-2021-7 et D-HCSF-2023-2 | [Page du HCSF](https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers)                                | 2026-12-19 |

Choix du simulateur : il retient le mois le plus élevé, pas l'année. Il n'applique ni le différé, ni les dérogations.

## TAEG

| Règle                                                                                                                                                       | Référence                                     | Source lue                                                               | Vérifié le |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------ | ---------- |
| Le TAEG est un taux actuariel annuel, en intérêts composés. Un mois normalisé vaut 1/12 d'année.                                                            | Code de la consommation, R314-3 et son annexe | [codes.droit.org](https://codes.droit.org/)                              | 2026-12-19 |
| Le TAEG comprend les frais nécessaires pour obtenir le crédit : dossier, assurance et garantie obligatoires, courtier, compte bancaire, évaluation du bien. | Code de la consommation, L314-1 et R314-4     | codes.droit.org                                                          | 2026-12-19 |
| Le TAEG ne comprend pas les frais de l'achat : taxes de l'achat et frais de notaire.                                                                        | Code de la consommation, R314-5               | codes.droit.org                                                          | 2026-12-19 |
| Le TAEG d'un crédit immobilier compte les frais de dossier, de courtier, d'assurance, de garantie, d'évaluation du bien et de compte imposés.               | Service Public, fiche F2456                   | [F2456](https://www.service-public.gouv.fr/particuliers/vosdroits/F2456) | 2026-12-20 |

La fiche F2456 porte un bandeau « en cours de mise à jour » depuis la réforme du crédit à la consommation du 20 novembre 2026. Relis-la après sa mise à jour.

Choix du simulateur : il compte dans le TAEG toute l'assurance saisie, même la part que la banque n'exige pas. Le champ « Frais de dossier et de courtage » réunit les frais de la banque et du courtier : le TAEG les compte. Il ne compte pas les frais de compte bancaire et d'évaluation du bien.

## Taux moyens

| Règle                                                                                                                                                                                  | Référence                                                                     | Source lue                                                                                                                                | Vérifié le |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| En novembre 2026, le taux moyen des prêts à taux fixe est de 3,44 % sur 15 ans, 3,69 % sur 20 ans et 3,72 % sur 25 ans. Ces taux ne comptent ni l'assurance, ni le coût des garanties. | Observatoire Crédit Logement/CSA, tableau de bord de novembre 2026, p. 2 et 3 | [PDF](https://lobservatoire.creditlogement.fr/wp-content/uploads/sites/2/2026/12/TDB_L_Observatoire_Credit_Logement_CSA_novembre2026.pdf) | 2026-12-22 |

Ces taux ne sont pas une règle officielle : ils pré-remplissent les champs de taux. Les taux, leur mois et leur source sont dans `src/lib/purchaseRates.ts`. La mise à jour est manuelle.

## Assurance emprunteur

| Règle                                                                                         | Référence                   | Source lue                                                               | Vérifié le |
| --------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------ | ---------- |
| Le prêteur peut exiger une assurance emprunteur. L'emprunteur peut choisir un autre assureur. | Service Public, fiche F1671 | [F1671](https://www.service-public.gouv.fr/particuliers/vosdroits/F1671) | 2026-12-20 |

## Remboursement anticipé

| Règle                                                                                                                                                                                                         | Référence                                          | Source lue                                                                                                                                                                                                                                          | Vérifié le |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| L'emprunteur peut toujours rembourser une partie ou la totalité du prêt par anticipation. Le contrat peut interdire un remboursement de 10 % ou moins du montant initial, sauf s'il solde le prêt.            | Code de la consommation, L313-47                   | codes.droit.org, [F1669](https://www.service-public.gouv.fr/particuliers/vosdroits/F1669), [ABE Info Service](https://www.abe-infoservice.fr/fr/banque/credit/credit-immobilier/rembourser-un-credit-immobilier-par-anticipation-comment-ca-marche) | 2026-12-23 |
| Les indemnités sont dues seulement si le contrat les prévoit. Elles ne dépassent ni six mois d'intérêts sur le capital remboursé, au taux moyen du prêt, ni 3 % du capital restant dû avant le remboursement. | Code de la consommation, L313-47 et R313-25        | codes.droit.org, [F1669](https://www.service-public.gouv.fr/particuliers/vosdroits/F1669), [ABE Info Service](https://www.abe-infoservice.fr/fr/banque/credit/credit-immobilier/rembourser-un-credit-immobilier-par-anticipation-comment-ca-marche) | 2026-12-23 |
| La loi supprime les indemnités dans certains cas : vente après un changement de lieu de travail, décès, fin forcée de l'activité professionnelle.                                                             | Code de la consommation, L313-47 à L313-49         | codes.droit.org, [F1669](https://www.service-public.gouv.fr/particuliers/vosdroits/F1669)                                                                                                                                                           | 2026-12-23 |
| Après un remboursement partiel, l'emprunteur garde sa mensualité et finit plus tôt, ou réduit sa mensualité.                                                                                                  | Ministère de l'Économie, page du 30 septembre 2025 | [economie.gouv.fr](https://www.economie.gouv.fr/particuliers/emprunter-et-sassurer/rembourser-son-credit-immobilier-avant-le-terme-comment-ca)                                                                                                      | 2026-12-23 |

La hausse de la mensualité (modulation) n'a pas de source officielle : le Code de la consommation, Service Public et ABE Info Service n'en parlent pas. Elle dépend du contrat. [La finance pour tous](https://www.lafinancepourtous.com/pratique/credit/credit-immobilier/pret-immo-l-essentiel-a-savoir/la-modulation-des-echeances/), un site pédagogique, dit qu'elle est souvent possible après un ou deux ans, dans des limites fixées par la banque.

Choix du simulateur : il calcule un versement de 10 % ou moins et affiche un avertissement. Il propose les indemnités maximales, que l'utilisateur peut modifier. Il ne compte pas d'indemnités pour une hausse de la mensualité. Il n'applique pas les cas sans indemnités : l'utilisateur saisit 0 €.

## Garantie

| Règle                                                                                                                            | Référence                                                                         | Source lue      | Vérifié le |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------- | ---------- |
| L'hypothèque légale spéciale du prêteur de deniers remplace le privilège de prêteur de deniers (PPD) depuis le 1er janvier 2022. | Code civil, art. 2402, 2°, issu de l'ordonnance n° 2021-1192 du 15 septembre 2021 | codes.droit.org | 2026-12-19 |

## Site

| Règle                                                                                                                      | Référence                           | Source lue                                                                                | Vérifié le |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| Un éditeur non professionnel peut rester anonyme. Il indique le nom et l'adresse de l'hébergeur, qui connaît son identité. | Loi n° 2004-575 (LCEN), art. 1-1    | [Texte de la loi SREN au Sénat](https://www.senat.fr/petite-loi-ameli/2023-2024/470.html) | 2026-12-19 |
| Un intermédiaire de crédit agit contre une rémunération ou un avantage économique.                                         | Code de la consommation, L311-1, 5° | codes.droit.org                                                                           | 2026-12-19 |

L'affiliation, la publicité pour une banque ou un partenariat peuvent changer le statut du site. Vérifie les règles avant d'en ajouter.

## Limites des sources

- economie.gouv.fr refuse `curl`. Ouvre ses pages avec Playwright.
- Légifrance refuse la lecture automatique, même avec Playwright. codes.droit.org est une copie non officielle, mise à jour depuis Légifrance.
- La date du 1er janvier 2022 vient de résultats de recherche. L'ordonnance n'a pas été lue.
- Le texte lu au Sénat n'a pas été comparé avec la version publiée au Journal officiel.
