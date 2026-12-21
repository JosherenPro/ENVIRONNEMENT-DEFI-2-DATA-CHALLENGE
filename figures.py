"""Registre des figures Plotly du tableau de bord.

Une entrée par conteneur de la page. Chaque entrée est une fonction qui reçoit
l'état des filtres et renvoie une figure Plotly, construite par les modules
d'axe de `axes/` — les mêmes que ceux des notebooks, pas une seconde
implémentation.

Le client demande une figure par son identifiant de conteneur :

    GET /api/figure/ch-elec?annee=2022

Les tables de travail de chaque axe sont chargées une fois et gardées en
mémoire : elles ne dépendent d'aucun filtre, seules les figures en dépendent.
"""

from __future__ import annotations

import functools
import math

import pandas as pd
import plotly.graph_objects as go

from axes import socle as dn
from axes.biomasse import indicateurs as bio_ind, visuels as bio_vis
from axes.carbone import indicateurs as car_ind, visuels as car_vis
from axes.cartographie import indicateurs as geo_ind, visuels as geo_vis
from axes.climat import indicateurs as cli_ind, visuels as cli_vis
from axes.electricite import indicateurs as ele_ind, visuels as ele_vis
import kpi
from kpi import climat as kpi_climat, electricite as kpi_electricite

design = ele_vis
design.apply_theme(default=True)


# =============================================================================
# 1. Tables de travail, chargées une fois
# =============================================================================
@functools.lru_cache(maxsize=1)
def _wdi() -> pd.DataFrame:
    return dn.load_wdi()


@functools.lru_cache(maxsize=1)
def _electricite() -> pd.DataFrame:
    return ele_ind.build_access_table(_wdi())


@functools.lru_cache(maxsize=1)
def _biomasse() -> pd.DataFrame:
    return bio_ind.build_table(_wdi())


@functools.lru_cache(maxsize=1)
def _carbone() -> tuple[pd.DataFrame, pd.Series, float]:
    inv = car_ind.charger_inventaire()
    co2 = car_ind.charger_co2_electricite()
    return inv, co2, car_ind.population(_wdi())


@functools.lru_cache(maxsize=1)
def _temperatures() -> pd.DataFrame:
    return cli_ind.charger_temperatures()


@functools.lru_cache(maxsize=1)
def _sites() -> pd.DataFrame:
    return geo_ind.table_sites()


@functools.lru_cache(maxsize=1)
def _contours() -> dict:
    return geo_ind.contours()


def sites_filtres(region: str = "Toutes", surface_min: float = 0.0,
                  sans_date: bool = False) -> pd.DataFrame:
    """Les sites retenus par la barre de filtres de la page Cartographie."""
    vue = _sites()
    if region and region != "Toutes":
        vue = vue[vue.region == region]
    vue = vue[vue.superficie_km2 >= surface_min]
    if sans_date:
        vue = vue[~vue.documente]
    return vue


# =============================================================================
# 2. Figures que les modules d'axe ne portent pas
# =============================================================================
def _fig_vide(message: str, hauteur: int = 260) -> go.Figure:
    """Cadre explicite plutôt qu'une zone blanche, quand un filtre ne rend rien."""
    fig = go.Figure()
    fig.add_annotation(text=message, showarrow=False, xref="paper", yref="paper",
                       x=0.5, y=0.5, font=dict(size=13, color=design.INK_3))
    fig.update_xaxes(visible=False)
    fig.update_yaxes(visible=False)
    fig.update_layout(height=hauteur)
    return fig


def fig_non_electrifies(hauteur: int = 150) -> go.Figure:
    """Population sans accès, en personnes — pas en pourcentage.

    Le taux monte pendant que le nombre de personnes stagne : le pays raccorde
    des foyers, mais il naît presque autant d'habitants qu'il n'en raccorde.
    C'est le chiffre d'ouverture de la page, et il dit l'inverse du taux.
    """
    tbl = _electricite()
    d = tbl[tbl.index >= 2010]
    personnes = d["pop_totale"] * (1 - d["acces_national"] / 100) / 1e6
    fig = go.Figure(go.Scatter(
        x=personnes.index, y=personnes.values, mode="lines",
        line=dict(color=design.S2, width=2), fill="tozeroy",
        fillcolor="rgba(235,104,52,0.10)",
        hovertemplate="<b>%{x}</b><br>%{y:.2f} millions sans accès<extra></extra>",
    ))
    ele_vis._marqueur_final(fig, personnes.index[-1], personnes.iloc[-1],
                            design.S2, f"{design.fr(personnes.iloc[-1], 2)} M")
    fig.update_yaxes(visible=False)
    fig.update_xaxes(showgrid=False, tickvals=[personnes.index[0], personnes.index[-1]])
    fig.update_layout(height=hauteur, margin=dict(l=6, r=70, t=10, b=24),
                      plot_bgcolor="rgba(0,0,0,0)", showlegend=False)
    return fig


def fig_trajectoire(horizon: int = 2030, hauteur: int = 300) -> go.Figure:
    """Où arrivent la ville et la campagne si le rythme récent se prolonge.

    La zone grisée marque la projection : sans elle, la ligne se lirait comme
    une mesure jusqu'à l'horizon.
    """
    tbl = _electricite()
    debut, base = 2010, dn.ANNEE_REFERENCE
    annees = list(range(debut, horizon + 1))
    fig = go.Figure()
    fig.add_vrect(x0=base, x1=horizon, fillcolor=design.GRID, opacity=0.55,
                  line_width=0, layer="below",
                  annotation_text="projection", annotation_position="top left",
                  annotation_font=dict(size=10, color=design.INK_3))
    for colonne, couleur, libelle in (("acces_national", design.S1, "National"),
                                      ("acces_rural", design.S2, "Rural")):
        observe = tbl.loc[tbl.index >= debut, colonne].dropna()
        rythme = ele_ind.pace_points(tbl, colonne, *dn.FENETRE_RYTHME)
        valeurs = [float(observe.get(a, float("nan"))) for a in annees]
        for i, a in enumerate(annees):
            if a > base:
                # le national est recomposé (KPI E6) : prolongé seul, il
                # contredirait les taux urbain et rural affichés à côté
                valeurs[i] = (kpi_electricite.projeter(a)["national"]
                              if colonne == "acces_national"
                              else min(100.0, float(observe.iloc[-1]) + rythme * (a - base)))
        fig.add_trace(go.Scatter(
            x=annees, y=valeurs, mode="lines", name=libelle,
            line=dict(color=couleur, width=2.2),
            hovertemplate="<b>%{x}</b><br>" + libelle + " : %{y:.1f} %<extra></extra>"))
        ele_vis._marqueur_final(fig, annees[-1], valeurs[-1], couleur,
                                f"{design.fr(valeurs[-1], 1)} %")
    fig.update_yaxes(range=[0, 100], ticksuffix=" %")
    fig.update_layout(height=hauteur, showlegend=True,
                      legend=dict(orientation="h", y=1.12, x=0, traceorder="normal"))
    design.titre(fig, f"Trajectoire vers l'accès universel, {debut} – {horizon}")
    return design.source(fig, "WDI · prolongement linéaire du rythme "
                              f"{dn.FENETRE_RYTHME[0]}-{dn.FENETRE_RYTHME[1]}, "
                              "hors effet de programme")


#: La page nomme les indicateurs de biomasse par leur clé de filtre, le module
#: d'axe par leur nom complet. La correspondance vit ici, à la frontière.
BIO_API = {"biomass": "biomasse", "cook": "cuisson_propre", "renew": "renouvelables",
           "biomasse": "biomasse", "cuisson_propre": "cuisson_propre",
           "renouvelables": "renouvelables"}


#: Les trois axes ne se rencontrent qu'à l'échelle nationale et annuelle : c'est
#: la seule clé commune entre dix stations, un inventaire et un taux d'accès.
CROISEMENTS = {
    "ce": ("elec", "climat", "Climat × Électrification"),
    "cc": ("carbone", "climat", "Climat × Carbone"),
    "cb": ("biomasse", "climat", "Climat × Biomasse"),
}
AXES_CROISE = {
    "climat": ("Température moyenne des 10 stations (°C)", "%{x:.2f} °C"),
    "carbone": ("Émissions par habitant (t CO₂e, hors UTCATF)", "%{x:.2f} t"),
    "elec": ("Accès à l'électricité (% de la population)", "%{x:.1f} %"),
    "biomasse": ("Population sans cuisson propre (%)", "%{x:.1f} %"),
}


def _points_croises(mesure: str = "max") -> pd.DataFrame:
    """Une ligne par année commune aux trois axes."""
    moyennes = cli_ind.moyennes_annuelles(_temperatures(), mesure)
    tbl = _electricite()
    ghg = dn.series(_wdi(), "EN.GHG.ALL.MT.CE.AR5")
    # la série `biomass` du WDI s'arrête en 2014 : croisée avec sept ans de
    # relevés, elle ne laisserait que deux points. L'accès à la cuisson propre
    # mesure la même pression et couvre toute la fenêtre.
    cuisson = dn.series(_wdi(), "EG.CFT.ACCS.ZS")
    lignes = []
    for annee in sorted(moyennes.columns):
        an = int(annee)
        if an not in tbl.index or an not in ghg.index:
            continue
        pop = tbl.loc[an, "pop_totale"]
        if an not in cuisson.index:
            continue
        lignes.append({"annee": an,
                       "climat": float(moyennes[annee].mean()),
                       "carbone": float(ghg.loc[an]) * 1e6 / pop,
                       "elec": float(tbl.loc[an, "acces_national"]),
                       # la part au bois est le complément de la cuisson propre
                       "biomasse": 100 - float(cuisson.loc[an])})
    return pd.DataFrame(lignes)


#: Les quatre grandeurs comparées, dans l'ordre d'apparition en légende. La
#: température vient en premier : c'est la référence à laquelle les trois autres
#: sont confrontées, et la page où vit cette figure est celle du climat.
SERIES_CROISEES = [
    ("climat", "Température des 10 stations"),
    ("elec", "Accès à l'électricité"),
    ("biomasse", "Population sans cuisson propre"),
    ("carbone", "Émissions par habitant"),
]


def fig_croisement(croisement: str = "ce", mesure: str = "max",
                   hauteur: int = 250) -> go.Figure:
    """Les quatre axes sur un seul dessin, en écart à leur point de départ.

    L'axe horizontal porte le temps : le plus ancien à gauche, le plus récent à
    droite. L'axe vertical porte l'**écart relatif à 2013**, en pourcentage —
    zéro signifie « au niveau de 2013 ».

    Pourquoi cette transformation. Une température en degrés, un taux en points
    et des tonnes par habitant n'ont aucune échelle commune. Les ramener à leur
    propre écart de départ en donne une, et une seule : un axe de valeur unique.
    Un double axe aurait permis de choisir les bornes, donc la pente, donc la
    conclusion.

    Pourquoi des aires. C'est la **surface** entre chaque courbe et la ligne de
    départ qui porte le message : plus elle est épaisse, plus la grandeur s'est
    éloignée de ce qu'elle était. Celle du climat reste un fil ; celle de
    l'électrification enfle d'année en année. On voit d'un coup d'œil que les
    axes ne bougent pas au même rythme, sans avoir à comparer des chiffres.

    Le paramètre `croisement` n'est plus utilisé : les trois anciens onglets sont
    réunis. Il reste accepté pour ne pas casser les adresses déjà en circulation.
    """
    pts = _points_croises(mesure)
    if pts.empty:
        return _fig_vide("Aucune année commune aux quatre séries.", hauteur)

    annees = [int(a) for a in pts["annee"]]
    couleurs = {"climat": design.S2, "elec": design.S1,
                "biomasse": design.S3, "carbone": design.S4}

    fig = go.Figure()
    # l'étiquette part à droite : à gauche elle tombait sur la graduation « 0 % »
    fig.add_hline(y=0, line=dict(color=design.LINE_2, width=1.2),
                  annotation_text=f"niveau de {annees[0]}",
                  annotation_position="top right",
                  annotation_font=dict(size=9.5, color=design.INK_3))

    for cle, libelle in SERIES_CROISEES:
        depart = float(pts[cle].iloc[0]) or 1.0
        ecart = [100 * (float(v) / depart - 1) for v in pts[cle]]
        couleur = couleurs[cle]
        fig.add_trace(go.Scatter(
            x=annees, y=ecart, mode="lines", name=libelle,
            line=dict(color=couleur, width=2.2, shape="spline", smoothing=0.6),
            fill="tozeroy", fillcolor=_transparent(couleur, 0.13),
            customdata=[[v] for v in pts[cle]],
            hovertemplate=("<b>%{x}</b><br>" + libelle
                           + " : %{y:+.1f} % vs " + str(annees[0])
                           + "<br>valeur : %{customdata[0]:.2f}<extra></extra>"),
        ))

    fig.update_xaxes(title_text=None, dtick=1, tickformat="d")
    fig.update_yaxes(title_text=f"écart à {annees[0]}, en %", ticksuffix=" %",
                     zeroline=False)
    fig.update_layout(height=hauteur, showlegend=True,
                      legend=dict(orientation="h", y=1.18, x=0, traceorder="normal"),
                      margin=dict(l=62, r=22, t=10, b=34), hovermode="x unified")
    return fig


def _transparent(hexa: str, alpha: float) -> str:
    """Couleur hexadécimale en rgba, pour un remplissage qui laisse voir dessous."""
    r, v, b = (int(hexa[i:i + 2], 16) for i in (1, 3, 5))
    return f"rgba({r},{v},{b},{alpha})"


def fig_evolution_mensuelle(station: str = "Lomé", mesure: str = "max",
                            hauteur: int = 170) -> go.Figure:
    """La série au pas mensuel, station choisie en couleur, les autres en gris.

    Une seule série porte une teinte : les neuf autres sont du contexte, pas des
    catégories. Dix couleurs distinctes seraient illisibles et invalides pour un
    daltonien.
    """
    series = cli_ind.series_mensuelles(_temperatures(), mesure)
    temps = _temperatures()
    calendrier = (temps[["annee", "mois"]].drop_duplicates()
                  .sort_values(["annee", "mois"]))
    x = list(range(len(calendrier)))
    etiquettes = [str(a) if m == 1 else "" for a, m in calendrier.itertuples(index=False)]
    fig = go.Figure()
    for ville, valeurs in series.items():
        if ville == station:
            continue
        fig.add_trace(go.Scatter(x=x, y=valeurs, mode="lines", name=ville,
                                 line=dict(color=design.LINE_2, width=1),
                                 hoverinfo="skip", showlegend=False))
    valeurs = series.get(station, [])
    fig.add_trace(go.Scatter(
        x=x, y=valeurs, mode="lines", name=station,
        line=dict(color=design.S2, width=2), showlegend=False,
        hovertemplate="<b>" + station + "</b><br>%{y:.0f} °C<extra></extra>"))
    if valeurs:
        ele_vis._marqueur_final(fig, x[-1], valeurs[-1], design.S2,
                                f"{design.fr(valeurs[-1], 0)} °C")
    fig.update_xaxes(tickvals=[i for i, e in enumerate(etiquettes) if e][::2],
                     ticktext=[e for e in etiquettes if e][::2])
    fig.update_layout(height=hauteur, margin=dict(l=44, r=64, t=10, b=26))
    return fig


def fig_foret_mini(hauteur: int = 235) -> go.Figure:
    """Le couvert forestier, en cadre réduit pour la vue d'ensemble."""
    fig = bio_vis.fig_foret(_biomasse(), hauteur=hauteur)
    fig.update_xaxes(dtick=None, nticks=5, tickangle=0)
    fig.update_layout(title=None, margin=dict(l=52, r=18, t=10, b=30))
    for annotation in list(fig.layout.annotations or []):
        annotation.visible = False
    return fig


def fig_biomasse_mini(hauteur: int = 235) -> go.Figure:
    """La part du bois dans l'énergie, en cadre réduit."""
    fig = bio_vis.fig_indicateur(_biomasse(), "biomasse", hauteur=hauteur)
    fig.update_xaxes(dtick=None, nticks=5, tickangle=0)
    fig.update_layout(title=None, margin=dict(l=44, r=18, t=10, b=30))
    for annotation in list(fig.layout.annotations or []):
        annotation.visible = False
    return fig


# =============================================================================
# 3. Repère d'année
# =============================================================================
def marquer_annee(figure: go.Figure, annee: int | None,
                  format_valeur=lambda v: design.fr(v, 1) + " %") -> go.Figure:
    """Pose un repère vertical sur l'année choisie et chiffre chaque courbe.

    Le sélecteur d'année ne doit pas agir que sur les cartes d'indicateurs : sans
    repère sur la figure, rien ne relie le chiffre affiché au point de la courbe
    dont il sort.

    Le trait reste en couleur de filet — c'est un repère de lecture, pas une
    série. Ce sont les points, dans la teinte de leur courbe, qui portent
    l'information.
    """
    if annee is None:
        return figure
    figure.add_vline(x=annee, line=dict(color=design.LINE_2, width=1, dash="dot"),
                     layer="below")
    for trace in figure.data:
        # les traces d'un seul point sont les marqueurs de fin posés par le
        # module d'axe : les repérer une seconde fois n'apporterait rien
        if trace.type != "scatter" or trace.x is None or len(trace.x) < 2:
            continue
        valeurs = {int(x): y for x, y in zip(trace.x, trace.y) if y is not None}
        if annee not in valeurs:
            continue
        couleur = (trace.line.color if trace.line and trace.line.color
                   else design.S1)
        figure.add_trace(go.Scatter(
            x=[annee], y=[valeurs[annee]], mode="markers",
            marker=dict(size=10, color=couleur,
                        line=dict(color=design.SURFACE, width=2.5)),
            showlegend=False, hoverinfo="skip", name=f"{trace.name} · {annee}",
        ))
    return figure


def surligner_barre(figure: go.Figure, annee: int | None,
                    couleur: str | None = None) -> go.Figure:
    """Détache la barre de l'année choisie, les autres passant en retrait.

    Sur vingt-cinq barres de même teinte, un simple changement de couleur ne se
    voit pas : les autres perdent aussi en opacité.
    """
    if annee is None or not figure.data:
        return figure
    barre = figure.data[0]
    if barre.type != "bar" or barre.x is None:
        return figure
    accent = couleur or design.ACCENT
    base = barre.marker.color if isinstance(barre.marker.color, str) else design.S1
    figure.data[0].marker.color = [accent if int(x) == annee else base for x in barre.x]
    figure.data[0].marker.opacity = [1 if int(x) == annee else 0.45 for x in barre.x]
    return figure


# =============================================================================
# 4. Thème sombre
# =============================================================================
#: Correspondance jeton clair → jeton sombre, reprise telle quelle de la feuille
#: de style. Les teintes de série changent aussi : sur fond sombre, le bleu et
#: l'orange clairs vibrent et perdent en lisibilité.
SOMBRE = {
    design.PAPER: "#0D1012", design.SURFACE: "#12161A", design.SURFACE_2: "#181D21",
    design.LINE: "#242B30", design.LINE_2: "#394248", design.GRID: "#1D2328",
    design.INK: "#F1F4F2", design.INK_2: "#AFB9B4", design.INK_3: "#7E8A85",
    design.ACCENT: "#3FBE9E",
    design.S1: "#3987e5", design.S2: "#d95926", design.S3: "#199e70", design.S4: "#c98500",
    # limites administratives : le rapport clair/fond s'inverse en sombre
    geo_vis.TRAIT_PREFECTURE: "#3F4A50", geo_vis.TRAIT_REGION: "#8B978F",
}
#: Les remplissages sont écrits en rgba dans les figures : la substitution par
#: jeton ne les atteint pas, il faut les traiter à part.
SOMBRE_RGBA = {
    "rgba(42,120,214,0.42)": "rgba(57,135,229,0.40)",
    "rgba(235,104,52,0.10)": "rgba(217,89,38,0.16)",
    # la carte pose un voile blanc sous sa légende et sous les noms de région :
    # non traduit, il restait une plaque claire au milieu du fond sombre
    "rgba(255,255,255,0.85)": "rgba(18,22,26,0.88)",
    "rgba(255,255,255,0.55)": "rgba(18,22,26,0.62)",
}


def _teindre(valeur):
    """Remplace récursivement les couleurs claires par leurs équivalents sombres."""
    if isinstance(valeur, str):
        return SOMBRE.get(valeur, SOMBRE_RGBA.get(valeur, valeur))
    if isinstance(valeur, (list, tuple)):
        return [_teindre(v) for v in valeur]
    if isinstance(valeur, dict):
        return {k: _teindre(v) for k, v in valeur.items()}
    return valeur


def en_sombre(figure: dict) -> dict:
    """Bascule une figure sérialisée dans la palette sombre.

    Le traitement se fait après coup plutôt que par un second gabarit : les
    figures viennent des modules d'axe, qui n'ont qu'un thème. Substituer les
    jetons garantit que les deux thèmes restent exactement alignés sur la
    feuille de style — un jeton modifié d'un côté l'est des deux.
    """
    figure = _teindre(figure)
    # les fonds et la couleur de texte viennent du gabarit, pas de la figure :
    # la substitution par jeton ne les atteint pas, il faut les poser
    mise_en_page = figure.setdefault("layout", {})
    mise_en_page["paper_bgcolor"] = "#12161A"
    if mise_en_page.get("plot_bgcolor") not in ("rgba(0,0,0,0)",):
        mise_en_page["plot_bgcolor"] = "#12161A"
    mise_en_page.setdefault("font", {})["color"] = "#AFB9B4"
    for axe in ("xaxis", "yaxis", "xaxis2", "yaxis2"):
        if axe in mise_en_page or axe.startswith(("xaxis", "yaxis")):
            reglage = mise_en_page.setdefault(axe, {})
            reglage["gridcolor"] = "#1D2328"
            reglage["linecolor"] = "#242B30"
            reglage["zerolinecolor"] = "#242B30"
            reglage.setdefault("tickfont", {})["color"] = "#7E8A85"
    return figure


# =============================================================================
# 5. Registre : un conteneur → une figure
# =============================================================================
def _elec_fracture(p):
    annee = p.get_int("annee", dn.ANNEE_REFERENCE)
    figure = ele_vis.fig_fracture(_electricite(), cible=False, annee_reference=annee,
                                  hauteur=p.get_int("h", 340))
    return marquer_annee(figure, annee)


def _elec_ecart(p):
    # vingt-cinq barres : sous 240 px, les graduations se chevauchent et les
    # barres deviennent un trait
    figure = ele_vis.fig_ecart(ele_ind.gap_series(_electricite()),
                               hauteur=max(240, p.get_int("h", 300)))
    return surligner_barre(figure, p.get_int("annee", dn.ANNEE_REFERENCE))


def _carbone_secteurs(p):
    inv, _co2, pop = _carbone()
    secteurs = car_ind.emissions_par_secteur(inv, gaz=p.get("gaz", "total"),
                                             unite=p.get("unite", "Gg"), pop=pop)
    return car_vis.fig_secteurs(secteurs, gaz=p.get("gaz", "total"),
                                unite=p.get("unite", "Gg"), hauteur=p.get_int("h", 300))


def _carte(p):
    vue = sites_filtres(p.get("region", "Toutes"), p.get_float("min", 0.0),
                        p.get_bool("undoc"))
    if vue.empty:
        return _fig_vide("Aucun site ne répond à ce filtre.", p.get_int("h", 470))
    hauteur = p.get_int("h", 760)
    # sous 520 px, la carte fait moins de 200 px de large : les 37 préfectures
    # s'y empilent en un moiré illisible. Seules les régions restent.
    # le découpage en préfectures saute sur la version compacte, où 37 contours
    # formeraient un moiré. Les stations, elles, suivent la bascule du lecteur.
    detaillee = hauteur >= 520
    return geo_vis.fig_carte(vue, hauteur=hauteur, perimetres=_contours(),
                             prefectures=detaillee,
                             stations=p.get_bool("stations", True),
                             mesure=p.get("mesure", "max"))


def _regions(p):
    vue = sites_filtres(p.get("region", "Toutes"), p.get_float("min", 0.0),
                        p.get_bool("undoc"))
    if vue.empty:
        return _fig_vide("Aucune surface à répartir.", p.get_int("h", 300))
    return geo_vis.fig_regions(geo_ind.par_region(vue), hauteur=p.get_int("h", 300))


def _chronologie(p):
    vue = sites_filtres(p.get("region", "Toutes"), p.get_float("min", 0.0),
                        p.get_bool("undoc"))
    if vue.empty:
        return _fig_vide("Aucun site ne répond à ce filtre.", p.get_int("h", 300))
    return geo_vis.fig_chronologie(vue, hauteur=p.get_int("h", 300))


def _fraicheur(p):
    base = p.get_float("base", 24)
    return cli_vis.fig_besoin_fraicheur(
        kpi_climat.besoin_fraicheur(p.get_float("seuil", 35), base), base,
        hauteur=p.get_int("h", 340))


def _detail(cle):
    return kpi.construire()[cle]["detail"]


def _tailles(p):
    vue = sites_filtres(p.get("region", "Toutes"), p.get_float("min", 0.0),
                        p.get_bool("undoc"))
    if vue.empty:
        return _fig_vide("Aucun site ne répond à ce filtre.", p.get_int("h", 250))
    return geo_vis.fig_tailles(geo_ind.par_taille(vue), hauteur=p.get_int("h", 250))


REGISTRE = {
    # --- vue d'ensemble
    "ch-hero": lambda p: fig_non_electrifies(p.get_int("h", 150)),
    # cadrage resserré : quatre graduations à deux chiffres n'ont pas besoin
    # de 56 px, et la légende occupe déjà le haut du cadre
    "ch-traj": lambda p: ele_vis.fig_fracture(
        _electricite(), cible=False, hauteur=p.get_int("h", 240)
    ).update_layout(margin=dict(l=34, r=24, t=4, b=30)),
    "ch-forest-mini": lambda p: fig_foret_mini(p.get_int("h", 235)),
    "ch-bio-mini": lambda p: fig_biomasse_mini(p.get_int("h", 235)),
    "ch-map-ov": lambda p: _carte(p),
    "ch-gaz-ov": lambda p: car_vis.fig_composition(
        car_ind.composition_par_gaz(_carbone()[0]), hauteur=p.get_int("h", 250)),

    # --- 01 électrification
    "ch-elec": _elec_fracture,
    "ch-gap": _elec_ecart,

    # --- 02 biomasse & forêts
    "ch-bio": lambda p: bio_vis.fig_indicateur(
        _biomasse(), BIO_API.get(p.get("ind", "biomasse"), "biomasse"),
        hauteur=p.get_int("h", 300)),
    "ch-forest": lambda p: marquer_annee(
        bio_vis.fig_foret(_biomasse(), hauteur=p.get_int("h", 300)),
        p.get_int("annee", 0) or None, lambda v: design.fr(v, 0) + " km²"),

    # --- 03 bilan carbone
    "ch-gaz": lambda p: car_vis.fig_composition(
        car_ind.composition_par_gaz(_carbone()[0]), hauteur=p.get_int("h", 300)),
    "ch-sect": _carbone_secteurs,
    "ch-co2": lambda p: car_vis.fig_co2_electricite(_carbone()[1],
                                                    hauteur=p.get_int("h", 260)),

    # --- 04 climatologie
    "ch-month": lambda p: cli_vis.fig_profil_mensuel(
        cli_ind.profil_mensuel(_temperatures(), p.get("station", "Lomé")),
        p.get("station", "Lomé"), hauteur=p.get_int("h", 200)),
    "ch-delta": lambda p: fig_evolution_mensuelle(p.get("station", "Lomé"),
                                                  p.get("mesure", "max"),
                                                  p.get_int("h", 170)),
    "ch-croise": lambda p: fig_croisement(p.get("croise", "ce"), p.get("mesure", "max"),
                                          p.get_int("h", 250)),

    # --- 05 cartographie
    "ch-map": _carte,
    "ch-region": _regions,
    "ch-taille": _tailles,

    "ch-chrono": _chronologie,

    # --- KPI de la fusion : les données viennent de `kpi/`
    "ch-coupures": lambda p: ele_vis.fig_coupures(_detail("E8"), hauteur=p.get_int("h", 300)),
    "ch-voisins": lambda p: ele_vis.fig_voisins(_detail("E9"), hauteur=p.get_int("h", 300)),
    "ch-rythme": lambda p: ele_vis.fig_sensibilite_rythme(
        _detail("E5"), kpi.construire()["E5"]["mise_a_jour"], hauteur=p.get_int("h", 300)),
    "ch-combustibles": lambda p: bio_vis.fig_combustibles(_detail("C3"), hauteur=p.get_int("h", 300)),
    "ch-cuisson-milieu": lambda p: bio_vis.fig_cuisson_milieu(_detail("C2"), hauteur=p.get_int("h", 300)),
    "ch-voisins-co2": lambda p: car_vis.fig_voisins_co2(
        _detail("G5")["pays"], kpi.construire()["G5"]["annee"], hauteur=p.get_int("h", 300)),
    "ch-inventaires": lambda p: car_vis.fig_ecart_inventaires(
        _detail("G6"), kpi.construire()["G6"]["annee"], hauteur=p.get_int("h", 260)),
    "ch-gradient": lambda p: cli_vis.fig_gradient(_detail("T2"), hauteur=p.get_int("h", 340)),
    "ch-fraicheur": _fraicheur,
    "ch-solaire": lambda p: cli_vis.fig_solaire(_detail("T6")["stations"], hauteur=p.get_int("h", 340)),

    # --- décision
    "ch-reco": lambda p: fig_trajectoire(p.get_int("horizon", 2030), p.get_int("h", 268)),
}


#: un horizon ou une hauteur démesurés bloqueraient le serveur
BORNES = {"horizon": (2025, 2050), "h": (60, 1200)}


class Params(dict):
    """Paramètres de requête, avec des lectures typées et tolérantes.

    Une valeur absente ou illisible retombe sur le défaut : une figure ne doit
    jamais échouer parce qu'un filtre est mal formé.
    """

    def get_int(self, cle: str, defaut: int) -> int:
        try:
            v = int(float(self.get(cle, defaut)))
            bas, haut = BORNES.get(cle, (v, v))
            return min(haut, max(bas, v))
        except (TypeError, ValueError, OverflowError):
            return defaut

    def get_float(self, cle: str, defaut: float) -> float:
        try:
            v = float(self.get(cle, defaut))
        except (TypeError, ValueError):
            return defaut
        return v if math.isfinite(v) else defaut

    def get_bool(self, cle: str, defaut: bool = False) -> bool:
        valeur = self.get(cle)
        if valeur is None:
            return defaut
        return str(valeur).lower() in ("1", "true", "vrai", "oui", "on")


#: Marqueurs des annotations de source, écrites par `design.source()`. Elles
#: doublonnent dans le tableau de bord : la ligne de source vit dans la bulle
#: « ? » du panneau, et son pied porte ce qu'il faut retenir de la figure.
_MARQUEURS_SOURCE = ("WDI", "Our World", "NASA", "Banque mondiale", "opendata", "geodata", "INSEED", "Calcul", "Inventaire",
                     "Aires calculées", "Même source", "Sources", "Source")


def depouiller(figure: go.Figure) -> go.Figure:
    """Retire ce que le panneau porte déjà : titre, sous-titre, ligne de source.

    Les modules d'axe produisent des figures autonomes, faites pour être lues
    seules dans un notebook. Dans le tableau de bord, le panneau fournit déjà le
    titre, la bulle d'explication et la ligne de lecture : les répéter dans la
    figure vole de la hauteur au dessin et donne une page bégayante.
    """
    # Une largeur figée laisse la figure centree dans un conteneur plus large :
    # c'est l'origine des grandes bandes vides a gauche et a droite. En la
    # liberant, Plotly redimensionne la figure a la largeur de sa carte.
    # Ni largeur ni hauteur figees : la figure epouse son conteneur. La hauteur
    # demandee reste dans le layout comme plancher, le client la pose en
    # `min-height` sur la carte.
    figure.update_layout(title=None, width=None, autosize=True)
    gardees = [a for a in (figure.layout.annotations or [])
               if not (a.text or "").strip().startswith(_MARQUEURS_SOURCE)]
    figure.layout.annotations = gardees
    figure.update_xaxes(tickangle=0)
    marges = figure.layout.margin
    # 14 px suffisent au-dessus du dessin une fois le titre retiré — mais une
    # figure qui a demandé moins l'a fait exprès, on ne la repousse pas vers le bas
    haut = marges.t if marges.t is not None and marges.t < 14 else 14
    # l'étiquette du dernier point s'écrit dans la marge droite : la marge suit
    # sa longueur (6,7 px par signe en corps 11), sinon la carte la coupe
    droite = marges.r if marges.r is not None else 24
    for trace in figure.data:
        if (trace.type == "scatter" and trace.textposition == "middle right"
                and trace.text and len(trace.text) == 1):      # pas les noms de la carte
            droite = max(droite, 16 + 6.7 * max(len(t.strip()) for t in trace.text))
    figure.update_layout(margin=dict(l=marges.l if marges.l is not None else 56,
                                     r=droite,
                                     t=haut,
                                     b=marges.b if marges.b is not None else 34))
    return figure


def construire(cle: str, params: dict | None = None) -> go.Figure:
    """La figure d'un conteneur, pour l'état de filtres donné."""
    if cle not in REGISTRE:
        raise KeyError(cle)
    return depouiller(REGISTRE[cle](Params(params or {})))


def cles() -> list[str]:
    return sorted(REGISTRE)
