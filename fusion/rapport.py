"""Génère Rapport_Defi2.pptx (10 diapositives). Tous les chiffres viennent de kpi.construire()."""
import sys
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_MARKER_STYLE, XL_LEGEND_POSITION, XL_TICK_LABEL_POSITION
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "atlas"))
import kpi  # noqa: E402

K = kpi.construire()

rgb = RGBColor.from_string
ENCRE, ACCENT, FOND, BLANC, GRIS = map(rgb, ("0F1A16", "0B4A3F", "F6F8F7", "FFFFFF", "55635E"))
SERIES = [rgb(c) for c in ("2A78D6", "EB6834", "1BAF7A", "EDA100")]


def nf(x, d=1):
    return f"{x:,.{d}f}".replace(",", "\xa0").replace(".", ",").replace("-", "−")


def v(code, d=1):
    return nf(K[code]["valeur"], d)


def maj(code):
    return K[code]["mise_a_jour"]


prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)


def texte(s, x, y, w, h, paragraphes, taille=14, couleur=ENCRE, align=PP_ALIGN.LEFT,
          gras=False, fond=None, ancre=MSO_ANCHOR.TOP):
    """paragraphes : liste de str ou de (str, dict(taille, couleur, gras))."""
    if fond is None:
        forme = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    else:
        forme = s.shapes.add_shape(1, Inches(x), Inches(y), Inches(w), Inches(h))
        forme.fill.solid()
        forme.fill.fore_color.rgb = fond
        forme.line.fill.background()
        forme._element.remove(forme._element.find(qn("p:style")))  # sinon ombre du thème
    tf = forme.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = ancre
    tf.margin_left = tf.margin_right = Inches(0.12)
    for i, item in enumerate(paragraphes):
        t, o = item if isinstance(item, tuple) else (item, {})
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(4)
        r = p.add_run()
        r.text = t.replace(" %", "\xa0%")
        f = r.font
        f.name, f.size, f.bold = "Arial", Pt(o.get("taille", taille)), o.get("gras", gras)
        f.color.rgb = o.get("couleur", couleur)


def diapo(titre, codes, extra=""):
    """Nouvelle diapositive : titre, puis sources (codes D/X et années) en bas."""
    s = prs.slides.add_slide(prs.slide_layouts[5])
    t = s.shapes.title
    t.left, t.top, t.width, t.height = Inches(0.5), Inches(0.25), Inches(12.3), Inches(0.95)
    t.text = titre
    t.text_frame.word_wrap = True
    p = t.text_frame.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    p.font.name, p.font.size, p.font.bold, p.font.color.rgb = "Arial", Pt(24), True, ACCENT
    par_source, majs = {}, []
    for c in codes:
        an = "projection 2030" if c in ("E6", "E7") else str(K[c]["annee"] or "sans date")
        for src in K[c]["sources"]:
            if an != "sans date" or src == "D6":   # D1 ne sert qu'à comparer Z2
                par_source.setdefault(src, set()).add(an)
        m = K[c]["mise_a_jour"]
        if m:
            majs.append(f"{m['source']} (mise à jour {m['annee']})")
    morceaux = [f"{src} ({', '.join(sorted(a))})" for src, a in sorted(par_source.items())]
    morceaux += sorted(set(majs))
    if morceaux or extra:
        texte(s, 0.5, 6.92, 12.3, 0.45, ["Sources : " + " · ".join(morceaux + ([extra] if extra else []))], 10, GRIS)
    return s


def carte(s, x, y, w, h, chiffre, legende, note=None, taille=30):
    p = [(chiffre, dict(taille=taille, gras=True, couleur=ACCENT)), (legende, dict(taille=13))]
    if note:
        p.append((note, dict(taille=12, couleur=SERIES[0], gras=True)))
    texte(s, x, y, w, h, p, fond=FOND, ancre=MSO_ANCHOR.MIDDLE)


def graphique(s, x, y, w, h, genre, categories, series, titre, fmt="0.0",
              etiquettes=True, couleurs=SERIES, legende=None):
    data = CategoryChartData()
    data.categories = categories
    for nom, valeurs in series:
        data.add_series(nom, valeurs, number_format=fmt)
    texte(s, x, y, w, 0.35, [titre], 13, gras=True)
    ch = s.shapes.add_chart(genre, Inches(x), Inches(y + 0.35), Inches(w), Inches(h - 0.35), data).chart
    ch.font.name, ch.font.size, ch.font.color.rgb = "Arial", Pt(12), ENCRE
    ch.has_title = False
    ch.has_legend = len(series) > 1 if legende is None else legende
    if ch.has_legend:
        ch.legend.position, ch.legend.include_in_layout = XL_LEGEND_POSITION.BOTTOM, False
    ligne = genre == XL_CHART_TYPE.LINE
    empile = genre == XL_CHART_TYPE.BAR_STACKED
    for i, serie in enumerate(ch.plots[0].series):
        c = couleurs[i % len(couleurs)]
        if ligne:
            serie.smooth = False
            serie.marker.style = XL_MARKER_STYLE.NONE
            serie.format.line.color.rgb, serie.format.line.width = c, Pt(2.75)
            if etiquettes:  # étiquette sur le dernier point connu seulement
                vals = series[i][1]
                j = max(k for k, val in enumerate(vals) if val is not None)
                dl = serie.points[j].data_label
                dl.has_text_frame = False
                dl.show_value, dl.position = True, XL_LABEL_POSITION.ABOVE
                dl.font.size, dl.font.bold, dl.font.color.rgb = Pt(12), True, c
        else:
            serie.format.fill.solid()
            serie.format.fill.fore_color.rgb = c
    va = ch.value_axis
    va.tick_labels.font.size = Pt(12)
    va.major_gridlines.format.line.color.rgb = rgb("DFE6E1")
    va.has_major_gridlines = ligne
    ca = ch.category_axis
    ca.tick_labels.font.size = Pt(12)
    if not ligne:
        va.visible = False
        va.minimum_scale = 0
        plot = ch.plots[0]
        plot.gap_width = 60
        if empile:
            plot.overlap = 100
        if etiquettes:
            plot.has_data_labels = True
            dl = plot.data_labels
            dl.number_format, dl.number_format_is_linked = fmt, False
            dl.font.size = Pt(12)
        if genre in (XL_CHART_TYPE.BAR_CLUSTERED, XL_CHART_TYPE.BAR_STACKED):
            ca.reverse_order = True
    else:
        ca.tick_label_position = XL_TICK_LABEL_POSITION.LOW
    return ch


def pas_axe(ch, pas):
    ax = ch.category_axis._element
    for tag in ("c:tickLblSkip", "c:tickMarkSkip"):
        el = ax.makeelement(qn(tag), {"val": str(pas)})
        suivant = ax.find(qn("c:noMultiLvlLbl"))
        if suivant is not None:
            suivant.addprevious(el)
        else:
            ax.append(el)


# 1. Titre
s = diapo("Atlas Énergie-Forêt Togo", ["E3", "C1", "F1"])
s.shapes.title.top = Inches(0.9)
s.shapes.title.text_frame.paragraphs[0].font.size = Pt(44)
texte(s, 0.5, 1.95, 12.3, 1.3, [(f"Au Togo, {nf(K['E3']['valeur'] / 1e6, 2)} millions de personnes vivent sans électricité",
                               dict(taille=22)),
                              ("Défi 2 Environnement, Togo AI Lab", dict(taille=18, couleur=GRIS)),
                              ("[Noms des trois auteurs]", dict(taille=14, couleur=GRIS))])
for i, (chiffre, leg, note) in enumerate([
    (f"{nf(K['E3']['valeur'] / 1e6, 2)} M", f"personnes sans électricité, {K['E3']['annee']}",
     f"Mise à jour {maj('E3')['annee']} : {nf(maj('E3')['valeur'] / 1e6, 2)} M"),
    (f"{v('C1')} %", f"de la population sans cuisson propre, {K['C1']['annee']}",
     f"Mise à jour {maj('C1')['annee']} : {nf(maj('C1')['valeur'])} %"),
    (f"{v('F1', 0)} km²", f"de forêt, {K['F1']['annee']}",
     f"Mise à jour {maj('F1')['annee']} : {nf(maj('F1')['valeur'], 0)} km²"),
]):
    carte(s, 0.5 + i * 4.15, 3.7, 3.95, 1.9, chiffre, leg, note, taille=40)

# 2. Problème et données
s = diapo("Dix sources réunies pour décider où agir d'abord", [],
          "D1 à D6 (jeux du défi) · X1 à X4 (compléments)")
texte(s, 0.5, 1.35, 12.3, 0.45, ["Qui n'a pas accès à l'énergie, que devient la forêt, où agir d'abord ?"], 16)
jeux = [("D1", "Indicateurs Banque mondiale"), ("D2", "Émissions de gaz à effet de serre"),
        ("D3", "Températures par station"), ("D4", "Énergies renouvelables"),
        ("D5", "CO₂ de l'électricité"), ("D6", "Zones protégées")]
compl = [("X1", "geoBoundaries : limites administratives"), ("X2", "NASA POWER : ensoleillement"),
         ("X3", "API Banque mondiale : mises à jour"), ("X4", "Our World in Data : CO₂ par habitant")]
for x, w, titre, liste, couleur in [(0.5, 6.0, f"{len(jeux)} jeux du défi", jeux, ACCENT),
                                     (6.85, 5.95, f"{len(compl)} compléments", compl, SERIES[0])]:
    texte(s, x, 2.0, w, 0.45, [titre], 16, couleur, gras=True)
    for i, (code, nom) in enumerate(liste):
        y = 2.55 + i * 0.66
        texte(s, x, y, 0.75, 0.55, [code], 15, BLANC, PP_ALIGN.CENTER, True, couleur, MSO_ANCHOR.MIDDLE)
        texte(s, x + 0.85, y, w - 0.85, 0.55, [nom], 15, fond=FOND, ancre=MSO_ANCHOR.MIDDLE)

# 3. Électricité
e1 = K["E1"]["detail"]
s = diapo(f"Le déficit d'électricité est rural à {v('E4')} %", ["E1", "E2", "E4", "E5"])
assert e1["national"]["y"] == e1["urbain"]["y"] == e1["rural"]["y"]
ch = graphique(s, 0.4, 1.35, 8.1, 5.0, XL_CHART_TYPE.LINE, [str(a) for a in e1["national"]["y"]],
               [("National", e1["national"]["v"]), ("Urbain", e1["urbain"]["v"]), ("Rural", e1["rural"]["v"])],
               "Accès à l'électricité (% de la population), données du défi",
               couleurs=[SERIES[0], SERIES[2], SERIES[1]])
ch.value_axis.maximum_scale = 100
ch.value_axis.tick_labels.number_format, ch.value_axis.tick_labels.number_format_is_linked = "0", False
pas_axe(ch, 4)
m = maj("E1")
texte(s, 0.5, 6.4, 8.0, 0.4, [f"Accès national {K['E1']['annee']} : {v('E1')} %. Mise à jour {m['annee']} : "
      f"{nf(m['valeur'])} % (ville {nf(m['urbain'])} %, campagne {nf(m['rural'])} %)."], 12, SERIES[0], gras=True)
carte(s, 8.8, 1.4, 4.0, 1.55, f"{v('E2')} points", f"d'écart ville-campagne, {K['E2']['annee']}",
      f"Mise à jour {maj('E2')['annee']} : {nf(maj('E2')['valeur'])} points")
carte(s, 8.8, 3.1, 4.0, 1.55, f"{v('E4')} %", f"des personnes sans électricité sont rurales, {K['E4']['annee']}")
carte(s, 8.8, 4.8, 4.0, 1.95, f"×{v('E5', 0)}", "accélération rurale requise pour 2030. Très sensible à l'année de départ.",
      f"Mise à jour {maj('E5')['annee']} : ×{nf(maj('E5')['valeur'])}")

# 4. Cuisson
c2 = K["C2"]["detail"]["series"]
s = diapo(f"{v('C1')} % de la population n'a pas de cuisson propre", ["C1", "C2", "C3", "C6"])
assert c2["urbain"]["y"] == c2["rural"]["y"]
ch = graphique(s, 0.4, 1.35, 7.6, 5.0, XL_CHART_TYPE.LINE, [str(a) for a in c2["urbain"]["y"]],
               [("Ville", c2["urbain"]["v"]), ("Campagne", c2["rural"]["v"])],
               "Accès à la cuisson propre (% de la population), données du défi",
               couleurs=[SERIES[2], SERIES[1]])
ch.value_axis.tick_labels.number_format, ch.value_axis.tick_labels.number_format_is_linked = "0", False
pas_axe(ch, 4)
m = maj("C2")
texte(s, 0.5, 6.4, 7.5, 0.4, [f"Mise à jour {m['annee']} : ville {nf(m['urbain'])} %, campagne {nf(m['rural'])} %."],
      12, SERIES[0], gras=True)
carte(s, 8.4, 1.4, 4.4, 1.45, f"{v('C1')} %", f"sans cuisson propre, {K['C1']['annee']}",
      f"Mise à jour {maj('C1')['annee']} : {nf(maj('C1')['valeur'])} %")
carte(s, 8.4, 3.0, 4.4, 1.45, f"{v('C6')} %", f"des ruraux au moins, sans électricité ni cuisson propre, {K['C6']['annee']}")
comb = K["C3"]["detail"]["combustibles"]
graphique(s, 8.4, 4.6, 4.4, 2.25, XL_CHART_TYPE.BAR_CLUSTERED, ["Bois", "Charbon de bois", "Gaz"],
          [("% des ménages", [comb[n]["v"][-1] for n in ("Bois", "Charbon de bois", "Gaz")])],
          f"Combustible principal, % des ménages, {K['C3']['annee']}", couleurs=[SERIES[1]])

# 5. Forêt
d1, mj = K["F1"]["detail"]["serie_km2"], maj("F1")["serie"]
recent = [val for a, val in zip(mj["y"], mj["v"]) if a >= 2020]
assert recent == sorted(recent), "la série à jour ne remonte plus depuis 2020 : revoir la diapositive 5"
s = diapo(f"La forêt a reculé de {nf(-K['F2']['detail']['perte_pct'])} % depuis 1990 ; "
          "la série à jour remonte depuis 2020", ["F1", "F2", "F3"])
annees = sorted(set(d1["y"]) | set(mj["y"]))
ch = graphique(s, 0.4, 1.35, 8.4, 4.85, XL_CHART_TYPE.LINE, [str(a) for a in annees],
               [("Données du défi", [dict(zip(d1["y"], d1["v"])).get(a) for a in annees]),
                (f"Mise à jour {maj('F1')['annee']}", [dict(zip(mj["y"], mj["v"])).get(a) for a in annees])],
               "Surface forestière (km²)", fmt="0", etiquettes=False)
ch.value_axis.minimum_scale, ch.value_axis.maximum_scale = 11500, 14000
pas_axe(ch, 5)
texte(s, 0.5, 6.25, 8.2, 0.55, ["Axe tronqué. La mise à jour révise aussi les années avant 2000. Aucun lien de cause affirmé entre bois de feu et forêt."], 12, GRIS)
carte(s, 9.1, 1.4, 3.7, 1.65, f"{v('F1', 0)} km²", f"de forêt, {K['F1']['annee']}",
      f"Mise à jour {maj('F1')['annee']} : {nf(maj('F1')['valeur'], 0)} km²")
carte(s, 9.1, 3.25, 3.7, 1.45, f"{v('F2', 0)} km²", f"de variation de la surface forestière, {K['F2']['annee']}")
r = maj("F3")
carte(s, 9.1, 4.9, 3.7, 1.9, f"{v('F3')} km²/an", f"perdus, {K['F3']['annee']}",
      f"Mise à jour {r['annee']} : {'gain' if r['valeur'] < 0 else 'perte'} de {nf(abs(r['valeur']))} km²/an")

# 6. Émissions
sect, mat = K["G1"]["detail"]["secteurs"], K["G2"]["detail"]["matrice_gg"]
s = diapo(f"L'agriculture et les terres font {nf(sect[0]['part'])} % des émissions de l'inventaire",
          ["G1", "G2", "G4", "G6"])
noms = {"afat": "Agriculture et terres", "energie": "Énergie", "piup": "Industrie (procédés)", "dechets": "Déchets"}
ch = graphique(s, 0.4, 1.35, 8.4, 4.9, XL_CHART_TYPE.BAR_STACKED, [noms[x["cle"]] for x in sect],
               [(lib, [mat[x["cle"]][g] / 1000 for x in sect]) for g, lib in
                (("co2", "CO₂"), ("ch4", "Méthane"), ("n2o", "N₂O"))],
               f"Secteur × gaz, Mt éq. CO₂, {K['G1']['annee']}", etiquettes=False)
ch.value_axis.visible = True
ch.value_axis.has_major_gridlines = True
ch.value_axis.major_gridlines.format.line.color.rgb = rgb("DFE6E1")
ch.value_axis.tick_labels.number_format, ch.value_axis.tick_labels.number_format_is_linked = "0", False
texte(s, 0.5, 6.3, 8.2, 0.55, ["Totaux : " + " ; ".join(f"{noms[x['cle']]} {nf(x['valeur_gg'] / 1000, 2)}" for x in sect)
      + " Mt."], 12, GRIS)
carte(s, 9.1, 1.4, 3.7, 1.65, f"{nf(K['G1']['valeur'] / 1000)} Mt", f"éq. CO₂ au total, dont {v('G2')} % de CO₂, {K['G1']['annee']}")
carte(s, 9.1, 3.25, 3.7, 1.45, f"{v('G4', 2)} %", f"du total vient de l'électricité, {K['G4']['annee']}")
carte(s, 9.1, 4.9, 3.7, 1.9, f"{v('G6')} Mt", f"d'écart entre l'inventaire national et la Banque mondiale, {K['G6']['annee']}. "
      "On ne sait pas lequel est juste.")

# 7. Climat et solaire
t6, t1 = K["T6"]["detail"]["stations"], K["T1"]["detail"]
top = sorted(t6, key=lambda x: -x["valeur"])[:2]
assert min(x["latitude"] for x in top) > 9, "le maximum solaire n'est plus au nord"
s = diapo(f"Le solaire est le plus fort au nord : {top[0]['station']} et {top[1]['station']} en tête", ["T1", "T2", "T6"])
graphique(s, 0.4, 1.35, 8.4, 5.45, XL_CHART_TYPE.BAR_CLUSTERED, [x["station"] for x in t6],
          [("kWh/m²/jour", [x["valeur"] for x in t6])],
          f"Potentiel solaire par station, kWh/m²/jour, {K['T6']['annee']}", fmt="0.00", couleurs=[SERIES[3]])
carte(s, 9.1, 1.4, 3.7, 1.65, f"{nf(t1['chaude']['tmax'])} °C",
      f"maximale moyenne à {t1['chaude']['station']}. Minimale de {nf(t1['fraiche']['tmin'])} °C à {t1['fraiche']['station']}.")
carte(s, 9.1, 3.25, 3.7, 1.65, f"+{v('T2')} °C", "en maximale à Dapaong par rapport à Lomé. L'altitude joue aussi.")
texte(s, 9.1, 5.1, 3.7, 1.7, [f"Températures : {K['T1']['annee']}.",
      "Sept ans : aucune tendance climatique ne peut être affirmée."], 13, fond=FOND)

# 8. Aires protégées
reg, z8 = K["Z2"]["detail"]["regions"], K["Z8"]["detail"]
prefs = [c["prefecture"] for c in z8["cibles"]]
s = diapo(f"Trois préfectures portent {nf(z8['part_pct'], 0)} % de la surface protégée recensée", ["Z1", "Z2", "Z4", "Z8"])
assert len(prefs) == 3
graphique(s, 0.4, 1.35, 7.8, 4.7, XL_CHART_TYPE.BAR_CLUSTERED, [f"{x['region']} ({x['sites']} sites)" for x in reg],
          [("km²", [x["km2"] for x in reg])], "Surface protégée par région, km²", couleurs=[SERIES[2]])
texte(s, 0.5, 6.15, 7.6, 0.6, [K["Z2"]["limite"]], 12, GRIS)
carte(s, 8.5, 1.4, 4.3, 1.55, f"{v('Z1', 0)} sites", f"protégés, soit {v('Z2')} km²")
carte(s, 8.5, 3.1, 4.3, 1.55, f"{v('Z4', 0)} sites", "sans date de classement")
carte(s, 8.5, 4.8, 4.3, 1.95, f"{v('Z8', 0)} km²", f"dans les préfectures cibles : {', '.join(prefs)}")

# 9. Simulateur et recommandations
e7 = K["E7"]["detail"]
ex, uni = e7["exemple"], e7["universel"]
s = diapo(f"Au rythme actuel, {v('E6')} % d'accès en {K['E6']['annee']} : il faut cibler la campagne",
          ["E1", "E4", "E5", "E6", "E7", "E8", "C1", "C2", "C3", "C4", "C6", "C7", "T6", "G1", "G2", "G4", "G6", "Z4", "Z7", "Z8"])
texte(s, 0.5, 1.35, 4.2, 0.4, ["Calcul, pas une prévision"], 14, gras=True)
for i, (chiffre, leg) in enumerate([
    (f"{v('E6')} %", "à rythme constant (ville " + f"{nf(K['E6']['detail']['urbain'], 0)} %, campagne {nf(K['E6']['detail']['rural'])} %)"),
    (f"{v('E7')} %", f"si la campagne atteint {nf(ex['rural'], 0)} % et la ville {nf(ex['urbain'], 0)} %"),
    (f"{nf(uni['personnes'] / 1e6)} M", f"de personnes à raccorder d'ici {ex['horizon']} pour l'accès universel"),
]):
    carte(s, 0.5, 1.85 + i * 1.67, 4.2, 1.55, chiffre, leg)
texte(s, 5.1, 1.35, 7.7, 0.4, ["6 recommandations et leurs indicateurs"], 14, gras=True)
recos = [
    "Raccorder d'abord la campagne, avec le solaire au nord [E4, E5, E7, T6]",
    "Suivre et réduire les coupures [E8]",
    "Financer la cuisson propre avec l'électrification rurale ; traiter bois et charbon à part [C1 à C4, C6, C7]",
    f"Protéger d'abord {', '.join(prefs)} ; régulariser les {v('Z4', 0)} sites sans date [Z4, Z7, Z8]",
    "Séparer l'action sur le CO₂ (terres) de l'action sur le méthane (industrie, énergie) [G1, G2, G4, G6]",
    "Publier les données d'accès et de coupures par préfecture [E1, E8]",
]
for i, t in enumerate(recos):
    y = 1.85 + i * 0.83
    texte(s, 5.1, y, 0.6, 0.72, [str(i + 1)], 18, BLANC, PP_ALIGN.CENTER, True, ACCENT, MSO_ANCHOR.MIDDLE)
    texte(s, 5.8, y, 7.0, 0.72, [t], 14, fond=FOND, ancre=MSO_ANCHOR.MIDDLE)

# 10. Méthode et limites
s = diapo(f"{len(K)} indicateurs, chacun avec sa source et ses colonnes documentées", [],
          "champ « limite » des indicateurs E1, E6, E8, C3, F3, F4, G6, T3, Z2, Z7")
texte(s, 0.5, 1.35, 3.9, 0.4, ["Méthode"], 16, ACCENT, gras=True)
texte(s, 0.5, 1.85, 3.9, 4.9, [
    "La valeur principale vient des données du défi.",
    "La « mise à jour » est affichée à part, avec son année.",
    f"{len(K)} indicateurs calculés par un même code.",
    "Les projections sont des calculs, pas des prévisions.",
    f"Coupures : {v('E8')} par mois en {K['E8']['annee']}. Mise à jour {maj('E8')['annee']} : "
    f"{nf(maj('E8')['valeur'])} % d'entreprises touchées (autre mesure).",
], 14, fond=FOND)
codes = ["E1", "E6", "E8", "C3", "F3", "F4", "G6", "T3", "Z2", "Z7"]
texte(s, 4.7, 1.35, 8.1, 0.4, ["Limites principales"], 16, ACCENT, gras=True)
tab = s.shapes.add_table(len(codes), 2, Inches(4.7), Inches(1.85), Inches(8.1), Inches(4.9)).table
tab.first_row = False
tab.columns[0].width, tab.columns[1].width = Inches(0.7), Inches(7.4)
for i, c in enumerate(codes):
    for j, t in enumerate((c, K[c]["limite"])):
        cell = tab.cell(i, j)
        cell.fill.solid()
        cell.fill.fore_color.rgb = FOND if i % 2 == 0 else BLANC
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        cell.margin_top = cell.margin_bottom = Inches(0.02)
        cell.text = t
        f = cell.text_frame.paragraphs[0].font
        f.name, f.size, f.bold, f.color.rgb = "Arial", Pt(12), j == 0, ENCRE

assert len(prs.slides) == 10
prs.save(ICI / "Rapport_Defi2.pptx")
