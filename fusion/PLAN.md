# Plan de fusion : un seul tableau de bord pour le Défi 2

Documents liés : [comparaison et choix des KPI](KPI_FUSION.md), [dictionnaire des KPI](KPI_DICTIONNAIRE.md).

**Statut : toutes les décisions sont validées et les KPI relus par l'équipe (21/12/2026). Étapes 1 à 7 terminées, étape 8 à lancer.**

## 1. Décisions

| N° | Question | Réponse | État |
|---|---|---|---|
| D1 | Garder les données du défi (2022) ou prendre les valeurs à jour de la Banque mondiale (2024) ? | Données du défi comme base, valeurs 2023-2024 ajoutées et signalées comme mise à jour | **validé** |
| D2 | Utiliser des sources externes (NASA POWER, pays voisins, OWID) ? | Oui, si le fichier est livré avec le projet et la source affichée. Les chiffres sans source sont retirés | **validé** |
| D3 | Intégrer le projet du 3e lauréat (Dossou) ? | Non : on fusionne les projets de Koulou et de Josué. Dossou est cité comme coauteur et relit | **validé** |
| D4 | Garder les trois langues (français, anglais, éwé) ? | Français d'abord, textes regroupés dans un fichier pour traduire ensuite | **validé** |
| D5 | Où héberger ? | Vercel | **validé** |
| D6 | Koulou et Dossou sont-ils d'accord pour réutiliser leur code ? Le dépôt de Koulou n'a pas de licence | Koulou a donné son accord. Trois auteurs cités. Licence MIT proposée, à confirmer avant publication | **validé** |

**Pourquoi D1 est la plus importante.** Avec le fichier du défi, la campagne stagne et il faudrait accélérer ×26. Avec les données actuelles, l'accès rural est passé de 25,9 % (2022) à 33,9 % (2024), et le facteur tombe à environ ×3,6. Publier seulement ×26 serait facile à contester.

## 2. Ce qu'on construit

Un tableau de bord avec le style de Koulou : barre latérale verte, cartes blanches, bulles d'aide, mode sombre.

| Page | Contenu | KPI |
|---|---|---|
| Vue d'ensemble | chiffre principal, 4 cartes, carte réduite, message clé | E1, E2, E3, C1, F1, Z6 |
| Électrification | courbes, écart, rythme, coupures, voisins | E1 à E6, E8, E9 |
| Cuisson et forêts | combustibles, ville-campagne, perte de forêt, santé | C1 à C7, F1 à F4 |
| Bilan carbone | secteurs, gaz, électricité, écart entre inventaires | G1 à G6 |
| Climat et énergie | matrice, profil mensuel, besoin de fraîcheur, solaire | T1 à T6 |
| Aires protégées | carte, indice, préfectures cibles, registre | Z1 à Z8 |
| Simulateur et recommandations | curseurs 2030-2040, actions et preuves | E7 et partie 8 du dictionnaire |
| Méthode et données | sources, formules, limites, exports CSV | tous |

La dernière page reprend le dictionnaire. Elle répond aussi au critère C4 du jury, le plus faible pour les trois lauréats.

## 3. Architecture

```text
env_defi/defi2/atlas/
├── main.py            FastAPI : page, API, fichiers statiques
├── figures.py         repris de B
├── axes/              repris de B : calculs et graphiques par thème
├── kpi/               les 40 KPI, calculés à un seul endroit
├── donnees/           lecture, six fichiers du défi et compléments sourcés
├── static/            index.html, atlas.css, atlas.js, plotly.min.js
├── tests/             une vérification par KPI du dictionnaire
└── requirements.txt
```

| Route | Rôle |
|---|---|
| `GET /` | page unique |
| `GET /api/kpi` | les 40 KPI |
| `GET /api/donnees` | séries utilisées par les pages de B |
| `GET /api/figure/{cle}` | graphique Plotly selon les filtres |
| `GET /api/simulation` | résultat du simulateur E7 |
| `GET /api/fraicheur` | besoin de fraîcheur T5, seuils réglables |
| `GET /api/export/{jeu}.csv` | téléchargement des données |
| `GET /api/sante` | contrôle du chargement |

**Choix**
- **On porte B, on ne réécrit pas.** Les calculs et graphiques de B ne dépendent pas de Flask. Seuls `app.py`, trois appels du gabarit HTML et le démarrage du script changent.
- **HTML, CSS et JavaScript natifs**, sans React ni étape de compilation.
- **Pas de base de données.** Les fichiers sont petits et ne changent pas pendant l'exécution.
- **Un KPI est calculé à un seul endroit**, côté serveur. La page ne contient plus aucun chiffre écrit à la main.

**Contraintes de Vercel** ([limites](https://vercel.com/docs/functions/limitations), [Python](https://vercel.com/docs/functions/runtimes/python), [FastAPI](https://vercel.com/docs/frameworks/backend/fastapi))
- `main.py` avec une variable `app` est détecté sans configuration. Le dossier du projet se règle dans « Root Directory » : `env_defi/defi2/atlas`.
- Le code et les bibliothèques doivent tenir dans 500 Mo décompressés. On se limite à FastAPI, pandas, NumPy et Plotly, sans geopandas.
- Une réponse de l'API ne dépasse pas 4,5 Mo.
- Aucune écriture sur disque pendant l'exécution : les données sont livrées avec le code.
- Le premier chargement après une pause sera plus lent. À mesurer à l'étape 8.

## 4. Étapes et répartition

Je pilote, je relis chaque lot et je fais les contrôles visuels. Une étape commence quand le contrôle de la précédente est réussi.

| Étape | Travail | Qui | Contrôle de fin |
|---|---|---|---|
| 0 | Valider les décisions et les KPI | l'équipe | partie 1 remplie |
| 1 | Porter Flask vers FastAPI, sans rien changer à l'écran | 1 agent Sonnet | **fait** : 20 graphiques identiques sur 1 043 requêtes comparées |
| 2 | Télécharger et documenter les compléments (NASA, Banque mondiale) | 1 agent Haiku | **fait** : aucun échec. Licences NASA et OWID à confirmer avant publication |
| 3 | Calculer les 40 KPI et corriger les erreurs listées | 3 agents Sonnet en parallèle : électrification et cuisson ; forêts et aires protégées ; émissions et climat | **fait** : 40 KPI, 11 nouveaux graphiques, 30 valeurs recalculées à part sans écart |
| 4 | Adapter les pages, ajouter simulateur, page Méthode et exports | 1 agent Sonnet | **fait** : valeurs lues dans l'API ; quelques périodes restent écrites dans les bulles d'aide |
| 5 | Relire : phrases contre chiffres, code, accessibilité | 1 agent Haiku pour les phrases, 1 Sonnet pour le code | **fait** : écarts confirmés corrigés, 164 tests réussis |
| 6 | Contrôler à l'écran : ordinateur, mobile, clair, sombre | moi | **fait** : 8 pages, aucun texte coupé ni débordement |
| 7 | Rédiger le rapport PowerPoint | 1 agent Sonnet, puis ma relecture | **fait** : 10 diapositives générées par `rapport.py` depuis les mêmes calculs que l'API |
| 8 | Livrer et mettre en ligne | moi, après votre accord | zip de 20 Mo maximum, application en ligne |

L'étape 4 reste confiée à un seul agent, car toutes les pages partagent les mêmes fichiers.

## 5. Livrables

1. Tableau de bord FastAPI (`.zip`, 20 Mo maximum) et application en ligne.
2. Document des KPI : [Dictionnaire_KPI_Defi2.pdf](Dictionnaire_KPI_Defi2.pdf), produit depuis [KPI_DICTIONNAIRE.md](KPI_DICTIONNAIRE.md) avec pandoc, `kpi_pdf.css` et Chrome.
3. [Rapport_Defi2.pptx](Rapport_Defi2.pptx) : rapport PowerPoint de 10 diapositives maximum : problème, données, un message par thème, simulateur, recommandations, méthode et limites.
4. Code source public avec les trois auteurs.

Les formats viennent de la page du défi, qui demande Power BI ou Python : FastAPI convient. Les dates affichées sur la plateforme sont ignorées, comme convenu.

## 6. Risques

| Risque | Réponse |
|---|---|
| Le jury compare avec les anciens chiffres et trouve des écarts | la page Méthode explique chaque correction |
| L'indice de priorité est pris pour une mesure de pression humaine | limite affichée à côté du tableau |
| Le lien entre bois de feu et forêt est présenté comme prouvé | aucune corrélation affichée, limite écrite |
| Trop de contenu par page | un message principal par page, le reste en détail |
