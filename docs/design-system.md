# Charte graphique

Cette page décrit l'identité visuelle du simulateur. Les valeurs vivent dans `src/theme.ts` : c'est le seul fichier où une couleur est écrite. Les composants et les fichiers CSS utilisent des variables.

Exceptions : `public/mentions-legales.html` et `public/favicon.svg` sont des fichiers statiques. Ils recopient les couleurs du thème.

## Couleurs

| Rôle                                     | Valeur                          | Où                                                   |
| ---------------------------------------- | ------------------------------- | ---------------------------------------------------- |
| Encre                                    | `#14201e`                       | Texte, contour de focus sur fond clair               |
| Texte secondaire                         | `#4c5a57`                       | Aides, descriptions (`dimmed`)                       |
| Action                                   | `#0f5a52`                       | Liens, boutons, curseur                              |
| Résultat                                 | `#0a433d`                       | Carte de capacité, pied de page                      |
| Cote                                     | `#ffdf5e`                       | Ligne de cote sous le montant, détails sur fond vert |
| Cote du logo clair                       | `#b77900`                       | Ligne de cote du logo sur fond clair                 |
| Fond doux                                | `#dde8e5`                       | Zones désactivées, survol                            |
| Bordure de champ et de bouton radio      | `#74837f`                       | Champs, boutons radio (`gray-4`)                     |
| Séparateurs et cadres                    | `#cfdad7`                       | Cadres, séparateurs, tableaux, accordéons (`gray-3`) |
| Erreur                                   | `#a8201a`                       | Erreurs de champ, alerte de saisie (`red-6`)         |
| Fond d'erreur                            | `#fdeeec`                       | Fond de l'alerte de saisie                           |
| Attention                                | `#7a4b00`                       | Avertissement de taux, alerte « Aucune capacité »    |
| Fond d'attention                         | `#fff4dc`                       | Fond de l'alerte « Aucune capacité »                 |
| Texte doux sur vert                      | `#c9e0db`                       | Libellés sur la carte de capacité                    |
| Quadrillage                              | `#1d5c54`                       | Fond de la carte de capacité                         |
| Graphique : capital, intérêts, assurance | `#00897b`, `#b77900`, `#5a6ad6` | Déclarées, sans graphique pour l'instant             |

## Règles d'emploi

- Le jaune (cote) va seulement sur un fond vert. Sur fond clair, la cote du logo est ocre.
- Un graphique est toujours sur fond blanc. Il a un séparateur blanc et, pour chaque part, une étiquette à l'encre.
- Le quadrillage est réservé au résultat : la carte de capacité.
- Un lien dans un texte est souligné. La couleur seule ne le distingue pas.
- Les angles sont droits. Seuls les boutons radio restent ronds.
- Le contour de focus fait 3 px : encre sur fond clair, blanc sur fond vert. Aucun parent ne le coupe.
- Les montants utilisent des chiffres de même largeur (`tnum`).

## Contrastes

Les rapports sont calculés selon WCAG 2.1. Le seuil est 4,5 pour le texte et 3 pour les composants.

| Texte, sur son fond                     | Rapport |
| --------------------------------------- | ------- |
| Encre sur blanc                         | 16,7    |
| Texte secondaire sur blanc              | 7,2     |
| Texte secondaire sur fond doux          | 5,8     |
| Action sur blanc                        | 8,1     |
| Blanc sur résultat                      | 11,2    |
| Texte doux sur résultat                 | 8,1     |
| Texte doux sur quadrillage              | 5,6     |
| Cote sur résultat                       | 8,5     |
| Cote ocre du logo sur blanc (composant) | 3,7     |
| Erreur sur fond d'erreur                | 6,5     |
| Attention sur fond d'attention          | 6,8     |
| Bordure de champ sur blanc (composant)  | 4,0     |

Playwright contrôle toute la page avec axe, dans trois états : résultat, saisie en erreur, aucune capacité.

## Logo

Le logo est une maison et une ligne de cote dessous : la maison et la porte sont pleines, la cote est un trait de 2 px, dans une grille de 32 sur 32. Le composant `src/components/Logo/Logo.tsx` le dessine. Ses couleurs viennent de variables du thème.

| Version     | Maison           | Porte              | Cote           | Où                     |
| ----------- | ---------------- | ------------------ | -------------- | ---------------------- |
| Clair       | action `#0f5a52` | blanc              | ocre `#b77900` | En-tête, icône du site |
| Sur le vert | blanc            | résultat `#0a433d` | cote `#ffdf5e` | Pied de page           |

L'icône du site, `public/favicon.svg`, est la version claire. C'est un fichier statique : il recopie les couleurs du thème. Le logo est décoratif (`aria-hidden`) : le nom « Prêt immo » le suit dans le lien.

## En-tête

Fond blanc, séparateur `#cfdad7` dessous. La hauteur a un minimum, pas de valeur fixe : un texte agrandi rend l'en-tête plus haut. Marges de 48 px (20 px sur téléphone).

À gauche, le logo et « Prêt immo » : le lien ramène en haut de la page. À droite, le lien « Comment c’est calculé » (« Le calcul » sous 768 px). Les deux libellés sont dans le HTML, un seul est affiché : le nom accessible est le texte visible.

## Pied de page

Fond vert résultat, sans quadrillage. Le contour de focus y est blanc. Trois blocs, avec un titre de niveau 2 : une colonne sous 768 px, trois colonnes dès 768 px.

- « Un simulateur pour comprendre » : le résultat est une estimation, les saisies restent dans le navigateur.
- « Les règles utilisées » : HCSF, assurance emprunteur (F1671), TAEG (F2456). Les sources sont dans [reglementation.md](reglementation.md).
- « Le site » : « Comment c’est calculé », mentions légales, code source avec une icône Git.

Les titres de bloc sont blancs, 17 px. Le texte est `#c9e0db`. Les liens sont blancs, en graisse 600, soulignés, avec une zone de 44 px de haut au moins. Sous un séparateur discret, la ligne du bas montre le logo vert et la date de vérification des règles. Elle change avec `docs/reglementation.md`.

## Police

Archivo, licence SIL Open Font License 1.1 (`public/fonts/OFL.txt`). Le site sert un seul fichier, `public/fonts/archivo.woff2` : graisses 400 à 700, largeur normale, caractères latins et ponctuation utile. Il garde `tnum`. Le site ne charge aucune police depuis un autre site.

Source : dépôt `google/fonts`, commit `56384eb502e39b51e8f286b4655f1414241b9e93`, fichier `ofl/archivo/Archivo[wdth,wght].ttf`.

Pour refaire le fichier, avec fonttools 4.60.1 et brotli 1.1.0 :

```sh
fonttools varLib.instancer Archivo.ttf wdth=100 wght=400:700 -o Archivo-wght.ttf
pyftsubset Archivo-wght.ttf --unicodes='U+0020-017F,U+2009,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+202F,U+20AC,U+2192,U+2212' --layout-features='*' --flavor=woff2 --output-file=archivo.woff2
```

`--layout-features='*'` garde `tnum`.
