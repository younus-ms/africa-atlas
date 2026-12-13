/* map.js — the SVG map: projection fit, zoom/pan, layers, hover and selection. */
(function () {
  const Atlas = (window.Atlas = window.Atlas || {});
  const G = Atlas.geo;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent) => {
    const n = document.createElementNS(SVG_NS, name);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // one hexagon of the continent is about 100 km across, which keeps the grid
  // readable at the default zoom without tens of thousands of nodes
  const HEX_RADIUS = 0.72;

  class AtlasMap {
    constructor(svg, opts = {}) {
      this.svg = svg;
      this.onSelect = opts.onSelect || (() => {});
      this.onHover = opts.onHover || (() => {});
      this.onView = opts.onView || (() => {});
      this.metric = null;
      this.layers = {};
      this.data = null;
      this.selection = null;
      this.view = null;
      this.W = 900; this.H = 700;

      svg.innerHTML = `
        <defs>
          <pattern id="sea" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="9" stroke="#14212b" stroke-width="1.4"/>
          </pattern>
        </defs>
        <rect id="sea-bg" x="0" y="0" width="100%" height="100%" fill="url(#sea)" opacity="0.5"/>
        <g id="geo">
          <g id="hexes"></g>
          <g id="countries"></g>
          <g id="lakes"></g>
          <g id="rivers"></g>
          <g id="sel-halo"></g>
        </g>
        <g id="overlay">
          <g id="airports"></g>
          <g id="ports"></g>
          <g id="cities"></g>
          <g id="capitals"></g>
          <g id="labels"></g>
        </g>`;
      this.geoG = svg.querySelector('#geo');
      this.hexG = svg.querySelector('#hexes');
      this.countryG = svg.querySelector('#countries');
      this.riverG = svg.querySelector('#rivers');
      this.lakeG = svg.querySelector('#lakes');
      this.haloG = svg.querySelector('#sel-halo');

      this._bindEvents();
      this._observeSize();
    }

    /* ------------------------------------------------------------- sizing */

    _observeSize() {
      const measure = () => {
        const r = this.svg.parentElement.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const w = Math.max(320, Math.round(r.width));
        const h = Math.max(320, Math.round(r.height));
        const changed = w !== this.W || h !== this.H;
        this.W = w; this.H = h;
        this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        if (!this.view) this.fit();
        else if (changed) {
          const cx = this.view.x + this.view.w / 2;
          const cy = this.view.y + this.view.h / 2;
          const zoom = this.base.w / this.view.w;
          const nw = this.base.w / zoom;
          const nh = nw / (w / h);
          this.view = { x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh };
          this._applyView();
        }
      };
      this._measure = measure;
      measure();
      if (window.ResizeObserver) new ResizeObserver(measure).observe(this.svg.parentElement);
      else window.addEventListener('resize', measure);
      requestAnimationFrame(measure);
    }

    get scale() { return this.view ? this.W / this.view.w : 1; }

    get extent() { return (this.data && this.data.extent) || [G.AF_BBOX.w, G.AF_BBOX.s, G.AF_BBOX.e, G.AF_BBOX.n]; }

    fit() {
      const [w0, s0, e0, n0] = this.extent;
      const [x0, y0] = G.project(w0, n0);
      const [x1, y1] = G.project(e0, s0);
      let w = (x1 - x0) * 1.02;
      let h = (y1 - y0) * 1.02;
      const aspect = this.W / this.H;
      if (w / h < aspect) w = h * aspect; else h = w / aspect;
      this.base = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
      this.view = { ...this.base };
      this._applyView();
    }

    reset() { this.fit(); }

    zoomBy(f, cx, cy) {
      const mx = cx === undefined ? this.W / 2 : cx;
      const my = cy === undefined ? this.H / 2 : cy;
      const s = this.scale;
      const px = this.view.x + mx / s;
      const py = this.view.y + my / s;
      let w = this.view.w / f;
      w = Math.min(this.base.w * 1.2, Math.max(this.base.w / 70, w));
      const h = w / (this.W / this.H);
      this.view = { x: px - mx / (this.W / w), y: py - my / (this.W / w), w, h };
      this._clampView();
      this._applyView();
    }

    _clampView() {
      const b = this.base;
      const padX = b.w * 0.2, padY = b.h * 0.2;
      const cx = this.view.x + this.view.w / 2;
      const cy = this.view.y + this.view.h / 2;
      const ccx = Math.min(b.x + b.w + padX, Math.max(b.x - padX, cx));
      const ccy = Math.min(b.y + b.h + padY, Math.max(b.y - padY, cy));
      this.view.x = ccx - this.view.w / 2;
      this.view.y = ccy - this.view.h / 2;
    }

    _applyView() {
      if (!this.view) return;
      const s = this.scale;
      this.geoG.setAttribute('transform', `translate(${-this.view.x * s} ${-this.view.y * s}) scale(${s})`);
      this._placeOverlay();
      this._updateLabelScale();
      this.onView(this.view, s);
    }

    toScreen(lon, lat) {
      const [px, py] = G.project(lon, lat);
      const s = this.scale;
      return [(px - this.view.x) * s, (py - this.view.y) * s];
    }

    /* --------------------------------------------------------------- data */

    setData(data) {
      this.data = data;
      this.fit();
      this._buildGeo();
      this._buildOverlay();
      this._applyView();
    }

    _buildGeo() {
      this.lakeG.innerHTML = '';
      for (const lake of this.data.rivers.lakes) {
        el('path', {
          d: G.ringPath(lake.ring, G.project),
          fill: '#1d4a63', stroke: '#2f6f8f', 'stroke-width': 0.6,
          'vector-effect': 'non-scaling-stroke', 'fill-opacity': 0.85,
        }, this.lakeG);
      }
      this.riverG.innerHTML = '';
      for (const line of this.data.rivers.lines) {
        let d = '';
        line.coords.forEach(([lon, lat], i) => {
          const [x, y] = G.project(lon, lat);
          d += (i ? 'L' : 'M') + x.toFixed(4) + ' ' + y.toFixed(4);
        });
        el('path', {
          d, fill: 'none', stroke: '#2f8fbf', 'stroke-width': 1.3,
          'stroke-linecap': 'round', 'stroke-linejoin': 'round',
          'vector-effect': 'non-scaling-stroke', 'stroke-opacity': 0.85,
        }, this.riverG);
      }
      this.countryG.innerHTML = '';
      this.countryPaths = {};
      for (const f of this.data.geojson.features) {
        const p = el('path', {
          d: G.geometryPath(f.geometry, G.project),
          class: 'country',
          'data-iso': f.properties.iso3,
          'fill-rule': 'evenodd',
        }, this.countryG);
        this.countryPaths[f.properties.iso3] = p;
      }
      this._buildHexes();
    }

    _buildHexes() {
      this.hexG.innerHTML = '';
      const [w0, s0, e0, n0] = this.extent;
      const cells = G.hexGrid(HEX_RADIUS, this.data.geojson.features, { w: w0, s: s0, e: e0, n: n0 });
      this.hexCells = cells;
      const frag = document.createDocumentFragment();
      for (const c of cells) {
        const [x, y] = G.project(c.lon, c.lat);
        const path = el('path', {
          d: G.hexPath(x, y, HEX_RADIUS * 0.95),
          class: 'hex',
          'data-iso': c.code,
          fill: '#22303a',
          stroke: '#0b141a',
          'stroke-width': 0.5,
          'vector-effect': 'non-scaling-stroke',
        });
        frag.appendChild(path);
        c.node = path;
      }
      this.hexG.appendChild(frag);
    }

    _buildOverlay() {
      const mk = (groupId, items, make) => {
        const group = this.svg.querySelector('#' + groupId);
        group.innerHTML = '';
        items.forEach((item, i) => {
          const node = make(item, i);
          node.dataset.layer = groupId;
          node.dataset.index = i;
          node.setAttribute('class', 'pt ' + (node.getAttribute('class') || ''));
          group.appendChild(node);
          item._node = node;
        });
      };

      const maxPop = Math.max(...this.data.cities.items.map((c) => c.pop || 0), 1);
      mk('capitals', this.data.cities.items.filter((c) => c.capital), (c) => el('circle', {
        r: 2.8 + 3.4 * Math.sqrt((c.pop || 0) / maxPop),
        fill: '#f6e7b4', stroke: '#0b141a', 'stroke-width': 1.3, cx: 0, cy: 0,
      }));

      mk('cities', this.data.cities.items.filter((c) => !c.capital), (c) => el('circle', {
        r: 1.8 + 3.2 * Math.sqrt((c.pop || 0) / maxPop),
        fill: '#cfe0d6', 'fill-opacity': 0.85, stroke: '#0b141a', 'stroke-width': 0.9, cx: 0, cy: 0,
      }));

      mk('ports', this.data.ports.items, () => el('path', {
        d: 'M0 -3.6 L3.6 0 L0 3.6 L-3.6 0 Z', fill: '#7fb2e0',
        stroke: '#0b141a', 'stroke-width': 1,
      }));

      mk('airports', this.data.airports.items, (a) => el('circle', {
        r: /major/.test(a.type) ? 3.2 : /mid/.test(a.type) ? 2.6 : 2.1,
        fill: 'none', stroke: '#8fd0c9', 'stroke-width': 1.3, cx: 0, cy: 0,
      }));

      const labelG = this.svg.querySelector('#labels');
      labelG.innerHTML = '';
      for (const c of this.data.countries.items) {
        const t = el('text', {
          class: 'countrylabel', 'data-iso': c.iso3, 'text-anchor': 'middle',
          'dominant-baseline': 'middle',
        }, labelG);
        t.textContent = Atlas.i18n.pick(c, 'names');
        c._label = t;
      }
    }

    /* ------------------------------------------------------------ overlay */

    _placeOverlay() {
      if (!this.data || !this.view) return;
      const W = this.W, H = this.H, m = 40;
      const place = (item) => {
        const [x, y] = this.toScreen(item.lon, item.lat);
        if (!item._node) return;
        if (x < -m || y < -m || x > W + m || y > H + m) {
          item._node.style.display = 'none';
          return;
        }
        item._node.style.display = '';
        item._node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      };
      this.data.cities.items.forEach(place);
      this.data.ports.items.forEach(place);
      this.data.airports.items.forEach(place);
    }

    _updateLabelScale() {
      if (!this.data || !this.base || !this.view) return;
      const s = this.scale;
      const zoom = s / (this.W / this.base.w);
      const placed = [];
      const fits = (x, y, w, h) => {
        const r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
        for (const q of placed) {
          if (!(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3])) return null;
        }
        return r;
      };

      // country names first: the selected one wins, then the biggest shapes
      const order = this.data.countries.items
        .map((c) => ({
          c,
          sel: this.selection && this.selection.type === 'country' && this.selection.iso3 === c.iso3,
          area: (c.bbox[2] - c.bbox[0]) * (c.bbox[3] - c.bbox[1]),
        }))
        .sort((a, b) => (b.sel ? 1 : 0) - (a.sel ? 1 : 0) || b.area - a.area);

      for (const { c, sel } of order) {
        const t = c._label;
        if (!t) continue;
        const [x, y] = this.toScreen(c.centroid[0], c.centroid[1]);
        const bw = (c.bbox[2] - c.bbox[0]) * s;
        const label = t.textContent || '';
        const fs = Math.min(14, Math.max(9.5, Math.sqrt(Math.max(bw, 1)) * 0.5));
        const w = label.length * fs * 0.58;
        const h = fs * 1.25;
        const minBw = zoom > 2 ? 26 : 62;
        // a name is only drawn when the country on screen is wide enough to hold it,
        // which keeps small neighbours from turning the map into a pile of labels
        let visible = this.layers.labels !== false && bw > minBw && bw > w * 1.25 &&
          x > -70 && x < this.W + 70 && y > -20 && y < this.H + 20;
        if (visible) {
          const rect = fits(x, y, w, h);
          if (!rect && !sel) visible = false;
          else if (rect) placed.push(rect);
        }
        t.style.display = visible ? '' : 'none';
        if (visible) {
          t.setAttribute('x', x.toFixed(1));
          t.setAttribute('y', y.toFixed(1));
          t.style.fontSize = fs.toFixed(1) + 'px';
        }
      }

      // capitals always get a name when they are on screen; other cities as you zoom in
      const minPop = zoom > 4 ? 0 : zoom > 2.2 ? 1500000 : 4000000;
      const cities = [...this.data.cities.items].sort((a, b) => (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || b.pop - a.pop);
      for (const c of cities) {
        const on = this.layers.capitals !== false || this.layers.cities !== false;
        if (!c._labelNode) {
          const t = el('text', { class: 'citylabel', 'text-anchor': 'start' }, this.svg.querySelector('#capitals'));
          c._labelNode = t;
        }
        const name = Atlas.i18n.pick(c, 'name');
        c._labelNode.textContent = name;
        const [x, y] = this.toScreen(c.lon, c.lat);
        const layerOn = c.capital ? this.layers.capitals !== false : this.layers.cities !== false;
        const fs = 10;
        const w = name.length * fs * 0.55;
        let show = layerOn && (c.capital || (c.pop || 0) >= minPop) && on &&
          x > -40 && x < this.W + 40 && y > -20 && y < this.H + 20;
        if (show) {
          const rect = fits(x + 6 + w / 2, y, w, fs * 1.2);
          if (!rect) show = false; else placed.push(rect);
        }
        c._labelNode.style.display = show ? '' : 'none';
        if (show) {
          c._labelNode.setAttribute('x', (x + 6).toFixed(1));
          c._labelNode.setAttribute('y', (y + 3.4).toFixed(1));
        }
      }
    }

    /* ------------------------------------------------------------ styling */

    setMetric(metric) {
      this.metric = metric;
      this.paint();
    }

    setLayers(layers) {
      this.layers = layers;
      this.svg.querySelector('#cities').style.display = layers.cities ? '' : 'none';
      this.svg.querySelector('#capitals').style.display = layers.capitals ? '' : 'none';
      this.svg.querySelector('#ports').style.display = layers.ports ? '' : 'none';
      this.svg.querySelector('#airports').style.display = layers.airports ? '' : 'none';
      this.riverG.style.display = layers.rivers ? '' : 'none';
      this.lakeG.style.display = layers.lakes ? '' : 'none';
      this.hexG.style.display = layers.grid ? '' : 'none';
      this.svg.querySelector('#labels').style.display = layers.labels ? '' : 'none';
      this.paint();
      this._updateLabelScale();
    }

    paint() {
      if (!this.data || !this.metric) return;
      const scale = G.colorScale(this.data.countries.items.map(this.metric.get), this.metric.scale);
      this.colorOf = {};
      for (const c of this.data.countries.items) this.colorOf[c.iso3] = scale.fn(this.metric.get(c));
      const gridOn = this.layers.grid !== false;
      for (const c of this.data.countries.items) {
        const path = this.countryPaths[c.iso3];
        if (path) {
          path.setAttribute('fill', gridOn ? 'rgba(0,0,0,0)' : this.colorOf[c.iso3]);
          path.setAttribute('stroke', this.layers.borders === false ? 'none' : 'rgba(6,12,16,0.55)');
          path.setAttribute('stroke-width', 0.7);
          path.setAttribute('vector-effect', 'non-scaling-stroke');
        }
      }
      if (this.hexCells) {
        for (const c of this.hexCells) c.node.setAttribute('fill', this.colorOf[c.code] || '#22303a');
      }
      this._paintSelection();
    }

    select(sel) {
      this.selection = sel;
      this._paintSelection();
      this._updateLabelScale();
    }

    _paintSelection() {
      for (const c of this.data.countries.items) {
        const path = this.countryPaths[c.iso3];
        if (!path) continue;
        const on = this.selection && this.selection.type === 'country' && this.selection.iso3 === c.iso3;
        path.setAttribute('stroke', on ? '#ffe9a8' : (this.layers.borders === false ? 'none' : 'rgba(6,12,16,0.55)'));
        path.setAttribute('stroke-width', on ? 2.2 : 0.7);
        if (this.layers.grid === false) path.setAttribute('fill-opacity', on ? 1 : 0.92);
      }
      this.haloG.innerHTML = '';
      if (this.selection && this.selection.type === 'country') {
        const path = this.countryPaths[this.selection.iso3];
        if (path) {
          const clone = el('path', {
            d: path.getAttribute('d'), fill: 'none', stroke: '#ffe9a8',
            'stroke-width': 7, 'stroke-opacity': 0.2, 'stroke-linejoin': 'round',
            'vector-effect': 'non-scaling-stroke',
          }, this.haloG);
          clone.style.pointerEvents = 'none';
        }
      }
      const all = [].concat(this.data.cities.items, this.data.ports.items, this.data.airports.items);
      for (const it of all) {
        if (!it._node) continue;
        const on = this.selection && this.selection.type !== 'country' && this.selection.item === it;
        it._node.classList.toggle('selected', !!on);
      }
    }

    focus(lon, lat, factor = 3) {
      const w = this.base.w / factor;
      const h = w / (this.W / this.H);
      const [px, py] = G.project(lon, lat);
      this.view = { x: px - w / 2, y: py - h / 2, w, h };
      this._clampView();
      this._applyView();
    }

    zoomLevel() {
      if (!this.base || !this.view) return 1;
      return Math.round((this.base.w / this.view.w) * 10) / 10;
    }

    /* ------------------------------------------------------------- events */

    _bindEvents() {
      const svg = this.svg;
      let dragging = false, moved = false, lx = 0, ly = 0;

      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = svg.getBoundingClientRect();
        this.zoomBy(Math.exp(-e.deltaY * 0.0016), e.clientX - rect.left, e.clientY - rect.top);
      }, { passive: false });

      svg.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        dragging = true; moved = false;
        lx = e.clientX; ly = e.clientY;
        svg.setPointerCapture(e.pointerId);
        svg.classList.add('dragging');
      });

      svg.addEventListener('pointermove', (e) => {
        if (dragging) {
          const dx = e.clientX - lx, dy = e.clientY - ly;
          if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
          lx = e.clientX; ly = e.clientY;
          const s = this.scale;
          this.view.x -= dx / s; this.view.y -= dy / s;
          this._clampView();
          this._applyView();
          return;
        }
        const t = e.target;
        if (!t || !t.dataset) { this.onHover(null, e); return; }
        if (t.dataset.iso && (t.classList.contains('country') || t.classList.contains('hex'))) {
          const c = this.data.countries.items.find((x) => x.iso3 === t.dataset.iso);
          this.onHover({ kind: 'country', country: c }, e);
        } else if (t.dataset.layer) {
          const list = this._layerItems(t.dataset.layer);
          const item = list && list[Number(t.dataset.index)];
          if (item) this.onHover({ kind: t.dataset.layer, item }, e);
          else this.onHover(null, e);
        } else this.onHover(null, e);
      });

      const end = (e) => {
        if (!dragging) return;
        dragging = false;
        svg.classList.remove('dragging');
        if (!moved) this._clickAt(e);
      };
      svg.addEventListener('pointerup', end);
      svg.addEventListener('pointercancel', () => { dragging = false; svg.classList.remove('dragging'); });
      svg.addEventListener('pointerleave', () => this.onHover(null, null));
      svg.addEventListener('dblclick', (e) => {
        const rect = svg.getBoundingClientRect();
        this.zoomBy(1.8, e.clientX - rect.left, e.clientY - rect.top);
      });
    }

    _layerItems(layer) {
      switch (layer) {
        case 'cities': return this.data.cities.items.filter((c) => !c.capital);
        case 'capitals': return this.data.cities.items.filter((c) => c.capital);
        case 'ports': return this.data.ports.items;
        case 'airports': return this.data.airports.items;
        default: return null;
      }
    }

    _clickAt(e) {
      const t = e.target;
      if (!t || !t.dataset) { this.onSelect(null); return; }
      if (t.dataset.iso && (t.classList.contains('country') || t.classList.contains('hex'))) {
        this.onSelect({ type: 'country', iso3: t.dataset.iso });
      } else if (t.dataset.layer) {
        const list = this._layerItems(t.dataset.layer);
        const item = list && list[Number(t.dataset.index)];
        if (item) this.onSelect({ type: t.dataset.layer, item });
      } else {
        this.onSelect(null);
      }
    }
  }

  Atlas.Map = AtlasMap;
})();
