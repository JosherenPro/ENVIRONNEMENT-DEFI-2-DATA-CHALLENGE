"""Données de l'écran unique (`/ecran`), pensé pour un affichage sans défilement.

Les indicateurs viennent tels quels de `kpi/`. Ce module les rassemble avec le
fond de carte (`donnees/geo/`) et la fiche de calcul montrée dans l'onglet
« Méthode et données ».
"""

from __future__ import annotations

import functools

import kpi
from axes.cartographie import frontieres, indicateurs as ind

INDICATEURS = ("E1", "C1", "C3", "F1", "F2", "Z1", "Z2", "Z8")

_WDI = "06_indicateurs_multi_sectoriels.csv"
_ZONES = "01_zones_protegees_forets_classees.csv"
_COLONNES_WDI = "Indicator Code, Year, Value"

#: une ligne par chiffre affiché : (nom, formule, fichiers, colonnes et codes, limite)
METHODE = [
    ("Accès à l'électricité",
     "Valeur lue directement pour 2022. Villes et campagnes : même fichier, codes urbain et rural.",
     _WDI, f"{_COLONNES_WDI} · EG.ELC.ACCS.ZS, EG.ELC.ACCS.UR.ZS, EG.ELC.ACCS.RU.ZS",
     "Aucune donnée par région ni par préfecture."),
    ("Population sans cuisson propre",
     "100 − accès à la cuisson propre (2022). Personnes : population × ce taux / 100.",
     _WDI, f"{_COLONNES_WDI} · EG.CFT.ACCS.ZS, SP.POP.TOTL",
     "Le charbon de bois compte aussi, pas seulement le bois."),
    ("Combustible de cuisson",
     "Part des ménages par combustible principal, enquête de 2017.",
     _WDI, f"{_COLONNES_WDI} · SG.COK.WOOD.ZS, SG.COK.CHCO.ZS, SG.COK.LPGN.ZS, "
           "SG.COK.ELEC.ZS, SG.COK.STRW.ZS",
     "Deux enquêtes seulement, 2014 et 2017."),
    ("Forêt perdue",
     "Surface 2021 − surface 1990. Part : perte / surface 1990 × 100.",
     _WDI, f"{_COLONNES_WDI} · AG.LND.FRST.K2",
     "Série en ligne droite entre quelques points. Aucun lien de cause avec l'électricité."),
    ("Aires protégées recensées",
     "Somme des surfaces des contours. Part : somme / surface des terres × 100.",
     f"{_ZONES} ; {_WDI}", "etab_nom, geometry ; AG.LND.TOTL.K2",
     "Le fichier ne couvre pas tout le réseau compté par la Banque mondiale."),
    ("Surface par préfecture et par région",
     "Somme des surfaces des sites de chaque préfecture ou région.",
     _ZONES, "prefecture_nom_bdd, region_nom_bdd, etab_creation_date, geometry",
     "Surface protégée, et non surface de forêt réellement couverte."),
    ("Valeurs récentes",
     "Affichées à côté des valeurs du défi, jamais mélangées à leur calcul.",
     "complements/banque_mondiale.csv (API Banque mondiale)", "iso3, code, annee, valeur",
     "La Banque mondiale a aussi corrigé des années passées."),
]


def _anneaux(anneaux) -> list:
    return [[[round(x, 4), round(y, 4)] for x, y in anneau] for anneau in anneaux]


def _carte(lignes: list[dict]) -> dict:
    """Préfectures chiffrées, régions et sites protégés."""
    sites_table = ind.table_sites()
    contours = ind.contours()
    sites = [{"nom": str(s["site"]), "region": str(s["region"]),
              "prefecture": str(s["prefecture"]), "km2": float(s["superficie_km2"]),
              "date": str(s["date"]), "documente": bool(s["documente"]),
              "lon": float(s["lon"]), "lat": float(s["lat"]),
              "contour": [[round(float(x), 4), round(float(y), 4)]
                          for x, y in contours.get(s["site"], [])]}
             for _, s in sites_table.iterrows()]

    chiffres = {frontieres._clef(p["prefecture"]): p for p in lignes}
    centres = frontieres.centroides("prefectures")
    prefectures = []
    for nom, clef, anneaux in frontieres.charger("prefectures"):
        ligne = chiffres.get(clef)
        region = ligne["region"] if ligne else (
            frontieres.contient(*centres[nom], "regions") or "").removesuffix(" Region")
        prefectures.append({
            "nom": ligne["prefecture"] if ligne else nom, "region": region,
            "km2": ligne["km2"] if ligne else 0.0, "sites": ligne["sites"] if ligne else 0,
            "anneaux": _anneaux(anneaux)})

    regions = [{"nom": nom.removesuffix(" Region"), "anneaux": _anneaux(a)}
               for nom, _clef, a in frontieres.charger("regions")]
    return {"prefectures": prefectures, "regions": regions, "sites": sites}


@functools.lru_cache(maxsize=1)
def construire() -> dict:
    tous = kpi.construire()
    return {"kpi": {i: tous[i] for i in INDICATEURS},
            "methode": [dict(zip(("nom", "formule", "fichiers", "colonnes", "limite"), m))
                        for m in METHODE],
            "carte": _carte(tous["Z8"]["detail"]["prefectures"])}
