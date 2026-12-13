#!/usr/bin/env node
/**
 * build-data.mjs — turns the raw public datasets in data/raw/ into the JSON the
 * atlas reads at runtime, and writes data/sources.json (provenance for every
 * layer, the fetch manifest, and the list of known data gaps).
 *
 * Usage:  node scripts/build-data.mjs
 *
 * Nothing here invents a figure. Every number either comes straight out of a
 * raw file or is arithmetic on raw numbers (sums, densities, growth rates,
 * areas measured from the drawn boundary), and that arithmetic is labelled as
 * derived inside the app.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'data');

// Africa's bounding box, used only to cut the world layers down to the continent.
const AF = { w: -18.5, s: -35.5, e: 52.5, n: 38.5 };
const R_EARTH = 6371.0088;
const LANGS = ['ar', 'en', 'fr', 'pt', 'es', 'sw', 'am', 'ha', 'yo', 'zu', 'so'];

// short key → World Bank indicator, plus how many decimals the app shows
const INDICATORS = [
  ['pop', 'SP.POP.TOTL', 0, 'person'],
  ['dens', 'EN.POP.DNST', 1, 'perKm2'],
  ['gdp', 'NY.GDP.MKTP.CD', 0, 'usd'],
  ['gdppc', 'NY.GDP.PCAP.CD', 0, 'usd'],
  ['life', 'SP.DYN.LE00.IN', 1, 'years'],
  ['urban', 'SP.URB.TOTL.IN.ZS', 1, 'pct'],
  ['growth', 'SP.POP.GROW', 2, 'pct'],
  ['elec', 'EG.ELC.ACCS.ZS', 1, 'pct'],
  ['net', 'IT.NET.USER.ZS', 1, 'pct'],
  ['u5', 'SH.DYN.MORT', 1, 'per1000'],
  ['forest', 'AG.LND.FRST.ZS', 1, 'pct'],
  ['area', 'AG.SRF.TOTL.K2', 0, 'km2'],
];

const SUBREGION = {
  'Northern Africa': 'north',
  'Western Africa': 'west',
  'Middle Africa': 'central',
  'Eastern Africa': 'east',
  'Southern Africa': 'south',
};

/* ------------------------------------------------------------------ utils */

const readJSON = async (p) => JSON.parse(await readFile(join(RAW, p), 'utf8'));
const round = (v, d = 3) => (v === null || v === undefined ? null : Math.round(v * 10 ** d) / 10 ** d);
const num = (v, d) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

/** Spherical area of a lon/lat ring, km². */
function ringAreaKm2(ring) {
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[i + 1];
    total += ((lon2 - lon1) * Math.PI) / 180 *
      (2 + Math.sin((lat1 * Math.PI) / 180) + Math.sin((lat2 * Math.PI) / 180));
  }
  return Math.abs((total * R_EARTH * R_EARTH) / 2);
}

function geometryAreaKm2(geom) {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  let a = 0;
  for (const poly of polys) for (let i = 0; i < poly.length; i++) {
    const v = ringAreaKm2(poly[i]);
    a += i === 0 ? v : -v;
  }
  return a;
}

function bboxOf(geom) {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  let w = 180, s = 90, e = -180, n = -90;
  for (const poly of polys) for (const ring of poly) for (const [lon, lat] of ring) {
    if (lon < w) w = lon;
    if (lon > e) e = lon;
    if (lat < s) s = lat;
    if (lat > n) n = lat;
  }
  return [w, s, e, n];
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInGeometry(pt, geom) {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  for (const poly of polys) {
    if (!pointInRing(pt, poly[0])) continue;
    let hole = false;
    for (let i = 1; i < poly.length; i++) if (pointInRing(pt, poly[i])) hole = true;
    if (!hole) return true;
  }
  return false;
}

/** Round a ring to 3 decimals, drop repeated points, keep rings worth drawing. */
function cleanRing(ring) {
  const out = [];
  let prev = null;
  for (const [lon, lat] of ring) {
    const p = [round(lon, 3), round(lat, 3)];
    if (prev && p[0] === prev[0] && p[1] === prev[1]) continue;
    out.push(p);
    prev = p;
  }
  if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) {
    out.push(out[0]);
  }
  return out.length >= 4 ? out : null;
}

function cleanGeometry(geom) {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  const out = [];
  for (const poly of polys) {
    const rings = poly.map(cleanRing).filter(Boolean);
    if (rings.length) out.push(rings);
  }
  if (!out.length) return null;
  return out.length === 1 && geom.type !== 'MultiPolygon'
    ? { type: 'Polygon', coordinates: out[0] }
    : { type: 'MultiPolygon', coordinates: out };
}

/* ---------------------------------------------------------------- World Bank */

async function wbSeries(code) {
  const raw = await readJSON(`worldbank/${code}.json`);
  const rows = Array.isArray(raw) ? raw[1] : null;
  if (!rows) throw new Error(`${code}: unexpected World Bank response`);
  const byCountry = new Map();
  for (const r of rows) {
    if (!r || !r.countryiso3code) continue;
    const iso = r.countryiso3code;
    if (!byCountry.has(iso)) byCountry.set(iso, []);
    byCountry.get(iso).push([Number(r.date), r.value === null ? null : Number(r.value)]);
  }
  for (const list of byCountry.values()) list.sort((a, b) => a[0] - b[0]);
  return { byCountry, meta: Array.isArray(raw) ? raw[0] : null };
}

/* ---------------------------------------------------------------------- main */

async function main() {
  const manifest = await readJSON('manifest.json');
  const retrieved = manifest.files
    .map((f) => (f.fetched_at || '').slice(0, 10))
    .filter(Boolean)
    .sort()
    .pop() || new Date().toISOString().slice(0, 10);

  /* --- country boundaries ------------------------------------------------ */
  const admin0 = await readJSON('ne_50m_admin_0_countries.geojson');
  const ISLAND_STATES = new Set(['MUS', 'SYC']);
  const africaFeatures = admin0.features.filter((f) =>
    f.properties.CONTINENT === 'Africa' || ISLAND_STATES.has(f.properties.ISO_A3));

  /* --- labels ------------------------------------------------------------ */
  const wdCountry = (await readJSON('wikidata/country-labels.json')).results.bindings;
  const namesByIso = {};
  for (const r of wdCountry) {
    const iso = r.iso3.value;
    namesByIso[iso] = namesByIso[iso] || {};
    namesByIso[iso][r.lang.value] = r.label.value;
  }
  const wdCapital = (await readJSON('wikidata/capital-labels.json')).results.bindings;
  const capitalsByIso = {};
  for (const r of wdCapital) {
    const iso = r.iso3.value;
    const qid = r.cap.value.split('/').pop();
    capitalsByIso[iso] = capitalsByIso[iso] || {};
    capitalsByIso[iso][qid] = capitalsByIso[iso][qid] || {};
    capitalsByIso[iso][qid][r.lang.value] = r.label.value;
  }
  const wdTerritory = (await readJSON('wikidata/territory-labels.json')).results.bindings;
  const TERRITORY = { Q34754: 'SOL', Q6250: 'ESH' };
  for (const r of wdTerritory) {
    const iso = TERRITORY[r.c.value.split('/').pop()];
    if (!iso) continue;
    namesByIso[iso] = namesByIso[iso] || {};
    namesByIso[iso][r.lang.value] = r.label.value;
  }
  const wdTerritoryCap = (await readJSON('wikidata/territory-capitals.json')).results.bindings;
  for (const r of wdTerritoryCap) {
    const iso = TERRITORY[r.c.value.split('/').pop()];
    if (!iso) continue;
    const qid = r.cap.value.split('/').pop();
    capitalsByIso[iso] = capitalsByIso[iso] || {};
    capitalsByIso[iso][qid] = capitalsByIso[iso][qid] || {};
    capitalsByIso[iso][qid][r.lang.value] = r.label.value;
  }
  const wdCity = (await readJSON('wikidata/city-labels.json')).results.bindings;
  const cityLabels = {};
  for (const r of wdCity) {
    const qid = r.c.value.split('/').pop();
    cityLabels[qid] = cityLabels[qid] || {};
    cityLabels[qid][r.lang.value] = r.label.value;
  }

  /* --- indicators -------------------------------------------------------- */
  const series = {};
  const meta = {};
  for (const [key, code] of INDICATORS) {
    const { byCountry } = await wbSeries(code);
    series[key] = byCountry;
    const m = await readJSON(`worldbank/meta-${code}.json`);
    const info = m[1] && m[1][0] ? m[1][0] : null;
    meta[key] = {
      code,
      name: info ? info.name : code,
      unit: info ? info.unit : '',
      source_org: info ? info.sourceOrganization : '',
      definition: info ? info.sourceNote : '',
      url: `https://data.worldbank.org/indicator/${code}`,
    };
  }
  const wbLastUpdated = (await readJSON('worldbank/SP.POP.TOTL.json'))[0].lastupdated;

  /* --- countries --------------------------------------------------------- */
  const countries = [];
  const features = [];
  for (const f of africaFeatures) {
    const p = f.properties;
    // Natural Earth leaves "-99" in some ISO fields; take the first real code.
    const iso3 = [p.ISO_A3, p.ISO_A3_EH, p.ADM0_A3, p.SOV_A3]
      .find((v) => typeof v === 'string' && /^[A-Z]{3}$/.test(v));
    const geom = cleanGeometry(f.geometry);
    if (!geom) continue;

    const names = Object.assign({}, namesByIso[iso3] || {});
    const fallback = { en: p.NAME_EN || p.NAME, ar: p.NAME_AR, fr: p.NAME_FR, pt: p.NAME_PT, es: p.NAME_ES };
    for (const [lang, v] of Object.entries(fallback)) if (v && !names[lang]) names[lang] = v;
    if (!names.en) names.en = p.NAME;

    const caps = Object.entries(capitalsByIso[iso3] || {}).map(([qid, labels]) => ({ qid, labels }));
    const capitalNames = {};
    for (const lang of LANGS) {
      const list = caps.map((c) => c.labels[lang]).filter(Boolean);
      if (list.length) capitalNames[lang] = list.join(' · ');
    }
    if (!capitalNames.en) {
      const en = caps.map((c) => c.labels.en).filter(Boolean);
      if (en.length) capitalNames.en = en.join(' · ');
    }

    const item = {
      iso3,
      sub: SUBREGION[p.SUBREGION] || 'other',
      names,
      capital: capitalNames,
      capital_qids: caps.map((c) => c.qid),
      centroid: [round(p.LABEL_X, 3), round(p.LABEL_Y, 3)],
      bbox: bboxOf(geom).map((v) => round(v, 3)),
      area_geom: Math.round(geometryAreaKm2(geom)),
      series: {},
      latest: {},
    };

    for (const [key] of INDICATORS) {
      const list = (series[key].get(iso3) || []).filter((r) => Number.isFinite(r[1]));
      if (!list.length) continue;
      const y0 = list[0][0], y1 = list[list.length - 1][0];
      const digits = INDICATORS.find((i) => i[0] === key)[2];
      const v = new Array(y1 - y0 + 1).fill(null);
      for (const [year, val] of list) v[year - y0] = num(val, digits);
      item.series[key] = { y0, v };
      const last = list[list.length - 1];
      item.latest[key] = [last[0], num(last[1], digits)];
    }

    countries.push(item);
    features.push({
      type: 'Feature',
      properties: { iso3, sub: item.sub, label: [item.centroid[0], item.centroid[1]] },
      geometry: geom,
    });
  }

  countries.sort((a, b) => a.names.en.localeCompare(b.names.en));
  features.sort((a, b) => a.properties.iso3.localeCompare(b.properties.iso3));

  // population years for the time strip: every decade the World Bank covers for
  // most countries, plus the most recent year that most countries report
  const popSeries = series.pop;
  const coverage = (year) => {
    let n = 0;
    for (const c of countries) {
      const s = c.series.pop;
      if (s && s.v[year - s.y0] !== null && s.v[year - s.y0] !== undefined) n++;
    }
    return n;
  };
  const decades = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
  const popYears = decades.filter((y) => coverage(y) >= countries.length - 3);
  const maxYear = Math.max(...countries.filter((c) => c.series.pop).map((c) => c.series.pop.y0 + c.series.pop.v.length - 1));
  for (let y = maxYear; y >= maxYear - 3; y--) {
    if (coverage(y) >= countries.length - 3) { popYears.push(y); break; }
  }

  // the true extent of the 54 shapes, so the map frames Cape Verde and Mauritius
  // as well as the mainland (a fixed box would cut them off)
  // The true extent of the shapes, with a floor and ceiling on latitude:
  // South Africa's Prince Edward Islands sit at 46.9°S and would otherwise
  // squeeze the whole continent into half the canvas.
  const extentRaw = features.reduce((acc, f) => {
    const [w, s2, e, n] = bboxOf(f.geometry);
    return [Math.min(acc[0], w), Math.min(acc[1], s2), Math.max(acc[2], e), Math.max(acc[3], n)];
  }, [180, 90, -180, -90]);
  const extent = [extentRaw[0] - 1, Math.max(-36, extentRaw[1] - 1), extentRaw[2] + 1, Math.min(38, extentRaw[3] + 1)];

  /* --- continent totals -------------------------------------------------- */
  const sumFor = (key, year) => {
    let total = 0, used = 0;
    for (const c of countries) {
      const s = c.series[key];
      if (!s) continue;
      const v = s.v[year - s.y0];
      if (Number.isFinite(v)) { total += v; used++; }
    }
    return { total: Math.round(total), used };
  };
  const popYear = popYears[popYears.length - 1];
  const popTotal = sumFor('pop', popYear);
  const gdpYear = Math.max(...countries.filter((c) => c.latest.gdp).map((c) => c.latest.gdp[0]));
  const gdpTotal = sumFor('gdp', gdpYear);

  const totals = {
    countries: countries.length,
    area_geom: countries.reduce((s, c) => s + c.area_geom, 0),
    area_wb: countries.reduce((s, c) => s + (c.latest.area ? c.latest.area[1] : 0), 0),
    pop: { year: popYear, value: popTotal.total, countries: popTotal.used },
    gdp: { year: gdpYear, value: gdpTotal.total, countries: gdpTotal.used },
  };

  // continent population history = sum of the countries that report each year
  const popHistory = [];
  const popY0 = Math.min(...countries.filter((c) => c.series.pop).map((c) => c.series.pop.y0));
  for (let y = popY0; y <= maxYear; y++) {
    const s = sumFor('pop', y);
    if (s.used >= countries.length - 6) popHistory.push([y, s.total]);
  }

  /* --- point-in-country index (also used to clip rivers and lakes) -------- */
  const geoIndex = features.map((f) => ({ iso3: f.properties.iso3, geom: f.geometry, bbox: bboxOf(f.geometry) }));
  const isoAt = (lon, lat) => {
    for (const g of geoIndex) {
      const [w, s, e, n] = g.bbox;
      if (lon < w || lon > e || lat < s || lat > n) continue;
      if (pointInGeometry([lon, lat], g.geom)) return g.iso3;
    }
    return null;
  };

  /* --- cities and capitals ----------------------------------------------- */
  const places = await readJSON('ne_10m_populated_places.geojson');
  const isoSet = new Set(countries.map((c) => c.iso3));
  const cities = [];
  for (const f of places.features) {
    const p = f.properties;
    const iso3 = isoSet.has(p.ADM0_A3) ? p.ADM0_A3 : (isoSet.has(p.SOV_A3) ? p.SOV_A3 : null);
    if (!iso3) continue;
    const isCapital = p.ADM0CAP === 1;
    const pop = Number(p.POP_MAX) || 0;
    if (!isCapital && pop < 500000) continue;
    const [lon, lat] = f.geometry.coordinates;
    const labels = cityLabels[p.WIKIDATAID] || {};
    const names = {};
    for (const lang of LANGS) if (labels[lang]) names[lang] = labels[lang];
    for (const [lang, key] of [['en', 'NAME_EN'], ['ar', 'NAME_AR'], ['fr', 'NAME_FR'], ['pt', 'NAME_PT'], ['es', 'NAME_ES']]) {
      if (!names[lang] && p[key]) names[lang] = p[key];
    }
    if (!names.en) names.en = p.NAME;
    cities.push({
      name: names,
      name_en: p.NAME,
      iso3,
      lon: round(lon, 4),
      lat: round(lat, 4),
      pop,
      capital: isCapital,
      wikidata: p.WIKIDATAID || null,
    });
  }
  cities.sort((a, b) => (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || b.pop - a.pop);

  /* --- rivers and lakes -------------------------------------------------- */
  // The world river and lake layers also carry features from Asia and Europe
  // that fall inside Africa's bounding box, so each one is clipped to the
  // country polygons: only the runs of points inside an African country are kept.
  const inAfrica = (lon, lat) => isoAt(lon, lat) !== null;

  const riversRaw = await readJSON('ne_50m_rivers_lake_centerlines.geojson');
  const rivers = [];
  for (const f of riversRaw.features) {
    const lines = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates];
    for (const line of lines) {
      let run = [];
      const push = () => {
        if (run.length >= 2) {
          rivers.push({ name: f.properties.name_en || f.properties.name || '', coords: run });
        }
        run = [];
      };
      for (const [lon, lat] of line) {
        if (inAfrica(lon, lat)) run.push([round(lon, 2), round(lat, 2)]);
        else push();
      }
      push();
    }
  }
  const lakesRaw = await readJSON('ne_50m_lakes.geojson');
  const lakes = [];
  for (const f of lakesRaw.features) {
    const ring = f.geometry.coordinates[0];
    const [w, s, e, n] = bboxOf(f.geometry);
    if (e < AF.w || w > AF.e || n < AF.s || s > AF.n) continue;
    const cx = (w + e) / 2, cy = (s + n) / 2;
    if (!inAfrica(cx, cy)) continue;
    const cleaned = ring.map(([lon, lat]) => [round(lon, 2), round(lat, 2)]);
    const names = {};
    for (const [lang, key] of [['en', 'name_en'], ['ar', 'name_ar'], ['fr', 'name_fr'], ['pt', 'name_pt'], ['es', 'name_es']]) {
      if (f.properties[key]) names[lang] = f.properties[key];
    }
    if (!names.en) names.en = f.properties.name || '';
    lakes.push({ name: names, wikidata: f.properties.wikidataid || null, ring: cleaned });
  }
  lakes.sort((a, b) => ringAreaKm2(b.ring) - ringAreaKm2(a.ring));

  /* --- ports and airports ------------------------------------------------ */
  const portsRaw = await readJSON('ne_10m_ports.geojson');
  const ports = [];
  for (const f of portsRaw.features) {
    const [lon, lat] = f.geometry.coordinates;
    if (lon < AF.w || lon > AF.e || lat < AF.s || lat > AF.n) continue;
    const iso3 = isoAt(lon, lat);
    if (!iso3) continue;
    ports.push({ name: f.properties.name || '', iso3, lon: round(lon, 4), lat: round(lat, 4) });
  }

  const airportsRaw = await readJSON('ne_10m_airports.geojson');
  const airports = [];
  for (const f of airportsRaw.features) {
    const [lon, lat] = f.geometry.coordinates;
    if (lon < AF.w || lon > AF.e || lat < AF.s || lat > AF.n) continue;
    const iso3 = isoAt(lon, lat);
    if (!iso3) continue;
    const p = f.properties;
    const names = {};
    for (const [lang, key] of [['en', 'name_en'], ['ar', 'name_ar'], ['fr', 'name_fr'], ['pt', 'name_pt'], ['es', 'name_es']]) {
      if (p[key]) names[lang] = p[key];
    }
    if (!names.en) names.en = p.name || '';
    airports.push({
      name: names,
      name_en: p.name || '',
      iso3,
      lon: round(lon, 4),
      lat: round(lat, 4),
      iata: p.iata_code || '',
      icao: p.gps_code || '',
      type: p.type || '',
      wikidata: p.wikidataid || null,
    });
  }

  /* --- sources ----------------------------------------------------------- */
  const NE = {
    publisher: 'Natural Earth',
    license: 'Public domain (naturalearthdata.com/about/terms-of-use)',
    version: 'natural-earth-vector master (GitHub)',
  };
  const sources = [
    {
      id: 'ne-countries', group: 'geometry',
      name: { ar: 'حدود الدول — Natural Earth 1:50m Admin 0', en: 'Country boundaries — Natural Earth 1:50m Admin 0' },
      url: 'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'شكل كل دولة وحدودها، وإحداثيات تسميتها على الخريطة', en: 'Each country shape and its map label position' },
    },
    {
      id: 'ne-places', group: 'cities',
      name: { ar: 'المدن والعواصم — Natural Earth 1:10m Populated Places', en: 'Cities and capitals — Natural Earth 1:10m Populated Places' },
      url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'طبقة العواصم والمدن الكبرى وإحداثياتها', en: 'The capitals and major-cities layer and its coordinates' },
    },
    {
      id: 'ne-rivers', group: 'water',
      name: { ar: 'الأنهار — Natural Earth 1:50m Rivers + Lake Centerlines', en: 'Rivers — Natural Earth 1:50m Rivers + Lake Centerlines' },
      url: 'https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'طبقة الأنهار', en: 'The rivers layer' },
    },
    {
      id: 'ne-lakes', group: 'water',
      name: { ar: 'البحيرات — Natural Earth 1:50m Lakes', en: 'Lakes — Natural Earth 1:50m Lakes' },
      url: 'https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-lakes/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'طبقة البحيرات', en: 'The lakes layer' },
    },
    {
      id: 'ne-ports', group: 'ports',
      name: { ar: 'الموانئ — Natural Earth 1:10m Ports', en: 'Ports — Natural Earth 1:10m Ports' },
      url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_ports.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'طبقة الموانئ', en: 'The ports layer' },
    },
    {
      id: 'ne-airports', group: 'airports',
      name: { ar: 'المطارات — Natural Earth 1:10m Airports', en: 'Airports — Natural Earth 1:10m Airports' },
      url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-airports/',
      file_url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_airports.geojson',
      publisher: NE.publisher, license: NE.license, vintage: NE.version, status: 'verified',
      used_for: { ar: 'طبقة المطارات', en: 'The airports layer' },
    },
    ...INDICATORS.map(([key, code]) => ({
      id: 'wb-' + key, group: 'indicator', indicator: key,
      name: { ar: meta[key].name, en: meta[key].name },
      url: meta[key].url,
      file_url: `https://api.worldbank.org/v2/country/{iso3}/indicator/${code}?format=json&date=1960:2025`,
      publisher: (meta[key].source_org || 'World Bank').split(';')[0].replace(/,\s*uri:.*$/, '').trim(),
      license: 'CC BY 4.0',
      vintage: `1960–2025 · World Bank API, last updated ${wbLastUpdated}`,
      status: 'verified',
      used_for: { ar: `مؤشر ${key} لكل دولة`, en: `The ${key} indicator for every country` },
      definition: meta[key].definition,
    })),
    {
      id: 'wikidata-labels', group: 'labels',
      name: { ar: 'أسماء الدول والعواصم — Wikidata', en: 'Country and capital names — Wikidata' },
      url: 'https://query.wikidata.org/',
      file_url: 'https://query.wikidata.org/sparql',
      publisher: 'Wikidata (Wikimedia Foundation)',
      license: 'CC0 1.0',
      vintage: 'queried at build time',
      status: 'secondary',
      used_for: { ar: 'أسماء الدول والعواصم والمدن بالإحدى عشرة لغة', en: 'Country, capital and city names in the eleven app languages' },
    },
  ];

  const gaps = [
    { code: 'gap.noWb', severity: 'warn' },
    { code: 'gap.noSubnational', severity: 'warn' },
    { code: 'gap.yearMix', severity: 'info' },
    { code: 'gap.gdpSum', severity: 'warn' },
    { code: 'gap.areaDiff', severity: 'info' },
    { code: 'gap.cityPop', severity: 'info' },
    { code: 'gap.pointsPartial', severity: 'info' },
    { code: 'gap.names', severity: 'info' },
    { code: 'gap.densityDef', severity: 'info' },
    { code: 'gap.translations', severity: 'warn' },
  ];

  /* --- write ------------------------------------------------------------- */
  const built_at = new Date().toISOString().slice(0, 10);
  const write = (name, obj) => writeFile(join(OUT, name), JSON.stringify(obj));

  await write('countries.geojson', { type: 'FeatureCollection', features });
  await write('countries.json', {
    built_at, retrieved,
    indicators: meta,
    langs: LANGS,
    popYears,
    extent,
    items: countries,
    totals,
    popHistory,
  });
  await write('cities.json', { items: cities });
  await write('rivers.json', { lines: rivers, lakes });
  await write('ports.json', { items: ports });
  await write('airports.json', { items: airports });
  await write('sources.json', {
    retrieved, built_at,
    items: sources,
    gaps,
    files: manifest.files.map((f) => ({
      id: f.id, kind: f.kind, url: f.url, file: f.file,
      bytes: f.bytes, sha256: f.sha256, fetched_at: f.fetched_at,
    })),
  });

  console.log(`countries ${countries.length} · cities ${cities.length} · rivers ${rivers.length} · lakes ${lakes.length} · ports ${ports.length} · airports ${airports.length}`);
  console.log(`population years: ${popYears.join(', ')}`);
  console.log(`totals: ${totals.pop.value.toLocaleString('en-US')} people (${totals.pop.year}) · GDP $${(totals.gdp.value / 1e9).toFixed(0)}B (${totals.gdp.year})`);
  console.log(`built ${built_at} from data retrieved ${retrieved}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
