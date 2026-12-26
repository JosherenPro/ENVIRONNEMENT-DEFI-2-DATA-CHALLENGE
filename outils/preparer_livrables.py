"""Assemble `livrables/` : le code de la page unique et le dictionnaire des KPI.

    python3 outils/preparer_livrables.py

Le code est une copie : relancer ce script après toute modification de la page.
"""

from __future__ import annotations

import shutil
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
LIVRABLES = RACINE / "livrables"
CODE = LIVRABLES / "code_page_unique"

DOSSIERS = ("axes", "donnees", "figures", "kpi", "static/vendor")
FICHIERS = ("ecran.py", "requirements.txt", "static/ecran.html", "static/css/atlas.css",
            "static/css/ecran.css", "static/js/ecran.js", "static/js/plotly.min.js",
            "static/favicon.svg", "static/logo-datalab.svg")


def assembler() -> None:
    shutil.rmtree(CODE, ignore_errors=True)
    for dossier in DOSSIERS:
        shutil.copytree(RACINE / dossier, CODE / dossier,
                        ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    for fichier in FICHIERS:
        (CODE / fichier).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(RACINE / fichier, CODE / fichier)
    for fichier in ("main.py", "LISEZMOI.md"):
        shutil.copy2(RACINE / "outils" / "page_unique" / fichier, CODE / fichier)
    shutil.copy2(RACINE / "Dictionnaire_KPI_Defi2.pdf", LIVRABLES)


if __name__ == "__main__":
    assembler()
    print(f"{sum(f.is_file() for f in CODE.rglob('*'))} fichiers dans {CODE.relative_to(RACINE)}")
