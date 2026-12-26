"""L'écran unique : ses chiffres sont ceux des KPI, et l'ancien tableau reste en place."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import kpi  # noqa: E402
from main import app  # noqa: E402

client = TestClient(app)


def test_page_distincte_du_tableau_de_bord():
    ecran = client.get("/ecran")
    accueil = client.get("/")
    assert ecran.status_code == accueil.status_code == 200
    assert "js/ecran.js" in ecran.text
    assert "js/ecran.js" not in accueil.text and 'data-page="overview"' in accueil.text


@pytest.mark.parametrize("chemin", ["/static/css/ecran.css", "/static/js/ecran.js",
                                    "/static/vendor/leaflet/leaflet.js",
                                    "/static/vendor/leaflet/leaflet.css",
                                    "/ecran/dictionnaire.pdf",
                                    "/ecran/livrables/methodologie.pdf",
                                    "/ecran/livrables/methodologie.docx",
                                    "/ecran/livrables/notebook.ipynb"])
def test_fichiers_servis(chemin):
    assert client.get(chemin).status_code == 200


def test_chiffres_identiques_aux_kpi():
    servis = client.get("/api/ecran").json()["kpi"]
    reference = kpi.construire()
    for cle, fiche in servis.items():
        assert fiche["valeur"] == reference[cle]["valeur"], cle
        assert fiche["annee"] == reference[cle]["annee"], cle


def test_carte_coherente_avec_la_surface_protegee():
    reponse = client.get("/api/ecran").json()
    carte = reponse["carte"]
    # aucune préfecture ne se perd entre le fichier des sites et le fond de carte
    assert sum(p["km2"] for p in carte["prefectures"]) == pytest.approx(
        reponse["kpi"]["Z2"]["valeur"], abs=0.5)
    assert sum(p["sites"] for p in carte["prefectures"]) == reponse["kpi"]["Z1"]["valeur"]
    assert len(carte["sites"]) == reponse["kpi"]["Z1"]["valeur"]
    assert {p["region"] for p in carte["prefectures"]} == {r["nom"] for r in carte["regions"]}
    # tout site retrouve sa préfecture, au nom exact ou par son début (Kpendjal-Ouest)
    noms = [p["nom"] for p in carte["prefectures"]]
    for site in carte["sites"]:
        assert any(site["prefecture"].startswith(n) for n in noms), site["prefecture"]
