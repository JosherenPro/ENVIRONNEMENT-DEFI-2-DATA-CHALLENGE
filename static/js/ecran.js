/* Écran unique. Les chiffres viennent de /api/ecran : aucun n'est saisi ici. */
(() => {
  const $ = id => document.getElementById(id);
  const nf = (v, d = 0) => v.toLocaleString('fr-FR',
    { minimumFractionDigits: d, maximumFractionDigits: d });
  /* les noms viennent des fichiers ouverts : écrits comme du texte, jamais comme du HTML */
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const somme = (liste, cle) => liste.reduce((t, x) => t + x[cle], 0);
  const cssVar = nom => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();

  const ICONES = {
    ampoule: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    marmite: '<path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>',
    arbres: '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
    bouclier: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  };

  /* classes de la carte : [plancher, couleur], du plus clair au plus foncé */
  const MESURES = {
    km2: { titre: 'Surface protégée (km²)', bornes: ['0', '< 10', '10–50', '50–100', '100 +'],
           classes: [[0, '#EBF0ED'], [1e-9, '#cfe5d8'], [10, '#93c4a9'], [50, '#4f9a7c'], [100, '#14634c']] },
    sites: { titre: 'Nombre de sites protégés', bornes: ['0', '1', '2–3', '4–5', '6 +'],
             classes: [[0, '#EBF0ED'], [1, '#cfe5d8'], [2, '#93c4a9'], [4, '#4f9a7c'], [6, '#14634c']] },
  };
  const COUCHES = [
    { cle: 'regions', nom: 'Limites des régions', couleur: '#0F1A16', trait: true },
    { cle: 'sites', nom: 'Sites protégés', couleur: '#c2410c' },
    { cle: 'sansDate', nom: 'Sites sans date de classement', couleur: '#7a4fd0' },
  ];

  let donnees, carte, calques, cadrage;
  const etat = { page: 'tableau', region: '', prefecture: '', choisi: '', tout: false,
                 mesure: 'km2', couches: new Set(['regions', 'sites']) };

  /* échelle de lecture : le texte grandit avec l'écran, pour rester lisible de loin sur un téléviseur */
  let ech = 1;
  function echelle() {
    ech = innerWidth > 1100 ? Math.min(3, Math.max(1, Math.min(innerWidth / 1400, innerHeight / 790))) : 1;
    document.documentElement.style.setProperty('--e', ech.toFixed(3));
  }
  const ecranFixe = matchMedia('(min-width:1101px) and (min-height:640px)');

  /* ---------- adresse : l'onglet et les filtres se partagent par un lien ---------- */
  function lireAdresse() {
    const [page, requete] = location.hash.slice(1).split('?');
    const q = new URLSearchParams(requete);
    etat.page = page === 'methode' ? 'methode' : 'tableau';
    etat.region = q.get('region') || '';
    etat.prefecture = q.get('prefecture') || '';
    etat.choisi = '';
    etat.tout = false;
  }
  function aller(changements) {
    const s = { ...etat, ...changements };
    const q = new URLSearchParams();
    if (s.region) q.set('region', s.region);
    if (s.prefecture) q.set('prefecture', s.prefecture);
    location.hash = s.page + (q.size ? `?${q}` : '');
  }

  /* ---------- territoire filtré ---------- */
  const prefectures = () => donnees.carte.prefectures.filter(p =>
    (!etat.region || p.region === etat.region) && (!etat.prefecture || p.nom === etat.prefecture));
  const sitesDe = liste => {
    const noms = new Set(liste.map(p => p.nom));
    return donnees.carte.sites.filter(s => noms.has(nomPrefecture(s.prefecture)));
  };
  /* le fichier des sites écrit « Kpendjal-Ouest » là où la carte n'a que « Kpendjal » */
  let correspondance;
  const nomPrefecture = nom => correspondance.get(nom) || nom;

  /* ---------- chiffres clés ---------- */
  function carton(ton, icone, valeur, nom, ligne, avis) {
    return `<div class="up-kpi ${ton}"><div><div class="v">${valeur}</div><div class="l">${nom}</div>`
      + `<div class="d${avis ? ' a' : ''}">${avis || ligne}</div>`
      + `</div><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" `
      + `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[icone]}</svg></div>`;
  }

  function chiffres() {
    const k = donnees.kpi;
    const national = (etat.region || etat.prefecture) && 'Chiffre national';
    const ici = prefectures(), km2 = somme(ici, 'km2'), n = somme(ici, 'sites');
    $('kpis').innerHTML =
      carton('bleu', 'ampoule', `${nf(k.E1.valeur, 1)} %`, `Accès à l'électricité (${k.E1.annee})`,
        `Campagnes : ${nf(k.E1.detail.annee_choisie.rural, 1)} %`, national)
      + carton('orange', 'marmite', `${nf(k.C1.valeur, 1)} %`, `Sans cuisson propre (${k.C1.annee})`,
        `${nf(k.C1.detail.personnes / 1e6, 1)} millions de personnes`, national)
      + carton('rouge', 'arbres', `${nf(Math.abs(k.F2.valeur))} km²`, `Forêt perdue (${k.F2.annee})`,
        `${nf(Math.abs(k.F2.detail.perte_pct), 1)} % de la forêt`, national)
      + carton('vert', 'bouclier', `${nf(km2)} km²`, 'Aires protégées recensées',
        `${n} ${n > 1 ? 'sites' : 'site'}`);
  }

  /* ---------- tableau ---------- */
  function tableau() {
    const ici = prefectures();
    if (etat.prefecture) {
      const sites = sitesDe(ici).sort((a, b) => b.km2 - a.km2);
      $('t-table').textContent = `Sites protégés : ${etat.prefecture}`;
      $('table').innerHTML = !sites.length ? '<p>Aucun site protégé recensé.</p>'
        : '<table class="tbl tbl-compact"><thead><tr><th>Site</th><th class="n">km²</th></tr></thead><tbody>'
          + sites.map(s => `<tr><td>${esc(s.nom)}<small>${s.documente ? esc(s.date) : 'Sans date'}</small></td>`
            + `<td class="n">${nf(s.km2, 1)}</td></tr>`).join('') + '</tbody></table>';
      return;
    }
    const lignes = ici.filter(p => p.sites).sort((a, b) => b.km2 - a.km2);
    $('t-table').textContent = 'Surface protégée, km²';
    if (!lignes.length) { $('table').innerHTML = '<p>Aucun site protégé recensé.</p>'; return; }
    const max = lignes[0].km2;
    $('table').innerHTML = '<table class="tbl tbl-compact"><thead><tr><th>Préfecture</th><th></th>'
      + '<th class="n">km²</th><th class="n">Sites</th></tr></thead><tbody>'
      + lignes.map(p => `<tr data-nom="${esc(p.nom)}" class="${p.nom === etat.choisi ? 'ligne-choisie' : ''}">`
        + `<td><button type="button" class="up-lien">${esc(p.nom)}</button></td>`
        + `<td class="up-barre"><i style="width:${(100 * p.km2 / max).toFixed(1)}%"></i></td>`
        + `<td class="n">${nf(p.km2, 1)}</td><td class="n">${p.sites}</td></tr>`).join('') + '</tbody></table>';
    $('table').querySelectorAll('tbody tr').forEach(tr => tr.addEventListener('click', () => {
      etat.choisi = tr.dataset.nom;
      tableau(); dessinerCarte(); fiche(); cadrer(prefectures().filter(p => p.nom === etat.choisi));
    }));
    ajusterTableau(lignes);
  }

  /* sur un écran sans souris, rien ne doit être caché par un défilement :
     les préfectures qui ne tiennent pas sont additionnées dans une dernière ligne */
  function ajusterTableau(lignes) {
    const corps = $('table'), trs = [...corps.querySelectorAll('tbody tr')];
    if (!ecranFixe.matches || corps.scrollHeight <= corps.clientHeight) return;
    const bouton = (texte, tout) => {
      const tr = document.createElement('tr');
      tr.className = 'up-reste';
      tr.innerHTML = texte;
      tr.addEventListener('click', () => { etat.tout = tout; etat.choisi = ''; tableau(); dessinerCarte(); fiche(); });
      corps.querySelector('tbody').append(tr);
    };
    const haut = trs[0].getBoundingClientRect().height;
    let place = Math.max(1, Math.floor((corps.clientHeight - corps.querySelector('thead').offsetHeight) / haut) - 1);
    const rang = lignes.findIndex(p => p.nom === etat.choisi);
    if (etat.tout || rang >= place) {
      bouton('<td colspan="4"><button type="button" class="up-lien">Réduire</button></td>', false);
      if (rang >= place) corps.scrollTop = trs[rang].offsetTop - corps.clientHeight / 2;
      return;
    }
    for (; ; place--) {
      corps.querySelector('.up-reste')?.remove();
      trs.slice(place).forEach(tr => tr.remove());
      const reste = lignes.slice(place);
      bouton(`<td colspan="2"><button type="button" class="up-lien">${reste.length} autres préfectures</button></td>`
        + `<td class="n">${nf(somme(reste, 'km2'), 1)}</td><td class="n">${somme(reste, 'sites')}</td>`, true);
      if (place <= 1 || corps.scrollHeight <= corps.clientHeight) return;
    }
  }

  /* ---------- graphiques ---------- */
  const OPTIONS = { displayModeBar: false, responsive: true, doubleClick: false };
  const style = (marges, plus = {}) => {
    const [l, r, t, b] = marges.map(m => m * ech);
    return { margin: { l, r, t, b }, showlegend: false, separators: ', ', hovermode: 'x unified',
             paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
             font: { family: cssVar('--f-body'), size: 11.5 * ech, color: cssVar('--ink-3') }, ...plus };
  };
  /* une courbe, sa valeur de départ à gauche, son nom et sa valeur d'arrivée à droite */
  function courbe(serie, nom, couleur, texte, survol) {
    const { y, v } = serie;
    return [
      { x: y, y: v, name: nom, mode: 'lines', line: { color: couleur, width: 2.5 * ech }, hovertemplate: survol },
      { x: [y[0], y.at(-1)], y: [v[0], v.at(-1)], mode: 'markers+text', hoverinfo: 'skip', cliponaxis: false,
        marker: { color: couleur, size: 8 * ech }, text: [`${texte(v[0])} `, ` <b>${texte(v.at(-1))}</b>${nom ? ` ${nom}` : ''}`],
        textposition: ['middle left', 'middle right'], textfont: { color: cssVar('--ink'), size: 12 * ech } },
    ];
  }

  function electricite() {
    const d = donnees.kpi.E1.detail;
    const traces = [['national', 'Pays', '--s1'], ['urbain', 'Villes', '--s2'], ['rural', 'Campagnes', '--s3']]
      .flatMap(([cle, nom, jeton]) => courbe(d[cle], nom, cssVar(jeton), v => `${nf(v, 1)} %`, '%{y:.1f} %'));
    const { y } = d.national;
    Plotly.react('g-elec', traces, style([42, 118, 10, 24], {
      xaxis: { showgrid: false, zeroline: false, range: [y[0] - 6, y.at(-1)], tickvals: [2000, 2005, 2010, 2015, 2020] },
      yaxis: { range: [-4, 104], gridcolor: cssVar('--grid'), ticksuffix: ' %', zeroline: false, tickvals: [0, 50, 100] },
    }), OPTIONS);
  }

  function foret() {
    const s = donnees.kpi.F1.detail.serie_km2;
    const bas = Math.min(...s.v), haut = Math.max(...s.v), marge = (haut - bas) * .16;
    Plotly.react('g-foret', courbe(s, '', '#14634c', v => nf(v), '%{y:,.0f} km²'), style([50, 62, 6, 22], {
      xaxis: { showgrid: false, zeroline: false, range: [s.y[0] - 5, s.y.at(-1)], tickvals: [1990, 2000, 2010, 2020] },
      yaxis: { range: [bas - marge, haut + marge], gridcolor: cssVar('--grid'), zeroline: false, tickformat: ',d', tickvals: [12000, 13000] },
    }), OPTIONS);
  }

  function cuisson() {
    const k = donnees.kpi.C3;
    const rangs = Object.entries(k.detail.combustibles)
      .map(([nom, s]) => [nom, s.v.at(-1)]).sort((a, b) => a[1] - b[1]);
    $('t-cuisson').textContent = `Combustible de cuisson, % des ménages (${k.annee})`;
    Plotly.react('g-cuisson', [{
      type: 'bar', orientation: 'h', x: rangs.map(r => r[1]), y: rangs.map(r => r[0]), hoverinfo: 'skip',
      marker: { color: rangs.map(([nom]) => /^(Bois|Charbon)/.test(nom) ? '#b9770e' : '#a9b5ae'), cornerradius: 3 },
      text: rangs.map(r => `${nf(r[1], 1)} %`), textposition: 'outside', cliponaxis: false,
      textfont: { color: cssVar('--ink'), size: 12 * ech },
    }], style([122, 14, 2, 2], { hovermode: false, bargap: .4, xaxis: { visible: false, range: [0, 60] },
                                 yaxis: { ticksuffix: '  ', tickfont: { color: cssVar('--ink-2') } } }), OPTIONS);
  }

  /* ---------- carte ---------- */
  const latlon = anneau => anneau.map(([lon, lat]) => [lat, lon]);
  const polygones = anneaux => anneaux.map(a => [latlon(a)]);

  function creerCarte() {
    carte = L.map('carte', { zoomSnap: .25, minZoom: 6, maxZoom: 12 }).setView([8.6, 1.0], 7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · limites : geoBoundaries (CC BY 4.0)',
    }).addTo(carte);
    calques = L.layerGroup().addTo(carte);
    cadrage = prefectures();
    new ResizeObserver(() => { carte.invalidateSize({ animate: false }); cadrer(cadrage); })
      .observe(carte.getContainer());
  }

  const territoire = () => etat.choisi || etat.prefecture || etat.region;

  /* bord est de la région à mi-hauteur : son nom se pose à côté, hors du pays */
  function bordEst(r) {
    const points = r.anneaux.flat(), lats = points.map(p => p[1]);
    const milieu = (Math.min(...lats) + Math.max(...lats)) / 2;
    const proches = points.filter(p => Math.abs(p[1] - milieu) < .2);
    return [milieu, Math.max(...(proches.length ? proches : points).map(p => p[0]))];
  }

  function cadrer(liste) {
    cadrage = liste;
    if (!liste.length || !carte.getContainer().clientHeight) return;
    const bornes = L.latLngBounds(liste.flatMap(p => p.anneaux.flatMap(latlon)));
    // la légende (bas gauche), les noms des régions (à droite) et la fiche (bas droite) ne couvrent pas le territoire
    const large = innerWidth > 1100, choix = territoire();
    const gauche = large && !choix ? 178 * ech : 20, bas = large && choix ? 116 * ech : 14;
    carte.fitBounds(bornes, { paddingTopLeft: [gauche, 14], paddingBottomRight: [large ? 110 * ech : 90, bas],
                              maxZoom: 10, animate: false });
  }

  function dessinerCarte() {
    calques.clearLayers();
    const m = MESURES[etat.mesure];
    const couleur = v => m.classes.findLast(([plancher]) => v >= plancher)[1];
    const ici = new Set(prefectures().map(p => p.nom));
    let choisie;
    // les pays voisins s'effacent : l'œil reste sur le Togo
    L.polygon([[[-60, -180], [-60, 180], [80, 180], [80, -180]], ...donnees.carte.regions.flatMap(r => r.anneaux.map(latlon))],
      { stroke: false, fillColor: '#F6F8F7', fillOpacity: .68, interactive: false }).addTo(calques);
    for (const p of donnees.carte.prefectures) {
      const dedans = ici.has(p.nom);
      const forme = L.polygon(polygones(p.anneaux), {
        fillColor: couleur(p[etat.mesure]), fillOpacity: dedans ? .92 : .25,
        color: '#5f7268', weight: .8, opacity: dedans ? 1 : .35,
      }).addTo(calques);
      forme.bindTooltip(`<b>${esc(p.nom)}</b><br>${esc(p.region)}<br>${p.sites} ${p.sites > 1 ? 'sites' : 'site'} · ${nf(p.km2, 1)} km²`, { sticky: true });
      forme.on('click', () => { etat.choisi = p.nom; tableau(); dessinerCarte(); fiche(); });
      if (p.nom === etat.choisi) choisie = p;
    }
    if (etat.couches.has('regions')) {
      for (const r of donnees.carte.regions) {
        L.polyline(r.anneaux.map(latlon), { color: '#0F1A16', weight: 1.6, interactive: false }).addTo(calques);
      }
    }
    for (const s of donnees.carte.sites) {
      const sansDate = etat.couches.has('sansDate') && !s.documente;
      if (!sansDate && !etat.couches.has('sites')) continue;
      const c = sansDate ? '#7a4fd0' : '#c2410c';
      const bulle = `<b>${esc(s.nom)}</b><br>${nf(s.km2, 1)} km² · ${s.documente ? `classé en ${esc(s.date)}` : 'sans date'}`;
      if (s.contour.length > 2) {
        L.polygon(latlon(s.contour), { color: c, fillColor: c, fillOpacity: .9, weight: 1 }).bindTooltip(bulle).addTo(calques);
      }
      L.circleMarker([s.lat, s.lon], { radius: 3 * ech, color: '#fff', weight: 1, fillColor: c, fillOpacity: 1 })
        .bindTooltip(bulle).addTo(calques);
    }
    if (choisie) {
      L.polyline(choisie.anneaux.map(latlon), { color: '#ffce00', weight: 4, interactive: false }).addTo(calques);
    }
    if (!etat.prefecture && !etat.choisi) {
      for (const r of donnees.carte.regions) {
        if (etat.region && r.nom !== etat.region) continue;
        const total = somme(donnees.carte.prefectures.filter(p => p.region === r.nom), etat.mesure);
        L.marker(bordEst(r), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'up-region', iconSize: null,
          html: `<b>${esc(r.nom)}</b>${nf(total)} ${etat.mesure === 'km2' ? 'km²' : total > 1 ? 'sites' : 'site'}` }) }).addTo(calques);
      }
    }
    $('legende').innerHTML = `<div class="lg-title">${m.titre}</div><div class="ramp">`
      + m.classes.map(([, c], i) => `<span><i style="background:${c}"></i>${m.bornes[i]}</span>`).join('')
      + '</div>' + COUCHES.filter(c => !c.trait && etat.couches.has(c.cle)).map(c =>
        `<div class="lg-point"><i style="background:${c.couleur}"></i>${c.cle === 'sites' ? 'Site protégé' : 'Sans date de classement'}</div>`).join('');
  }

  function fiche() {
    $('fiche').hidden = !territoire();
    if (!territoire()) return;
    const liste = etat.choisi ? donnees.carte.prefectures.filter(p => p.nom === etat.choisi) : prefectures();
    const sites = sitesDe(liste).sort((a, b) => b.km2 - a.km2);
    const nom = etat.choisi || etat.prefecture || etat.region;
    const lignes = [
      ['Surface protégée', `${nf(somme(liste, 'km2'), 1)} km²`],
      ['Sites', somme(liste, 'sites')],
    ];
    const titre = etat.choisi
      ? `<b>${esc(nom)}</b><button type="button" aria-label="Fermer la fiche">×</button>`
      : `<b>${esc(nom)}</b>`;
    $('fiche').innerHTML = `<div class="t">${titre}</div><dl>`
      + lignes.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('') + '</dl>'
      + (sites.length && !etat.prefecture ? `<details class="up-lieux"><summary>Liste des sites</summary><ul>`
        + sites.slice(0, 10).map(s => `<li>${esc(s.nom)} <span>· ${nf(s.km2, 1)} km²</span></li>`).join('')
        + '</ul></details>' : '');
    $('fiche').querySelector('button')?.addEventListener('click', () => {
      etat.choisi = ''; tableau(); dessinerCarte(); fiche(); cadrer(prefectures());
    });
  }

  function panneauCouches() {
    const dire = () => `Couches (${etat.couches.size} sur ${COUCHES.length})`;
    $('couches').innerHTML = `<summary>${dire()}</summary>` + COUCHES.map(c =>
      `<label><input type="checkbox" value="${c.cle}" ${etat.couches.has(c.cle) ? 'checked' : ''}>`
      + `<i class="${c.trait ? 'trait' : ''}" style="background:${c.couleur}"></i>${c.nom}</label>`).join('');
    $('couches').querySelectorAll('input').forEach(i => i.addEventListener('change', () => {
      etat.couches[i.checked ? 'add' : 'delete'](i.value);
      $('couches').querySelector('summary').textContent = dire();
      dessinerCarte();
    }));
  }

  /* ---------- méthode ---------- */
  function methode() {
    const panneau = (titre, corps, pied = '') => `<div class="panel"><div class="panel-head"><div><div class="panel-title">${titre}</div></div></div>`
      + `<div class="panel-body">${corps}</div>${pied ? `<div class="src">${pied}</div>` : ''}</div>`;
    const lien = (url, texte, plus = 'target="_blank" rel="noopener"') => `<li><a href="${url}" ${plus}>${texte}</a></li>`;
    const sources = '<ul class="liste">'
      + lien('https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-multi-sectorielles-economie-social-environnement-sante-education-developpement-et-energie-au-togo/', 'opendata.gouv.tg : indicateurs multisectoriels (Banque mondiale)')
      + lien('https://opendata.gouv.tg/fr/datasets/donnees-ouvertes-sur-les-zones-protegees-forets-classees-au-togo/', 'opendata.gouv.tg : zones protégées et forêts classées')
      + lien('https://donnees.banquemondiale.org/pays/togo', 'API Banque mondiale : valeurs récentes')
      + lien('https://www.geoboundaries.org/', 'geoBoundaries (CC BY 4.0) : limites administratives')
      + '</ul>';
    const fichiers = '<ul class="liste">'
      + [['kpi', 'Tous les indicateurs'], ['electricite', 'Accès à l\'électricité'], ['biomasse', 'Cuisson et forêt'],
         ['zones_protegees', 'Aires protégées'], ['banque_mondiale', 'Valeurs récentes']]
        .map(([cle, nom]) => lien(`api/export/${cle}.csv`, `${nom} (CSV)`, 'download')).join('') + '</ul>';
    const documents = '<ul class="liste">'
      + [['methodologie.pdf', 'Méthodologie des indicateurs (PDF)'], ['methodologie.docx', 'Méthodologie des indicateurs (Word)'],
         ['notebook.ipynb', 'Notebook d\'analyse des données']]
        .map(([nom, texte]) => lien(`ecran/livrables/${nom}`, texte, 'download')).join('') + '</ul>';
    const fiches = '<div class="tblwrap"><table class="tbl tbl-compact"><thead><tr><th>Chiffre affiché</th><th>Calcul</th>'
      + '<th>Fichiers croisés</th><th>Colonnes et codes</th><th>Limite</th></tr></thead><tbody>'
      + donnees.methode.map(m => `<tr><td><b>${m.nom}</b></td><td>${m.formule}</td><td>${m.fichiers}</td>`
        + `<td>${m.colonnes}</td><td>${m.limite}</td></tr>`).join('') + '</tbody></table></div>';
    const k = donnees.kpi;
    const recentes = '<ul class="liste">'
      + `<li>Accès à l'électricité : ${nf(k.E1.mise_a_jour.valeur, 1)} % en ${k.E1.mise_a_jour.annee}</li>`
      + `<li>Sans cuisson propre : ${nf(k.C1.mise_a_jour.valeur, 1)} % en ${k.C1.mise_a_jour.annee}</li>`
      + `<li>Forêt : ${nf(k.F1.mise_a_jour.valeur)} km² en ${k.F1.mise_a_jour.annee}, série calculée autrement</li>`
      + `<li>Aires protégées : le fichier du défi couvre ${nf(k.Z2.detail.part_terres_pct, 1)} % des terres, `
      + `la Banque mondiale compte ${nf(k.Z2.detail.banque_mondiale_pct)} % (${k.Z2.detail.annee_banque_mondiale})</li></ul>`;
    $('v-methode').innerHTML = `<div class="grid"><div class="c6">${panneau('Valeurs récentes', recentes)}</div>`
      + `<div class="c6">${panneau('Documents', documents)}</div><div class="c6">${panneau('Sources', sources)}</div>`
      + `<div class="c6">${panneau('Télécharger les données', fichiers)}</div>`
      + `<div class="c12">${panneau('Comment chaque chiffre est calculé', fiches,
        'Détail des 40 indicateurs : <a href="ecran/dictionnaire.pdf" target="_blank" rel="noopener">dictionnaire des KPI (PDF)</a>.')}</div></div>`;
  }

  /* ---------- assemblage ---------- */
  function filtres() {
    const tous = donnees.carte.prefectures;
    const options = (vide, noms, choisi) => `<option value="">${vide}</option>`
      + noms.map(n => `<option ${n === choisi ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const tries = liste => [...new Set(liste)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
    $('f-region').innerHTML = options('Toutes les régions', tries(tous.map(p => p.region)), etat.region);
    $('f-prefecture').innerHTML = options('Toutes les préfectures',
      tries(tous.filter(p => !etat.region || p.region === etat.region).map(p => p.nom)), etat.prefecture);
  }

  function afficher() {
    const tableauActif = etat.page === 'tableau';
    $('up').classList.toggle('up-fixe', tableauActif);
    $('v-tableau').hidden = !tableauActif;
    $('v-methode').hidden = tableauActif;
    $('filtres').hidden = !tableauActif;
    document.querySelectorAll('[data-page]').forEach(b =>
      b.toggleAttribute('aria-current', b.dataset.page === etat.page));
    if (!tableauActif) return methode();
    filtres(); chiffres(); tableau(); electricite(); foret(); cuisson();
    if (!carte) creerCarte();
    carte.invalidateSize({ animate: false });
    dessinerCarte(); fiche(); cadrer(prefectures());
  }

  function agrandir(oui) {
    $('p-carte').classList.toggle('agrandi', oui);
    $('voile').hidden = !oui;
    document.body.classList.toggle('fige', oui);
  }

  function brancher() {
    document.querySelectorAll('[data-page]').forEach(b =>
      b.addEventListener('click', () => aller({ page: b.dataset.page })));
    $('f-region').addEventListener('change', e => aller({ region: e.target.value, prefecture: '' }));
    $('f-prefecture').addEventListener('change', e => aller({ prefecture: e.target.value }));
    $('f-mesure').addEventListener('change', e => { etat.mesure = e.target.value; dessinerCarte(); });
    $('agrandir').addEventListener('click', () => agrandir(!$('p-carte').classList.contains('agrandi')));
    $('voile').addEventListener('click', () => agrandir(false));
    addEventListener('keydown', e => { if (e.key === 'Escape') agrandir(false); });
    addEventListener('hashchange', () => { lireAdresse(); afficher(); });
    let attente;
    addEventListener('resize', () => {
      clearTimeout(attente);
      attente = setTimeout(() => { 
        echelle();
        if (etat.page !== 'tableau') return;
        afficher();
        ['g-elec', 'g-foret', 'g-cuisson'].forEach(id => Plotly.Plots.resize($(id)));
      }, 150);
    });
    panneauCouches();
  }

  // les polices chargent avant le tracé, sinon les figures sont mesurées avec la police de repli
  Promise.all([
    fetch('api/ecran').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
    document.fonts.ready,
  ]).then(([recu]) => {
    donnees = recu;
    const noms = new Set(donnees.carte.prefectures.map(p => p.nom));
    correspondance = new Map(donnees.carte.sites.filter(s => !noms.has(s.prefecture)).map(s => {
      const proche = [...noms].find(n => s.prefecture.startsWith(n));
      return [s.prefecture, proche || s.prefecture];
    }));
    echelle(); lireAdresse(); brancher(); afficher();
  }).catch(erreur => {
    const avis = document.createElement('div');
    avis.className = 'erreur';
    avis.setAttribute('role', 'alert');
    avis.textContent = `Impossible de charger l'écran (${erreur.message}). Rechargez la page.`;
    document.body.appendChild(avis);
  });
})();
