# Axes de relecture

Chaque remarque contient : le fichier et la ligne, un cas concret (entrée → résultat faux, ou coût réel), et la plus petite correction. Sans cas concret, il n'y a pas de remarque. Laisse au linter ce que le linter vérifie.

## Plan

- Une exigence du besoin manque, ou le plan contient une chose non demandée.
- Le plan contredit le code, un ADR ou le glossaire. Vérifie dans le code.
- Une règle de calcul est fausse, sans source, ou sans exemple chiffré. Refais les calculs des exemples.
- Un cas limite change le résultat et le plan ne le traite pas.
- Une tranche n'est pas testable seule.
- Une solution nettement plus petite atteint le même but.

## Exactitude

- Le résultat est faux ou l'application échoue : zéro, vide, dernier mois, juste avant et juste après chaque limite.
- Une unité est confondue : taux annuel ou mensuel, pourcentage ou fraction, mois ou années.
- Un arrondi a lieu avant l'affichage.
- Un appelant d'une fonction modifiée ne fonctionne plus. Cherche tous les appelants.
- Une saisie invalide produit un résultat affiché comme valide.

## Conformité

Cite la ligne de la spécification pour chaque remarque.

- Une exigence est absente ou partielle.
- Une exigence semble faite, mais le comportement est différent.
- Le diff contient un comportement non demandé.
- Un comportement de la spécification n'a pas de test, ou son test recopie la formule du code.
- Une règle d'`AGENTS.md` ou un ADR n'est pas respecté.

## Simplicité

Pour chaque ligne ajoutée, demande si elle doit exister.

- **Supprimer** : code mort, option inutilisée, généralisation pour un besoin futur.
- **Réutiliser** : le dépôt, la plateforme, Mantine ou une dépendance installée le fait déjà.
- **Réduire** : abstraction avec une seule utilisation, fonction qui délègue seulement.
- **Fusionner** : copies proches qui doivent changer ensemble.
- **Séparer** : fonction avec plusieurs rôles, ou calcul dans un composant.
- **Déplacer** : cas particulier ajouté chez un appelant, alors que la cause est dans le code partagé.
- **Renommer** : nom qui cache le rôle ou s'écarte du glossaire.

La validation des saisies, l'accessibilité et les tests utiles ne sont pas du superflu.

Termine par le nombre de lignes que l'on peut retirer.

## Interface

Vérifie ce que Mantine fait déjà avant de signaler un défaut. Pour l'accessibilité, cite le critère RGAA 4.1.2 (<https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/>) et la personne bloquée.

**Accessibilité**

- Un champ ou un groupe de champs n'a pas d'étiquette, ou l'étiquette visible n'est pas reliée au champ (thème 11). Pense aux curseurs et aux boutons radio.
- Une erreur n'est pas reliée à son champ, ou n'explique pas la correction (thème 11).
- Un élément interactif n'est pas utilisable au clavier, ou son focus n'est pas visible (critères 7.3 et 10.7).
- Un résultat change sans être annoncé, ou une zone annoncée est trop longue (critère 7.5).
- Un tableau de données n'a pas d'en-têtes de colonne ou de ligne déclarés, ou son titre visible n'est pas relié au tableau (critères 5.4 et 5.6).
- Une information passe seulement par la couleur, ou un contraste est insuffisant (thème 3).
- Les titres ne suivent pas la structure de la page (critère 9.1).

**Ergonomie**

- Un nombre n'a pas d'unité, ou n'est pas au format français.
- Un résultat n'est pas expliqué, ou son hypothèse est cachée.
- Un terme bancaire apparaît sans explication.
- Une saisie invalide laisse un ancien résultat affiché sans avertissement.
- Le résultat principal ne ressort pas.
- Un contenu est coupé ou défile horizontalement à 320 px, sauf un tableau de données.
