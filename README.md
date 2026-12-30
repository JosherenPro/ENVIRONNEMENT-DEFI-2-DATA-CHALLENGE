# Atlas Énergie-Forêt Togo

Tableau de bord du Défi 2 « Environnement » (Togo AI Lab) : électricité, cuisson,
forêts, émissions, climat et aires protégées, avec 40 indicateurs, des cartes,
un simulateur et des recommandations.

Application FastAPI + HTML/CSS/JavaScript, graphiques Plotly.

## Lancer en local

Python 3.12 ou plus.

```bash
pip install -r requirements.txt
uvicorn main:app
```

Puis ouvrir http://localhost:8000.

## Tests

```bash
pip install pytest httpx
pytest
```

## Contenu

| Chemin | Rôle |
|---|---|
| `main.py` | serveur et API |
| `axes/`, `figures/` | calculs et graphiques |
| `kpi/` | les 40 indicateurs |
| `donnees/` | données et chargement |
| `static/` | interface |
| `Dictionnaire_KPI_Defi2.pdf` | définition et source de chaque indicateur |
| `Rapport_Defi2.pptx`, `Rapport_Defi2.pdf` | présentation des résultats, en PowerPoint et en PDF |

## Données

Données du défi (portail opendata Togo), complétées par la Banque mondiale, NASA POWER et Our World in Data.
Détails des sources et licences : [donnees/complements/SOURCES.md](donnees/complements/SOURCES.md).
