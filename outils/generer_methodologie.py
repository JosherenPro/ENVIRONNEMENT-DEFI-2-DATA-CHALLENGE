"""Produit Methodologie_KPI_Defi2.docx et .pdf à partir des chiffres calculés.

    python3 outils/generer_methodologie.py [adresse_du_tableau_de_bord]

Demande `python-docx`, `pandoc` et Google Chrome ou Chromium (le PDF reprend le contenu du document Word).
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
ICI = RACINE / "livrables"
sys.path.insert(0, str(RACINE))

import kpi  # noqa: E402

from docx import Document  # noqa: E402
from docx.enum.table import WD_TABLE_ALIGNMENT  # noqa: E402
from docx.opc.constants import RELATIONSHIP_TYPE  # noqa: E402
from docx.oxml import OxmlElement  # noqa: E402
from docx.oxml.ns import qn  # noqa: E402
from docx.shared import Cm, Pt, RGBColor  # noqa: E402

VERT = RGBColor(0x0B, 0x4A, 0x3F)
WDI = "06_indicateurs_multi_sectoriels.csv"
ZONES = "01_zones_protegees_forets_classees.csv"
PORTAIL = "https://opendata.gouv.tg/fr/datasets/"
L_WDI = PORTAIL + ("donnees-ouvertes-multi-sectorielles-economie-social-environnement-sante-"
                   "education-developpement-et-energie-au-togo/")
L_ZONES = PORTAIL + "donnees-ouvertes-sur-les-zones-protegees-forets-classees-au-togo/"
L_BM = "https://donnees.banquemondiale.org/pays/togo"
L_GEO = "https://www.geoboundaries.org/"


def fr(v: float, d: int = 1) -> str:
    return f"{v:,.{d}f}".replace(",", "\u00a0").replace(".", ",")


# ---------------------------------------------------------------- mise en forme
def fond(cellule, couleur: str) -> None:
    ombre = OxmlElement("w:shd")
    ombre.set(qn("w:val"), "clear")
    ombre.set(qn("w:fill"), couleur)
    cellule._tc.get_or_add_tcPr().append(ombre)


def lien(paragraphe, adresse: str, texte: str) -> None:
    rid = paragraphe.part.relate_to(adresse, RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    hyper = OxmlElement("w:hyperlink")
    hyper.set(qn("r:id"), rid)
    run = OxmlElement("w:r")
    style = OxmlElement("w:rPr")
    couleur = OxmlElement("w:color")
    couleur.set(qn("w:val"), "1F5FA8")
    souligne = OxmlElement("w:u")
    souligne.set(qn("w:val"), "single")
    style.append(couleur)
    style.append(souligne)
    run.append(style)
    t = OxmlElement("w:t")
    t.text = texte
    run.append(t)
    hyper.append(run)
    paragraphe._p.append(hyper)


def tableau(doc, lignes: list[list], largeurs: list[float], entete: bool = True, taille: float = 9):
    """Une cellule peut être un texte, ou un couple (texte, adresse) pour un lien."""
    t = doc.add_table(rows=len(lignes), cols=len(largeurs))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for colonne, largeur in zip(t._tbl.tblGrid.findall(qn("w:gridCol")), largeurs):
        colonne.set(qn("w:w"), str(int(Cm(largeur).inches * 1440)))
    for i, ligne in enumerate(lignes):
        for j, valeur in enumerate(ligne):
            c = t.cell(i, j)
            c.width = Cm(largeurs[j])
            p = c.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            if isinstance(valeur, tuple):
                lien(p, valeur[1], valeur[0])
            else:
                run = p.add_run(str(valeur))
                run.font.size = Pt(taille)
                run.bold = entete and i == 0
            if entete and i == 0:
                fond(c, "E3EFE8")
            elif not entete and j == 0:
                fond(c, "F1F5F3")
                p.runs[0].bold = True
    else:
        # pas de ligne d'en-tête : Word (et pandoc) ne doivent pas traiter la première à part
        aspect = t._tbl.tblPr.find(qn("w:tblLook"))
        if aspect is not None:
            aspect.set(qn("w:firstRow"), "0")
            aspect.set(qn("w:val"), "0000")
    if entete:
        repete = OxmlElement("w:tblHeader")
        t.rows[0]._tr.get_or_add_trPr().append(repete)
    for ligne in t.rows:
        ligne._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    return t


def titre(doc, texte: str, niveau: int = 1) -> None:
    h = doc.add_heading(texte, level=niveau)
    for r in h.runs:
        r.font.color.rgb = VERT
        r.font.name = "Arial"


def fiche(doc, nom: str, champs: list[tuple[str, str]]) -> None:
    titre(doc, nom, 2)
    tableau(doc, [list(c) for c in champs], [3.8, 13.2], entete=False)


# --------------------------------------------------------------------- contenu
def construire(adresse: str | None) -> Document:
    k = kpi.construire()
    e1, c1, c3, f1, f2 = k["E1"], k["C1"], k["C3"], k["F1"], k["F2"]
    z1, z2, z8 = k["Z1"], k["Z2"], k["Z8"]
    e = e1["detail"]["annee_choisie"]
    pop = c1["detail"]["personnes"] / c1["valeur"] * 100
    f_d, f_fin = f2["detail"]["surface_debut_km2"], f2["detail"]["surface_fin_km2"]
    z = z2["detail"]
    sans_date = k["Z4"]["valeur"]

    doc = Document()
    s = doc.sections[0]
    s.page_height, s.page_width = Cm(29.7), Cm(21)
    s.left_margin = s.right_margin = Cm(2)
    s.top_margin = s.bottom_margin = Cm(1.8)
    normal = doc.styles["Normal"]
    normal.font.name, normal.font.size = "Arial", Pt(10)

    titre(doc, "Méthodologie des indicateurs", 0)
    p = doc.add_paragraph("Togo AI Lab · Data Challenge, Défi 2 « Environnement »\n"
                          "Tableau de bord « Énergie et forêts au Togo » · version du 26/12/2026")
    if adresse:
        p.add_run("\nAdresse : ")
        lien(p, adresse, adresse)

    titre(doc, "1. Indicateurs retenus")
    tableau(doc, [
        ["N°", "Indicateur", "Valeur", "Année", "Jeux de données"],
        ["1", "Accès à l'électricité", f"{fr(e1['valeur'])} %", e1["annee"], "Indicateurs multisectoriels"],
        ["2", "Population sans cuisson propre", f"{fr(c1['valeur'])} %", c1["annee"], "Indicateurs multisectoriels"],
        ["3", "Forêt perdue", f"{fr(abs(f2['valeur']), 0)} km²", f2["annee"], "Indicateurs multisectoriels"],
        ["4", "Aires protégées recensées", f"{fr(z2['valeur'], 0)} km²", "sans date",
         "Zones protégées × indicateurs multisectoriels × limites administratives"],
    ], [1, 4.6, 2.4, 2.2, 6.8])

    titre(doc, "2. Fiches des indicateurs")
    fiche(doc, "Indicateur 1 : accès à l'électricité", [
        ("Définition", "Part de la population qui a l'électricité."),
        ("Jeux croisés", "Aucun croisement : un seul jeu."),
        ("Fichier", WDI),
        ("Colonnes", "Indicator Code (filtre), Year, Value"),
        ("Codes", "EG.ELC.ACCS.ZS (pays), EG.ELC.ACCS.UR.ZS (villes), EG.ELC.ACCS.RU.ZS (campagnes)"),
        ("Formule", "Accès (%) = Value, pour Indicator Code = EG.ELC.ACCS.ZS et Year = 2022. Lecture directe."),
        ("Résultat", f"Pays {fr(e1['valeur'])} % · villes {fr(e['urbain'])} % · campagnes {fr(e['rural'])} % (2022)"),
        ("Valeur récente", f"{fr(e1['mise_a_jour']['valeur'])} % en {e1['mise_a_jour']['annee']} "
                           "(API Banque mondiale), affichée à part."),
        ("Limites", "Aucune donnée par région ni par préfecture."),
    ])
    fiche(doc, "Indicateur 2 : population sans cuisson propre", [
        ("Définition", "Part de la population sans combustibles ni équipements de cuisson propres."),
        ("Jeux croisés", "Un seul fichier, deux séries : accès à la cuisson propre et population totale."),
        ("Fichier", WDI),
        ("Colonnes", "Indicator Code (filtre), Year, Value"),
        ("Codes", "EG.CFT.ACCS.ZS, SP.POP.TOTL"),
        ("Formules", "Part (%) = 100 − EG.CFT.ACCS.ZS (2022)\nPersonnes = SP.POP.TOTL (2022) × Part / 100"),
        ("Calcul", f"100 − {fr(100 - c1['valeur'])} = {fr(c1['valeur'])} %\n"
                   f"{fr(pop, 0)} × {fr(c1['valeur'])} / 100 = {fr(c1['detail']['personnes'], 0)} personnes"),
        ("Valeur récente", f"{fr(c1['mise_a_jour']['valeur'])} % en {c1['mise_a_jour']['annee']}, affichée à part."),
        ("Limites", "Le charbon de bois compte comme cuisson non propre, pas seulement le bois."),
    ])
    fiche(doc, "Indicateur 3 : forêt perdue", [
        ("Définition", "Baisse de la surface forestière entre 1990 et 2021."),
        ("Jeux croisés", "Aucun croisement : un seul jeu."),
        ("Fichier", WDI),
        ("Colonnes", "Indicator Code (filtre), Year, Value"),
        ("Codes", "AG.LND.FRST.K2 (surface forestière, km²)"),
        ("Formules", "Perte (km²) = surface 2021 − surface 1990\nPerte (%) = Perte / surface 1990 × 100"),
        ("Calcul", f"{fr(f_fin)} − {fr(f_d)} = {fr(f2['valeur'])} km²\n"
                   f"{fr(f2['valeur'])} / {fr(f_d)} × 100 = {fr(f2['detail']['perte_pct'])} %"),
        ("Valeur récente", f"Surface de {fr(f1['mise_a_jour']['valeur'], 0)} km² en {f1['mise_a_jour']['annee']} "
                           "selon la série à jour, calculée autrement. Non comparable à la série du défi."),
        ("Limites", "Série en droites entre quelques points de mesure. Aucune donnée ne relie ce recul "
                    "au manque d'électricité."),
    ])
    fiche(doc, "Indicateur 4 : aires protégées recensées", [
        ("Définition", "Surface totale des forêts classées et zones protégées du fichier du défi."),
        ("Jeux croisés", "Zones protégées (contours) × indicateurs multisectoriels (surface des terres) "
                         "× limites administratives (carte)."),
        ("Fichiers", f"{ZONES}\n{WDI}\ntogo-prefectures.geojson"),
        ("Colonnes", "etab_nom, region_nom_bdd, prefecture_nom_bdd, etab_creation_date, geometry ; "
                     "Indicator Code, Year, Value ; shapeName"),
        ("Formules", "x (km) = longitude × 111,32 × cos(latitude moyenne du contour)\n"
                     "y (km) = latitude × 110,57\n"
                     "Aire d'un contour = |Σ (xᵢ·yᵢ₊₁ − xᵢ₊₁·yᵢ)| / 2\n"
                     "Surface d'un site = contour extérieur − trous, arrondie à 0,01 km²\n"
                     "Total = Σ surfaces des sites\n"
                     "Part des terres (%) = Total / AG.LND.TOTL.K2 × 100"),
        ("Calcul", f"{z1['valeur']} sites : {fr(z2['valeur'])} km²\n"
                   f"{fr(z2['valeur'])} / {fr(z['terres_km2'], 0)} × 100 = {fr(z['part_terres_pct'], 2)} % "
                   f"des terres ({z['annee_terres']})"),
        ("Comparaison", f"La Banque mondiale (ER.LND.PTLD.ZS) compte {fr(z['banque_mondiale_pct'])} % des terres "
                        f"protégées en {z['annee_banque_mondiale']}. Le fichier n'en couvre qu'une petite partie, "
                        "d'où le mot « recensées »."),
        ("Limites", f"{sans_date} sites sur {z1['valeur']} sans date de classement. Surface juridique protégée, "
                    "et non forêt réellement debout. Projection locale, erreur attendue sous 1 %."),
    ])

    titre(doc, "3. Figures, tableau et carte de l'écran")
    tableau(doc, [
        ["Élément", "Données", "Calcul"],
        ["Courbes d'accès à l'électricité", "EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS, 1998-2022", "Aucun."],
        ["Courbe de la surface de forêt", "AG.LND.FRST.K2, 1990-2021", "Aucun."],
        [f"Barres des combustibles de cuisson ({c3['annee']})",
         "SG.COK.WOOD.ZS, .CHCO.ZS, .LPGN.ZS, .ELEC.ZS, .STRW.ZS (% des ménages)",
         f"Aucun. Bois + charbon de bois : {fr(c3['detail']['bois_et_charbon'])} %."],
        ["Tableau par préfecture", "prefecture_nom_bdd, geometry",
         "Somme des surfaces, nombre de sites. Dernière ligne : total des autres préfectures."],
        ["Carte", "Mêmes données, jointes à geoBoundaries par le nom de la préfecture "
                  "(« Kpendjal-Ouest » rattaché à « Kpendjal »)",
         "Couleur : surface protégée ou nombre de sites. Contours des sites, total par région."],
    ], [4, 7.5, 5.5])
    trois = z8["detail"]["prefectures"][:3]
    doc.add_paragraph(
        "Les trois préfectures les plus couvertes sont "
        + ", ".join(f"{p['prefecture']} ({fr(p['km2'])} km²)" for p in trois)
        + f" : {fr(z8['detail']['part_pct'], 0)} % de la surface recensée.")
    doc.add_paragraph("Les filtres région et préfecture ne changent que les aires protégées, le tableau et "
                      "la carte : les autres indicateurs n'existent qu'au niveau national.")

    titre(doc, "4. Jeux de données et provenance")
    tableau(doc, [
        ["Jeu", "Fichier", "Source", "Lien"],
        ["Indicateurs multisectoriels", WDI, "Banque mondiale (WDI), via opendata.gouv.tg", ("opendata.gouv.tg", L_WDI)],
        ["Zones protégées et forêts classées", ZONES, "opendata.gouv.tg", ("opendata.gouv.tg", L_ZONES)],
        ["Valeurs récentes", "banque_mondiale.csv", "API Banque mondiale, CC BY 4.0, consultée le 21/12/2026",
         ("banquemondiale.org", L_BM)],
        ["Limites administratives", "togo-prefectures.geojson, togo-regions.geojson", "geoBoundaries, CC BY 4.0",
         ("geoboundaries.org", L_GEO)],
    ], [3.4, 5.4, 4.4, 3.8])

    titre(doc, "5. Traitements communs")
    for texte in (
        "La ligne d'étiquettes HXL en tête du fichier multisectoriel est retirée ; Year et Value sont "
        "convertis en nombres.",
        "Certains codes sont répétés jusqu'à trois fois par année : une seule ligne est gardée par couple "
        "(Indicator Code, Year). Les répétitions ont la même valeur.",
        "Les valeurs récentes ne sont jamais mélangées aux séries du défi.",
        "Les calculs gardent toutes les décimales, sauf la surface de chaque site (0,01 km²). "
        "L'arrondi se fait à l'affichage.",
    ):
        doc.add_paragraph(texte, style="List Bullet")

    titre(doc, "6. Ce que les données ne permettent pas de dire")
    for texte in (
        "Qu'un manque d'électricité cause le recul de la forêt.",
        "Combien de forêt a été perdue dans chaque site ou préfecture : aucun historique des contours.",
        "Quel est l'accès à l'électricité ou à la cuisson propre d'une région ou d'une préfecture.",
    ):
        doc.add_paragraph(texte, style="List Bullet")

    titre(doc, "7. Reproduire les calculs")
    doc.add_paragraph("Le notebook Notebook_analyse_KPI_Defi2.ipynb recalcule les quatre indicateurs à partir "
                      "des fichiers bruts et vérifie qu'ils sont identiques à ceux du tableau de bord.")
    return doc


CSS_PDF = """
@page { size: A4; margin: 1.6cm 1.9cm; @bottom-right { content: counter(page) " / " counter(pages); font: 8pt Arial; color: #666; } }
body { font-family: Arial, "Liberation Sans", sans-serif; font-size: 10pt; line-height: 1.34; color: #111; }
h1, h2, h3 { color: #0B4A3F; break-after: avoid; }
h1 { font-size: 14pt; margin: 13pt 0 5pt; }
h2 { font-size: 11.5pt; margin: 10pt 0 4pt; }
header h1 { font-size: 21pt; margin: 0 0 4pt; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.8pt; margin: 4pt 0 8pt; }
th, td { border: 0.6pt solid #b9c7c0; padding: 3pt 5pt; vertical-align: top; text-align: left; overflow-wrap: anywhere; }
th { background: #E3EFE8; }
tr { break-inside: avoid; }
td p, th p { margin: 0; }
table.fiche td:first-child { background: #F1F5F3; font-weight: bold; }
a { color: #1F5FA8; }
"""


def ecrire_pdf(docx: Path) -> Path:
    corps = subprocess.run(["pandoc", str(docx), "-t", "html5", "--shift-heading-level-by=0"],
                           check=True, capture_output=True, text=True, timeout=120).stdout
    # les fiches (tableaux sans en-tête) ont leur première colonne grisée
    morceaux = corps.split("<table")
    corps = morceaux[0] + "".join(("<table" if "<thead" in m.split("</table>")[0] else '<table class="fiche"') + m
                                  for m in morceaux[1:])
    page = ('<!doctype html><html lang="fr"><meta charset="utf-8"><title>Méthodologie des indicateurs</title>'
            f'<style>{CSS_PDF}</style><header><h1>Méthodologie des indicateurs</h1></header>{corps}</html>')
    chrome = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))))
    pdf = docx.with_suffix(".pdf")
    with tempfile.TemporaryDirectory() as dossier:
        source = Path(dossier) / "page.html"
        source.write_text(page, encoding="utf-8")
        subprocess.run([chrome, "--headless", "--disable-gpu", f"--user-data-dir={dossier}/profil",
                        "--no-pdf-header-footer", f"--print-to-pdf={pdf}", source.as_uri()],
                       check=True, capture_output=True, timeout=180)
    return pdf


if __name__ == "__main__":
    sortie = ICI / "Methodologie_KPI_Defi2.docx"
    construire(sys.argv[1] if len(sys.argv) > 1 else None).save(sortie)
    print(sortie.name, "et", ecrire_pdf(sortie).name)
