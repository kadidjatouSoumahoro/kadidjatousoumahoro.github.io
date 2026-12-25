# Démonstration commerciale — données fictives

Cette démonstration web est indépendante de Power BI. Elle ne contient aucune donnée d'entreprise ni résultat client réel.

- 570 transactions, juin à novembre 2026.
- Filtres : mois, canal, catégorie.
- Indicateurs : chiffre d'affaires HT net de remise, marge brute simplifiée, commandes et panier moyen.
- Export CSV de la sélection. Le fichier transactions_demo.csv contient toutes les lignes.
- Montants calculés en centimes dans le moteur puis convertis en euros.

## Reproduire le tableau de bord dans Power BI Desktop

1. Obtenir les données > Texte/CSV > transactions_demo.csv. Séparateur point-virgule, encodage UTF-8. Utiliser la culture Français (France) et typer les montants en décimal.
2. Nommer la table Ventes. Vérifier la date, les quantités et les montants ; une ligne correspond à une commande simulée.
3. Créer les mesures DAX :
   - CA HT = SUM(Ventes[chiffre_affaires_ht_eur])
   - Couts achat = SUM(Ventes[cout_achat_eur])
   - Marge brute = [CA HT] - [Couts achat]
   - Taux marge = DIVIDE([Marge brute], [CA HT])
   - Commandes = DISTINCTCOUNT(Ventes[id_vente])
   - Panier moyen = DIVIDE([CA HT], [Commandes])
4. Ajouter quatre cartes, un graphique mensuel CA et marge, un graphique de barres par catégorie, un tableau des produits et les segments date, canal, catégorie.
5. Contrôles sur la totalité des données : CA HT = 17 752,20 EUR, marge brute = 9 172,00 EUR, 570 commandes, panier moyen = 31,14 EUR, taux de marge = 51,67 %.

La marge brute n'est pas le bénéfice net ; les charges fixes, commissions et autres frais ne sont pas inclus.
