/* ui.js — sidebar widgets, detail panel, dialogs, table, sources and exports. */
(function () {
  const Atlas = (window.Atlas = window.Atlas || {});
  const I = Atlas.i18n;
  const C = Atlas.charts;
  const esc = C.escapeHtml;
  const t = (k) => I.t(k);

  /* ------------------------------------------------------------ static text */

  function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = t(n.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-title]').forEach((n) => { n.title = t(n.dataset.i18nTitle); });
  }

  /* ----------------------------------------------------------------- widgets */

  function buildMetrics(select, metrics, current, onChange) {
    select.innerHTML = '';
    for (const m of metrics) {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = t('metric.' + m.id);
      if (m.id === current) o.selected = true;
      select.appendChild(o);
    }
    select.onchange = () => onChange(select.value);
  }

  function buildTimeline(container, years, current, onPick) {
    container.innerHTML = '';
    for (const y of years) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tchip' + (y === current ? ' is-on' : '');
      b.textContent = I.num(y);
      b.onclick = () => onPick(y);
      container.appendChild(b);
    }
  }

  function buildLayers(container, layers, counts, onChange) {
    container.innerHTML = '';
    for (const key of Object.keys(layers)) {
      const label = document.createElement('label');
      label.className = 'layer-toggle';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = layers[key];
      input.onchange = () => onChange(key, input.checked);
      const span = document.createElement('span');
      span.textContent = t('layers.' + key);
      label.append(input, span);
      if (counts && counts[key] != null) {
        const c = document.createElement('span');
        c.className = 'layer-count';
        c.textContent = I.num(counts[key]);
        label.append(c);
      }
      container.appendChild(label);
    }
  }

  function renderLegend(container, scale, metric) {
    container.innerHTML = `
      <div class="legend-bar"></div>
      <div class="legend-scale">
        <span>${metric.format(scale.min)}</span>
        <span>${metric.format(scale.max)}</span>
      </div>
      <div class="legend-extra"><span class="legend-chip">${esc(t('metric.vintage'))}: ${esc(metric.vintageLabel || '—')}</span></div>`;
  }

  function renderRank(container, items, metric, selectedIso, onPick) {
    const rows = items
      .map((c) => ({
        key: c.iso3,
        label: I.pick(c, 'names'),
        value: metric.get(c),
        color: metric.colorOf ? metric.colorOf(c) : undefined,
      }))
      .sort((a, b) => {
        const av = Number.isFinite(a.value) ? a.value : -Infinity;
        const bv = Number.isFinite(b.value) ? b.value : -Infinity;
        return bv - av;
      });
    C.bars(container, rows, { selected: selectedIso, format: (v) => metric.format(v), onPick });
  }

  /* ------------------------------------------------------------------ detail */

  const tile = (label, value, unit) => `<div class="tile"><span class="tile-label">${esc(label)}</span>
      <span class="tile-value">${value}</span> <span class="tile-unit">${esc(unit || '')}</span></div>`;

  const kv = (label, value) => `<dt>${esc(label)}</dt><dd>${value}</dd>`;

  function chips(ids, sources) {
    const items = sources.items.filter((s) => ids.includes(s.id));
    if (!items.length) return '';
    return `<div class="srcchips">${items.map((s) =>
      `<a class="srchip" data-status="${s.status}" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(I.pick(s, 'name').split('—')[0].trim())}</a>`).join('')}</div>`;
  }

  /** "value (year)" — every figure in the panel carries the year it belongs to. */
  function withYear(v, year, digits, unitKey) {
    if (!Number.isFinite(v)) return '—';
    const unit = unitKey ? ' ' + t('unit.' + unitKey) : '';
    return `${I.num(v, digits)}${unit}${year ? ` <span class="yr">${I.num(year)}</span>` : ''}`;
  }

  function renderDetail(container, sel, ctx) {
    const { data, sources, onFocus, onPickCountry } = ctx;
    if (!sel) {
      container.innerHTML = `<p class="detail-empty">${t('detail.empty')}</p>`;
      return;
    }

    if (sel.type === 'country') {
      const c = data.countries.items.find((x) => x.iso3 === sel.iso3);
      if (!c) return;
      const L = (k) => (c.latest[k] ? c.latest[k] : [null, null]);
      const popYear = ctx.popYear;
      const popV = ctx.valueAt(c, 'pop', popYear);
      const popSeries = ctx.seriesPoints(c, 'pop');
      const gdpSeries = ctx.seriesPoints(c, 'gdppc');
      const noData = !c.series.pop;
      container.innerHTML = `
        <div class="detail-head">
          <h3>${esc(I.pick(c, 'names'))}</h3>
          <span class="detail-code">${esc(c.iso3)}</span>
        </div>
        ${noData ? `<div class="area-warn">${esc(t('gap.noWb'))}</div>` : `
        <div class="tiles">
          ${tile(`${t('detail.pop')} ${popYear}`, I.compact(popV), t('unit.person'))}
          ${tile(t('detail.dens'), I.num(L('dens')[1], 0), t('unit.perKm2'))}
          ${tile(t('detail.gdp'), I.compact(L('gdp')[1]), t('unit.usd'))}
          ${tile(t('detail.gdppc'), I.num(L('gdppc')[1], 0), t('unit.usd'))}
        </div>
        <dl class="kv">
          ${kv(t('detail.life'), withYear(L('life')[1], L('life')[0], 1, 'years'))}
          ${kv(t('detail.urban'), withYear(L('urban')[1], L('urban')[0], 1, 'pct'))}
          ${kv(t('detail.elec'), withYear(L('elec')[1], L('elec')[0], 1, 'pct'))}
          ${kv(t('detail.net'), withYear(L('net')[1], L('net')[0], 1, 'pct'))}
          ${kv(t('detail.u5'), withYear(L('u5')[1], L('u5')[0], 1, 'per1000'))}
          ${kv(t('detail.forest'), withYear(L('forest')[1], L('forest')[0], 1, 'pct'))}
          ${kv(t('detail.capital'), esc(I.pick(c, 'capital') || '—'))}
          ${kv(t('detail.subregion'), esc(t('sub.' + c.sub)))}
          ${kv(t('detail.area'), `${I.num(c.area_geom)} ${t('unit.km2')}`)}
          ${kv(t('detail.areaWb'), `${I.num(L('area')[1])} ${t('unit.km2')}${L('area')[0] ? ` <span class="yr">${I.num(L('area')[0])}</span>` : ''}`)}
        </dl>
        <h3 class="subhead">${t('detail.history')}</h3>
        <div class="detail-chart" id="chart-pop"></div>
        <h3 class="subhead">${t('detail.gdpHistory')}</h3>
        <div class="detail-chart" id="chart-gdp"></div>
        <div class="srcchips"><a class="srchip" href="#" id="detail-focus">${t('detail.zoom')}</a></div>
        <p class="note">${t('detail.sources')}</p>
        ${chips(['ne-countries', 'wb-pop', 'wikidata-labels'], sources)}`}`;

      const popEl = container.querySelector('#chart-pop');
      if (popEl) {
        C.line(popEl, [{ name: 'pop', color: '#e0b44a', points: popSeries }], {
          height: 110, area: true, xFormat: (v) => String(Math.round(v)), yFormat: (v) => I.compact(v),
        });
      }
      const gdpEl = container.querySelector('#chart-gdp');
      if (gdpEl) {
        C.line(gdpEl, [{ name: 'gdppc', color: '#4aa3cf', points: gdpSeries }], {
          height: 96, xFormat: (v) => String(Math.round(v)), yFormat: (v) => I.compact(v),
        });
      }
      const f = container.querySelector('#detail-focus');
      if (f) f.onclick = (e) => { e.preventDefault(); onFocus(c); };
      return;
    }

    // a point layer: capital, city, port or airport
    const it = sel.item;
    const c = data.countries.items.find((x) => x.iso3 === it.iso3);
    let rows = '';
    let sub = '';
    let sourceIds = [];
    if (sel.type === 'capitals' || sel.type === 'cities') {
      sourceIds = ['ne-places', 'wikidata-labels'];
      sub = it.capital ? t('search.city') : t('search.city');
      rows = kv(t('detail.popCity'), `${I.num(it.pop)} <span class="yr">POP_MAX</span>`);
    } else if (sel.type === 'ports') {
      sourceIds = ['ne-ports'];
      sub = t('search.port');
    } else if (sel.type === 'airports') {
      sourceIds = ['ne-airports'];
      sub = t('search.airport');
      rows = kv(t('detail.iata'), esc(it.iata || '—')) +
        kv(t('detail.icao'), esc(it.icao || '—')) +
        kv(t('detail.type'), esc(it.type || '—'));
    }

    container.innerHTML = `
      <div class="detail-head"><h3>${esc(I.pick(it, 'name'))}</h3></div>
      <p class="note" style="margin-top:0">${esc(sub)}</p>
      <dl class="kv">
        ${kv(t('detail.country'), `<a href="#" id="pt-country">${esc(c ? I.pick(c, 'names') : it.iso3)}</a>`)}
        ${rows}
        <dt>lat, lon</dt><dd>${I.num(it.lat, 3)}, ${I.num(it.lon, 3)}</dd>
      </dl>
      <p class="note">${t('detail.sources')}</p>
      ${chips(sourceIds, sources)}`;
    const link = container.querySelector('#pt-country');
    if (link && c) link.onclick = (e) => { e.preventDefault(); onPickCountry(c.iso3); };
  }

  /* --------------------------------------------------------------- continent */

  function renderContinent(cards, chartEl, data, totals) {
    cards.innerHTML = `
      <div class="ncard"><b>${I.compact(totals.pop.value)}</b><span>${t('cont.pop')} · ${I.num(totals.pop.year)} · ${I.num(totals.pop.countries)} ${t('cont.countries')}</span></div>
      <div class="ncard"><b>$${I.billions(totals.gdp.value)}</b><span>${t('cont.gdp')} · ${I.num(totals.gdp.year)} · ${I.num(totals.gdp.countries)} ${t('cont.countries')}</span></div>
      <div class="ncard"><b>${I.num(totals.countries)}</b><span>${t('cont.countries')}</span></div>
      <div class="ncard"><b>${I.compact(totals.area_geom)}</b><span>${t('cont.area')} ${t('unit.km2')}</span></div>`;
    C.line(chartEl, [{ name: 'pop', color: '#4aa3cf', points: data.popHistory }], {
      height: 116, xFormat: (v) => String(Math.round(v)), yFormat: (v) => I.compact(v),
    });
  }

  /* ------------------------------------------------------------------- table */

  function columns(data) {
    const popYear = data.totals.pop.year;
    return [
      { key: 'name', label: t('table.col.country'), get: (c) => I.pick(c, 'names'), text: true },
      { key: 'sub', label: t('table.col.sub'), get: (c) => t('sub.' + c.sub), text: true },
      { key: 'capital', label: t('table.col.capital'), get: (c) => I.pick(c, 'capital'), text: true },
      { key: 'area', label: t('table.col.area'), get: (c) => c.area_geom },
      { key: 'pop', label: `${t('table.col.pop')} ${popYear}`, get: (c) => valueAt(c, 'pop', popYear) },
      { key: 'dens', label: t('table.col.dens'), get: (c) => latest(c, 'dens') },
      { key: 'gdp', label: t('table.col.gdp'), get: (c) => latest(c, 'gdp') },
      { key: 'gdppc', label: t('table.col.gdppc'), get: (c) => latest(c, 'gdppc') },
      { key: 'life', label: t('table.col.life'), get: (c) => latest(c, 'life'), digits: 1 },
      { key: 'urban', label: t('table.col.urban'), get: (c) => latest(c, 'urban'), digits: 1 },
      { key: 'growth', label: t('table.col.growth'), get: (c) => latest(c, 'growth'), digits: 2 },
      { key: 'elec', label: t('table.col.elec'), get: (c) => latest(c, 'elec'), digits: 1 },
      { key: 'net', label: t('table.col.net'), get: (c) => latest(c, 'net'), digits: 1 },
      { key: 'u5', label: t('table.col.u5'), get: (c) => latest(c, 'u5'), digits: 1 },
      { key: 'forest', label: t('table.col.forest'), get: (c) => latest(c, 'forest'), digits: 1 },
      { key: 'year', label: t('table.col.year'), get: (c) => (c.latest.pop ? c.latest.pop[0] : null) },
    ];
  }

  function valueAt(c, key, year) {
    const s = c.series[key];
    if (!s) return null;
    const v = s.v[year - s.y0];
    return Number.isFinite(v) ? v : null;
  }

  function latest(c, key) {
    const l = c.latest[key];
    return l ? l[1] : null;
  }

  function renderTable(container, data, sort, onSort) {
    const cols = columns(data);
    const items = data.countries.items;
    const rows = [...items].sort((a, b) => {
      const col = cols.find((x) => x.key === sort.key) || cols[0];
      const av = col.get(a), bv = col.get(b);
      const d = col.text
        ? String(av).localeCompare(String(bv), I.lang)
        : (Number.isFinite(av) ? av : -Infinity) - (Number.isFinite(bv) ? bv : -Infinity);
      return sort.dir === 'asc' ? d : -d;
    });
    const cell = (col, c) => {
      const v = col.get(c);
      if (col.text) return esc(v || '');
      return I.num(v, col.digits || 0);
    };
    const sum = (key) => items.reduce((s, c) => s + (Number.isFinite(key(c)) ? key(c) : 0), 0);
    container.innerHTML = `
      <p class="note" style="margin-top:0">${t('table.hint')}</p>
      <table class="dtable">
        <thead><tr>${cols.map((col) =>
          `<th data-key="${col.key}" aria-sort="${sort.key === col.key ? sort.dir : 'none'}">${esc(col.label)}${sort.key === col.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((c) => `<tr>${cols.map((col) => `<td>${cell(col, c)}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr>
          <td>${t('table.total')}</td><td></td><td></td>
          <td>${I.num(sum((c) => c.area_geom))}</td>
          <td>${I.num(sum((c) => valueAt(c, 'pop', data.totals.pop.year)))}</td>
          <td></td>
          <td>${I.num(sum((c) => latest(c, 'gdp')))}</td>
          <td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>
          <td>${I.num(data.totals.pop.year)}</td>
        </tr></tfoot>
      </table>`;
    container.querySelectorAll('th').forEach((th) => { th.onclick = () => onSort(th.dataset.key); });
  }

  /* ----------------------------------------------------------------- sources */

  function renderSources(container, sources, meta) {
    const rows = sources.items.map((s) => `
      <tr>
        <td><b>${esc(I.pick(s, 'name'))}</b><br><a href="${esc(s.file_url || s.url)}" target="_blank" rel="noopener">${esc(s.file_url || s.url)}</a></td>
        <td>${esc(s.publisher)}<br><span class="faint">${esc(s.license)}</span></td>
        <td>${esc(s.vintage)}</td>
        <td><span class="badge" data-status="${s.status}">${t('status.' + s.status)}</span></td>
        <td>${esc(I.pick(s, 'used_for'))}</td>
      </tr>`).join('');
    const gaps = sources.gaps.map((g) => `
      <li data-severity="${g.severity}"><b>${g.severity === 'warn' ? t('sources.gaps') : 'info'}</b>${esc(t(g.code))}</li>`).join('');
    const files = sources.files.map((f) => `
      <tr>
        <td>${esc(f.file)}</td>
        <td><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.url.length > 90 ? f.url.slice(0, 90) + '…' : f.url)}</a></td>
        <td>${I.num(f.bytes)}</td>
        <td class="mono">${esc((f.sha256 || '').slice(0, 16))}…</td>
        <td>${esc((f.fetched_at || '').slice(0, 10) || '—')}</td>
      </tr>`).join('');
    container.innerHTML = `
      <p class="note" style="margin-top:0">${t('sources.intro')}</p>
      <p class="note">${t('sources.retrieved')}: <b>${esc(meta.retrieved)}</b> · ${t('sources.built')}: <b>${esc(meta.built)}</b></p>
      <table class="src-table">
        <thead><tr>
          <th>${t('sources.name')}</th><th>${t('sources.publisher')}</th>
          <th>${t('sources.vintage')}</th><th>${t('sources.status')}</th><th>${t('sources.usedFor')}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <h3 class="subhead">${t('sources.gaps')}</h3>
      <ul class="notes">${gaps}</ul>
      <h3 class="subhead">${t('sources.files')}</h3>
      <table class="src-table files">
        <thead><tr><th>file</th><th>URL</th><th>${t('sources.bytes')}</th><th>${t('sources.hash')}</th><th>${t('sources.retrieved')}</th></tr></thead>
        <tbody>${files}</tbody>
      </table>`;
  }

  /* ------------------------------------------------------------------- about */

  function renderAbout(container, meta, currentLang, defaultLang, onChange) {
    const langs = I.LANGS.map((l) =>
      `<option value="${l.code}"${l.code === defaultLang ? ' selected' : ''}>${esc(l.native)}${l.reviewed === false ? ' *' : ''}</option>`).join('');
    container.innerHTML = `
      <p class="note" style="margin-top:0">${esc(t('about.body'))}</p>
      <dl class="kv">
        <dt>${t('about.data')}</dt><dd>${esc(meta.retrieved)}</dd>
        <dt>${t('about.build')}</dt><dd>${esc(meta.built)}</dd>
        <dt>${t('about.version')}</dt><dd>${esc(meta.version)}</dd>
      </dl>
      <h3 class="subhead">${t('about.langs')}</h3>
      <label class="field">
        <span>${t('about.defaultLang')}</span>
        <select id="default-lang" class="select">${langs}</select>
      </label>
      <p class="note">${esc(t('about.unreviewed'))}</p>
      <ul class="langlist">${I.LANGS.map((l) => `<li><b>${esc(l.native)}</b> <span class="faint">${esc(l.code)}</span></li>`).join('')}</ul>`;
    const sel = container.querySelector('#default-lang');
    sel.onchange = () => onChange(sel.value);
  }

  /* ------------------------------------------------------------------ export */

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function toCSV(header, rows) {
    const q = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '\uFEFF' + [header.map(q).join(','), ...rows.map((r) => r.map(q).join(','))].join('\r\n');
  }

  function exportCountries(data) {
    const cols = columns(data);
    const header = cols.map((c) => c.label);
    const rows = data.countries.items.map((c) => cols.map((col) => {
      const v = col.get(c);
      if (col.text) return v;
      return v === null || v === undefined ? '' : (col.digits ? Number(v).toFixed(col.digits) : v);
    }));
    download(`africa-atlas-countries-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(header, rows), 'text/csv;charset=utf-8');
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  Atlas.ui = {
    escapeHtml: esc, applyI18n, buildMetrics, buildTimeline, buildLayers, renderLegend, renderRank,
    renderDetail, renderContinent, renderTable, renderSources, renderAbout,
    download, toCSV, exportCountries, toast, columns, valueAt, latest,
  };
})();
