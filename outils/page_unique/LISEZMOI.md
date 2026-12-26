# Code de la page unique

Le code qui produit le tableau de bord « Énergie et forêts au Togo » : un seul écran,
sans défilement, avec un onglet « Méthode et données ».

## Lancer

Python 3.12 ou plus.

```bash
pip install -r requirements.txt
```

```bash
uvicorn main:app
```

Puis ouvrir http://localhost:8000. La carte et les polices demandent une connexion internet.

## Où est quoi

| Chemin | Rôle |
|---|---|
| `main.py` | serveur (FastAPI) : la page, ses données et les téléchargements |
| `ecran.py` | rassemble les chiffres et la carte affichés |
| `kpi/` | calcul des indicateurs |
| `axes/`, `figures/` | calculs par thème et tables téléchargeables |
| `donnees/` | fichiers de données et leur lecture |
| `static/ecran.html`, `static/css/`, `static/js/ecran.js` | la page |
| `static/js/plotly.min.js`, `static/vendor/leaflet/` | bibliothèques de graphiques et de carte |

Sources des fichiers complémentaires : `donnees/complements/SOURCES.md`.
