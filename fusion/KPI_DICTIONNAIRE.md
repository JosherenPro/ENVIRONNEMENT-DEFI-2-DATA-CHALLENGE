# Dictionnaire des KPI du tableau de bord fusionné (Défi 2)

Chaque fiche dit ce que mesure le KPI, à quoi il sert, comment il est calculé, avec quel fichier et quelles colonnes.

Les valeurs ont été recalculées depuis les fichiers du défi, sauf mention contraire. Les données du défi restent la base. Les valeurs plus récentes de la Banque mondiale (X3) sont affichées à côté, avec la mention « mise à jour », sans mélanger les deux séries dans un même calcul.

**Attention à la lecture des mises à jour.** La Banque mondiale a aussi révisé les années passées. Pour 2022, l'accès rural vaut 25,0 % dans D1 et 25,9 % dans X3 ; la cuisson propre rurale, 0,9 % et 2 %. L'écart entre une valeur du défi et sa mise à jour mélange donc un vrai progrès et une révision. Pour mesurer un progrès, comparer deux années de X3.

## 1. Jeux de données

| Réf. | Jeu | Fichier (`data/raw/`) | Colonnes utilisées | Période |
|---|---|---|---|---|
| **D1** | [Indicateurs multisectoriels, Banque mondiale](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-multi-sectorielles-economie-social-environnement-sante-education-developpement-et-energie-au-togo/) | `indicators-tgo.csv` | `Year`, `Indicator Code`, `Value` | 1960-2023 selon le code |
| **D2** | [Émissions de GES par secteur et par gaz](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-evolution-des-emission-de-ges-directs-par-secteur-et-par-type-de-gaz-de-2018-au-togo/) | `observationdata-xorttne.csv` | `secteur`, `type`, `Unit`, `Date`, `Value` | 2018 |
| **D3** | [Températures mensuelles, 10 stations](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-levolution-des-temperatures-en-degc-et-dixieme-au-togo/) | `observationdata-yvlucze.csv` | `libellés`, `villes`, `Date`, `Value` | 2013-2019 |
| **D4** | [Énergies renouvelables, combustibles et déchets](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-les-energies-renouvelables-combustibles-et-dechets-de-lenergie-totale-au-togo/) | `energies-renouvelables-combustibles-et-dechets-de-lenergie-totale-.csv` | `date`, `value` | 1971-2014 |
| **D5** | [CO₂ de la production d'électricité](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-les-emissions-de-dioxyde-de-carbone-co2-du-secteur-de-lenergie-au-togo-en-mt-co2e/) | `emissions-de-dioxyde-de-carbone-co2-du-secteur-de-lenergie-mt-co2e-.csv` | `date`, `value` | 1970-2022 |
| **D6** | [Zones protégées et forêts classées](https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-les-zones-protegees-forets-classees-au-togo/) | `file-zones-protegees-forets-classees-23-12-2024-09-53-17.csv` | `region_nom_bdd`, `prefecture_nom_bdd`, `etab_nom`, `etab_creation_date`, `geometry` | sans date |

Compléments externes, acceptés par l'équipe à condition d'être livrés avec le projet et sourcés à l'écran :

| Réf. | Source | Sert à |
|---|---|---|
| **X1** | geoBoundaries (CC-BY 4.0) : régions et préfectures | fond de carte |
| **X2** | NASA POWER, `ALLSKY_SFC_SW_DWN` | ensoleillement |
| **X3** | API Banque mondiale | pays voisins et valeurs 2023-2024 |
| **X4** | Our World in Data, `owid_co2.csv` | CO₂ par habitant des voisins |

**Règles de lecture communes**
- D1 : retirer la ligne qui commence par `#country`, puis garder une seule ligne par code et par année. Certains codes y figurent deux ou trois fois, avec la même valeur.
- D2 : l'unité « Gg » est traitée comme des Gg équivalent CO₂. On le déduit du fait que les trois gaz s'additionnent exactement au total ; le fichier ne le précise pas.
- D6 : `Nsp`, `Nps` et `Jadis` signifient « date inconnue ».
- Une division ou une multiplication combine toujours des valeurs de la même année.

## 2. Électrification

### E1. Accès à l'électricité : national, urbain, rural
- **Valeur** : 57,2 %, 96,5 % et 25,0 % (2022).
- **Mise à jour (X3)** : 61,1 % au niveau national, 96,0 % en ville, 33,9 % à la campagne (2024).
- **Données** : D1, codes `EG.ELC.ACCS.ZS`, `EG.ELC.ACCS.UR.ZS`, `EG.ELC.ACCS.RU.ZS`.
- **Calcul** : lecture directe pour l'année choisie.
- **À quoi ça sert** : c'est la réponse à l'objectif 1 du défi et le suivi de la cible 2030.
- **Visuel et filtre** : trois courbes 1998-2022, filtre par année.
- **Limite** : moyenne nationale. Aucune donnée par région ou préfecture.

### E2. Écart ville-campagne
- **Valeur** : 71,5 points en 2022, contre 38,1 en 1998.
- **Mise à jour (X3)** : 62,1 points (2024).
- **Données** : D1, codes urbain et rural de E1.
- **Calcul** : accès urbain − accès rural.
- **À quoi ça sert** : montre que les progrès ont surtout profité aux villes.
- **Visuel et filtre** : barres par année, année choisie mise en avant.

### E3. Population sans électricité
- **Valeur** : 3,79 millions de personnes (2022).
- **Mise à jour (X3)** : 3,27 millions de personnes (2024).
- **Données** : D1, `SP.POP.TOTL` et `EG.ELC.ACCS.ZS`.
- **Calcul** : population × (1 − accès national / 100), même année.
- **À quoi ça sert** : traduit un pourcentage en nombre de personnes. C'est le chiffre principal de l'accueil.
- **Limite** : la Banque mondiale a révisé la population 2022 à 8,07 M, contre 8,85 M dans D1. Le résultat baisserait à environ 3,45 M.

### E4. Part rurale du déficit
- **Valeur** : 96,5 %, soit 3,72 M de ruraux (2022).
- **Données** : D1, `SP.RUR.TOTL`, `SP.URB.TOTL`, codes urbain et rural de E1.
- **Calcul** : ruraux sans accès / (ruraux sans accès + urbains sans accès).
- **À quoi ça sert** : dit où doivent aller les raccordements.
- **Limite** : la somme ville + campagne donne 3,86 M, un peu plus que E3, car les taux publiés ne se recomposent pas exactement (56,4 % contre 57,2 %).

### E5. Rythme observé et rythme requis pour 2030
- **Valeur en zone rurale** : +0,37 point par an observé, 9,4 requis, soit ×26.
- **Données** : D1, codes de E1.
- **Calcul** : observé = (valeur 2022 − valeur de départ) / nombre d'années ; requis = (100 − valeur 2022) / 8 ; facteur = requis / observé.
- **À quoi ça sert** : dit si la cible 2030 est réaliste et de combien il faut accélérer.
- **Limite importante** : le facteur dépend de l'année de départ. Le tableau le montre :

| Départ | Rythme rural (pt/an) | Facteur |
|---|---|---|
| 2019 | 0,37 | ×26 |
| 2017 | 1,10 | ×9 |
| 2015 | 0,74 | ×13 |
| 2010 | 1,31 | ×7 |
| 2021, avec les données à jour jusqu'en 2024 (X3) | 3,07 | ×3,6 |

### E6. Projection nationale 2030 à rythme constant
- **Valeur** : 62,7 %.
- **Données** : D1, codes de E1 et `SP.URB.TOTL.IN.ZS`.
- **Calcul** : part urbaine 2030 × accès urbain 2030 + part rurale 2030 × accès rural 2030. Chaque taux est prolongé en ligne droite et plafonné à 100 %. Part urbaine 2030 : 48,2 % (tendance 2012-2022).
- **À quoi ça sert** : montre où mène l'absence de changement.
- **Limite** : c'est un prolongement, pas une prévision. Le calcul n'utilise pas les données à jour (X3), qui montrent un rythme rural récent plus rapide.

### E7. Simulateur 2030
- **Entrées** : accès rural visé, accès urbain visé, horizon (de 2025 à 2050).
- **Données** : D1, codes de E1, `SP.POP.TOTL`, `SP.URB.TOTL.IN.ZS`.
- **Calcul** : même formule que E6. Personnes à raccorder = population à l'horizon × accès visé − population déjà raccordée.
- **Exemple** : 50 % en rural et 100 % en ville donnent 74,1 % au niveau national. L'accès universel en 2030 demande de raccorder environ 5,7 M de personnes, croissance de la population comprise (+2,5 % par an).
- **À quoi ça sert** : laisse le décideur tester une cible et voir son effort.

### E8. Fiabilité du réseau
- **Valeur** : 5,5 coupures par mois en 2016 (7,2 en 2009) ; 93,8 % des entreprises touchées (80,4 % en 2009) ; 3,7 % des ventes perdues pour les entreprises touchées (10,5 % en 2009).
- **Données** : D1, codes `IC.ELC.OUTG`, `IC.ELC.OUTG.ZS`, `IC.FRM.OUTG.ZS`.
- **Calcul** : lecture directe, comparaison 2009-2016.
- **À quoi ça sert** : l'objectif 1 demande de mesurer les coupures. Être raccordé ne suffit pas si le courant manque.
- **Limite** : enquêtes auprès d'entreprises, deux années seulement. Rien sur les ménages. L'API récente ajoute 86,1 % d'entreprises touchées en 2023.

### E9. Comparaison avec les pays voisins
- **Valeur (2022)** : Ghana 85,1 %, Côte d'Ivoire 70,4 %, Sénégal 67,9 %, **Togo 57,2 %**, Bénin 56,5 %, Burkina Faso 19,5 %.
- **Données** : X3, code `EG.ELC.ACCS.ZS`, six pays.
- **Calcul** : lecture directe, même année pour tous.
- **À quoi ça sert** : situe le Togo dans la région.

## 3. Cuisson et énergie des ménages

### C1. Population sans cuisson propre
- **Valeur** : 88,1 %, soit 7,8 millions de personnes (2022).
- **Mise à jour (X3)** : 85,0 %, soit 7,1 millions de personnes (2024).
- **Données** : D1, `EG.CFT.ACCS.ZS` et `SP.POP.TOTL`.
- **Calcul** : 100 − accès à la cuisson propre ; puis × population.
- **À quoi ça sert** : mesure la dépendance aux combustibles polluants (objectif 2).
- **Limite** : ce ne sont pas seulement des utilisateurs de bois. Le charbon en fait partie.

### C2. Cuisson propre en ville et à la campagne
- **Valeur** : 24,15 % en ville, 0,9 % à la campagne (2022).
- **Mise à jour (X3)** : 30,0 % en ville, 2,0 % à la campagne (2024).
- **Données** : D1, `EG.CFT.ACCS.UR.ZS`, `EG.CFT.ACCS.RU.ZS`.
- **Calcul** : lecture directe.
- **À quoi ça sert** : montre que la campagne est presque totalement exclue.

### C3. Combustible principal de cuisson
- **Valeur (2017)** : bois 51,8 %, charbon de bois 37,6 %, gaz 8,8 %, électricité 0,3 %. En 2014 : bois 48,2 %, charbon 42,1 %, gaz 6,6 %.
- **Données** : D1, `SG.COK.WOOD.ZS`, `SG.COK.CHCO.ZS`, `SG.COK.LPGN.ZS`, `SG.COK.ELEC.ZS`, `SG.COK.STRW.ZS`.
- **Calcul** : lecture directe, en % des ménages. Bois + charbon = 89,4 % en 2017.
- **À quoi ça sert** : c'est la mesure exacte demandée par l'objectif 2. Elle sépare le bois du charbon, qui appellent des actions différentes.
- **Limite** : deux enquêtes seulement, 2014 et 2017.

### C4. Rythme de progression de la cuisson propre
- **Valeur** : +0,77 point par an (2019-2022), soit 18 % en 2030 et environ 115 ans pour atteindre 100 %.
- **Données** : D1, `EG.CFT.ACCS.ZS`.
- **Calcul** : (valeur 2022 − valeur 2019) / 3 ; durée = (100 − valeur 2022) / rythme.
- **À quoi ça sert** : montre que le rythme actuel ne mène pas à la cible.

### C5. Renouvelables et biomasse dans l'énergie
- **Valeur** : renouvelables 75,1 % de la consommation finale (2021) ; combustibles renouvelables et déchets 44,1 % de l'énergie totale (2014).
- **Données** : D1 `EG.FEC.RNEW.ZS` ; D4 `value`.
- **Calcul** : lecture directe, deux courbes séparées.
- **À quoi ça sert** : évite un contresens. Un taux élevé de « renouvelables » peut refléter le bois de feu plutôt que le solaire.
- **Limite** : D4 passe de 83,6 % en 1989 à 51,3 % en 1990. Ce saut ressemble à un changement de méthode : ne pas le lire comme une baisse réelle.

### C6. Double privation en milieu rural
- **Valeur** : au moins 74,1 % des ruraux, soit environ 3,7 M de personnes, n'ont ni électricité ni cuisson propre (2022).
- **Données** : D1, `EG.ELC.ACCS.RU.ZS`, `EG.CFT.ACCS.RU.ZS`, `SP.RUR.TOTL`.
- **Calcul** : minimum garanti = part sans électricité + part sans cuisson propre − 100 = 75,0 + 99,1 − 100.
- **À quoi ça sert** : justifie de traiter électricité et cuisson dans le même programme rural.
- **Limite** : c'est un minimum. Le maximum possible est 75,0 %.

### C7. Qualité de l'air et santé
- **Valeur** : exposition moyenne de 51,7 µg/m³ de PM2.5 (2020) ; 223 décès pour 100 000 habitants attribués à la pollution de l'air (2019, taux standardisé sur l'âge).
- **Données** : D1, `EN.ATM.PM25.MC.M3`, `SH.STA.AIRP.P5`.
- **Calcul** : lecture directe.
- **À quoi ça sert** : relie la cuisson à la santé avec des chiffres officiels.
- **Limite** : pollution extérieure et domestique confondues. Ne pas multiplier ce taux par la population : il est standardisé.

## 4. Forêts

### F1. Surface forestière
- **Valeur** : 12 063 km², 22,2 % des terres (2021).
- **Mise à jour (X3)** : 12 245 km² (2025).
- **Données** : D1, `AG.LND.FRST.K2`, `AG.LND.FRST.ZS`.
- **Calcul** : lecture directe.
- **À quoi ça sert** : donne le niveau de la ressource.

### F2. Perte cumulée depuis 1990
- **Valeur** : −1 554 km², soit −11,4 %.
- **Données** : D1, `AG.LND.FRST.K2`.
- **Calcul** : surface 1990 (13 616,6) − surface 2021 (12 063,1) ; divisé par la surface 1990.
- **À quoi ça sert** : mesure le recul total de la forêt.

### F3. Rythme de perte par période
- **Valeur** : 93 km² par an de 1990 à 2000, puis 30 km² par an de 2000 à 2021.
- **Données** : D1, `AG.LND.FRST.K2`.
- **Calcul** : (surface de début − surface de fin) / nombre d'années.
- **À quoi ça sert** : montre que la perte a ralenti, ce que la moyenne de 50 km² par an cache.
- **Limite** : la série avance en ligne droite entre quelques points. Elle ne montre pas les variations annuelles. Dans la série à jour (X3), la forêt regagne environ 30 km² par an après 2020 et atteint 12 245 km² en 2025. La page le signale à côté du recul.

### F4. Énergie-bois et forêt, côte à côte
- **Données** : D1 `AG.LND.FRST.K2` et `EG.CFT.ACCS.ZS` ; D4 `value`.
- **Calcul** : deux graphiques alignés sur la même échelle de temps, aucun coefficient affiché.
- **À quoi ça sert** : répond à l'objectif 2, qui demande l'impact sur la forêt.
- **Limite** : les données ne prouvent pas que le bois de feu cause le recul. Deux séries qui évoluent régulièrement sont toujours corrélées.

## 5. Émissions

### G1. Total national et part par secteur
- **Valeur (2018)** : 40 843 Gg éq. CO₂. Agriculture, forêts et usage des terres 87,7 % ; énergie 6,2 % ; procédés industriels 6,1 % ; déchets 0,03 %.
- **Données** : D2, `secteur`, `type` = Total, `Value`.
- **Calcul** : secteur / total.
- **À quoi ça sert** : répond à l'objectif 3, l'énergie face aux autres secteurs.

### G2. Croisement secteur × gaz
- **Valeur (2018)** : CO₂ 95,0 %, méthane 4,7 %, N₂O 0,3 %. Le premier secteur change selon le gaz : usage des terres pour le CO₂, procédés industriels pour le méthane (1 385 Gg sur 1 927), énergie pour le N₂O (76 Gg sur 133).
- **Données** : D2, `secteur`, `type`, `Value`.
- **Calcul** : gaz / total du secteur, ou secteur / total du gaz.
- **À quoi ça sert** : chaque gaz demande une action différente.
- **Visuel et filtre** : barres empilées, filtre par gaz.

### G3. CO₂ de la production d'électricité
- **Valeur** : 0,241 Mt en 2022, ×3,6 depuis 1990. Pic de 0,509 Mt en 2016.
- **Données** : D5, `date`, `value`.
- **Calcul** : valeur 2022 / valeur 1990.
- **À quoi ça sert** : surveille l'effet de l'électrification sur le climat.

### G4. Poids de l'électricité dans le bilan
- **Valeur** : 0,52 % (2018).
- **Données** : D5 (2018) et D2 (2018, total).
- **Calcul** : 0,2143 Mt / 40,843 Mt.
- **À quoi ça sert** : montre que raccorder les villages pèse peu sur le climat.
- **Limite** : deux sources différentes. Sur la base Banque mondiale, hors usage des terres, la part est de 2,3 %.

### G5. Émissions par habitant et comparaison régionale
- **Valeur (2022)** : Togo 0,34 t de CO₂ par habitant ; Burkina Faso 0,29 ; Bénin 0,44 ; Côte d'Ivoire 0,48 ; Ghana 0,63 ; Sénégal 0,80.
- **Données** : X4, `iso_code`, `year`, `co2_per_capita`.
- **Calcul** : lecture directe.
- **À quoi ça sert** : situe le Togo parmi les faibles émetteurs.
- **Limite** : CO₂ des énergies fossiles et du ciment seulement. Non comparable à G1 ; le périmètre est différent.

### G6. Écart entre les inventaires
- **Valeur (2018)** : 40,8 Mt dans l'inventaire national, 10,2 Mt selon la Banque mondiale, usage des terres compris.
- **Données** : D2 (total) ; D1, `EN.GHG.ALL.LU.MT.CE.AR5` et `EN.GHG.ALL.MT.CE.AR5`.
- **Calcul** : comparaison des deux totaux pour la même année.
- **À quoi ça sert** : prévient le lecteur. L'écart vient surtout de l'usage des terres : 35,8 Mt dans le premier cas, moins de 1 Mt net de CO₂ dans le second.
- **Limite** : les données ne disent pas laquelle des deux estimations est la bonne. La part de 87,7 % de G1 en dépend entièrement.

## 6. Climat et besoins en énergie

### T1. Station la plus chaude et la plus fraîche
- **Valeur** : Mango, 35,5 °C de maximale moyenne ; Kouma konda, 20,7 °C de minimale moyenne.
- **Données** : D3, `villes`, `libellés`, `Value`.
- **Calcul** : moyenne 2013-2019 par station, puis maximum ou minimum.
- **À quoi ça sert** : repère les zones où la chaleur pèse le plus.

### T2. Gradient sud-nord
- **Valeur** : Dapaong − Lomé = +2,0 °C sur les maximales, +0,2 °C sur la moyenne. Pente sur dix stations : +0,63 °C par degré de latitude (r = 0,60).
- **Données** : D3 ; coordonnées des stations.
- **Calcul** : différence des moyennes, et droite de régression sur la latitude.
- **À quoi ça sert** : répond à l'objectif 4, du sud au nord.
- **Limite** : l'altitude joue aussi. Kouma konda, en montagne, est la plus fraîche alors qu'elle est au sud.

### T3. Matrice stations × années
- **Données** : D3, `villes`, `Date`, `libellés`, `Value`.
- **Calcul** : moyenne annuelle par station, couleur selon l'écart à la moyenne des stations.
- **À quoi ça sert** : compare les lieux d'un coup d'œil. Filtre maximales ou minimales.
- **Limite** : sept ans ne suffisent pas pour parler de changement climatique.

### T4. Profil mensuel
- **Données** : D3, mêmes colonnes.
- **Calcul** : moyenne des sept années pour chaque mois. Filtre par station.
- **À quoi ça sert** : indique les mois de forte chaleur, donc de forte demande possible.

### T5. Besoin de fraîcheur
- **Valeur** : mois par an avec une maximale moyenne d'au moins 35 °C : Mango 7,9, Kara 6,0, Dapaong 5,9, Lomé 0,1. Degrés-jours de climatisation par an (base 24 °C) : Mango 1 994, Dapaong 1 710, Lomé 1 654, Kouma konda 416.
- **Données** : D3, mêmes colonnes.
- **Calcul** : nombre de mois au-dessus du seuil / 7 ; somme de max(0 ; température moyenne du mois − 24) × nombre de jours du mois, divisée par 7.
- **À quoi ça sert** : c'est le lien demandé entre climat et besoins en énergie.
- **Limite** : calcul sur des moyennes mensuelles. Les seuils de 35 et 24 °C sont des conventions, réglables dans l'application. Aucune donnée de consommation ne permet de vérifier la demande réelle.

### T6. Potentiel solaire
- **Valeur** : 4,85 kWh/m²/jour à Lomé, 4,96 à Atakpamé, 5,12 à Sokodé, 5,23 à Kara, 5,51 à Mango et Dapaong.
- **Données** : X2, `ALLSKY_SFC_SW_DWN`, moyenne annuelle.
- **Calcul** : lecture directe au point de chaque station.
- **À quoi ça sert** : appuie la recommandation sur les panneaux solaires, demandée par l'objectif 6.
- **Limite** : grille large. Deux villes voisines peuvent avoir la même valeur.

## 7. Aires protégées

### Z1. Nombre de sites et répartition
- **Valeur** : 53 sites. Plateaux 20, Kara 12, Maritime 10, Centrale 7, Savanes 4.
- **Données** : D6, `region_nom_bdd`, `prefecture_nom_bdd`.
- **Calcul** : comptage.
- **À quoi ça sert** : répond à l'objectif 5.

### Z2. Surface protégée
- **Valeur** : 914 km². Plateaux 320, Centrale 255, Kara 246, Savanes 92, Maritime 0,6.
- **Données** : D6, `geometry`.
- **Calcul** : aire de chaque polygone, puis somme. Une projection UTM donne 915 km², ce qui confirme le résultat.
- **À quoi ça sert** : le nombre de sites trompe. La Maritime a 10 sites pour moins d'un km².
- **Limite** : la Banque mondiale compte 28 % des terres en aires protégées (`ER.LND.PTLD.ZS`), contre environ 1,7 % ici. Ce fichier ne couvre donc pas tout le réseau protégé.

### Z3. Taille des sites
- **Valeur** : 21 sites sous 1 km², 14 de 1 à 10, 12 de 10 à 50, 6 au-dessus de 50. Le plus grand est Sadjibou (183 km²).
- **Données** : D6, `geometry`, `etab_nom`.
- **Calcul** : comptage par classe de surface.
- **À quoi ça sert** : la protection d'un bosquet et celle d'un massif ne demandent pas les mêmes moyens.

### Z4. Sites sans date de classement
- **Valeur** : 16 sur 53, soit 30 %.
- **Données** : D6, `etab_creation_date`.
- **Calcul** : comptage des dates vides, `Nsp`, `Nps` ou `Jadis`.
- **À quoi ça sert** : signale les dossiers administratifs à régulariser.

### Z5. Chronologie des classements
- **Valeur** : 29 sites avant 1960, 1 en 1980, 7 depuis 1996, 16 inconnus.
- **Données** : D6, `etab_creation_date`.
- **Calcul** : comptage par période.
- **À quoi ça sert** : montre que l'essentiel du classement est ancien.
- **Limite** : une date isolée (1700) est douteuse.

### Z6. Carte des sites
- **Données** : D6 `geometry` ; D3 pour les stations ; X1 pour les limites.
- **Calcul** : contours réels des sites, stations colorées selon la température.
- **À quoi ça sert** : situe les sites. Filtres : région, surface minimale, sites sans date. Une fiche s'ouvre au clic.

### Z7. Indice de priorité
- **Valeur** : Assoukoko 100, Galaganshi 95,6, Sadjibou 90,8, Mont Balam 90,4, Deux Bena 88,6.
- **Données** : D6 `geometry`, `etab_creation_date` ; D3, maximales.
- **Calcul** :
  1. Enjeu (70 %) : logarithme de la surface, ramené de 0 à 100.
  2. Fragilité (30 %) : 0, 50 ou 100 selon que la date manque et que le contour est peu fiable (moins de 10 points ou moins de 0,05 km²).
  3. Chaleur : multiplication par 0,75 à 1,25 selon la station la plus proche.
  4. Résultat ramené à 100 pour le premier site.
- **À quoi ça sert** : aide à choisir où agir d'abord.
- **Limites** : l'indice ne mesure pas la pression humaine, absente des données. Il désigne un groupe de sites, pas un ordre exact. Le tableau exclut les sites de moins de 1 km².

### Z8. Préfectures cibles
- **Valeur** : Haho 187 km², Dankpen 183, Blitta 152. Total 522 km², 57 % de la surface.
- **Données** : D6, `prefecture_nom_bdd`, `geometry`.
- **Calcul** : somme de la surface de tous les sites de la préfecture.
- **À quoi ça sert** : concentre les moyens sur trois préfectures.

## 8. Des KPI aux recommandations

Chaque recommandation du tableau de bord s'appuie sur des KPI affichés. Un coût n'apparaît que s'il a une source publiée.

| Recommandation | KPI | Objectif officiel |
|---|---|---|
| Réserver les nouveaux raccordements à la campagne, en commençant par le solaire au nord | E4, E5, E7, T6 | 1 et 6 |
| Suivre et réduire les coupures | E8 | 1 |
| Financer la cuisson propre avec l'électrification rurale, et traiter bois et charbon séparément | C1 à C4, C6, C7 | 2 et 6 |
| Protéger en priorité Haho, Dankpen et Blitta, et régulariser les 16 sites sans date | Z4, Z7, Z8 | 5 et 6 |
| Séparer l'action sur le CO₂ (terres) de l'action sur le méthane (industrie, énergie) | G1, G2, G4, G6 | 3 |
| Publier des données d'accès et de coupures par préfecture | limites de E1 et E8 | 1 |
