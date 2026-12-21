/* Atlas Énergie-Forêt Togo — rendu du tableau de bord.
   `DATA` n'est plus écrit ici : le serveur l'injecte dans la page, calculé à la
   lecture des six fichiers de `opendata_togo/`. Voir app/donnees/. */
const DATA = window.ATLAS_DATA;
/* Les 40 KPI du dictionnaire : /api/kpi */
const K = window.ATLAS_KPI;

/* ============================================================
   Atlas Énergie-Forêt Togo — rendu
   Aucune dépendance externe. Les couleurs sont lues via les
   jetons CSS : le changement de thème n'exige aucun re-rendu.
   ============================================================ */

/* L'inventaire vient du serveur, lu dans 05_emissions_GES_secteur_gaz_2018.csv
   et contrôlé à l'additivité avant d'être servi (voir app/donnees/ges.py). */
const GES = DATA.ges.secteurs;
const GES_LONG = DATA.ges.longs;
const GES_TOTAL = DATA.ges.total;
/* Population de l'année d'inventaire, pour la conversion « kg / hab. ». Elle est
   lue dans la série démographique, jamais recopiée. */
const POP2018 = (() => {
  const i = DATA.pop.y.indexOf(DATA.ges.annee);
  return i >= 0 ? DATA.pop.v[i] : DATA.pop.v[DATA.pop.v.length - 1];
})();

/* ---------- tracé des figures ----------
   Les figures sont construites côté serveur par les modules d'axe — les mêmes
   que ceux des notebooks — et demandées ici par l'identifiant de leur
   conteneur. Le client ne recalcule aucune valeur : il passe l'état des
   filtres, il reçoit la figure. */

/* Le filtre « gaz » de la page carbone n'a pas le même vocabulaire des deux
   côtés : la page parle en symboles, le module d'axe en clés courtes. */
const GAZ_API = { Total: 'total', CO2: 'co2', CH4: 'ch4', N2O: 'n2o' };
/* L'état des trois filtres de la page Cartographie, sous la forme attendue par
   l'API. Il sert trois figures : les recopier les ferait diverger. */
const FILTRES_CARTO = () => ({ region: S.carto.region, min: S.carto.min,
                               undoc: S.carto.undoc ? 1 : 0,
                               stations: S.carto.stations ? 1 : 0 });

const PLOTLY_CONFIG = {
  displayModeBar: false, responsive: true, doubleClick: 'reset',
  scrollZoom: false, showTips: false
};

/* Une requête par conteneur à la fois. Sans cela, deux changements de filtre
   rapprochés peuvent revenir dans le désordre et laisser affichée la figure du
   filtre précédent. */
const _enCours = new Map();

/* Compte les figures en vol pour la page courante. Le voile se lève quand il
   retombe à zéro — c'est-à-dire quand tout est dessiné, et pas au bout d'un
   délai fixe qui serait tantôt trop court, tantôt une lenteur gratuite. */
let _enVol = 0;
let _finAttente = null;

function attendre(delta) {
  _enVol = Math.max(0, _enVol + delta);
  if (_enVol > 0) return;
  clearTimeout(_finAttente);
  // court sursis : une figure servie en 30 ms ferait clignoter le voile
  _finAttente = setTimeout(() => { if (_enVol === 0) voileAttente(false); }, 140);
}

function voileAttente(actif) {
  const zone = document.querySelector('.main') || document.body;
  let voile = zone.querySelector(':scope > .attente');
  if (!voile) {
    voile = document.createElement('div');
    voile.className = 'attente';
    voile.setAttribute('role', 'status');
    voile.setAttribute('aria-live', 'polite');
    voile.innerHTML = '<div class="rouet" aria-hidden="true"></div>'
      + '<div class="dit">Chargement des figures…</div>';
    if (getComputedStyle(zone).position === 'static') zone.style.position = 'relative';
    zone.appendChild(voile);
  }
  voile.classList.toggle('visible', actif);
  voile.setAttribute('aria-busy', actif ? 'true' : 'false');
}

function themeActif() {
  const pose = document.documentElement.getAttribute('data-theme');
  if (pose) return pose;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

async function tracer(hostId, params = {}) {
  const host = $(hostId);
  if (!host) return;
  const q = new URLSearchParams({ ...params, theme: themeActif() });

  const precedent = _enCours.get(hostId);
  if (precedent) precedent.abort();
  const controleur = new AbortController();
  _enCours.set(hostId, controleur);

  host.classList.add('chargement');
  attendre(+1);
  try {
    const reponse = await fetch(`api/figure/${hostId}?${q}`, { signal: controleur.signal });
    if (!reponse.ok) throw new Error(`${reponse.status}`);
    const fig = await reponse.json();
    // la hauteur demandee devient un plancher CSS ; au-dela, la figure prend
    // toute la hauteur que la carte lui laisse
    if (params.h) host.style.minHeight = params.h + 'px';
    const mise = { ...fig.layout, height: undefined, autosize: true };
    host.querySelector('.fig-erreur')?.remove();
    await Plotly.react(host, fig.data, mise, PLOTLY_CONFIG);
    const titre = host.closest('.panel')?.querySelector('.panel-title');
    if (titre) {
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', 'Graphique : ' + [...titre.childNodes]
        .filter(n => !n.classList?.contains('aide')).map(n => n.textContent).join('').trim());
    }
  } catch (e) {
    if (e.name === 'AbortError') return;      // remplacée par une demande plus récente
    Plotly.purge(host);                       // sinon react croit la figure encore là
    host.innerHTML = `<div class="fig-erreur">Figure indisponible (${e.message}).</div>`;
  } finally {
    host.classList.remove('chargement');
    if (_enCours.get(hostId) === controleur) _enCours.delete(hostId);
    attendre(-1);
  }
}

/* ---------- utilitaires ---------- */
const nf = (v, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ /g, ' ');
const $ = id => document.getElementById(id);






/* ============================================================
   État, filtres et rendu des pages
   ============================================================ */
const S = {
  overview: { year: 2022, vue: 'carte', page: 0 },
  elec: { from: 1998, to: 2022, annee: 2022 },
  bio: { ind: 'biomass', annee: 2021 },
  carbone: { gaz: 'Total', unite: 'Gg' },
  climat: { station: 'Lomé', mesure: 'max', croise: 'ce' },
  carto: { region: 'Toutes', min: 0, undoc: false, page: 0, stations: true },
  reco: { horizon: 2030 }
};

const PAGES = {
  overview: { eyebrow: 'Synthèse nationale', title: "Vue d'ensemble", sub: "Où en est le Togo sur l'accès universel à l'électricité en 2030, et comment évolue la forêt ?" },
  elec: { eyebrow: 'Axe 01 · Électrification', title: 'La fracture ville – campagne', sub: "Le déficit d'accès est presque entièrement rural : c'est là que se joue la cible 2030." },
  bio: { eyebrow: 'Axe 02 · Biomasse & forêts', title: 'Bois-énergie et forêts', sub: "La plupart des ménages cuisinent au bois ou au charbon, et le couvert forestier a reculé depuis 1990." },
  carbone: { eyebrow: 'Axe 03 · Bilan carbone', title: 'D’où viennent les émissions du Togo', sub: "Agriculture, forêts et terres dominent le bilan ; la production d'électricité pèse peu, mais elle augmente." },
  climat: { eyebrow: 'Axe 04 · Climatologie', title: `${K.T3.valeur} stations, ${K.T3.annee}`, sub: "Série courte : on lit des écarts entre stations, pas une tendance climatique." },
  carto: { eyebrow: 'Axe 05 · Cartographie & action', title: 'Où investir en premier', sub: `${K.Z1.valeur} forêts classées et zones protégées, du grand massif au bosquet péri-urbain.` },
  reco: { eyebrow: 'Décision · Recommandations', title: 'Simulateur et recommandations', sub: "Tester une cible d'accès, puis les décisions et leurs preuves." },
  methode: { eyebrow: 'Annexe', title: 'Méthode et données', sub: 'Indicateurs, sources, limites et téléchargements.' },
};

/* ---------- fabrique de contrôles ---------- */
function grp(label, node) {
  const g = document.createElement('div'); g.className = 'fgroup';
  const l = document.createElement('div'); l.className = 'flabel'; l.textContent = label;
  g.append(l, node); return g;
}
function mkSelect(label, opts, val, on) {
  const s = document.createElement('select'); s.className = 'fs';
  s.setAttribute('aria-label', label);
  opts.forEach(o => { const e = document.createElement('option'); e.value = o.v; e.textContent = o.l; if (String(o.v) === String(val)) e.selected = true; s.appendChild(e); });
  s.addEventListener('change', () => on(s.value));
  return grp(label, s);
}
function mkChips(label, opts, val, on) {
  const d = document.createElement('div'); d.className = 'chips'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label);
  opts.forEach(o => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = o.l;
    b.setAttribute('aria-pressed', String(o.v) === String(val));
    b.addEventListener('click', () => on(o.v)); d.appendChild(b);
  });
  return grp(label, d);
}
function mkSwitch(label, val, on) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'switch';
  b.setAttribute('aria-pressed', String(!!val));
  b.innerHTML = '<span class="track"><span class="knob"></span></span><span></span>';
  b.lastChild.textContent = label;
  b.addEventListener('click', () => on(!val));
  const g = document.createElement('div'); g.className = 'fgroup';
  const l = document.createElement('div'); l.className = 'flabel'; l.textContent = 'Option';
  g.append(l, b); return g;
}
function fillFilters(nodes, meta) {
  const bar = $('filterbar'); bar.innerHTML = '';
  // ni contrôle ni mention : la barre disparaît au lieu de laisser un bandeau vide
  bar.hidden = !nodes.length && !meta;
  if (bar.hidden) return;
  nodes.forEach(n => bar.appendChild(n));
  const sp = document.createElement('div'); sp.className = 'fspacer'; bar.appendChild(sp);
  const m = document.createElement('div'); m.className = 'fmeta'; m.innerHTML = meta; bar.appendChild(m);
}

/* Le pied de carte dit ce qu'il faut retenir de la figure telle qu'elle est
   filtrée à cet instant. La référence de source vit dans la bulle « ? ». */
const dire = (id, phrase) => { const e = $(id); if (e) e.innerHTML = phrase; };

/* Pagineur : il rend la tranche visible et son contrôle. `onPage` renvoie la
   nouvelle page à l'appelant, qui se redessine — l'état de page vit dans S,
   jamais dans le DOM. */
const PAR_PAGE = 10;
function pagineur(total, page, onPage) {
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const p = Math.min(Math.max(0, page), pages - 1);
  const debut = p * PAR_PAGE, fin = Math.min(total, debut + PAR_PAGE);
  const fleche = (d) => `<path d="M${d > 0 ? '4.5 2.5 8 6.5 4.5 10.5' : '7.5 2.5 4 6.5 7.5 10.5'}"
    fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const html = pages < 2 ? '' : `<div class="pager">
      <span>${debut + 1}–${fin} sur ${total}</span>
      <button type="button" data-pg="${p - 1}" ${p === 0 ? 'disabled' : ''} aria-label="Page précédente">
        <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">${fleche(-1)}</svg></button>
      <button type="button" data-pg="${p + 1}" ${p >= pages - 1 ? 'disabled' : ''} aria-label="Page suivante">
        <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">${fleche(1)}</svg></button>
    </div>`;
  return { debut, fin, page: p, html,
           brancher: hote => hote.querySelectorAll('.pager button').forEach(b =>
             b.addEventListener('click', () => onPage(+b.dataset.pg))) };
}

/* ---------- KPI : valeur à jour et limites ----------
   La mise à jour s'affiche à côté de la valeur du défi ; elle n'entre dans
   aucun calcul avec elle. */
const signe = (v, d = 1) => (v >= 0 ? '+' : '−') + nf(Math.abs(v), d);
const majTexte = (annee, texte) => `Mise à jour ${annee} : ${texte}`;
const bulle = ids => {
  const l = ids.filter(i => K[i].limite).map(i => `<b>Limite · ${K[i].nom}</b>${K[i].limite}`).join('');
  return l;
};
/* Ligne sous une carte d'indicateur : bulle des limites et valeur à jour. */
function fiche(idValeur, ids, maj = '') {
  const carte = $(idValeur).closest('.kpi');
  let pied = carte.querySelector('.kpi-maj');
  if (!pied) { pied = document.createElement('div'); pied.className = 'kpi-maj'; carte.appendChild(pied); }
  const l = bulle(ids);
  pied.innerHTML = (l ? '<button class="aide" type="button" aria-label="Limites de cet indicateur">?'
    + `<span class="aide-bulle" role="tooltip">${l}</span></button>` : '') + maj;
}
/* Forêt : à dire à côté du recul (F3). */
function repriseForet() {
  const m = K.F1.mise_a_jour, s = m.serie, creux = s.y[s.v.indexOf(Math.min(...s.v))];
  return `Série à jour : la forêt remonte depuis ${creux}, ${nf(m.valeur, 0)} km² en ${m.annee}.`;
}
/* Les limites des KPI rejoignent la bulle « ? » de la figure qui les montre. */
Object.entries({
  'ch-hero': ['E3'], 'ch-traj': ['E1'], 'ch-forest-mini': ['F4'], 'ch-map-ov': ['Z7'],
  'ch-gaz-ov': ['G1'], 'ch-gap': ['E2'], 'ch-elec': ['E1'], 'tbl-rythme': ['E5', 'E6'],
  'ch-coupures': ['E8'], 'ch-voisins': ['E9'], 'ch-rythme': ['E5'], 'ch-bio': ['C5'],
  'ch-forest': ['F3'], 'ch-forestloss': ['F3'], 'ch-combustibles': ['C3'], 'ch-sect': ['G1'],
  'ch-co2': ['G3'], 'ch-voisins-co2': ['G5'], 'ch-inventaires': ['G6'], 'ch-heat': ['T3'],
  'ch-gradient': ['T2'], 'ch-solaire': ['T6'], 'ch-fraicheur': ['T5'], 'ch-region': ['Z2'],
  'tbl-top10': ['Z7'], 'ch-chrono': ['Z5'], 'sim-res': ['E5'], 'ch-reco': ['E6']
}).forEach(([hote, ids]) => {
  const b = $(hote).closest('.panel, .hero').querySelector('.aide-bulle');
  if (b) b.insertAdjacentHTML('beforeend', bulle(ids));
});

/* ============================================================
   VUE D'ENSEMBLE
   ============================================================ */
/* Carte ou tableau : deux lectures du même classement de priorité. La carte
   dit où, le tableau dit combien — l'une ne remplace pas l'autre. */
function renderPrioOverview() {
  const sites = scored();
  const carte = S.overview.vue === 'carte';

  $('sel-vue-ov').innerHTML = '<span class="seg" role="group" aria-label="Affichage">'
    + [['carte', 'Carte'], ['tableau', 'Tableau']].map(([v, l]) =>
        `<button type="button" data-vue="${v}" aria-pressed="${v === S.overview.vue}">${l}</button>`
      ).join('') + '</span>';
  $('sel-vue-ov').querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => { S.overview.vue = b.dataset.vue; renderPrioOverview(); }));

  $('ch-map-ov').hidden = !carte;
  $('tbl-prio-ov').hidden = carte;

  // le classement complet, pas seulement sa tête : la pagination le rend
  // parcourable sans allonger la carte
  const classes = [...sites].filter(z => z.km2 >= 1).sort((a, b) => b.score - a.score);
  const top = classes.slice(0, 10);
  const pg = pagineur(classes.length, S.overview.page,
                      p => { S.overview.page = p; renderPrioOverview(); });
  S.overview.page = pg.page;
  if (carte) {
    tracer('ch-map-ov', { h: 470 });
  } else {
    $('tbl-prio-ov').innerHTML = `<table class="tbl tbl-compact"><thead><tr>
      <th>#</th><th>Site</th><th>Région · préfecture</th><th class="n">Superficie</th>
      <th>Classement</th><th style="min-width:104px">Priorité</th></tr></thead><tbody>`
      + classes.slice(pg.debut, pg.fin).map((z, i) => `<tr>
        <td class="n" style="width:22px">${pg.debut + i + 1}</td>
        <td class="strong">${z.nom}</td>
        <td>${z.reg} · ${z.pref}</td>
        <td class="n">${nf(z.km2, 1)} km²</td>
        <td>${z.doc ? '<span class="sev sev-warn">Non documenté</span>' : z.date}</td>
        <td><div style="display:flex;align-items:center;gap:9px">
          <span class="minibar-track" style="flex:1;min-width:40px"><span class="minibar" style="width:${z.score}%"></span></span>
          <span class="n" style="min-width:34px;text-align:right">${nf(z.score, 1)}</span></div></td></tr>`).join('')
      + '</tbody></table>' + pg.html;
    pg.brancher($('tbl-prio-ov'));
  }
  const cumul = top.reduce((a, z) => a + z.km2, 0);
  const total = sites.reduce((a, z) => a + z.km2, 0);
  dire('say-prio-ov', `Les dix sites les plus urgents portent <b>${nf(cumul, 0)} km²</b>,`
    + ` soit ${nf(cumul / total * 100, 0)} % de la surface des sites cartographiés :`
    + ` l'essentiel de l'enjeu tient dans une poignée de massifs.`);
}

function renderOverview() {
  // page sans barre de filtres : l'année de référence est celle de la dernière
  // mesure, et les deux autres contrôles n'agissaient sur rien
  fillFilters([], '');

  renderPrioOverview();

  // --- composition des émissions, gaz par gaz : chaque barre vaut 100 % de son
  //     secteur, on y lit un mélange et non un volume
  tracer('ch-gaz-ov', { h: 250 });
  const totGaz = Object.values(GES).reduce((a, g) => a + g.Total, 0);
  const totCO2 = Object.values(GES).reduce((a, g) => a + g.CO2, 0);
  const parGaz = [['CO₂', 'CO2', '--s1'], ['CH₄', 'CH4', '--s2'], ['N₂O', 'N2O', '--s3']]
    .map(([lib, cle, c]) => ({ lib, c, v: Object.values(GES).reduce((a, g) => a + g[cle], 0) }));
  $('tbl-gaz-ov').innerHTML = '<table class="tbl tbl-compact"><tbody>'
    + parGaz.map(g => `<tr>
        <td style="width:14px"><span style="display:inline-block;width:9px;height:9px;
          border-radius:2px;background:var(${g.c})"></span></td>
        <td class="strong">${g.lib}</td>
        <td class="n">${nf(g.v, 0)} Gg</td>
        <td class="n">${nf(g.v / totGaz * 100, 1)} %</td></tr>`).join('')
    + '</tbody></table>';
  dire('say-gaz-ov', `Le CO₂ fait <b>${nf(totCO2 / totGaz * 100, 1)} %</b> des émissions du pays,`
    + ` mais dans les procédés industriels c'est le méthane qui domine :`
    + ` le mélange n'est pas le même d'un secteur à l'autre.`);

  const e1 = K.E1, e2 = K.E2, e3 = K.E3, c1 = K.C1, f1 = K.F1;
  document.querySelector('#page-overview .hero-val').innerHTML =
    nf(e3.valeur / 1e6, 2) + '<span class="u"> millions</span>';
  document.querySelector('#page-overview .hero .eyebrow').textContent =
    "Population sans accès à l'électricité · " + e3.annee;
  $('maj-hero').textContent = majTexte(e3.mise_a_jour.annee, nf(e3.mise_a_jour.valeur / 1e6, 2) + ' millions');
  const rural = K.E5.detail.milieux.rural;
  dire('say-hero', `<b>${nf(K.E4.valeur, 0)} % vivent en milieu rural.</b> En prolongeant le rythme`
    + ` ${rural.depart}-${rural.fin} (${signe(rural.rythme)} pt/an en zone rurale), la campagne arriverait à`
    + ` ${nf(K.E6.detail.rural, 0)} % d'accès en ${K.E6.annee}, pas 100 %. C'est un calcul, pas une prévision.`);
  tracer('ch-hero', { h: 150 });

  const carte = (cle, valeur, unite, coul, mention) => {
    $('k-o-' + cle).innerHTML = valeur + `<span class="kpi-unit">${unite}</span>`;
    $('m-o-' + cle).innerHTML = `<span class="dot" style="background:var(${coul})"></span>${mention}`;
  };
  const nat = e1.detail.national, urb = e1.detail.urbain, rur = e1.detail.rural;
  const n1 = nat.y.length - 1, i0 = nat.y.indexOf(2010);
  carte('e1', nf(e1.valeur, 1), '%', '--good',
    `${signe((nat.v[n1] - nat.v[i0]) / (nat.y[n1] - 2010))} pts/an · 2010-${nat.y[n1]}`);
  fiche('k-o-e1', ['E1'], majTexte(e1.mise_a_jour.annee, nf(e1.mise_a_jour.valeur, 1) + ' %'));
  carte('e2', nf(e2.valeur, 1), 'pts', '--crit',
    `${nf(urb.v[urb.v.length - 1], 1)} % urbain vs ${nf(rur.v[rur.v.length - 1], 1)} % rural`);
  fiche('k-o-e2', ['E2'], majTexte(e2.mise_a_jour.annee, nf(e2.mise_a_jour.valeur, 1) + ' pts'));
  carte('c1', nf(c1.valeur, 1), '%', '--serious', `${c1.annee}`);
  fiche('k-o-c1', ['C1'], majTexte(c1.mise_a_jour.annee, nf(c1.mise_a_jour.valeur, 1) + ' %'));
  carte('f1', nf(f1.valeur, 0), 'km²', '--crit',
    `${signe(K.F2.detail.perte_pct)} % · ${K.F2.annee}`);
  fiche('k-o-f1', ['F1'], repriseForet());
  dire('say-mini', `Depuis ${K.F2.annee.split('-')[0]}, la forêt a reculé de ${nf(-K.F2.valeur, 0)} km². ${repriseForet()}`);

  tracer('ch-traj', { h: 225 });
  tracer('ch-forest-mini', { h: 235 });
  tracer('ch-bio-mini', { h: 235 });
}

/* ============================================================
   01 ÉLECTRIFICATION
   ============================================================ */
/* ---------- une année de référence pilote toute la page ---------- */
const ANNEES_ELEC = DATA.elecNat.y.filter(
  y => DATA.elecUrb.y.includes(y) && DATA.elecRur.y.includes(y) && DATA.pop.y.includes(y));

function statsElec(annee) {
  const val = (src, y) => { const i = src.y.indexOf(y); return i < 0 ? null : src.v[i]; };
  const nat = val(DATA.elecNat, annee), urb = val(DATA.elecUrb, annee), rur = val(DATA.elecRur, annee);
  const pop = val(DATA.pop, annee), partRurale = val(DATA.rurPct, annee);
  const popRur = pop * partRurale / 100, popUrb = pop - popRur;
  // déficit compté milieu par milieu : plus juste que taux national × population
  const nonRur = popRur * (1 - rur / 100), nonUrb = popUrb * (1 - urb / 100);
  return { annee, nat, urb, rur, ecart: urb - rur, nonRur, nonUrb,
           nonTotal: nonRur + nonUrb, partDeficit: 100 * nonRur / (nonRur + nonUrb) };
}

function rythmeElec(annee, milieu, pas = 3) {
  const src = { national: DATA.elecNat, urbain: DATA.elecUrb, rural: DATA.elecRur }[milieu];
  const depuis = Math.max(src.y[0], annee - pas);
  const i0 = src.y.indexOf(depuis), i1 = src.y.indexOf(annee);
  return { depuis, valeur: (src.v[i1] - src.v[i0]) / Math.max(1, annee - depuis) };
}

function renderElec() {
  fillFilters([], '');   // page sans barre de filtres : le sélecteur vit dans la carte

  const annee = S.elec.annee;
  const st = statsElec(annee);

  // --- sélecteur, reconstruit à chaque rendu pour rester en phase avec l'état
  const sel = $('sel-annee');
  sel.innerHTML = ANNEES_ELEC.map(y =>
    `<option value="${y}"${y === annee ? ' selected' : ''}>${y}</option>`).join('');
  sel.onchange = () => { S.elec.annee = +sel.value; renderElec(); };

  // --- les quatre indicateurs-clés suivent l'année
  const pose = (id, valeur, unite) =>
    $(id).innerHTML = valeur + `<span class="kpi-unit">${unite}</span>`;
  const mention = (id, couleur, texte) =>
    $(id).innerHTML = `<span class="dot" style="background:var(${couleur})"></span>${texte}`;

  ['nat', 'rur', 'urb', 'def'].forEach((k, i) =>
    $('lb-' + k).textContent = ['Accès national', 'Accès rural', 'Accès urbain',
                                'Ruraux non électrifiés'][i] + ' · ' + annee);

  const base = annee > 2010 ? 2010 : DATA.elecNat.y[0];
  const depuisBase = st.nat - DATA.elecNat.v[DATA.elecNat.y.indexOf(base)];
  pose('k-nat', nf(st.nat, 1), '%');
  mention('m-nat', depuisBase >= 0 ? '--good' : '--crit',
    `${depuisBase >= 0 ? '+' : '−'}${nf(Math.abs(depuisBase), 1)} pts depuis ${base}`);

  const rythR = rythmeElec(annee, 'rural');
  const ecart1998 = DATA.elecUrb.v[0] - DATA.elecRur.v[0];
  dire('say-ecart', `En ${annee}, <b>${nf(st.ecart, 1)} points</b> séparent la ville de la campagne`
    + ` — l'écart était de ${nf(ecart1998, 1)} points en ${DATA.elecNat.y[0]}, ${st.ecart > ecart1998 ? 'il s’est creusé' : 'il s’est réduit'}.`);
  pose('k-rur', nf(st.rur, 1), '%');
  mention('m-rur', rythR.valeur >= 1 ? '--good' : '--crit',
    `${rythR.valeur >= 0 ? '+' : '−'}${nf(Math.abs(rythR.valeur), 1)} pt/an depuis ${rythR.depuis}`);

  pose('k-urb', nf(st.urb, 1), '%');
  mention('m-urb', st.urb >= 95 ? '--good' : '--warn',
    st.urb >= 95 ? 'accès presque complet' : 'progression en cours');

  pose('k-def', nf(st.nonRur / 1e6, 2), 'M');
  mention('m-def', '--crit', `${nf(annee === K.E4.annee ? K.E4.valeur : st.partDeficit, 0)} % du déficit national`);
  const me = K.E1.mise_a_jour, avecMaj = annee === K.E1.annee;
  const maj = v => avecMaj ? majTexte(me.annee, nf(v, 1) + ' %') : '';
  fiche('k-nat', ['E1'], maj(me.valeur));
  fiche('k-rur', ['E1'], maj(me.rural));
  fiche('k-urb', ['E1'], maj(me.urbain));
  fiche('k-def', ['E4']);

  // --- courbe d'évolution, repère posé sur l'année choisie
  tracer('ch-elec', { annee: S.elec.annee, h: 320 });

  // --- écart urbain – rural, colonne de l'année choisie en accent
  tracer('ch-gap', { annee: S.elec.annee, h: 190 });

  // --- tableau : rythmes mesurés jusqu'à l'année choisie, cible inchangée
  const cible = K.E6.annee, horizon = cible - annee;
  const rProj = Math.min(100, st.rur + rythR.valeur * horizon);
  const rFacteur = rythR.valeur > 0 ? ((100 - st.rur) / horizon) / rythR.valeur : Infinity;
  const m5 = K.E5.mise_a_jour;
  dire('say-rythme', `En prolongeant le rythme ${rythR.depuis}-${annee}, la campagne arriverait à`
    + ` <b>${nf(rProj, 0)} %</b> en ${cible}, pas 100 : il faudrait multiplier la cadence par`
    + ` <b>${isFinite(rFacteur) ? nf(rFacteur, 0) : '∞'}</b>. National : recomposé à partir des deux milieux.`
    + ` Calcul, pas prévision. ${majTexte(m5.annee, `rythme ${m5.depart}-${m5.fin} en zone rurale `
      + `${signe(m5.rythme)} pt/an, facteur ×${nf(m5.facteur, 1)}`)}.`);
  // le national projeté se recompose : ville et campagne prolongées séparément
  const projeter = (v, r) => Math.max(0, Math.min(100, v + r * horizon));
  const part = K.E6.detail.part_urbaine / 100;
  const natProj = part * projeter(st.urb, rythmeElec(annee, 'urbain').valeur)
                + (1 - part) * projeter(st.rur, rythR.valeur);
  const lignes = [['National', st.nat, rythmeElec(annee, 'national')],
                  ['Urbain', st.urb, rythmeElec(annee, 'urbain')],
                  ['Rural', st.rur, rythmeElec(annee, 'rural')]];
  $('tbl-rythme').innerHTML = `<table class="tbl tbl-compact"><thead><tr>
      <th>Milieu</th><th class="n">Accès<br>${annee}</th>
      <th class="n">Observé<br>${rythmeElec(annee, 'national').depuis}-${annee}</th>
      <th class="n">Projection<br>${cible}</th><th>Verdict</th></tr></thead><tbody>` +
    lignes.map(([l, v, ryth]) => {
      const obs = ryth.valeur, req = (100 - v) / horizon;
      const fac = req / Math.max(obs, 0.01), proj = l === 'National' ? natProj : v + obs * horizon;
      const sev = fac > 5 ? ['sev-crit', 'Critique'] : fac > 2 ? ['sev-ser', 'Sérieux'] : ['sev-good', 'Atteignable'];
      return `<tr title="Rythme requis ${nf(req, 2)} pt/an — soit ×${nf(fac, 1)} le rythme observé">
        <td class="strong">${l}</td><td class="n">${nf(v, 1)} %</td>
        <td class="n">${obs >= 0 ? '+' : '−'}${nf(Math.abs(obs), 2)}</td>
        <td class="n">${nf(Math.max(0, Math.min(proj, 100)), 1)} %</td>
        <td><span class="sev ${sev[0]}">${sev[1]}</span></td></tr>`;
    }).join('') + '</tbody></table>';

  tracer('ch-coupures', { h: 280 });
  const e8 = K.E8.detail, m8 = K.E8.mise_a_jour, dern = t => t.v[t.v.length - 1];
  dire('say-ch-coupures', `${K.E8.annee} : <b>${nf(K.E8.valeur, 1)}</b> coupures par mois,`
    + ` ${nf(dern(e8.entreprises_touchees), 1)} % des entreprises touchées.`
    + ` ${majTexte(m8.annee, nf(m8.valeur, 1) + ' % des entreprises touchées')}.`);
  tracer('ch-voisins', { h: 280 });
  tracer('ch-rythme', { h: 280 });
  const f5 = K.E5.detail.sensibilite.map(r => r.facteur).filter(Boolean);
  dire('say-ch-rythme', `Selon l'année de départ, le facteur va de <b>×${nf(Math.min(...f5), 0)}</b>`
    + ` à <b>×${nf(Math.max(...f5), 0)}</b> : c'est un ordre de grandeur, pas une mesure.`);
  const pays = K.E9.detail.pays;
  dire('say-ch-voisins', `En ${K.E9.annee}, le Togo est au rang <b>${pays.findIndex(p => p.iso3 === 'TGO') + 1}</b>`
    + ` sur ${pays.length} pays comparés.`);
}

/* ============================================================
   02 BIOMASSE & FORÊTS
   ============================================================ */
const LIB_BIO = { cuis: 'Population sans cuisson propre', renouv: 'Renouvelables',
                  foret: 'Forêt restante', perte: 'Perte de forêt' };
const BIO_DEFS = {
  biomass: { court: 'Biomasse', src: () => DATA.biomass, c: '--s2', t: 'Combustibles renouvelables et déchets' },
  cook: { court: 'Cuisson propre', src: () => DATA.cook, c: '--s1', t: 'Accès à la cuisson propre' },
  renew: { court: 'Renouvelables', src: () => DATA.renew, c: '--s3', t: "Renouvelables dans l'énergie finale" }
};
function renderBio() {
  // page sans barre de filtres : le choix d'indicateur vit dans la carte qu'il
  // pilote. Le filtre Région n'avait qu'une valeur ; la rupture de série de 1990
  // est signalée d'office, c'est une réserve de lecture, pas une option.
  fillFilters([], '');

  const choix = $('sel-bio');
  choix.innerHTML = '<span class="seg" role="group" aria-label="Indicateur affiché">'
    + Object.entries(BIO_DEFS).map(([cle, d]) =>
        `<button type="button" data-ind="${cle}" aria-pressed="${cle === S.bio.ind}">`
        + `${d.court}</button>`).join('')
    + '</span>';
  choix.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => { S.bio.ind = b.dataset.ind; renderBio(); }));

  const def = BIO_DEFS[S.bio.ind], src = def.src();
  $('ttl-bio').textContent = def.t;
  const dernier = src.v[src.v.length - 1], anDernier = src.y[src.y.length - 1];
  const pente = (src.v[src.v.length - 1] - src.v[src.v.length - 4]) / 3;
  dire('say-bio', {
    biomass: `La biomasse fournit encore <b>${nf(dernier, 1)} %</b> de l'énergie du pays en ${anDernier}`
      + ` : bois, charbon et résidus.`,
    cook: `Seuls <b>${nf(dernier, 1)} %</b> des habitants cuisinent proprement en ${anDernier}, et le taux`
      + ` ne gagne que ${nf(pente, 1)} point par an : à ce rythme, la cuisson au bois dure encore des décennies.`,
    renew: `<b>${nf(dernier, 1)} %</b> de renouvelables en ${anDernier} — un chiffre flatteur qui mesure`
      + ` la dépendance au bois de feu, pas un parc solaire.`
  }[S.bio.ind]);

  // --- année repérée sur les courbes : les années de la série forestière
  const annees = DATA.forest.y;
  if (!annees.includes(S.bio.annee)) S.bio.annee = annees[annees.length - 1];
  const annee = S.bio.annee;
  const selAn = $('sel-annee-foret');
  selAn.innerHTML = annees.map(y =>
    `<option value="${y}"${y === annee ? ' selected' : ''}>${y}</option>`).join('');
  selAn.onchange = () => { S.bio.annee = +selAn.value; renderBio(); };

  // --- les quatre indicateurs-clés lus à l'année choisie
  const lire = (serie, y) => { const i = serie.y.indexOf(y); return i < 0 ? null : serie.v[i]; };
  const poseKpi = (cle, valeur, unite, couleur, mention) => {
    $('lb-' + cle).textContent = LIB_BIO[cle] + ' · ' + annee;
    $('k-' + cle).innerHTML = (valeur === null ? '—' : valeur)
      + (valeur === null ? '' : `<span class="kpi-unit">${unite}</span>`);
    $('m-' + cle).innerHTML = `<span class="dot" style="background:var(${couleur})"></span>${mention}`;
  };

  // bornes réelles de chaque série : les messages d'indisponibilité doivent
  // annoncer la vraie couverture, pas une couverture supposée
  const bornes = serie => `${serie.y[0]} à ${serie.y[serie.y.length - 1]}`;
  // fenêtre de rythme : on remonte jusqu'à trois ans, sans sortir de la série
  const reculer = (serie, y, pas) => {
    for (let d = pas; d >= 1; d--) if (serie.y.includes(y - d)) return y - d;
    return null;
  };

  const cook = lire(DATA.cook, annee);
  const anCook = reculer(DATA.cook, annee, 3);
  let mentionCuis;
  if (cook === null) mentionCuis = `donnée disponible de ${bornes(DATA.cook)}`;
  else if (anCook === null) mentionCuis = 'première année observée';
  else {
    const rythme = (100 - cook - (100 - lire(DATA.cook, anCook))) / (annee - anCook);
    mentionCuis = `${rythme >= 0 ? '+' : '−'}${nf(Math.abs(rythme), 1)} pt/an depuis ${anCook}`;
  }
  poseKpi('cuis', cook === null ? null : nf(100 - cook, 1), '%', '--crit', mentionCuis);

  const renouv = lire(DATA.renew, annee);
  poseKpi('renouv', renouv === null ? null : nf(renouv, 1), '%', '--warn',
    renouv === null ? `donnée disponible de ${bornes(DATA.renew)}` : 'le bois de feu y est compté');

  const foret = lire(DATA.forest, annee);
  poseKpi('foret', foret === null ? null : nf(foret, 0), 'km²', '--crit',
    foret === null ? '—' : `${nf(lire(K.F1.detail.serie_pct, annee), 1)} % des terres`);

  const foretAvant = lire(DATA.forest, annee - 1);
  const perteAn = foretAvant === null ? null : foretAvant - foret;
  const debutSerie = DATA.forest.y[0];
  const moyenne = annee > debutSerie
    ? (DATA.forest.v[0] - foret) / (annee - debutSerie) : null;
  poseKpi('perte', perteAn === null ? null : nf(perteAn, 1), 'km²', '--crit',
    perteAn === null ? 'première année de la série'
      : `moyenne depuis ${debutSerie} : ${nf(moyenne, 1)} km²/an`);
  const cm = K.C1.mise_a_jour;
  fiche('k-cuis', ['C1'], annee === K.C1.annee ? majTexte(cm.annee, nf(cm.valeur, 1) + ' %') : '');
  fiche('k-renouv', ['C5']);
  fiche('k-foret', ['F1'], repriseForet());
  const m3 = K.F3.mise_a_jour;
  fiche('k-perte', ['F3'], majTexte(m3.annee, `${nf(Math.abs(m3.valeur), 0)} km²/an `
    + (m3.valeur < 0 ? 'regagnés' : 'perdus')));

  tracer('ch-bio', { ind: S.bio.ind, h: 300 });

  tracer('ch-forest', { annee: S.bio.annee, h: 300 });

  const fo = DATA.forest, iAn = fo.y.indexOf(annee);
  const perdu = fo.v[0] - fo.v[iAn];
  dire('say-foret', `En ${annee}, il reste <b>${nf(fo.v[iAn], 0)} km²</b> de forêt,`
    + ` ${nf(perdu, 0)} km² de moins qu'en ${fo.y[0]} — soit ${nf(perdu / fo.v[0] * 100, 0)} % du couvert`
    + ` parti en ${annee - fo.y[0]} ans. ${repriseForet()}`);

  const bounds = [1990, 1995, 2000, 2005, 2010, 2015, 2021];
  const rows = [];
  for (let i = 1; i < bounds.length; i++) {
    const a = DATA.forest.v[DATA.forest.y.indexOf(bounds[i - 1])];
    const b = DATA.forest.v[DATA.forest.y.indexOf(bounds[i])];
    const duree = bounds[i] - bounds[i - 1];
    rows.push({ periode: `${bounds[i - 1]} – ${bounds[i]}`, perte: +(a - b).toFixed(1),
                duree, rythme: +((a - b) / duree).toFixed(1),
                contient: annee >= bounds[i - 1] && annee <= bounds[i] });
  }
  rows.sort((x, y) => y.perte - x.perte);

  const total = rows.reduce((acc, r) => acc + r.perte, 0);
  const maxi = Math.max(...rows.map(r => r.perte));
  $('ch-forestloss').innerHTML = `<table class="tbl"><thead><tr>
      <th>Période</th><th class="n">Perte</th><th class="n">Rythme</th>
      <th class="n">Part de la perte</th>
      <th style="min-width:190px">Poids relatif</th></tr></thead><tbody>` +
    rows.map(r => {
      const poids = 100 * r.perte / maxi;
      // la ou les périodes les plus lourdes portent l'accent, les autres reculent
      const teinte = poids >= 99.9 ? 'var(--sq5)' : 'var(--sq3)';
      return `<tr${r.contient ? ' class="ligne-choisie"' : ''}><td class="strong">${r.periode}</td>
        <td class="n">${nf(r.perte, 0)} km²</td>
        <td class="n">${nf(r.rythme, 1)} km²/an</td>
        <td class="n">${nf(100 * r.perte / total, 1)} %</td>
        <td><div style="display:flex;align-items:center;gap:10px">
          <span class="minibar-track" style="flex:1;min-width:70px">
            <span class="minibar" style="width:${poids.toFixed(1)}%;background:${teinte}"></span></span>
          <span style="font-family:var(--f-mono);font-size:11px;color:var(--ink-3);
                min-width:36px;text-align:right">${nf(poids, 0)} %</span>
        </div></td></tr>`;
    }).join('') + '</tbody></table>' +
    `<div class="callout" style="margin-top:var(--sp-4)"><b>À savoir pour lire ce tableau.</b>
     La série forestière est reconstituée entre deux inventaires espacés : elle ne
     contient que deux pentes, ${K.F3.detail.periodes.map(p =>
       `${nf(p.km2_par_an, 0)} km²/an de ${p.debut} à ${p.fin}`).join(' puis ')}. Les
     écarts entre périodes traduisent ce changement de pente, pas une déforestation
     mesurée année par année.</div>`;
  dire('say-perte', `Le rythme de perte a changé d'une période à l'autre. ${repriseForet()}`);

  tracer('ch-combustibles', { h: 280 });
  dire('say-ch-combustibles', `${K.C3.annee} : le bois est le combustible principal de`
    + ` <b>${nf(K.C3.valeur, 1)} %</b> des ménages.`);
  tracer('ch-cuisson-milieu', { h: 280 });
  const m2 = K.C2.mise_a_jour;
  dire('say-ch-cuisson-milieu', `${K.C2.annee} : ${nf(K.C2.detail.urbain, 1)} % en ville,`
    + ` ${nf(K.C2.detail.rural, 1)} % à la campagne. ${majTexte(m2.annee,
      `${nf(m2.urbain, 1)} % et ${nf(m2.rural, 1)} %`)}.`);
}

/* ============================================================
   03 BILAN CARBONE
   ============================================================ */
function renderCarbone() {
  // page sans barre de filtres : le choix du gaz vit dans la carte qu'il pilote.
  // L'inventaire ne couvre qu'une année, et tout est exprimé en Gg CO₂-équivalent.
  fillFilters([], '');
  S.carbone.unite = 'Gg';

  const choix = $('sel-gaz');
  choix.innerHTML = '<span class="seg" role="group" aria-label="Type de gaz">'
    + [['Total', 'Tous gaz'], ['CO2', 'CO₂'], ['CH4', 'CH₄'], ['N2O', 'N₂O']].map(
        ([cle, lib]) => `<button type="button" data-gaz="${cle}" `
          + `aria-pressed="${cle === S.carbone.gaz}">${lib}</button>`).join('')
    + '</span>';
  choix.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => { S.carbone.gaz = b.dataset.gaz; renderCarbone(); }));

  const conv = { Gg: v => v, Mt: v => v / 1000, hab: v => v * 1e6 / POP2018 };
  const unit = { Gg: ' Gg', Mt: ' Mt', hab: ' kg' };
  const dec = { Gg: 0, Mt: 2, hab: 1 };
  const g = S.carbone.gaz;
  const tousGaz = g === 'Total';
  $('ttl-gaz').textContent = { Total: 'tous gaz', CO2: 'CO₂ seul', CH4: 'CH₄ seul', N2O: 'N₂O seul' }[g];

  // « Tous gaz » : la carte montre la composition de chaque secteur.
  // Un gaz précis : elle montre le classement des secteurs pour ce gaz.
  $('ch-gaz').hidden = !tousGaz;
  $('lg-gaz').hidden = !tousGaz;
  $('ch-sect').hidden = tousGaz;
  dire('src-sect', tousGaz
    ? `Un seul secteur, agriculture, forêts et terres, porte l'essentiel du bilan : les autres`
      + ` tiennent ensemble dans la petite part restante.`
    : `Le premier secteur change avec le gaz : ${Object.values(K.G2.detail.premier_secteur_par_gaz)
        .map(p => `${p.libelle} (${nf(p.part, 0)} %)`).join(', ')} pour le CO₂, le CH₄ puis le N₂O.`);

  if (tousGaz) {
    tracer('ch-gaz', { h: 300 });
  } else {
    tracer('ch-sect', { gaz: GAZ_API[S.carbone.gaz], unite: S.carbone.unite, h: 300 });
  }

  $('k-ges-tot').innerHTML = nf(conv[S.carbone.unite](GES_TOTAL), dec[S.carbone.unite])
    + `<span class="kpi-unit">${unit[S.carbone.unite].trim()}</span>`;

  tracer('ch-co2', { h: 260 });

  const g1 = K.G1.detail.secteurs, secteur = c => g1.find(x => x.cle === c);
  const carte = (cle, ids, val, unite, coul, mention) => {
    $('k-' + cle).innerHTML = val + `<span class="kpi-unit">${unite}</span>`;
    $('m-' + cle).innerHTML = `<span class="dot" style="background:var(${coul})"></span>${mention}`;
    fiche('k-' + cle, ids);
  };
  $('m-ges-x').innerHTML = `<span class="dot" style="background:var(--serious)"></span>inventaire ${K.G1.annee}`;
  fiche('k-ges-tot', ['G1']);
  carte('afat', ['G1'], nf(secteur('afat').part, 1), '%', '--crit', 'agriculture, forêts et terres');
  carte('ener', ['G1'], nf(secteur('energie').valeur_gg, 0), 'Gg', '--warn',
    `${nf(secteur('energie').part, 1)} % du total`);
  carte('elec', ['G3'], nf(K.G3.valeur, 3), 'Mt', '--serious',
    `${K.G3.annee} · ×${nf(K.G3.detail.multiplication, 1)} depuis 1990`);
  dire('say-carb', `En ${K.G4.annee}, la production d'électricité pèse <b>${nf(K.G4.valeur, 1)} %</b> de l'inventaire`
    + ` national.`);

  tracer('ch-voisins-co2', { h: 280 });
  dire('say-ch-voisins-co2', `${K.G5.annee} : <b>${nf(K.G5.valeur, 2)} t</b> de CO₂ par habitant au Togo.`);
  tracer('ch-inventaires', { h: 280 });
  dire('say-ch-inventaires', `${K.G6.annee} : <b>${nf(K.G6.valeur, 1)} Mt</b> d'écart entre les deux estimations.`);
}

/* ---------- rampe divergente de la matrice climatique ----------
   Sept crans, le median neutre : `divStep` situe un ecart signe sur la rampe,
   `t` etant le seuil unitaire au-dela duquel l'ecart cesse d'etre du bruit. */
const DIV_STEPS = ['--dc3', '--dc2', '--dc1', '--d0', '--dw1', '--dw2', '--dw3'];
function divStep(v, t) {
  if (v <= -t * 2) return 0; if (v <= -t) return 1; if (v < -t / 3) return 2;
  if (v <= t / 3) return 3; if (v < t) return 4; if (v < t * 2) return 5; return 6;
}

/* ============================================================
   04 CLIMATOLOGIE
   ============================================================ */
/* ---------- climatologie ---------- */
//: rattachement des stations aux régions — il ne vient pas de la source mais du
//: découpage administratif, et sert à lire la matrice du nord au sud
const REGION_STATION = {
  'Dapaong': 'Savanes', 'Mango': 'Savanes', 'Kara': 'Kara', 'Niamtougou': 'Kara',
  'Sokodé': 'Centrale', 'Sotouboua': 'Centrale', 'Atakpamé': 'Plateaux',
  'Kouma konda': 'Plateaux', 'Lomé': 'Maritime', 'Tabligbo': 'Maritime'
};
const MESURES = { max: 'Maximales', min: 'Minimales' };

/* Le fichier des températures ne donne que le nom des villes. Les coordonnées
   ci-dessous viennent du répertoire officiel des localités ; deux d'entre elles
   se recoupent avec les polygones fournis (Sotouboua, Kouma Konda), ce qui les
   valide. Elles servent uniquement à rattacher un site forestier à la station
   la plus proche. */
const STATION_POS = {
  'Lomé': [1.2228, 6.1319], 'Tabligbo': [1.5000, 6.5833], 'Atakpamé': [1.1333, 7.5333],
  'Kouma konda': [0.5833, 6.9500], 'Sotouboua': [0.9850, 8.5633], 'Sokodé': [1.1333, 8.9833],
  'Kara': [1.1861, 9.5511], 'Niamtougou': [1.1039, 9.7681], 'Mango': [0.4708, 10.3592],
  'Dapaong': [0.2075, 10.8625]
};
/* Station la plus proche d'un site, et sa maximale moyenne sur les sept ans. */
function stationProche(lon, lat) {
  let choisie = null, best = Infinity;
  for (const [v, [xl, yl]] of Object.entries(STATION_POS)) {
    const dx = (xl - lon) * 111.32 * Math.cos(lat * Math.PI / 180), dy = (yl - lat) * 110.57;
    const d = dx * dx + dy * dy;
    if (d < best) { best = d; choisie = v; }
  }
  const serie = DATA.temps.max[choisie];
  return { station: choisie, km: Math.sqrt(best),
           tmax: serie.reduce((a, b) => a + b, 0) / serie.length };
}

/* Les trois axes ne se rencontrent qu'à l'échelle nationale et annuelle :
   c'est la seule clé commune entre dix stations, un inventaire national et un
   taux d'accès. La fenêtre commune est celle des relevés, 2013 – 2019. */

function serieCroise(mesure) {
  const T = DATA.temps, annees = T.years.map(Number);
  const val = (serie, an) => { const i = serie.y.indexOf(an); return i < 0 ? null : serie.v[i]; };
  return annees.map((an, j) => {
    const temp = T.cities.reduce((a, v) => a + T[mesure][v][j], 0) / T.cities.length;
    const ghg = val(DATA.ghg, an), pop = val(DATA.pop, an), acc = val(DATA.elecNat, an);
    const cuis = val(DATA.cook, an);
    return { an, climat: temp,
             carbone: ghg == null || pop == null ? null : ghg * 1e6 / pop,
             elec: acc,
             biomasse: cuis == null ? null : 100 - cuis };
  }).filter(p => p.climat != null && p.carbone != null && p.elec != null
                 && p.biomasse != null);
}

function statsClimat(mesure) {
  const T = DATA.temps, villes = T.cities, annees = T.years.map(Number);
  const valeurs = villes.map(v => T[mesure][v]);
  // référence par année : la moyenne des stations de cette année-là, de sorte
  // qu'une colonne se lise comme le profil du pays cette année-là
  const refs = annees.map((_, j) => valeurs.reduce((a, l) => a + l[j], 0) / villes.length);
  const seuils = annees.map((_, j) => {
    const m = refs[j];
    const ec = Math.sqrt(valeurs.reduce((a, l) => a + (l[j] - m) ** 2, 0) / villes.length);
    return Math.max(0.2, ec / 2);
  });
  const lignes = villes.map((v, i) => {
    const serie = valeurs[i];
    // écart moyen entre la maximale et la minimale du jour : il ne dépend pas
    // de la mesure affichée, c'est une signature de la station
    const amp = annees.map((_, j) => T.max[v][j] - T.min[v][j]);
    return {
      station: v, region: REGION_STATION[v] || '—', serie,
      amplitude: amp.reduce((x, y) => x + y, 0) / amp.length,
      moyenne: serie.reduce((a, b) => a + b, 0) / serie.length,
      pente: (serie[serie.length - 1] - serie[0]) / (serie.length - 1),
      variation: serie[serie.length - 1] - serie[0]
    };
  });
  return { annees, refs, seuils, lignes };
}

function renderClimat() {
  fillFilters([], '');   // page sans barre de filtres : tout vit dans les cartes
  const T = DATA.temps, mesure = S.climat.mesure;
  const st = statsClimat(mesure);

  // --- contrôle Maximales / Minimales, dans la carte de la matrice
  $('sel-mesure').innerHTML = '<span class="seg" role="group" aria-label="Indicateur">'
    + Object.entries(MESURES).map(([cle, lib]) =>
        `<button type="button" data-mes="${cle}" aria-pressed="${cle === mesure}">${lib}</button>`
      ).join('') + '</span>';
  $('sel-mesure').querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => { S.climat.mesure = b.dataset.mes; renderClimat(); }));

  // --- contrôle Station, dans la carte du profil
  const sel = $('sel-station');
  sel.innerHTML = T.cities.map(v =>
    `<option value="${v}"${v === S.climat.station ? ' selected' : ''}>${v}</option>`).join('');
  sel.onchange = () => { S.climat.station = sel.value; renderClimat(); };

  // --- les quatre indicateurs-clés suivent la mesure
  const tri = [...st.lignes].sort((a, b) => b.variation - a.variation);
  const chaud = [...st.lignes].sort((a, b) => b.moyenne - a.moyenne)[0];
  const frais = [...st.lignes].sort((a, b) => a.moyenne - b.moyenne)[0];
  const vedette = mesure === 'max' ? chaud : frais;
  const hausse = st.lignes.filter(l => l.variation > 0).length;
  const moyEcart = st.lignes.reduce((a, l) => a + l.variation, 0) / st.lignes.length;
  const a0 = st.annees[0], a1 = st.annees[st.annees.length - 1];
  const pose = (cle, lib, val, unite, coul, mention) => {
    $('lb-' + cle).textContent = lib;
    $('k-' + cle).innerHTML = val + (unite ? `<span class="kpi-unit">${unite}</span>` : '');
    $('m-' + cle).innerHTML = `<span class="dot" style="background:var(${coul})"></span>${mention}`;
  };
  pose('ecart', `Écart moyen ${a1} vs ${a0}`,
       (moyEcart >= 0 ? '+' : '−') + nf(Math.abs(moyEcart), 2), '°C', '--warn',
       `${st.lignes.length} stations · série de ${a1 - a0 + 1} ans`);
  pose('extreme', mesure === 'max' ? 'Station la plus chaude' : 'Station la plus fraîche',
       `<span style="font-size:26px">${vedette.station}</span>`, '',
       mesure === 'max' ? '--crit' : '--warn',
       `${nf(vedette.moyenne, 1)} °C de moyenne`);
  pose('hausse', 'Hausse la plus forte',
       (tri[0].variation >= 0 ? '+' : '−') + nf(Math.abs(tri[0].variation), 2), '°C', '--crit',
       `${tri[0].station} · ${tri[0].region}`);
  pose('nb', 'Stations en hausse', hausse, `/ ${st.lignes.length}`, '--warn',
       `${st.lignes.length - hausse} en baisse apparente`);

  dire('say-heat', `Chaque année, les deux stations extrêmes sont les mêmes :`
    + (mesure === 'max'
        ? ` ${chaud.station} garde les après-midis les plus chauds, ${frais.station} les plus doux.`
        : ` ${chaud.station} garde les nuits les plus douces, ${frais.station} les plus fraîches.`)
    + ` Latitude et altitude peuvent l'expliquer.`);

  // --- la matrice : la case écrit la température, la couleur porte l'écart à
  //     la moyenne des stations de l'année
  const ordre = [...st.lignes].sort((a, b) => b.variation - a.variation);
  const maxAmp = Math.max(...st.lignes.map(l => l.amplitude));
  const enTetes = ['<th style="text-align:left;padding:0 10px 8px 0">Station</th>',
                   '<th style="text-align:right;padding:0 14px 8px 0">Amplitude</th>']
    .concat(st.annees.map(a => `<th style="text-align:center;padding:0 3px 8px">${a}</th>`))
    .concat([`<th style="text-align:center;padding:0 10px 8px">Évolution · moyenne/an</th>`,
             `<th style="text-align:right;padding:0 0 8px 12px">Variation ${a0} → ${a1}</th>`]);
  const corps = ordre.map(l => {
    const cases = l.serie.map((v, j) => {
      const ecart = v - st.refs[j];
      const pas = divStep(ecart, st.seuils[j]);
      const encre = (pas === 0 || pas === 6) ? 'var(--paper)' : 'var(--ink)';
      return `<td style="padding:3px 2px;text-align:center"
        title="${l.station} · ${st.annees[j]} : ${nf(v, 2)} °C (${ecart >= 0 ? '+' : '−'}${nf(Math.abs(ecart), 2)} °C vs la moyenne des stations)">
        <div style="background:var(${DIV_STEPS[pas]});border-radius:2px;padding:6px 0;
             font-family:var(--f-mono);font-size:11px;color:${encre}${pas === 3 ? ';opacity:.75' : ''}">
          ${nf(v, 1)}</div></td>`;
    }).join('');
    const teinte = l.pente > 0.005 ? 'var(--dw2)' : l.pente < -0.005 ? 'var(--dc2)' : 'var(--ink-3)';
    const fleche = l.variation > 0.005 ? '▲' : l.variation < -0.005 ? '▼' : '■';
    const active = l.station === S.climat.station;
    return `<tr${active ? ' class="ligne-choisie"' : ''}><td style="white-space:nowrap;padding-right:10px">
        <span style="color:var(--ink);font-weight:600">${l.station}</span>
        <span style="font-family:var(--f-mono);font-size:11px;color:var(--ink-3);display:block">${l.region}</span></td>
      <td style="padding:3px 14px 3px 0;text-align:right;white-space:nowrap"
          title="${l.station} : ${nf(l.amplitude, 1)} °C d'écart moyen entre la maximale et la minimale du jour">
        <span style="display:inline-flex;align-items:center;gap:7px">
          <span style="display:inline-block;width:36px;height:5px;border-radius:3px;background:var(--line-2)">
            <span style="display:block;height:100%;border-radius:3px;background:var(--ink-2);
                  width:${(l.amplitude / maxAmp * 100).toFixed(1)}%"></span></span>
          <span style="font-family:var(--f-mono);font-size:11.5px;color:var(--ink)">${nf(l.amplitude, 1)}</span></span></td>
      ${cases}
      <td style="text-align:center;padding:3px 10px">
        <div style="display:flex;flex-direction:column;align-items:center;gap:1px">
          ${sparkSvg(l.serie, teinte)}
          <span style="font-family:var(--f-mono);font-size:11px;color:${teinte}">
            ${l.pente >= 0 ? '+' : '−'}${nf(Math.abs(l.pente), 2)} °C/an</span></div></td>
      <td style="text-align:right;white-space:nowrap;padding-left:12px">
        <span style="color:${teinte};font-size:10px;margin-right:6px">${fleche}</span>
        <span style="font-family:var(--f-mono);font-size:12.5px;color:var(--ink)">
          ${l.variation >= 0 ? '+' : '−'}${nf(Math.abs(l.variation), 2)} °C</span></td></tr>`;
  }).join('');
  const paliers = DIV_STEPS.map(c =>
    `<span style="width:30px;height:11px;border-radius:1px;background:var(${c})"></span>`).join('');
  $('ch-heat').innerHTML =
    `<table class="tbl tbl-compact" style="font-size:13px"><thead><tr>${enTetes.join('')}</tr></thead>
     <tbody>${corps}</tbody></table>
     <div style="display:flex;align-items:center;gap:8px;margin-top:16px;flex-wrap:wrap">
       <span style="font-family:var(--f-mono);font-size:11px;color:var(--ink-3)">plus frais</span>
       ${paliers}
       <span style="font-family:var(--f-mono);font-size:11px;color:var(--ink-3)">plus chaud</span>
       <span style="font-size:12px;color:var(--ink-3);margin-left:14px">
         écart à la moyenne des stations de la même année · <b>amplitude</b> : écart moyen
         entre la maximale et la minimale du jour, il ne change pas avec le
         bouton Maximales / Minimales</span></div>`;

  // --- profil mensuel : minimales et maximales sur un seul axe
  const station = S.climat.station;
  const mois = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const hautes = T.monthly.max[station], basses = T.monthly.min[station];
  const amplitude = hautes.map((v, i) => v - basses[i]);
  const iAmp = amplitude.indexOf(Math.max(...amplitude));
  const moisNom = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
                   'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  dire('say-mois', `À ${station}, l'écart du jour à la nuit culmine à <b>${nf(amplitude[iAmp], 1)} °C</b>`
    + ` en ${moisNom[iAmp]} : c'est lui, autant que la chaleur, qui décide du confort réel.`);
  tracer('ch-month', { station: S.climat.station, h: 200 });

  // --- évolution au fil des années, au pas mensuel : la donnée telle qu'elle a
  //     été relevée, saisonnalité comprise
  // une seule série porte une teinte : les neuf autres sont du contexte, pas
  // des catégories. Elles n'entrent ni en légende ni en étiquette.
  tracer('ch-delta', { station: S.climat.station, mesure: S.climat.mesure, h: 170 });

  renderCroise(mesure);

  fiche('k-ecart', ['T3']); fiche('k-extreme', ['T2']); fiche('k-hausse', ['T3']); fiche('k-nb', ['T3']);
  tracer('ch-gradient', { h: 300 });
  dire('say-ch-gradient', `Écart moyen de maximale entre Dapaong et Lomé : ${signe(K.T2.valeur)} °C (${K.T2.annee}).`);
  tracer('ch-solaire', { h: 300 });
  dire('say-ch-solaire', `${K.T6.detail.station} : <b>${nf(K.T6.valeur, 2)} ${K.T6.unite}</b> (${K.T6.annee}).`);
  $('in-seuil').onchange = $('in-base').onchange = renderFraicheur;
  renderFraicheur();
}

let _fraicheur = 0;
async function renderFraicheur() {
  const q = { seuil: $('in-seuil').value, base: $('in-base').value }, tour = ++_fraicheur;
  let r, corps;
  try {
    r = await fetch('api/fraicheur?' + new URLSearchParams(q));
    corps = await r.json();
  } catch (e) { r = { ok: false }; corps = { erreur: 'Calcul indisponible : vérifiez la connexion.' }; }
  if (tour !== _fraicheur) return;       // un réglage plus récent a été demandé
  if (!r.ok) {
    $('say-ch-fraicheur').textContent = corps.erreur || 'Seuils invalides.';
    return;
  }
  const par = Object.entries(corps).sort((a, b) => b[1].degres_jours - a[1].degres_jours);
  dire('say-ch-fraicheur', `Besoin le plus fort à <b>${par[0][0]}</b> : ${nf(par[0][1].degres_jours, 0)} degrés-jours par an.`);
  tracer('ch-fraicheur', { ...q, h: 340 });
}

/* ---------- croisement des trois axes ---------- */
function renderCroise(mesure) {
  const pts = serieCroise(mesure);
  tracer('ch-croise', { mesure: S.climat.mesure, h: 250 });

  // --- le commentaire résume les quatre grandeurs à la fois : la figure les
  //     montre ensemble, la phrase doit les lire ensemble
  const debut = pts[0], fin = pts[pts.length - 1];
  const ecart = cle => (fin[cle] / debut[cle] - 1) * 100;
  const amplitudeClimat = Math.abs(
    (Math.max(...pts.map(p => p.climat)) - Math.min(...pts.map(p => p.climat)))
    / debut.climat * 100);

  dire('say-croise',
    `De ${debut.an} à ${fin.an}, l'accès à l'électricité gagne`
    + ` <b>${nf(Math.abs(ecart('elec')), 0)} %</b> de son niveau de départ,`
    + ` la part sans cuisson propre en perd ${nf(Math.abs(ecart('biomasse')), 0)} %`
    + ` et les émissions par habitant ${ecart('carbone') >= 0 ? 'en gagnent' : 'en perdent'}`
    + ` ${nf(Math.abs(ecart('carbone')), 0)} %.`
    + ` La température, elle, ne s'écarte jamais de plus de`
    + ` <b>${nf(amplitudeClimat, 1)} %</b> : son aire reste un fil quand les autres enflent.`
    + ` Sept ans suffisent à voir bouger une politique, pas un climat.`);
}

//: courbe d'évolution en SVG, cadrée sur sa propre amplitude : on y lit une
//: forme de parcours, jamais un niveau comparable d'une ligne à l'autre
function sparkSvg(valeurs, couleur, largeur = 96, hauteur = 17) {
  const bas = Math.min(...valeurs), haut = Math.max(...valeurs);
  const etendue = (haut - bas) || 1, marge = 4;
  const pas = (largeur - 2 * marge) / (valeurs.length - 1);
  const pts = valeurs.map((v, i) => [marge + i * pas,
    hauteur - marge - (v - bas) / etendue * (hauteur - 2 * marge)]);
  const trace = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [fx, fy] = pts[pts.length - 1];
  return `<svg width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}"
    style="display:block" aria-hidden="true">
    <polyline points="${trace}" fill="none" stroke="${couleur}" stroke-width="1.5"
      stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="2.6" fill="${couleur}"
      stroke="var(--surface)" stroke-width="1.5"/></svg>`;
}

/* ============================================================
   05 CARTOGRAPHIE & ACTION
   ============================================================ */
/* L'indice de priorité vient du serveur, calculé par le module d'axe. Il était
   recopié ici, et les deux versions ont fini par diverger : la page classait
   encore selon l'ancienne méthode quand les figures suivaient la nouvelle. */
function scored() {
  return DATA.zones;
}
function renderCarto() {
  const regions = ['Toutes', ...[...new Set(DATA.zones.map(z => z.reg))].sort()];
  fillFilters([
    mkChips('Région', regions.map(r => ({ v: r, l: r })), S.carto.region, v => { S.carto.region = v; S.carto.page = 0; renderCarto(); }),
    mkSelect('Superficie minimale', [{ v: 0, l: 'Toutes' }, { v: 1, l: '≥ 1 km²' }, { v: 10, l: '≥ 10 km²' }, { v: 50, l: '≥ 50 km²' }], S.carto.min, v => { S.carto.min = +v; S.carto.page = 0; renderCarto(); }),
    mkSwitch('Sites sans date de classement seulement', S.carto.undoc, v => { S.carto.undoc = v; S.carto.page = 0; renderCarto(); })
  ], '');

  let sites = scored()
    .filter(z => S.carto.region === 'Toutes' || z.reg === S.carto.region)
    .filter(z => z.km2 >= S.carto.min)
    .filter(z => !S.carto.undoc || z.doc);   // `doc` est servi par le serveur

  // --- bascule des stations météo : elles éclairent le rattachement mais
  //     chargent la carte, on doit pouvoir les retirer
  const selStations = $('sel-stations');
  if (selStations) {
    selStations.innerHTML = '<span class="seg" role="group" aria-label="Calques">'
      + [[false, 'Zones'], [true, 'Zones + stations']].map(([v, l]) =>
          `<button type="button" data-st="${v ? 1 : 0}" aria-pressed="${v === S.carto.stations}">${l}</button>`
        ).join('') + '</span>';
    selStations.querySelectorAll('button').forEach(b =>
      b.addEventListener('click', () => { S.carto.stations = b.dataset.st === '1'; renderCarto(); }));
  }

  $('k-sites').innerHTML = sites.length + '<span class="kpi-unit">sites</span>';
  $('m-sites').innerHTML = '<span class="dot" style="background:var(--good)"></span>'
    + new Set(sites.map(z => z.reg)).size + ' régions · '
    + new Set(sites.map(z => z.pref)).size + ' préfectures';
  // le plus étendu suit le filtre : sur une région, ce n'est plus le même site
  const grand = sites.length ? [...sites].sort((a, b) => b.km2 - a.km2)[0] : null;
  $('k-plus-grand').textContent = grand ? grand.nom.replace(/^Forêt classée (de |des |d')?/, '') : '—';
  $('m-plus-grand').innerHTML = '<span class="dot" style="background:var(--s1)"></span>'
    + (grand ? `${nf(grand.km2, 0)} km² · ${grand.reg} / ${grand.pref}` : 'aucun site');
  $('k-km2').innerHTML = nf(sites.reduce((s, z) => s + z.km2, 0), 0) + '<span class="kpi-unit">km²</span>';
  const nonDates = sites.filter(z => z.doc).length;
  $('k-undoc').innerHTML = nonDates + `<span class="kpi-unit">/ ${sites.length}</span>`;
  $('m-undoc').innerHTML = '<span class="dot" style="background:var(--serious)"></span>'
    + (sites.length ? nf(nonDates / sites.length * 100, 0) : 0) + ' % du patrimoine non documenté';
  $('m-km2').innerHTML = '<span class="dot" style="background:var(--warn)"></span>calculée depuis les polygones';
  fiche('k-km2', ['Z2']); fiche('k-undoc', ['Z5']);
  tracer('ch-map', { ...FILTRES_CARTO(), h: 560 });
  tracer('ch-chrono', { ...FILTRES_CARTO(), h: 260 });
  const surfaceVue = sites.reduce((a, z) => a + z.km2, 0);
  const parRegion = {};
  sites.forEach(z => { parRegion[z.reg] = (parRegion[z.reg] || 0) + z.km2; });
  const tete = Object.entries(parRegion).sort((a, b) => b[1] - a[1])[0];
  const plusGrand = sites.length ? [...sites].sort((a, b) => b.km2 - a.km2)[0] : null;
  dire('say-map', !sites.length ? `Aucun site ne répond à ce filtre.`
    : S.carto.region === 'Toutes'
      ? `<b>${sites.length} sites</b> pour ${nf(surfaceVue, 0)} km².`
        + ` La région ${tete[0]} en porte ${nf(tete[1] / surfaceVue * 100, 0)} %.`
      : `${S.carto.region} : <b>${sites.length} site${sites.length > 1 ? 's' : ''}</b> pour`
        + ` ${nf(surfaceVue, 0)} km², le plus étendu étant ${plusGrand.nom} avec ${nf(plusGrand.km2, 1)} km².`);

  const classes = [...sites].filter(z => z.km2 >= 1).sort((a, b) => b.score - a.score);
  const top = classes.slice(0, 10);
  const pg = pagineur(classes.length, S.carto.page,
                      p => { S.carto.page = p; renderCarto(); });
  S.carto.page = pg.page;
  $('tbl-top10').innerHTML = `<table class="tbl tbl-compact"><thead><tr>
    <th>#</th><th>Site</th><th>Région · préfecture</th><th class="n">Superficie</th>
    <th class="n">Température max</th><th>Classement</th><th style="min-width:112px">Priorité</th></tr></thead><tbody>` +
    (classes.length ? classes.slice(pg.debut, pg.fin).map((z, i) => `<tr>
      <td class="n" style="width:22px">${pg.debut + i + 1}</td>
      <td class="strong">${z.nom}</td>
      <td>${z.reg} · ${z.pref}</td>
      <td class="n">${nf(z.km2, 1)} km²</td>
      <td class="n">${(t => `${nf(t.tmax, 1)} °C
        <div style="color:var(--ink-3);font-size:10.5px;margin-top:1px">${t.station}</div>`)(stationProche(z.lon, z.lat))}</td>
      <td>${z.doc ? '<span class="sev sev-warn">Non documenté</span>' : z.date}</td>
      <td><div style="display:flex;align-items:center;gap:9px">
        <span class="minibar-track" style="flex:1;min-width:44px"><span class="minibar" style="width:${z.score}%"></span></span>
        <span style="font-family:var(--f-mono);font-size:12px;color:var(--ink);min-width:32px;text-align:right">${nf(z.score, 1)}</span>
      </div></td></tr>`).join('') : '<tr><td colspan="7">Aucun site ne correspond à ces filtres.</td></tr>') +
    '</tbody></table>' + pg.html;
  pg.brancher($('tbl-top10'));

  tracer('ch-region', { ...FILTRES_CARTO(), h: 300 });
  const surfacePays = DATA.zones.reduce((a, z) => a + z.km2, 0);
  dire('say-reg', !tete ? `Aucune surface à répartir avec ce filtre.`
    : Object.keys(parRegion).length > 1
      ? `<b>${tete[0]}</b> concentre ${nf(tete[1], 0)} km² sur ${nf(surfaceVue, 0)},`
        + ` soit ${nf(tete[1] / surfaceVue * 100, 0)} % de la surface protégée affichée.`
      : (sites.length > 1
          ? `Les ${sites.length} sites affichés totalisent`
          : `Le site affiché totalise`)
        + ` <b>${nf(surfaceVue, 1)} km²</b>, soit ${nf(surfaceVue / surfacePays * 100, 1)} %`
        + ` de la surface des sites cartographiés.`);

  tracer('ch-taille', { ...FILTRES_CARTO(), h: 236 });
  const cumul = top.reduce((a, z) => a + z.km2, 0);
  dire('say-top', !top.length
    ? `Aucun site de plus d'un kilomètre carré ne répond à ce filtre.`
    : top.length === 1
      ? `Un seul site dépasse le kilomètre carré ici : ${top[0].nom}, ${nf(cumul, 0)} km².`
      : `Les ${top.length} premiers cumulent <b>${nf(cumul, 0)} km²</b>,`
        + ` soit ${nf(cumul / surfaceVue * 100, 0)} % de la surface protégée affichée :`
        + ` traiter cette poignée de sites, c'est traiter l'essentiel.`);

  const petits = sites.filter(z => z.km2 < 10).length;
  const gros = sites.filter(z => z.km2 >= 50);
  dire('say-taille', sites.length
    ? `<b>${petits} sites sur ${sites.length}</b> font moins de 10 km², et les ${gros.length} plus grands`
      + ` portent ${nf(gros.reduce((a, z) => a + z.km2, 0) / surfaceVue * 100, 0)} % de la surface :`
      + ` le patrimoine protégé est fait de bosquets, avec quelques massifs.`
    : `Aucun site ne répond à ce filtre.`);
}

/* ============================================================
   RECOMMANDATIONS
   ============================================================ */
let _reco = 0, _simu = 0;

async function simuler(q) {
  let r, corps;
  try {
    r = await fetch('api/simulation?' + new URLSearchParams(q));
    corps = await r.json();
  } catch (e) { throw new Error('Calcul indisponible : vérifiez la connexion.'); }
  if (!r.ok) throw new Error(typeof corps.erreur === 'string' ? corps.erreur : 'saisie invalide');
  return corps;
}

async function renderSimulateur() {
  const q = { rural: $('sim-rural').value, urbain: $('sim-urbain').value, horizon: $('sim-horizon').value };
  $('o-rural').textContent = nf(+q.rural, 0) + ' %';
  $('o-urbain').textContent = nf(+q.urbain, 1) + ' %';
  $('o-horizon').textContent = q.horizon;
  const tour = ++_simu;
  try {
    const s = await simuler(q);
    if (tour !== _simu) return;
    $('sim-res').innerHTML = `<p>Accès national obtenu en ${s.horizon} : <b>${nf(s.national, 1)} %</b>.
      Personnes à raccorder : <b>${nf(s.personnes / 1e6, 2)} millions</b>, soit ${nf(s.par_an, 0)} par an,
      ${s.facteur === null ? '—' : nf(s.facteur, 1)} fois le rythme constant. À rythme constant : ${nf(s.rythme_constant.national, 1)} %.
      Calcul, pas prévision.</p>`;
  } catch (e) {
    if (tour === _simu) $('sim-res').textContent = e.message;   // texte brut : jamais d'innerHTML ici
  }
}

async function renderReco() {
  fillFilters([], '');
  const niveaux = K.E7.detail.niveaux_2022;
  const r = $('sim-rural'), u = $('sim-urbain');
  if (!r.min) {
    r.min = niveaux.rural; u.min = niveaux.urbain;
    r.value = K.E7.detail.exemple.rural; u.value = K.E7.detail.exemple.urbain;
    ['sim-rural', 'sim-urbain', 'sim-horizon'].forEach(id => $(id).addEventListener('input', () => {
      renderSimulateur();
      if (id === 'sim-horizon') { S.reco.horizon = +$(id).value; renderReco(); }
    }));
    renderSimulateur();
  }

  const H = S.reco.horizon, tour = ++_reco;
  let proj;
  try {
    proj = (await simuler({ rural: 100, urbain: 100, horizon: H })).rythme_constant;
  } catch (e) {
    voileAttente(false);
    if (tour === _reco) dire('say-reco', e.message);
    return;
  }
  if (tour !== _reco) return;            // un horizon plus récent a été demandé

  const e5 = K.E5.detail.milieux.rural;
  const afat = K.G1.detail.secteurs.find(x => x.cle === 'afat');
  const pose = (cle, ids, lib, val, unite, coul, mention) => {
    $('lb-r-' + cle).textContent = lib;
    $('k-r-' + cle).innerHTML = val + (unite ? `<span class="kpi-unit">${unite}</span>` : '');
    $('m-r-' + cle).innerHTML = `<span class="dot" style="background:var(${coul})"></span>${mention}`;
    fiche('k-r-' + cle, ids);
  };
  const an = K.E5.annee, req = (100 - niveaux.rural) / (H - an);
  pose('ecart', ['E6'], `Écart à l'accès universel en ${H}`, nf(100 - proj.national, 1), 'pts', '--crit',
       `${nf(proj.national, 1)} % à rythme constant`);
  pose('accel', ['E5'], `Accélération rurale requise pour ${H}`, '×' + nf(req / e5.rythme, 0), '', '--crit',
       `${nf(e5.rythme, 1)} contre ${nf(req, 1)} pt/an`);
  pose('bois', ['C1'], `Population sans cuisson propre · ${K.C1.annee}`, nf(K.C1.valeur, 1), '%', '--warn',
       `${signe(K.C4.valeur)} pt/an de cuisson propre`);
  pose('carb', ['G1', 'G4'], `Émissions agriculture, forêts et terres · ${K.G1.annee}`, nf(afat.part, 1), '%', '--serious',
       `l'électricité pèse ${nf(K.G4.valeur, 1)} %`);

  const combustible = nom => { const v = K.C3.detail.combustibles[nom].v; return v[v.length - 1]; };
  const cibles = K.Z8.detail.cibles, noms = cibles.map(c => c.prefecture);
  const gaz = K.G2.detail.premier_secteur_par_gaz;
  const e8 = K.E8, touchees = e8.detail.entreprises_touchees.v;
  const RECOS = [
    { dom: 'Objectifs 1 et 6',
      titre: 'Réserver les nouveaux raccordements à la campagne, en commençant par le solaire au nord',
      constat: `<b>${nf(K.E4.valeur, 0)} %</b> des personnes sans électricité vivent en zone rurale.`,
      decision: `Diriger les nouveaux raccordements vers le rural. Atteindre l'accès universel en
        ${K.E6.annee} y demanderait de multiplier le rythme par ${nf(K.E5.valeur, 0)}.`,
      preuves: [[nf(K.E4.valeur, 0) + ' %', 'du déficit est rural, ' + K.E4.annee],
                ['×' + nf(K.E5.valeur, 0), `rythme rural requis pour ${K.E6.annee}`],
                [nf(K.E7.detail.universel.personnes / 1e6, 1) + ' M', `à raccorder d'ici ${K.E7.annee}`],
                [nf(K.T6.valeur, 2), `${K.T6.unite} à ${K.T6.detail.station}`]] },
    { dom: 'Objectif 1',
      titre: 'Suivre et réduire les coupures',
      constat: `En ${e8.annee}, les entreprises subissaient ${nf(e8.valeur, 1)} coupures par mois.`,
      decision: 'Publier un suivi régulier de la fréquence des coupures et fixer une cible de réduction.',
      preuves: [[nf(e8.valeur, 1), 'coupures par mois, ' + e8.annee],
                [nf(touchees[touchees.length - 1], 1) + ' %', 'des entreprises touchées, ' + e8.annee],
                [nf(e8.mise_a_jour.valeur, 1) + ' %', majTexte(e8.mise_a_jour.annee, 'entreprises touchées')]] },
    { dom: 'Objectifs 2 et 6',
      titre: "Financer la cuisson propre avec l'électrification rurale, et traiter bois et charbon séparément",
      constat: `${nf(K.C1.valeur, 1)} % de la population n'a pas de cuisson propre (${K.C1.annee}).`,
      decision: 'Donner à la cuisson sa ligne et sa cible dans les programmes ruraux, avec une réponse distincte pour le bois et pour le charbon.',
      preuves: [[nf(combustible('Bois'), 1) + ' %', 'des ménages au bois, ' + K.C3.annee],
                [nf(combustible('Charbon de bois'), 1) + ' %', 'au charbon, ' + K.C3.annee],
                [nf(K.C2.detail.rural, 1) + ' %', 'de cuisson propre rurale, ' + K.C2.annee],
                [signe(K.C4.valeur) + ' pt/an', 'de progression'],
                [nf(K.C6.valeur, 1) + ' %', 'au moins des ruraux sans électricité ni cuisson propre'],
                [nf(K.C7.valeur, 1), `${K.C7.unite} de particules fines dans l'air du pays, ${K.C7.annee}`]] },
    { dom: 'Objectifs 5 et 6',
      titre: `Protéger en priorité ${noms.join(', ')}, et régulariser les ${K.Z4.valeur} sites sans date`,
      constat: `Ces préfectures totalisent <b>${nf(K.Z8.valeur, 0)} km²</b> de sites protégés.`,
      decision: "Y concentrer la surveillance et documenter le statut des sites. L'indice ne mesure pas la pression humaine.",
      preuves: [[nf(K.Z8.valeur, 0) + ' km²', `${nf(K.Z8.detail.part_pct, 0)} % de la surface protégée`],
                [K.Z4.valeur, 'sites sans date de classement'],
                [K.Z7.valeur, "tête de l'indice de priorité"]] },
    { dom: 'Objectif 3',
      titre: "Séparer l'action sur le CO₂ (terres) de l'action sur le méthane (industrie, énergie)",
      constat: `Le CO₂ fait ${nf(K.G2.valeur, 1)} % de l'inventaire ${K.G2.annee} ; le premier secteur du méthane
        est ${gaz.ch4.libelle}.`,
      decision: 'Deux plans distincts, et un rapprochement des inventaires avant de fixer des volumes.',
      preuves: [[nf(afat.part, 1) + ' %', 'des émissions : agriculture, forêts et terres'],
                [nf(gaz.ch4.part, 0) + ' %', 'du méthane : ' + gaz.ch4.libelle],
                [nf(K.G4.valeur, 1) + ' %', "du total : l'électricité"],
                [nf(K.G6.valeur, 1) + ' Mt', 'entre deux inventaires']] },
    { dom: 'Objectif 1',
      titre: "Publier des données d'accès et de coupures par préfecture",
      constat: `${K.E1.limite} ${K.E8.limite}`,
      decision: 'Publier chaque année ces deux séries au niveau des préfectures.',
      preuves: [[K.E1.annee, "dernière mesure d'accès du défi"], [K.E8.annee, 'dernière mesure des coupures du défi']] }
  ];

  dire('say-reco', 'Ce sont des recommandations : les chiffres sont vérifiables, les arbitrages se discutent.');
  $('liste-reco').innerHTML = RECOS.map((d, i) => `
    <div class="reco">
      <div>
        <div class="reco-tete">
          <span class="reco-rang">${i + 1}</span>
          <span class="reco-titre">${d.titre}</span>
          <span class="reco-dom">${d.dom}</span>
        </div>
        <p>${d.constat}</p>
        <p><b>Décision.</b> ${d.decision}</p>
      </div>
      <div class="reco-preuve">
        ${d.preuves.map(p => `<div><b>${p[0]}</b>${p[1]}</div>`).join('')}
      </div>
    </div>`).join('');

  tracer('ch-reco', { horizon: H, h: 268 });
  dire('say-traj', `En prolongeant le rythme des trois dernières années, le pays arriverait à`
    + ` <b>${nf(proj.national, 1)} %</b> en ${H} et la campagne à <b>${nf(proj.rural, 1)} %</b>.`
    + ` C'est un calcul, pas une prévision.`);
}

/* ============================================================
   MÉTHODE ET DONNÉES
   ============================================================ */
function renderMethode() {
  fillFilters([], '');
  const val = v => v === null ? 'deux courbes, sans chiffre unique'
    : typeof v === 'number' ? v.toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 }) : v;
  $('tbl-kpi').innerHTML = `<table class="tbl tbl-compact"><thead><tr><th>Id</th><th>Indicateur</th>
    <th class="n">Valeur</th><th>Année</th><th>Sources</th><th>Limite</th></tr></thead><tbody>`
    + Object.entries(K).map(([id, f]) => {
      const m = f.mise_a_jour;
      return `<tr><td>${id}</td><td class="strong">${f.nom}</td>
        <td class="n">${val(f.valeur)} ${f.unite}${m ? `<br>${majTexte(m.annee, val(m.valeur) + (m.mesure ? '<br>' + m.mesure : ''))}` : ''}</td>
        <td>${f.annee}</td><td>${f.sources.join(', ')}</td><td>${f.limite}</td></tr>`;
    }).join('') + '</tbody></table>';
}

/* ============================================================
   NAVIGATION
   ============================================================ */
const RENDER = { overview: renderOverview, elec: renderElec, bio: renderBio,
                 carbone: renderCarbone, climat: renderClimat, carto: renderCarto,
                 reco: renderReco, methode: renderMethode };
function goto(page) {
  // changer de page en laissant une carte dépliée laisserait le voile en place
  document.querySelectorAll('.panel.agrandi').forEach(replier);
  voileAttente(true);
  // filet de sécurité : une figure qui n'arrive jamais ne doit pas bloquer la
  // page derrière un voile perpétuel
  clearTimeout(_finAttente);
  _finAttente = setTimeout(() => voileAttente(false), 9000);
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('is-active', p.id === 'page-' + page));
  document.querySelectorAll('.nav-item').forEach(b => {
    if (b.dataset.page === page) {
      b.setAttribute('aria-current', 'page');
      b.scrollIntoView({ block: 'nearest', inline: 'center' });   // menu horizontal sur mobile
    } else b.removeAttribute('aria-current');
  });
  const m = PAGES[page];
  $('pg-eyebrow').textContent = m.eyebrow; $('pg-title').textContent = m.title; $('pg-sub').textContent = m.sub;
  RENDER[page]();
  if (!_enVol && page !== 'reco') voileAttente(false);   // page sans figure : rien à attendre
  window.scrollTo({ top: 0, behavior: 'instant' });
}
document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => goto(b.dataset.page)));
/* Les renvois « Voir plus » de la Vue d'ensemble mènent à l'axe que la carte
   résume. Ils passent par `goto`, donc par le même chemin que la barre
   latérale : un seul endroit décide de ce qu'est changer de page. */
document.querySelectorAll('.voir-plus').forEach(b =>
  b.addEventListener('click', () => goto(b.dataset.vers)));
/* ---------- badge de méthode ----------
   Il bat jusqu'à ce que le lecteur l'ouvre, puis se tait. La marque est gardée
   pour la session : rebattre à chaque retour sur la page serait du harcèlement. */
document.querySelectorAll('.badge-methode').forEach(badge => {
  const taire = () => badge.classList.add('vu');
  badge.addEventListener('mouseenter', taire);
  badge.addEventListener('focus', taire);
  badge.addEventListener('click', taire);
});

/* ---------- agrandissement d'une carte ----------
   Le bouton est posé par le script et non dans le gabarit : vingt cartes le
   portent, l'écrire vingt fois dans le balisage n'ajouterait rien qu'un risque
   d'oubli. Seules les cartes qui montrent une figure ou un tableau en reçoivent
   un — agrandir un indicateur-clé n'a pas de sens. */
const ICONE_AGRANDIR =
  '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor"'
  + ' stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M5.4 1.6H1.6v3.8M8.6 1.6h3.8v3.8M12.4 8.6v3.8H8.6M1.6 8.6v3.8h3.8"/></svg>';
const ICONE_REDUIRE =
  '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor"'
  + ' stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M1.6 5.4h3.8V1.6M12.4 5.4H8.6V1.6M8.6 8.6h3.8v3.8M5.4 8.6H1.6v3.8"/></svg>';

const voile = document.createElement('div');
voile.className = 'voile';
voile.hidden = true;
document.body.appendChild(voile);

function replier(panneau) {
  panneau.classList.remove('agrandi');
  const bouton = panneau.querySelector('.agrandir');
  bouton.innerHTML = ICONE_AGRANDIR;
  bouton.title = 'Agrandir';
  bouton.setAttribute('aria-label', 'Agrandir la carte');
  voile.hidden = true;
  document.body.classList.remove('fige');
  redimensionner(panneau);
}

function deplier(panneau) {
  document.querySelectorAll('.panel.agrandi').forEach(replier);
  panneau.classList.add('agrandi');
  const bouton = panneau.querySelector('.agrandir');
  bouton.innerHTML = ICONE_REDUIRE;
  bouton.title = 'Réduire';
  bouton.setAttribute('aria-label', 'Réduire la carte');
  voile.hidden = false;
  document.body.classList.add('fige');
  redimensionner(panneau);
}

/* Plotly dimensionne au moment du tracé : sans ce rappel, la figure garderait
   la taille qu'elle avait avant le dépliage. */
function redimensionner(panneau) {
  requestAnimationFrame(() => {
    panneau.querySelectorAll('.js-plotly-plot').forEach(gd => {
      try { Plotly.Plots.resize(gd); } catch (e) { /* figure pas encore tracée */ }
    });
  });
}

function poserBoutonsAgrandir() {
  document.querySelectorAll('.panel').forEach(panneau => {
    if (panneau.querySelector('.agrandir')) return;
    if (!panneau.querySelector('.chart, .tblwrap, .signals')) return;
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'agrandir';
    bouton.innerHTML = ICONE_AGRANDIR;
    bouton.title = 'Agrandir';
    bouton.setAttribute('aria-label', 'Agrandir la carte');
    bouton.addEventListener('click', () =>
      panneau.classList.contains('agrandi') ? replier(panneau) : deplier(panneau));
    panneau.appendChild(bouton);
  });
}

voile.addEventListener('click', () =>
  document.querySelectorAll('.panel.agrandi').forEach(replier));
addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.panel.agrandi').forEach(replier);
});
poserBoutonsAgrandir();

/* ---------- thème ----------
   Le choix est mémorisé et rejoué avant le premier rendu par le script du
   gabarit. Ici, on gère le basculement : les figures sont peintes par le
   serveur, qui reçoit le thème en paramètre — les redemander est la seule
   façon de faire suivre la palette sans recharger la page. */
const CLE_THEME = 'atlas-togo:theme';
const themeMemorise = () => {
  try { return localStorage.getItem(CLE_THEME); } catch (e) { return null; }
};
const modeSombre = () => {
  const choisi = document.documentElement.getAttribute('data-theme');
  return choisi ? choisi === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
function refletTheme() {
  const sombre = modeSombre();
  document.documentElement.classList.toggle('is-dark', sombre);
  // le fond posé en ligne par le gabarit doit suivre, sinon il fige la teinte
  document.documentElement.style.background = sombre ? '#0D1012' : '#F6F8F7';
  $('theme-label').textContent = sombre ? 'Mode clair' : 'Mode sombre';
  $('theme-toggle').title = sombre ? 'Passer en mode clair' : 'Passer en mode sombre';
}
function redessinerPage() {
  const actif = document.querySelector('.page.is-active');
  if (actif && typeof RENDER === 'object') RENDER[actif.id.replace('page-', '')]();
}
function appliquerTheme(choix) {
  if (choix) document.documentElement.setAttribute('data-theme', choix);
  else document.documentElement.removeAttribute('data-theme');
  refletTheme();
  redessinerPage();
}
$('theme-toggle').addEventListener('click', () => {
  const choix = modeSombre() ? 'light' : 'dark';
  try { localStorage.setItem(CLE_THEME, choix); } catch (e) { /* stockage indisponible */ }
  appliquerTheme(choix);
});
// sans choix mémorisé, le thème suit le réglage du système, changements compris
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (!themeMemorise()) appliquerTheme(null);
});
refletTheme();

/* ---------- rail repliable ---------- */
const CLE_RAIL = 'atlas-togo:rail-replie';
const app = document.querySelector('.app');
function refletRail(replie) {
  app.classList.toggle('is-folded', replie);
  const b = $('rail-toggle');
  b.setAttribute('aria-expanded', String(!replie));
  b.title = replie ? 'Déplier le menu' : 'Replier le menu';
  // en mode replié, seul l'indice reste : l'intitulé passe en infobulle
  document.querySelectorAll('.nav-item').forEach(n => {
    n.title = replie ? n.querySelector('.lbl').textContent : '';
  });
  const actif = document.querySelector('.page.is-active');
  if (actif && typeof RENDER === 'object') RENDER[actif.id.replace('page-', '')]();
}
$('rail-toggle').addEventListener('click', () => {
  const replie = !app.classList.contains('is-folded');
  refletRail(replie);
  try { localStorage.setItem(CLE_RAIL, replie ? '1' : '0'); } catch (e) { /* stockage indisponible */ }
});
try { if (localStorage.getItem(CLE_RAIL) === '1') refletRail(true); } catch (e) { /* idem */ }
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const a = document.querySelector('.page.is-active'); if (a) RENDER[a.id.replace('page-', '')](); }, 200); });
goto('overview');

/* ---------- accessibilité ---------- */
document.querySelectorAll('.aide').forEach((b, i) => {
  const bulleAide = b.querySelector('.aide-bulle');
  if (bulleAide) { bulleAide.id ||= 'aide-' + i; b.setAttribute('aria-describedby', bulleAide.id); }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.activeElement.matches('.aide')) document.activeElement.blur();
});
/* Un filtre redessine sa barre : on rend le focus au contrôle équivalent. */
let _vise = null;
const CONTROLES = 'button, select';
['click', 'change'].forEach(type => {
  document.addEventListener(type, e => {
    const c = e.target.closest?.(CONTROLES), zone = c?.parentElement.closest('[id]');
    _vise = zone ? { c, id: zone.id, rang: [...zone.querySelectorAll(CONTROLES)].indexOf(c) } : null;
  }, true);
  document.addEventListener(type, () => {
    if (_vise && !_vise.c.isConnected) $(_vise.id)?.querySelectorAll(CONTROLES)[_vise.rang]?.focus({ preventScroll: true });
  });
});
