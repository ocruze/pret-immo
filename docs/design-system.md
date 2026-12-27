# Charte graphique

Cette page décrit l'identité visuelle du simulateur. Les valeurs vivent dans `src/theme.tsx` : c'est le seul fichier où une couleur est écrite. Les composants et les fichiers CSS utilisent des variables.

Exception : `public/favicon.svg` est un fichier statique. Il recopie les couleurs du thème.

Le site charge seulement les styles des composants Mantine qu'il utilise. Si tu ajoutes un composant Mantine, ajoute aussi ses styles dans `src/mantine.css`.

## Couleurs

| Rôle                                     | Valeur                                                | Où                                                         |
| ---------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| Encre                                    | `#14201e`                                             | Texte, contour de focus sur fond clair                     |
| Texte secondaire                         | `#4c5a57`                                             | Aides, descriptions (`dimmed`)                             |
| Action                                   | `#0f5a52`                                             | Liens, boutons, curseur                                    |
| Résultat                                 | `#0a433d`                                             | Carte de capacité, pied de page                            |
| Cote                                     | `#ffdf5e`                                             | Ligne de cote sous le montant, détails sur fond vert       |
| Cote du logo clair                       | `#b77900`                                             | Ligne de cote du logo sur fond clair                       |
| Fond du panneau de résultat              | `#eef4f2`                                             | Panneau à droite du formulaire, tuile choisie (`gray-0`)   |
| Fond doux                                | `#dde8e5`                                             | Barre d’affichage, étiquettes (`gray-1`)                   |
| Bordure de champ et de tuile             | `#74837f`                                             | Champs, tuiles radio, colonnes en pointillés (`gray-4`)    |
| Séparateurs et cadres                    | `#cfdad7`                                             | Cadres, séparateurs, tableaux, accordéons (`gray-3`)       |
| Erreur                                   | `#a8201a`                                             | Erreurs de champ, alerte de saisie (`red-6`)               |
| Fond d'erreur                            | `#fdeeec`                                             | Fond de l'alerte de saisie                                 |
| Attention                                | `#7a4b00`                                             | Message à vérifier, encadré ocre                           |
| Fond d'attention                         | `#fff4dc`                                             | Fond d'un encadré ocre                                     |
| Texte doux sur vert                      | `#c9e0db`                                             | Libellés sur la carte de capacité                          |
| Quadrillage                              | `#1d5c54`                                             | Fond de la carte de capacité                               |
| Graphique : capital, intérêts, assurance | `#00897b`, `#b77900`, `#5a6ad6`                       | Barres des coûts du prêt, colonnes                         |
| Graphique : versements en une fois       | `#0a433d` (Résultat)                                  | Colonnes et légende des remboursements anticipés           |
| Carte d’achat : intérêts, 5 teintes      | `#e6f0ed`, `#c9ded9`, `#acccc5`, `#8fbab1`, `#60a193` | Cases de la carte et légende (`interest-0` à `interest-4`) |
| Carte d’achat : plus de 35 %             | `#fff4dc` rayé de `#ecd29a`, coin `#7a4b00`           | Hachures et coin d’une case et de la légende               |

## Règles d'emploi

- La page a trois zones pleines : formulaire blanc, panneau de résultat `#eef4f2`, zone basse blanche. Un trait vert de 2 px (Action) les sépare.
- Sur le panneau de résultat, un bouton à contour a un fond blanc.
- Les formulaires parlent de la situation, le détail parle du prêt. Chaque information est à un seul endroit.
- Le résultat des trois formulaires finit par le bloc « Votre prêt », puis les boutons. L’ordre des lignes est : capital emprunté, taux d’endettement, coût total, TAEG. Le bloc ne répète pas une ligne écrite plus haut dans le panneau. Un taux d’endettement qui dépend d’un revenu non saisi affiche « non calculé », avec la raison sous le libellé.
- Sous le réglage choisi d’un achat, l’ordre est : la carte du réglage, « Votre épargne », l’alerte « Il vous manque », « Votre prêt », les boutons. Sans emprunt, il n’y a ni « Votre prêt » ni boutons.
- Sous un résultat, et sous le réglage choisi d’un achat, « Voir ce prêt en détail » est le seul bouton plein, avec une flèche. « Simuler des remboursements anticipés » et « Comparer avec un autre apport ou une autre durée » sont à contour. Ces boutons n’ont pas de texte d’aide. Sur un écran étroit, chaque bouton prend la largeur du panneau.
- L’écran « Votre prêt en détail » est une suite de zones sur toute la largeur, de haut en bas : en-tête, « Coûts du prêt », simulation, zone basse. L’en-tête a le retour, le titre et le rappel du prêt. Un trait vert de 2 px (Action) sépare les zones, à toutes les largeurs. Ce trait est une bordure : il reste visible en couleurs forcées.
- La simulation est toujours dans le détail. Un interrupteur l’active. Désactivée, la zone n’a que l’interrupteur et sa phrase d’aide, sur fond blanc et sur toute la largeur. Les coûts, le graphique et le tableau montrent alors le prêt d’origine. La saisie est gardée.
- Activée, la simulation a deux parties, la saisie et « Ce que vous gagnez », côte à côte à partir de 992 px et l’une sous l’autre en dessous.
- L’interrupteur est une case à cocher native avec le rôle `switch` : le `Switch` de Mantine place un bloc dans un `label`, ce que HTML interdit. L’interrupteur a pour libellé le titre de niveau 2 « Simuler des remboursements anticipés ». Il mesure 52 × 28 px, avec des angles droits et un curseur carré. Désactivé, il a un cadre gris (`gray-4`) et un curseur gris. Activé, il est vert plein (Action) avec un curseur blanc. Sa cible mesure au moins 44 px. En couleurs forcées, il prend les couleurs du système.
- L’interrupteur ne change pas de place quand on l’actionne. À partir de 992 px, son titre garde la largeur de la colonne de saisie dans les deux états. Quand une saisie ou l’interrupteur change la hauteur des coûts au-dessus, la page défile de la même hauteur : le champ saisi reste au même endroit de l’écran. Sous 768 px, l’interrupteur est au bord droit.
- La saisie a trois blocs, chacun sous un trait fin (`gray-3`) : « Début du prêt », la hausse de la mensualité et les versements en une fois. Les deux derniers ont une étiquette (« Chaque mois », « Ponctuel »), un titre de niveau 3 et une phrase d’aide.
- Une étiquette dit quand la somme est payée. Elle est au-dessus d’un titre, sur fond doux (`#dde8e5`), en 14 px et en graisse 600. Elle n’est pas un bouton.
- Le jaune (cote) va seulement sur un fond vert. Sur fond clair, la cote du logo est ocre.
- Un graphique est sur fond blanc ou sur le fond du panneau (`#eef4f2`). Il a un séparateur de la couleur du fond, de 2 px. Chaque part a une étiquette et un montant écrit à l'encre.
- Les barres des graphiques gardent leurs couleurs en mode couleurs forcées (`forced-color-adjust: none`) : les montants écrits portent l'information.
- La section « Coûts du prêt » a un titre de niveau 2. Une phrase donne le total remboursé. Une barre le découpe en capital, intérêts et assurance. Avec un résultat de simulation, deux barres à la même échelle comparent le prêt sans et avec la simulation.
- Les barres des coûts sont masquées aux lecteurs d’écran : la phrase, les listes et les tableaux écrivent les montants.
- « Ce que vous remboursez » et « Ce que le prêt coûte » sont côte à côte quand chaque colonne a 20rem. Sans simulation, chacun est une liste d’un montant par ligne. Avec un résultat de simulation, chacun est un tableau à deux colonnes, « Sans » et « Avec ».
- La note sous « Coût total » nomme seulement ce que le prêt contient : les intérêts, l’assurance saisie, les frais et les indemnités de remboursement anticipé.
- Dans ces listes et ces tableaux, un carré de couleur relie une ligne à sa part de la barre. La ligne d’un total a un trait plus épais, à l’encre, et elle est en gras.
- Un tableau des coûts étroit, de moins de 17em, place le libellé au-dessus de ses deux montants. Il ne défile pas.
- Le graphique « Votre prêt, année par année » est dans le détail seulement, sur fond blanc, dans la zone basse, hors accordéon. Son titre mesure 20 px à toutes les largeurs. Ses colonnes empilent de bas en haut le capital, les intérêts et l'assurance, avec les mêmes couleurs et le même séparateur de 2 px. Sa légende écrit les montants à l'encre, sans centimes.
- Avec une simulation, les colonnes empilent de bas en haut le capital des mensualités, les versements en une fois, les intérêts et l’assurance. La part des versements prend la couleur du Résultat (`--pi-chart-one-off-payment`). Elle existe seulement si un versement compte. Sans hausse ni versement compté, le graphique a les mots du prêt d’origine.
- Une année que les remboursements anticipés font gagner est une colonne vide à bordure en pointillés (`gray-4`). Une note l’explique sous l’axe.
- Exception : sans année choisie, ce graphique écrit les montants de la première et de la dernière année seulement. Le tableau d'amortissement donne les montants de chaque année. La note sous l’axe commence par le titre de l’axe, « Année du prêt ».
- Le survol ou le toucher d’une colonne choisit une année. Toute la hauteur du graphique réagit. La phrase et la légende donnent alors les montants de l’année choisie. Il n’y a pas d’infobulle.
- La légende d’une année choisie ajoute « Capital restant dû », sans carré de couleur : ce montant n’est pas dans la colonne. Pour une année gagnée, seule la phrase reste.
- Les textes de toutes les années sont empilés dans une seule case. La case garde la hauteur du texte le plus haut : le graphique ne bouge pas. Sous 768 px, les textes d’une année sont en bas de la case, juste au-dessus des colonnes. À partir de 768 px, ils sont en haut de la case.
- Quand une année est choisie, les autres colonnes pâlissent (opacité 0,35). L’année choisie est en gras et à l’encre sous l’axe. Les étiquettes à moins de 3 colonnes de l’année choisie disparaissent.
- Quand la souris quitte le graphique, les textes du prêt reviennent. Avec le doigt, l’année reste choisie. Un toucher sur la même année ou en dehors du graphique la retire. Le défilement de la page reste possible depuis le graphique.
- Les colonnes et l'axe sont masqués aux lecteurs d'écran et ne prennent pas le focus : la phrase, la légende et le tableau portent l'information.
- Dans la carte d’achat, plus une case est foncée, plus les intérêts sont élevés. Le fond remplit toute la cellule. La case écrit aussi les montants.
- Une case au-dessus de la limite d’endettement est hachurée, sans teinte, avec un coin foncé en haut à droite. Le contraste des hachures seules est de 1,35 : le coin rend la case visible. Les lecteurs d’écran entendent « plus de 35 % d’endettement ».
- Une case « Aucun emprunt » n’a ni teinte ni hachure.
- Les en-têtes de la ligne « Autre apport » et de la colonne « Autre durée », et les cases non calculées, sont sur fond blanc. Un champ de la carte a un trait dessous, pas de cadre.
- Une phrase au-dessus de la carte donne les limites de « Autre durée » et de « Autre apport ». L’étoile des taux obligatoires est dans le titre de la ligne « Taux ». La ligne d’un champ dans le message d’erreur décrit ce champ (`aria-describedby`).
- La case sélectionnée a un cadre intérieur de 3 px à l’encre. Le contour de focus est à l’intérieur de ce cadre.
- Les teintes, les hachures et le cadre de sélection restent en mode couleurs forcées (`forced-color-adjust: none`).
- Dans un tableau qui défile, la première colonne reste visible. Pendant le défilement, une ombre à sa droite montre que le contenu passe dessous.
- Dans un tableau plus haut que l'écran, les en-têtes de colonnes restent en haut de l'écran, sur fond blanc. Ils partent avec la fin du tableau.
- Le quadrillage est réservé au résultat : la carte de capacité, la carte du taux d’endettement, la carte du réglage choisi d’un achat et la carte des remboursements anticipés.
- Un lien dans un texte est souligné. La couleur seule ne le distingue pas.
- Un lien vers un autre site s'ouvre dans un nouvel onglet. Utilise `ExternalLink` : une icône l'indique à l'écran, et « (nouvel onglet) » aux lecteurs d'écran.
- Le curseur est une main sur les liens et les accordéons (`cursorType` du thème).
- Les traits d'un accordéon et son fond au survol débordent du texte de 8 px de chaque côté. Le texte reste aligné avec la page.
- Un versement en une fois est un accordéon encadré (`gray-4`) : c’est un bloc de saisie, pas une ligne d’une liste.
- Un champ qui refuse une valeur vide porte un astérisque. Une phrase l'explique avant le premier champ.
- Quand deux champs sont sur la même ligne, leurs libellés, leurs contrôles et leurs textes d’aide sont à la même hauteur.
- Les angles sont droits. Seul le cercle d’un bouton radio est rond.
- Le contour de focus fait 3 px : encre sur fond clair, blanc sur fond vert. Aucun parent ne le coupe.
- Les montants utilisent des chiffres de même largeur (`tnum`).

## Espacements

Un espacement entre deux blocs, ou entre un bloc et le bord de sa zone, vient du thème (`src/theme.tsx`).

| Nom       | Valeur |
| --------- | ------ |
| `xs`      | 4 px   |
| `sm`      | 8 px   |
| `md`      | 12 px  |
| `md-plus` | 16 px  |
| `lg`      | 20 px  |
| `lg-plus` | 24 px  |
| `xl`      | 32 px  |
| `xl-plus` | 40 px  |
| `2xl`     | 48 px  |

- Un nom en `-plus` est le pas juste au-dessus du nom sans `-plus`.
- En CSS, utilise la variable `--mantine-spacing-<nom>`. Dans un composant Mantine, donne le nom : `gap="md-plus"`.
- Les valeurs du tableau sont celles de la taille de texte normale. Une valeur du thème grandit avec la taille du texte.
- Le site n’a pas d’espacement de 28 px. Entre deux blocs d’une même zone, utilise 24 px (`lg-plus`) à la place. En haut ou en bas d’une zone, utilise 32 px (`xl`) à la place.

Un ajustement à l’intérieur d’un composant peut rester en dur. Exemples : le remplissage d’une tuile, d’une cellule ou d’un onglet, une bordure compensée, l’alignement d’une icône.

Trois espacements restent en `px`, car ils ne doivent pas grandir avec le texte :

- les marges latérales de 16 px de la page sur un écran étroit ;
- les 8 px de débord d’un accordéon, pour garder le contour de focus sur l’écran ;
- la marge intérieure de 20 px d’un encadré du panneau, pour ne pas couper son message.

## Choix

Une situation a un seul composant, sur tous les écrans.

| Besoin                                          | Composant                   |
| ----------------------------------------------- | --------------------------- |
| Choisir entre 2 ou 3 options courtes            | Boutons radio en tuiles     |
| Choisir entre 2 options à expliquer             | Tuiles avec une explication |
| Changer l’affichage d’un tableau ou de la carte | Barre d’affichage           |

### Boutons radio en tuiles

- Un choix dans un formulaire change la saisie ou le calcul. Utilise `ChoiceTiles`.
- Chaque tuile a un cercle à gauche. La tuile choisie a une coche dans un cercle vert plein, un cadre vert de 2 px et un fond `#eef4f2`. Le texte ne bouge pas.
- L’explication d’une option est sous son nom, en 14 px et en texte secondaire.
- Une tuile mesure au moins 44 px de haut. Toute la tuile est cliquable.
- Les tuiles passent à la ligne sans déborder. Les tuiles avec une explication forment des colonnes d’au moins 12rem.

### Barre d’affichage

- Un choix d’affichage change ce que l’on voit, jamais la saisie ni le calcul. Il ne change jamais d’écran.
- La barre est le composant `SegmentedControl` de Mantine. Le thème porte ses réglages et ses styles.
- La barre a un fond doux (`#dde8e5`). Un curseur vert plein, avec un texte blanc, glisse sous l’option choisie.
- Une option mesure au moins 44 px de haut. Le texte d’une option passe à la ligne.

### Pour les deux

- Chaque groupe a un nom. Un nom visible est à 8 px au-dessus du choix. Sinon le nom est réservé aux lecteurs d’écran.
- Les flèches du clavier changent l’option. Le contour de focus entoure la tuile ou l’option.
- En couleurs forcées, la tuile choisie garde sa coche et son cadre de 2 px. L’option choisie de la barre garde un cadre de 2 px.
- Si l’utilisateur demande moins de mouvement, les tuiles et la barre changent sans animation.
- Le thème n’active pas `respectReducedMotion`. Avec ce réglage, un accordéon n’annonce plus la fin de son ouverture, et le champ visé ne prend pas le focus.

## Messages

| Ce que l’écran dit                                  | Composant                                                      |
| --------------------------------------------------- | -------------------------------------------------------------- |
| Un champ est faux                                   | Message rouge sous le champ, et encadré rouge dans le panneau  |
| Un champ est à vérifier                             | Message ocre sous le champ                                     |
| Un champ de la carte d’achat est faux ou à vérifier | Encadré au-dessus de la carte, qui nomme la durée ou l’apport  |
| Le résultat demande une décision                    | Encadré ocre : aucune capacité, somme qui manque, taux anciens |
| Une section fermée contient un problème             | Texte rouge « à corriger » ou message ocre dans son titre      |
| Il manque une saisie ou un choix pour calculer      | Phrase simple de 18 px dans le panneau, sans couleur           |
| Une action a remplacé des saisies                   | Phrase sous le bouton, et bouton « Revenir en arrière » à côté |
| Un montant a une précision                          | Note de 14 px sous le libellé, en texte secondaire, sans icône |

- « Revenir en arrière » est un bouton à contour. Il remet les saisies et reste jusqu’à la saisie suivante. La phrase disparaît après 6 secondes.
- Le message rouge et le message ocre ont une icône de 20 px, masquée aux lecteurs d’écran. Le texte est en 14 px et en graisse 600, à 6 px de l’icône.
- Le message ocre est le composant `Warning`. Le calcul continue et le résultat reste affiché.
- Sous un champ, le message est entre le champ et son aide. Le message décrit le champ pour les lecteurs d’écran. `FrenchNumberInput` a la propriété `warning` pour cela.
- Un champ en erreur n’a pas de message ocre.
- Dans le titre d’un versement, une erreur est en rouge et en graisse 600, comme la valeur « à corriger » d’une section.
- Dans un encadré rouge, chaque lien vers un champ à corriger est en graisse 600.
- Un taux très élevé dans la carte d’achat a pour titre « Taux très élevé sur 25 ans ». Le titre nomme chaque durée concernée, et « l’autre durée » pour la colonne libre.

## Boutons

| Besoin                            | Composant                                    |
| --------------------------------- | -------------------------------------------- |
| L’action principale d’un bloc     | Bouton plein, un seul par bloc               |
| Une autre action                  | Bouton à contour                             |
| Retirer une saisie                | Bouton à contour rouge, à la fin de son bloc |
| Réinitialiser toutes les saisies  | Bouton de suppression                        |
| Remettre une valeur dans un champ | Lien sous le champ                           |

- « Réinitialiser » est à la fin de chaque formulaire. Il remet les trois formulaires et la simulation. Si toutes les saisies ont leur valeur de départ, un clic ne fait rien.
- Tous les boutons ont un texte de 16 px, une marge intérieure de 20 px sur les côtés et une hauteur de 48 px au moins.
- Le thème porte ces réglages. Un composant ne choisit pas la taille d’un bouton.
- Le libellé d’un bouton passe à la ligne quand la place manque. Le bouton grandit.

## Survol

Tout élément que l’on peut activer a un survol, sauf le curseur.

| Élément                               | Au survol                        | Ne change pas                          |
| ------------------------------------- | -------------------------------- | -------------------------------------- |
| Bouton plein                          | Fond `#0a433d`                   |                                        |
| Bouton à contour                      | Fond `#dde8e5`                   |                                        |
| Bouton de suppression                 | Fond `#fdeeec`                   |                                        |
| Lien                                  | Trait de 3 px, couleur `#0a433d` |                                        |
| Champ et liste                        | Bordure à l’encre                | Un champ en erreur                     |
| Tuile non choisie                     | Fond `#eef4f2`, cadre à l’encre  | La tuile choisie                       |
| Barre d’affichage, option non choisie | Texte vert souligné              | L’option choisie                       |
| Logo                                  | Souligné, couleur `#0a433d`      |                                        |
| Lien du menu                          | Trait gris (`gray-4`) de 4 px    | La page courante                       |
| Case de la carte d’achat              | Cadre de 1 px à l’encre          | La case choisie, une case non calculée |
| Champ de la carte d’achat             | Trait à l’encre                  | Un champ en erreur                     |
| Section d’un accordéon, fermée        | Fond `#eef4f2`                   |                                        |
| Section d’un accordéon, ouverte       | Fond `#cfdad7`                   |                                        |
| Interrupteur désactivé                | Fond `#dde8e5`                   |                                        |
| Interrupteur activé                   | Fond et cadre `#0a433d`          |                                        |

- Un lien rouge vers un champ à corriger garde le rouge. Sur fond vert, un lien reste blanc. Dans les deux cas, seul le trait épaissit.
- Un survol ne déplace ni le texte ni les éléments voisins.
- Un bouton descend de 1 px à l’appui. Mantine le fait par défaut.
- Un toucher ne laisse pas un état de survol. Écris un survol avec `@mixin hover` : sur un écran tactile, le style dure le temps de l’appui.
- Le thème porte le survol des boutons, des liens, des champs et de la barre d’affichage. Les couleurs des boutons sont les variables `--mantine-color-*-hover` de `cssVariablesResolver`.

## Tableaux

- Les titres de colonnes ont un trait de 2 px à l’encre dessous et une graisse de 700. La règle vaut pour le tableau d’amortissement, les coûts « Sans » et « Avec » et la carte d’achat.
- La carte d’achat a deux lignes d’en-tête, chacune sous ce trait. Les durées sont les titres de colonnes. « Apport utilisé » et « Taux » sont en 14 px et en graisse 600.

## Contrastes

Le seuil est 4,5 pour un texte et 3 pour un composant. Playwright contrôle les textes avec axe, dans les trois états de la page : résultat, saisie en erreur, aucune capacité. Pour l’objectif « Achat », il contrôle le résultat, les cases hachurées ou sans emprunt, la somme qui manque, les taux de plus de 6 mois et les erreurs du formulaire ou de la carte.

Axe ne contrôle ni les composants, ni un texte sur le quadrillage. Si tu changes une de ces couleurs, recalcule son rapport :

| Couleur                                             | Rapport |
| --------------------------------------------------- | ------- |
| Bordure de champ sur blanc                          | 4,0     |
| Coin d’une case à plus de 35 % sur fond d’attention | 6,8     |
| Cote ocre du logo sur blanc                         | 3,7     |
| Cote jaune sur quadrillage                          | 5,9     |
| Texte doux sur quadrillage                          | 5,6     |
| Montant blanc sur quadrillage                       | 7,8     |
| Encre sur la teinte 1                               | 14,4    |
| Encre sur la teinte 2                               | 11,9    |
| Encre sur la teinte 3                               | 9,7     |
| Encre sur la teinte 4                               | 7,8     |
| Encre sur la teinte 5                               | 5,6     |
| Encre sur les rayures                               | 11,4    |
| Bordure de champ sur panneau                        | 3,6     |
| Curseur vert sur fond doux                          | 6,4     |
| Capital sur fond du panneau                         | 3,9     |
| Intérêts sur fond du panneau                        | 3,3     |
| Assurance sur fond du panneau                       | 4,2     |
| Capital sur fond blanc                              | 4,3     |
| Intérêts sur fond blanc                             | 3,7     |
| Assurance sur fond blanc                            | 4,7     |
| Versements sur fond blanc                           | 11,2    |

Au survol, le fond ou la couleur d’un texte change :

| Couleur au survol                               | Rapport |
| ----------------------------------------------- | ------- |
| Blanc sur bouton plein (Résultat)               | 11,2    |
| Vert (Action) sur fond doux : bouton, option    | 6,4     |
| Rouge sur fond d’erreur : bouton de suppression | 6,4     |
| Texte secondaire sur tuile survolée             | 6,5     |
| Lien (Résultat) sur fond du panneau             | 10,0    |

## Logo

Une maison et une ligne de cote dessous (`src/components/Logo/Logo.tsx`). Sur fond clair : maison verte, cote ocre. Sur fond vert : maison blanche, cote jaune. L'icône `public/favicon.svg` est la version claire.

## Police

Archivo, licence SIL Open Font License 1.1 (`public/fonts/OFL.txt`). Le site sert un seul fichier, `public/fonts/archivo.woff2` : graisses 400 à 700, largeur normale, caractères latins et ponctuation utile. Il garde `tnum`. Le site ne charge aucune police depuis un autre site.

Source : dépôt `google/fonts`, commit `56384eb502e39b51e8f286b4655f1414241b9e93`, fichier `ofl/archivo/Archivo[wdth,wght].ttf`.

Pour refaire le fichier, avec fonttools 4.60.1 et brotli 1.1.0 :

```sh
fonttools varLib.instancer Archivo.ttf wdth=100 wght=400:700 -o Archivo-wght.ttf
pyftsubset Archivo-wght.ttf --unicodes='U+0020-017F,U+2009,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+202F,U+20AC,U+2192,U+2212' --layout-features='*' --flavor=woff2 --output-file=archivo.woff2
```

`--layout-features='*'` garde `tnum`.
