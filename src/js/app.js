/* app.js — state, data loading, metrics, search, tooltip, exports, wiring. */
(function () {
  const Atlas = window.Atlas;
  const I = Atlas.i18n;
  const G = Atlas.geo;
  const UI = Atlas.ui;
  const t = (k) => I.t(k);
  const valueAt = UI.valueAt;
  const latest = UI.latest;

  const DATA_FILES = [
    'countries.json', 'countries.geojson', 'cities.json',
    'rivers.json', 'ports.json', 'airports.json', 'sources.json',
  ];

  const DEFAULT_LANG = 'ar';

  const state = {
    metric: 'pop',
    popYear: null,
    lang: DEFAULT_LANG,
    defaultLang: DEFAULT_LANG,
    layers: {
      grid: true, borders: true, labels: true, capitals: true, cities: true,
      ports: false, airports: false, rivers: true, lakes: true,
    },
    selection: null,
    tableSort: { key: 'pop', dir: 'desc' },
  };

  let data = null;
  let map = null;
  let metrics = [];
  let searchIndex = [];

  /* --------------------------------------------------------------- loading */

  async function loadData() {
    if (window.__ATLAS_DATA__) return window.__ATLAS_DATA__;
    const out = {};
    const results = await Promise.all(DATA_FILES.map(async (f) => {
      const res = await fetch('../data/' + f);
      if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
      return [f, await res.json()];
    }));
    for (const [f, json] of results) out[f] = json;
    return out;
  }

  function unpack(raw) {
    const countries = raw['countries.json'];
    return {
      countries,
      geojson: raw['countries.geojson'],
      cities: raw['cities.json'],
      rivers: raw['rivers.json'],
      ports: raw['ports.json'],
      airports: raw['airports.json'],
      sources: raw['sources.json'],
      totals: countries.totals,
      popHistory: countries.popHistory,
      popYears: countries.popYears,
      retrieved: countries.retrieved,
      built: countries.built_at,
    };
  }

  /* --------------------------------------------------------------- metrics */

  function vintageLabel(key) {
    const years = data.countries.items
      .map((c) => (c.latest[key] ? c.latest[key][0] : null))
      .filter(Boolean);
    if (!years.length) return '—';
    const min = Math.min(...years);
    const max = Math.max(...years);
    return min === max ? I.num(min) : `${I.num(min)}–${I.num(max)}`;
  }

  function buildMetricDefs() {
    const def = (id, get, scale, format) => {
      const m = { id, get, scale, format };
      Object.defineProperty(m, 'vintageLabel', { get: () => (id === 'pop' ? I.num(state.popYear) : vintageLabel(id)) });
      m.colorOf = (c) => (m._scale ? m._scale.fn(get(c)) : '#2a2f36');
      return m;
    };
    const pct = (v) => (Number.isFinite(v) ? I.num(v, 1) + ' ' + t('unit.pct') : '—');
    return [
      def('pop', (c) => valueAt(c, 'pop', state.popYear), 'sqrt', (v) => I.compact(v) + ' ' + t('unit.person')),
      def('dens', (c) => latest(c, 'dens'), 'log', (v) => I.num(v, 0) + ' ' + t('unit.perKm2')),
      def('gdp', (c) => latest(c, 'gdp'), 'log', (v) => '$' + I.billions(v)),
      def('gdppc', (c) => latest(c, 'gdppc'), 'log', (v) => '$' + I.num(v, 0)),
      def('life', (c) => latest(c, 'life'), 'linear', (v) => (Number.isFinite(v) ? I.num(v, 1) + ' ' + t('unit.years') : '—')),
      def('urban', (c) => latest(c, 'urban'), 'linear', pct),
      def('growth', (c) => latest(c, 'growth'), 'linear', (v) => (Number.isFinite(v) ? I.num(v, 2) + ' ' + t('unit.pct') : '—')),
      def('elec', (c) => latest(c, 'elec'), 'linear', pct),
      def('net', (c) => latest(c, 'net'), 'linear', pct),
      def('u5', (c) => latest(c, 'u5'), 'log', (v) => (Number.isFinite(v) ? I.num(v, 1) + ' ' + t('unit.per1000') : '—')),
      def('forest', (c) => latest(c, 'forest'), 'linear', pct),
    ];
  }

  const currentMetric = () => metrics.find((m) => m.id === state.metric) || metrics[0];

  function refreshScales() {
    for (const m of metrics) m._scale = G.colorScale(data.countries.items.map(m.get), m.scale);
  }

  /* ---------------------------------------------------------------- render */

  function renderAll() {
    UI.applyI18n();
    UI.buildMetrics(document.getElementById('metric'), metrics, state.metric, onMetricChange);
    UI.buildTimeline(document.getElementById('timeline'), data.popYears, state.popYear, (y) => {
      state.popYear = y;
      if (state.metric !== 'pop') {
        state.metric = 'pop';
        document.getElementById('metric').value = 'pop';
      }
      onMetricChange('pop');
    });
    document.getElementById('metric-note').textContent = t('timeline.title');
    UI.buildLayers(document.getElementById('layers'), state.layers, layerCounts(), onLayerChange);
    renderMetricSide();
    renderDetail();
    renderContinent();
    map.setLayers(state.layers);
    map.setMetric(currentMetric());
    map.paint();
    refreshLabels();
    renderStatus();
  }

  function renderMetricSide() {
    const m = currentMetric();
    const scale = m._scale || G.colorScale(data.countries.items.map(m.get), m.scale);
    m._scale = scale;
    UI.renderLegend(document.getElementById('legend'), scale, m);
    UI.renderRank(document.getElementById('rank'), data.countries.items, m,
      state.selection && state.selection.type === 'country' ? state.selection.iso3 : null,
      (iso) => select({ type: 'country', iso3: iso }, true));
  }

  function renderDetail() {
    UI.renderDetail(document.getElementById('detail'), state.selection, {
      data, sources: data.sources, popYear: state.popYear,
      valueAt, seriesPoints,
      onFocus: (c) => map.focus(c.centroid[0], c.centroid[1], 4),
      onPickCountry: (iso) => select({ type: 'country', iso3: iso }, true),
    });
  }

  function renderContinent() {
    UI.renderContinent(
      document.getElementById('continent'),
      document.getElementById('continent-chart'),
      data, data.totals,
    );
  }

  function seriesPoints(c, key) {
    const s = c.series[key];
    if (!s) return [];
    return s.v.map((v, i) => [s.y0 + i, v]).filter((p) => Number.isFinite(p[1]));
  }

  function refreshLabels() {
    for (const c of data.countries.items) {
      if (c._label) c._label.textContent = I.pick(c, 'names');
    }
  }

  function layerCounts() {
    const caps = data.cities.items.filter((c) => c.capital).length;
    return {
      capitals: caps,
      cities: data.cities.items.length - caps,
      ports: data.ports.items.length,
      airports: data.airports.items.length,
      rivers: data.rivers.lines.length,
      lakes: data.rivers.lakes.length,
    };
  }

  function renderStatus() {
    if (!map || !data) return;
    const counts = layerCounts();
    let visible = 0, total = 0;
    for (const k of ['capitals', 'cities', 'ports', 'airports']) {
      total += counts[k];
      if (state.layers[k]) visible += counts[k];
    }
    document.getElementById('status-visible').textContent =
      `${t('status.visible')}: ${I.num(visible + data.countries.items.length)} ${t('status.of')} ${I.num(total + data.countries.items.length)}`;
    document.getElementById('status-zoom').textContent = `${t('status.zoom')} ${I.num(map.zoomLevel(), 1)}×`;
    document.getElementById('status-built').textContent = `${t('status.data')} ${data.retrieved} · ${t('status.built')} ${data.built}`;
  }

  /* --------------------------------------------------------------- actions */

  function onMetricChange(id) {
    state.metric = id;
    const m = currentMetric();
    m._scale = G.colorScale(data.countries.items.map(m.get), m.scale);
    map.setMetric(m);
    renderMetricSide();
    renderStatus();
  }

  function onLayerChange(key, on) {
    state.layers[key] = on;
    map.setLayers(state.layers);
    renderStatus();
  }

  function select(sel, focus) {
    state.selection = sel;
    if (sel && sel.type === 'country') {
      map.select(sel);
      if (focus) {
        const c = data.countries.items.find((x) => x.iso3 === sel.iso3);
        if (c) map.focus(c.centroid[0], c.centroid[1], 4);
      }
    } else if (sel) {
      map.select(sel);
      map.focus(sel.item.lon, sel.item.lat, 5);
    } else {
      map.select(null);
    }
    renderDetail();
    renderMetricSide();
  }

  /* --------------------------------------------------------------- tooltip */

  function showTooltip(hit, ev) {
    const tip = document.getElementById('tooltip');
    if (!hit || !ev) { tip.hidden = true; return; }
    const m = currentMetric();
    let html = '';
    if (hit.kind === 'country') {
      const c = hit.country;
      const v = m.get(c);
      html = `<b>${UI.escapeHtml(I.pick(c, 'names'))}</b><br>
        <span class="tt-sub">${t('metric.' + m.id)} · ${m.vintageLabel}</span><br>${Number.isFinite(v) ? m.format(v) : '—'}`;
    } else {
      const it = hit.item;
      const c = data.countries.items.find((x) => x.iso3 === it.iso3);
      let detail = '';
      if (hit.kind === 'capitals' || hit.kind === 'cities') detail = `${I.num(it.pop)} · POP_MAX`;
      else if (hit.kind === 'airports') detail = it.iata || it.type || '';
      else if (hit.kind === 'ports') detail = t('search.port');
      html = `<b>${UI.escapeHtml(I.pick(it, 'name'))}</b><br><span class="tt-sub">${UI.escapeHtml(detail)}</span><br>${UI.escapeHtml(c ? I.pick(c, 'names') : '')}`;
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const wrap = document.getElementById('mapwrap').getBoundingClientRect();
    const x = ev.clientX - wrap.left, y = ev.clientY - wrap.top;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let left = x + 14, top = y + 14;
    if (left + w > wrap.width - 8) left = x - w - 14;
    if (top + h > wrap.height - 8) top = y - h - 14;
    tip.style.left = Math.max(6, left) + 'px';
    tip.style.top = Math.max(6, top) + 'px';
  }

  /* ---------------------------------------------------------------- search */

  function buildSearchIndex() {
    const idx = [];
    for (const c of data.countries.items) {
      const alt = Object.values(c.names).join(' ') + ' ' + c.iso3;
      idx.push({
        kind: 'country', label: I.pick(c, 'names'), alt,
        sub: t('sub.' + c.sub), sel: { type: 'country', iso3: c.iso3 }, focus: 3,
        lon: c.centroid[0], lat: c.centroid[1],
      });
    }
    const point = (kind, items) => {
      for (const it of items) {
        const c = data.countries.items.find((x) => x.iso3 === it.iso3);
        idx.push({
          kind, label: I.pick(it, 'name'), alt: Object.values(it.name || {}).join(' ') + ' ' + (it.iata || ''),
          sub: c ? I.pick(c, 'names') : '', sel: { type: kind, item: it }, focus: 5,
        });
      }
    };
    point('capitals', data.cities.items.filter((c) => c.capital));
    point('cities', data.cities.items.filter((c) => !c.capital));
    point('ports', data.ports.items);
    point('airports', data.airports.items);
    for (const e of idx) e._n = G.norm(e.label + ' ' + e.alt);
    searchIndex = idx;
  }

  function runSearch(q) {
    const box = document.getElementById('searchresults');
    const query = G.norm(q);
    if (query.length < 2) { box.hidden = true; return; }
    const hits = searchIndex
      .filter((e) => e._n.includes(query))
      .sort((a, b) => (a.kind === 'country' ? -1 : 0) - (b.kind === 'country' ? -1 : 0) || a.label.length - b.label.length)
      .slice(0, 14);
    if (!hits.length) {
      box.innerHTML = `<div class="sr-empty">${t('search.noResults')}</div>`;
      box.hidden = false;
      return;
    }
    const kindName = { country: t('search.country'), capitals: t('search.city'), cities: t('search.city'), ports: t('search.port'), airports: t('search.airport') };
    box.innerHTML = hits.map((h, i) =>
      `<button type="button" class="sr-item" data-i="${i}">
        <span class="sr-kind">${UI.escapeHtml(kindName[h.kind] || h.kind)}</span>
        <span>${UI.escapeHtml(h.label)}</span>
        <span class="sr-sub">${UI.escapeHtml(h.sub || '')}</span>
      </button>`).join('');
    box.hidden = false;
    box.querySelectorAll('.sr-item').forEach((btn) => {
      btn.onclick = () => {
        const h = hits[Number(btn.dataset.i)];
        box.hidden = true;
        document.getElementById('search').value = '';
        select(h.sel, true);
      };
    });
  }

  /* --------------------------------------------------------------- exports */

  function allPointsRows() {
    const cname = (iso) => {
      const c = data.countries.items.find((x) => x.iso3 === iso);
      return c ? I.pick(c, 'names') : '';
    };
    const rows = [];
    for (const c of data.cities.items) rows.push(['city', I.pick(c, 'name'), cname(c.iso3), c.lon, c.lat, c.pop, c.capital ? 'capital' : '']);
    for (const p of data.ports.items) rows.push(['port', p.name, cname(p.iso3), p.lon, p.lat, '', '']);
    for (const a of data.airports.items) rows.push(['airport', I.pick(a, 'name'), cname(a.iso3), a.lon, a.lat, a.iata, a.type]);
    return rows;
  }

  function buildExportMenu(anchor) {
    const existing = document.getElementById('exportmenu');
    if (existing) { existing.remove(); return; }
    const menu = document.createElement('div');
    menu.id = 'exportmenu';
    menu.className = 'menu';
    const items = [
      [t('export.csv'), () => { UI.exportCountries(data); UI.toast(t('export.done')); }],
      [t('export.points'), () => {
        UI.download(`africa-atlas-points-${new Date().toISOString().slice(0, 10)}.csv`,
          UI.toCSV(['type', 'name', 'country', 'lon', 'lat', 'value', 'extra'], allPointsRows()),
          'text/csv;charset=utf-8');
        UI.toast(t('export.done'));
      }],
      [t('export.json'), () => {
        UI.download(`africa-atlas-data-${new Date().toISOString().slice(0, 10)}.json`,
          JSON.stringify({
            countries: data.countries, cities: data.cities, rivers: data.rivers,
            ports: data.ports, airports: data.airports, sources: data.sources,
          }, null, 2), 'application/json');
        UI.toast(t('export.done'));
      }],
    ];
    for (const [label, fn] of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-item';
      b.textContent = label;
      b.onclick = () => { menu.remove(); fn(); };
      menu.appendChild(b);
    }
    anchor.parentElement.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    const pr = anchor.parentElement.getBoundingClientRect();
    menu.style.top = (r.bottom - pr.top + 6) + 'px';
    menu.style.left = (r.left - pr.left) + 'px';
    setTimeout(() => {
      const close = (e) => {
        if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('pointerdown', close); }
      };
      document.addEventListener('pointerdown', close);
    }, 0);
  }

  /* ------------------------------------------------------------- scale bar */

  function updateScaleBar() {
    if (!map || !map.view) return;
    const el = document.getElementById('scalebar');
    const lat = 5;
    const kmPerPx = (map.view.w / map.W) * 111.32 * Math.cos((lat * Math.PI) / 180);
    const target = kmPerPx * 110;
    const nice = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].reduce(
      (best, v) => (Math.abs(v - target) < Math.abs(best - target) ? v : best), 10);
    const px = nice / kmPerPx;
    el.innerHTML = `<i style="width:${px.toFixed(0)}px"></i><span>${I.num(nice)} km</span>`;
  }

  /* -------------------------------------------------------- language picker */

  function fillLangSelect() {
    const sel = document.getElementById('lang');
    sel.innerHTML = I.LANGS.map((l) => `<option value="${l.code}">${l.native}</option>`).join('');
    sel.value = state.lang;
    sel.onchange = () => setLang(sel.value, true);
  }

  function setLang(code, remember) {
    state.lang = I.set(code);
    if (remember) { try { localStorage.setItem('africa-atlas.lang', state.lang); } catch (e) { /* ignore */ } }
    fillLangSelect();
    refreshScales();
    buildSearchIndex();
    renderAll();
    document.getElementById('lang').value = state.lang;
  }

  /* ------------------------------------------------------------------- boot */

  async function boot() {
    try {
      const raw = await loadData();
      data = unpack(raw);
    } catch (err) {
      document.getElementById('mapwrap').innerHTML =
        `<div style="padding:24px;color:#dc8f7c">${UI.escapeHtml(err.message)}</div>`;
      return;
    }

    await I.load();

    let savedLang = null, savedDefault = null;
    try {
      savedLang = localStorage.getItem('africa-atlas.lang');
      savedDefault = localStorage.getItem('africa-atlas.defaultLang');
    } catch (e) { /* ignore */ }
    state.defaultLang = savedDefault || DEFAULT_LANG;
    const qLang = new URLSearchParams(location.search).get('lang');
    state.lang = I.set(qLang || savedLang || state.defaultLang);

    state.popYear = data.popYears[data.popYears.length - 1];
    metrics = buildMetricDefs();
    refreshScales();

    if (window.innerWidth <= 860) document.body.classList.add('panel-hidden');

    map = new Atlas.Map(document.getElementById('map'), {
      onSelect: (sel) => select(sel),
      onHover: showTooltip,
      onView: () => { renderStatus(); updateScaleBar(); },
    });
    map.setData({
      geojson: data.geojson, countries: data.countries, cities: data.cities,
      rivers: data.rivers, ports: data.ports, airports: data.airports,
    });
    map.setLayers(state.layers);
    map.setMetric(currentMetric());

    fillLangSelect();
    buildSearchIndex();
    renderAll();

    // open on the biggest country so the detail panel is never empty
    select({ type: 'country', iso3: 'NGA' });

    document.getElementById('btn-export').onclick = (e) => buildExportMenu(e.currentTarget);
    document.getElementById('btn-sources').onclick = () => {
      UI.renderSources(document.getElementById('sources-body'), data.sources, { retrieved: data.retrieved, built: data.built });
      document.getElementById('dlg-sources').showModal();
    };
    document.getElementById('btn-about').onclick = () => {
      UI.renderAbout(document.getElementById('about-body'),
        { retrieved: data.retrieved, built: data.built, version: '1.0.0' },
        state.lang, state.defaultLang,
        (code) => {
          state.defaultLang = code;
          try { localStorage.setItem('africa-atlas.defaultLang', code); } catch (e) { /* ignore */ }
          UI.toast(t('about.defaultLang') + ': ' + code);
        });
      document.getElementById('dlg-about').showModal();
    };
    document.getElementById('btn-export-table').onclick = () => { UI.exportCountries(data); UI.toast(t('export.done')); };

    const sortHandler = (key) => {
      state.tableSort = { key, dir: state.tableSort.key === key && state.tableSort.dir === 'desc' ? 'asc' : 'desc' };
      UI.renderTable(document.getElementById('table-body'), data, state.tableSort, sortHandler);
    };
    document.getElementById('btn-table').onclick = () => {
      UI.renderTable(document.getElementById('table-body'), data, state.tableSort, sortHandler);
      document.getElementById('dlg-table').showModal();
    };

    document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
    document.querySelectorAll('dialog').forEach((d) => {
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    });

    document.getElementById('btn-zoom-in').onclick = () => map.zoomBy(1.6);
    document.getElementById('btn-zoom-out').onclick = () => map.zoomBy(1 / 1.6);
    document.getElementById('btn-reset').onclick = () => map.reset();
    document.getElementById('btn-panel').onclick = () => document.body.classList.toggle('panel-hidden');

    const input = document.getElementById('search');
    let searchTimer = null;
    input.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runSearch(input.value), 120);
    });
    input.addEventListener('focus', () => { if (input.value.trim().length >= 2) runSearch(input.value); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.getElementById('searchresults').hidden = true;
      if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
    });
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.searchwrap')) document.getElementById('searchresults').hidden = true;
    });

    // ?q=… runs a search on load, so a result list can be linked to or checked
    const q = new URLSearchParams(location.search).get('q');
    if (q) { document.getElementById('search').value = q; runSearch(q); }
    if (location.hash === '#sources') document.getElementById('btn-sources').click();
    if (location.hash === '#table') document.getElementById('btn-table').click();
    if (location.hash === '#about') document.getElementById('btn-about').click();
    if (location.hash === '#detail') {
      const card = document.getElementById('detail-card');
      if (card) setTimeout(() => card.scrollIntoView({ block: 'start' }), 60);
    }
  }

  // Android shell hook: the hardware back button asks this first. It closes an
  // open dialog, then clears the selection, and only an empty screen returns ''
  // so the shell can leave the app.
  window.AtlasBridge = {
    back: function () {
      const open = document.querySelector('dialog[open]');
      if (open) { open.close(); return 'dialog'; }
      const box = document.getElementById('searchresults');
      if (box && !box.hidden) { box.hidden = true; return 'search'; }
      if (state.selection) { select(null); return 'selection'; }
      return '';
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
