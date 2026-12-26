"""Serveur de la page unique « Énergie et forêts au Togo ».

    pip install -r requirements.txt
    uvicorn main:app

puis ouvrir http://localhost:8000.
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

import ecran
import figures
import kpi
from kpi import complements

ICI = Path(__file__).resolve().parent
#: documents remis avec le code, dans le dossier parent
DOCUMENTS = {"methodologie.pdf": "Methodologie_KPI_Defi2.pdf",
             "methodologie.docx": "Methodologie_KPI_Defi2.docx",
             "notebook.ipynb": "Notebook_analyse_KPI_Defi2.ipynb"}

app = FastAPI()
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.mount("/static", StaticFiles(directory=ICI / "static"), name="static")


@app.get("/", response_class=HTMLResponse)
@app.get("/ecran", response_class=HTMLResponse)
def page():
    return (ICI / "static" / "ecran.html").read_text(encoding="utf-8")


@app.get("/api/ecran")
def donnees_de_la_page():
    return JSONResponse(ecran.construire())


def _document(fichier: str, **options):
    chemin = ICI.parent / fichier
    if not chemin.is_file():
        raise HTTPException(404, "Document absent de ce dossier.")
    return FileResponse(chemin, **options)


@app.get("/ecran/livrables/{nom}")
def livrable(nom: str):
    if nom not in DOCUMENTS:
        raise HTTPException(404, "Document inconnu.")
    return _document(DOCUMENTS[nom], filename=DOCUMENTS[nom])


@app.get("/ecran/dictionnaire.pdf")
def dictionnaire():
    return _document("Dictionnaire_KPI_Defi2.pdf", media_type="application/pdf")


def _tous_les_kpi() -> pd.DataFrame:
    lignes = []
    for cle, f in kpi.construire().items():
        maj = f["mise_a_jour"] or {}
        lignes.append({"id": cle, "nom": f["nom"], "valeur": f["valeur"], "unite": f["unite"],
                       "annee": f["annee"], "sources": " ".join(f["sources"]),
                       "mise_a_jour_valeur": maj.get("valeur"),
                       "mise_a_jour_annee": maj.get("annee"),
                       "mise_a_jour_mesure": maj.get("mesure"), "limite": f["limite"]})
    return pd.DataFrame(lignes)


#: les seuls jeux proposés au téléchargement par la page
EXPORTS = {"kpi": _tous_les_kpi, "electricite": figures._electricite,
           "biomasse": figures._biomasse, "zones_protegees": figures._sites,
           "banque_mondiale": complements._banque_mondiale}


@app.get("/api/export/{jeu}.csv")
def export(jeu: str):
    if jeu not in EXPORTS:
        raise HTTPException(404, "Jeu inconnu.")
    table = EXPORTS[jeu]()
    if table.index.name or isinstance(table.index, pd.MultiIndex):
        table = table.reset_index()
    return Response(table.to_csv(index=False), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{jeu}.csv"'})
