# KPI des deux projets et choix pour la fusion (Défi 2, Énergie et transition écologique)

Ce fichier regroupe les KPI des deux projets, les compare et dit ce qui est gardé. La fiche détaillée de chaque KPI retenu (colonnes, formule, explication) est dans [KPI_DICTIONNAIRE.md](KPI_DICTIONNAIRE.md). Le plan de travail est dans [PLAN.md](PLAN.md).

- **Projet A** : Josué, Streamlit, [dépôt](https://github.com/JosherenPro/togo-ai-lab-challenges/tree/main/env_defi/defi2), [application](https://defi2-env.streamlit.app/). Les numéros de ligne renvoient à `dashboard/app.py`.
- **Projet B** : Koulou, Flask et Plotly, [dépôt](https://github.com/kouloucrepin/forest-electricity), [application](https://huggingface.co/spaces/koulou/forest_electricity_climat).
- **Méthode** : lecture du code des deux projets et recalcul des chiffres clés à partir des fichiers bruts. Les applications en ligne n'ont pas été comparées au code. Le projet du 3e lauréat (Dossou) n'est pas repris : l'équipe fusionne A et B, et Dossou relit comme coauteur.

Origine : **A**, **B**, **A+B** (fusion), **corrigé** (repris avec correction), **nouveau** (absent des deux projets).

## 1. Ce qu'il faut retenir

1. **Les deux projets partent des mêmes données.** Le contenu des six fichiers officiels est identique. Les écarts entre les deux tableaux de bord viennent donc des calculs, pas des sources.
2. **Deux demandes du défi ne sont chiffrées par aucun projet**, alors que les données sont dans le fichier Banque mondiale : les coupures de courant (objectif 1) et la part du bois et du charbon dans la cuisson (objectif 2).
3. **Le message principal des deux projets a vieilli.** Dans le fichier du défi, l'accès rural vaut 25,0 % en 2022. La Banque mondiale publie maintenant 33,9 % pour 2024 (consulté le 21/12/2026). L'accélération nécessaire pour 2030 passe de ×26 à environ ×3 ou ×4. Décision prise : garder les données du défi comme base et afficher les valeurs 2023-2024 comme mise à jour.
4. **Le style et l'architecture viennent de B.** A apporte surtout les coûts et solutions, la comparaison régionale, les trois langues, les exports CSV et les scénarios. Ces éléments doivent être sourcés ou recalculés avant d'être repris.

## 2. Notes du jury

| Critère | Max | B (Koulou) | A (Josué) | Dossou |
|---|---|---|---|---|
| C1 Ergonomie et clarté | 4 | 3,5 | 3,5 | 3 |
| C2 Pertinence des analyses | 8 | 7 | 7 | 7 |
| C3 Interactions et filtres | 4 | **4** | 3 | 3 |
| C4 Rapport | 4 | **2** | **3** | 2,5 |
| Score sur 100 | | 82,5 | 82,5 | 77,5 |

B sert de base pour l'interaction, A pour le rapport. Le rapport est le critère où les trois lauréats ont perdu le plus de points en proportion.

## 3. Comparaison des KPI, thème par thème

L'ID de la dernière colonne renvoie au dictionnaire.

### Électrification

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Accès national, urbain, rural | 57,2 / 96,5 / 25,0 % (2022) | identique | **A+B** | E1 |
| Écart ville-campagne | 71,5 pts | 71,5 pts | **A+B** | E2 |
| Population sans électricité | 3,87 M : taux 2022 × population **2023** | 3,79 M : même année | **B** | E3 |
| Part rurale du déficit | absent | 98 % sur une page, 96 % sur une autre | **B corrigé** : 96,5 % partout | E4 |
| Rythme observé et rythme requis | textes figés (« ×12 »), non conformes aux données | ×26, calculé sur 3 ans seulement | **B corrigé** : afficher aussi la sensibilité à la période | E5 |
| Projection nationale 2030 | scénarios 66 / 79 / 95 % | 69,7 % | **corrigé** : les deux sont incompatibles avec leurs propres taux ruraux | E6 |
| Simulateur 2030 | trois scénarios fixes | choix de l'horizon seulement | **A+B** : curseurs, résultat calculé | E7 |
| Coupures d'électricité | absent | absent | **nouveau** | E8 |
| Comparaison avec les pays voisins | valeurs saisies à la main, fausses pour certains pays | absent | **A corrigé** : données Banque mondiale | E9 |

### Cuisson et énergie des ménages

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Population sans cuisson propre | 11,9 % d'accès propre | 88,1 % « ménages au bois » | **B corrigé** : le code mesure des personnes, et inclut le charbon | C1 |
| Cuisson propre, ville et campagne | 24,15 % et 0,9 % | absent | **A** | C2 |
| Combustible principal : bois, charbon, gaz | « 99 % au bois » déduit à tort | absent | **nouveau** | C3 |
| Rythme et échéance | absent | +0,8 pt/an, plus d'un siècle | **B** | C4 |
| Renouvelables et biomasse | 75,1 %, « dont 92 % de biomasse » sans source | 75,1 % ; biomasse 44,1 % (2014) | **B** | C5 |
| Double privation en milieu rural | citée, non calculée | absent | **nouveau** | C6 |
| Santé et pollution de l'air | 4 227 décès/an, coefficient non sourcé | absent | **A remplacé** par deux indicateurs officiels | C7 |

### Forêts

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Surface forestière | 12 063 km², 22,2 % des terres | identique | **A+B** | F1 |
| Perte depuis 1990 | −1 554 km², −11,4 % | identique | **A+B** | F2 |
| Rythme de perte | 50 km²/an | 50 ou 30 km²/an selon la page | **corrigé** : 93 avant 2000, 30 ensuite | F3 |
| Biomasse et forêt côte à côte | absent | « baissent du même pas » | **B corrigé** : sans lien de cause à effet | F4 |

### Émissions

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Total et part par secteur (2018) | 40 843 Gg ; terres 87,7 %, énergie 6,2 % | identique | **A+B** | G1 |
| Secteur × gaz | graphiques séparés | barres empilées et filtre par gaz | **B corrigé** : deux phrases de lecture sont fausses | G2 |
| CO₂ de la production électrique | « ×10 depuis 1990 » | ×3,6, pic en 2016 | **B** | G3 |
| Poids de l'électricité dans le bilan | absent | 0,59 % : 2022 divisé par 2018 | **B corrigé** : 0,52 % à année égale | G4 |
| Émissions par habitant, voisins | 0,34 t (OWID) | GES par habitant dans un croisement | **A corrigé** : périmètre affiché | G5 |
| Écart entre inventaires | non signalé | non signalé | **nouveau** : 40,8 Mt contre 10,2 Mt pour 2018 | G6 |

### Climat

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Station la plus chaude, la plus fraîche | Mango 35,5 °C, Kouma konda | identique | **B** | T1 |
| Gradient sud-nord | +2,3 ou +3,2 °C selon la page | absent | **A corrigé** : Dapaong − Lomé = +2,0 °C (maximales) | T2 |
| Matrice stations × années | courbes | tableau-chaleur | **B** | T3 |
| Profil mensuel par station | absent | oui | **B** | T4 |
| Besoin de fraîcheur (lien avec l'énergie) | qualitatif | absent | **nouveau** | T5 |
| Potentiel solaire | saisi à la main, surestimé au nord | absent | **A corrigé** : NASA POWER | T6 |

### Aires protégées

| KPI | Projet A | Projet B | Décision | ID |
|---|---|---|---|---|
| Nombre de sites et répartition | 53 ; 20/12/10/7/4 | identique | **A+B** | Z1 |
| Surface | absent | 914 km² | **B** | Z2 |
| Classes de taille, plus grand site | absent | oui | **B** | Z3 |
| Sites sans date | 16 | 16 | **A+B** | Z4 |
| Chronologie des classements | oui | absent | **A** | Z5 |
| Carte | centroïdes, fond satellite | contours réels, préfectures, stations | **B**, avec les fiches de sites de A | Z6 |
| Indice de priorité | absent | oui, testé | **B corrigé** : classes de couleur fixes | Z7 |
| Préfectures cibles | absent | 430 km² | **B corrigé** : 522 km², 57 % | Z8 |

**Bilan : 40 KPI retenus** (9 électrification, 7 cuisson, 4 forêts, 6 émissions, 6 climat, 8 aires protégées), dont 5 nouveaux : E8, C3, C6, G6 et T5.

## 4. Erreurs à ne pas reporter

### Projet A

| Erreur | Où | Pourquoi |
|---|---|---|
| Scénarios 66 / 79 / 95 % | l. 2534-2560 | Avec 44,5 % d'urbains et les taux ruraux affichés, le maximum possible est 60,9 / 66,7 / 77,8 % |
| « 12 Mt de CO₂ évitables par an » | l. 1816 | Coefficient de 1,5 t par personne sans source. Le résultat dépasse les émissions totales du pays selon la Banque mondiale (11,1 Mt en 2022, hors usage des terres) |
| « 4 227 décès évitables » | l. 1816 | Coefficient sans référence vérifiable |
| Accès électrique des voisins | `src/analyze.py` | Bénin saisi à 41,4 %, la Banque mondiale donne 56,5 % |
| Ensoleillement | `src/analyze.py` | Attribué à NASA POWER, mais absent des fichiers. Dapaong saisi à 5,82, l'API donne 5,51 |
| Températures « toutes en hausse, pic 2016 » | l. 2139 | Faux pour Kouma konda et Sotouboua |
| Coûts, LCOE, kits, emplois, budget de 1,5 Md$ | l. 1743-1796 et 2534-2675 | Aucune source dans le code |
| Plantage possible si les filtres région et station ne se recoupent pas | l. 2152 et 2169 | Déduit du code, non testé |

### Projet B

| Erreur | Où | Pourquoi |
|---|---|---|
| Valeurs figées dans la page d'accueil | `templates/index.html:161-190, 434-448` | Contredit le principe « aucun chiffre saisi » du README |
| « L'agriculture reste en tête quel que soit le gaz » | `static/js/atlas.js:645, 672` | Faux pour le méthane (procédés industriels) et le N₂O (énergie) |
| « Le CO₂ domine partout sauf l'industrie » | `index.html:255` | Faux pour les déchets, à 80 % du méthane |
| 430 km² pour trois préfectures | `atlas.js:1162` | Ne compte que les sites du top 10 |
| Projection nationale à 69,7 % | `atlas.js:1103` | Avec 27,9 % en rural et 100 % en ville, on obtient 62,7 % |
| Classes de la carte recalculées à chaque filtre | `axes/cartographie/visuels.py:186` | Un même site change de couleur selon le filtre |
| Textes décrivant des éléments absents | `index.html:198, 308` | Projection en pointillé et barres rouge et verte inexistantes |

## 5. KPI écartés

| KPI | Raison | Condition pour le réintégrer |
|---|---|---|
| CO₂ évitable, décès évitables | coefficients non sourcés | une référence publiée |
| Coûts, LCOE, SHS, emplois verts, genre (corvée de bois) | saisis sans source | une référence publiée par chiffre |
| Croisement de quatre courbes en base 2013 (B) | sept ans, périmètres différents, aucun résultat exploitable | aucune |
| PIB par habitant | hors du sujet | aucune |
| « Réchauffement estimé » (A) | la carte affiche « À mesurer » | une série longue homogène |
