#!/usr/bin/env node
/**
 * fetch-sources.mjs — downloads every raw public dataset the atlas is built from.
 *
 * Usage:  node scripts/fetch-sources.mjs [--force]
 *
 * Files land in data/raw/. Existing files are kept unless --force is passed, so
 * the build can be re-run offline once the data has been fetched once.
 *
 * Nothing here invents data: it only copies published files and records, for
 * every one of them, the exact URL, the HTTP status, the byte count, the
 * SHA-256 of the bytes we stored, and the time of the fetch. That manifest is
 * data/raw/manifest.json and it is shown inside the app (Sources dialog).
 */
import { mkdir, writeFile, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const FORCE = process.argv.includes('--force');
const UA = 'africa-atlas/1.0 (data build; https://github.com/younus-ms/africa-atlas)';

/* ------------------------------------------------------------------ World Bank */

// Every indicator the app can colour or chart, with the World Bank code.
const WB_INDICATORS = [
  'SP.POP.TOTL',      // population, total
  'EN.POP.DNST',      // population density (people per km² of land area)
  'NY.GDP.MKTP.CD',   // GDP, current US$
  'NY.GDP.PCAP.CD',   // GDP per capita, current US$
  'SP.DYN.LE00.IN',   // life expectancy at birth, total years
  'SP.URB.TOTL.IN.ZS',// urban population, % of total
  'SP.POP.GROW',      // population growth, annual %
  'EG.ELC.ACCS.ZS',   // access to electricity, % of population
  'IT.NET.USER.ZS',   // individuals using the Internet, % of population
  'SH.DYN.MORT',      // under-5 mortality rate, per 1,000 live births
  'AG.LND.FRST.ZS',   // forest area, % of land area
  'AG.SRF.TOTL.K2',   // surface area, km² (used to check the geometry area)
];
const WB_YEARS = '1960:2025';

/* --------------------------------------------------------------- Natural Earth */

const NE_BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const NE_FILES = [
  ['ne_50m_admin_0_countries', 'Country boundaries, 1:50m'],
  ['ne_10m_populated_places', 'Populated places (capitals and major cities), 1:10m'],
  ['ne_50m_rivers_lake_centerlines', 'Rivers, 1:50m'],
  ['ne_50m_lakes', 'Lakes, 1:50m'],
  ['ne_10m_ports', 'Ports, 1:10m'],
  ['ne_10m_airports', 'Airports, 1:10m'],
];

/* ------------------------------------------------------------------- Wikidata */

const LANGS = ['ar', 'en', 'fr', 'pt', 'es', 'sw', 'am', 'ha', 'yo', 'zu', 'so'];
const WD_ENDPOINT = 'https://query.wikidata.org/sparql';

/* --------------------------------------------------------------------- utils */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url, tries = 3, headers = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': UA, accept: '*/*', ...headers },
        signal: AbortSignal.timeout(120000),
      });
      const buf = Buffer.from(await res.arrayBuffer());
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${buf.toString('utf8').slice(0, 200)}`);
      return { buf, status: res.status, url: res.url || url };
    } catch (err) {
      lastErr = err;
      await sleep(1200 * (i + 1));
    }
  }
  throw lastErr;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function exists(p) { try { await stat(p); return true; } catch { return false; } }

const manifest = [];
// keep the original fetch time and hash of files that are already on disk, so a
// rebuild does not pretend the data was downloaded today
let previous = {};
try {
  previous = JSON.parse(await readFile(join(RAW, 'manifest.json'), 'utf8')).files
    .reduce((acc, f) => { acc[f.file] = f; return acc; }, {});
} catch { previous = {}; }
async function download({ id, url, file, kind, note, headers }) {
  const path = join(RAW, file);
  if (!FORCE && (await exists(path))) {
    const buf = await readFile(path);
    const old = previous[file] || {};
    manifest.push({ id, kind, note, url, file, bytes: buf.length, sha256: sha256(buf), http_status: 200, fetched_at: old.fetched_at || null, cached: true });
    console.log(`  cached   ${file} (${(buf.length / 1024).toFixed(0)} KB)`);
    return buf;
  }
  const { buf, status, url: finalUrl } = await getText(url, 3, headers);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, buf);
  manifest.push({ id, kind, note, url, final_url: finalUrl, file, bytes: buf.length, sha256: sha256(buf), http_status: status, fetched_at: new Date().toISOString(), cached: false });
  console.log(`  fetched  ${file} (${(buf.length / 1024).toFixed(0)} KB, HTTP ${status})`);
  return buf;
}

async function sparql(query, id, file, note) {
  const path = join(RAW, file);
  if (!FORCE && (await exists(path))) {
    const buf = await readFile(path);
    const old = previous[file] || {};
    manifest.push({ id, kind: 'wikidata', note, url: WD_ENDPOINT, file, bytes: buf.length, sha256: sha256(buf), http_status: 200, fetched_at: old.fetched_at || null, cached: true, query });
    console.log(`  cached   ${file}`);
    return JSON.parse(buf.toString('utf8'));
  }
  const url = `${WD_ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
  const { buf, status } = await getText(url, 3, { accept: 'application/sparql-results+json' });
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, buf);
  manifest.push({ id, kind: 'wikidata', note, url: WD_ENDPOINT, file, bytes: buf.length, sha256: sha256(buf), http_status: status, fetched_at: new Date().toISOString(), cached: false, query });
  console.log(`  fetched  ${file} (${(buf.length / 1024).toFixed(0)} KB)`);
  return JSON.parse(buf.toString('utf8'));
}

/* ---------------------------------------------------------------------- main */

async function main() {
  await mkdir(RAW, { recursive: true });

  console.log('Natural Earth');
  const neBuffers = {};
  for (const [name, note] of NE_FILES) {
    neBuffers[name] = await download({
      id: name,
      url: NE_BASE + name + '.geojson',
      file: name + '.geojson',
      kind: 'natural-earth',
      note,
    });
  }

  // ISO3 codes of the African countries, read straight out of the boundary file
  // so the World Bank request cannot drift from the map.
  const admin0 = JSON.parse(neBuffers.ne_50m_admin_0_countries.toString('utf8'));
  const africa = admin0.features.filter((f) => f.properties.CONTINENT === 'Africa');
  // Natural Earth files Mauritius and Seychelles under "Seven seas (open
  // ocean)", not under the Africa continent, so they are added by hand: they
  // are African states and belong in the atlas.
  const ISLAND_STATES = ['MUS', 'SYC'];
  const codes = [...new Set([
    ...africa.map((f) => f.properties.ISO_A3 || f.properties.ADM0_A3),
    ...ISLAND_STATES,
  ])]
    // Somaliland is not an ISO country and Western Sahara (ESH) is not in the
    // World Bank's country list at all: asking for either makes the whole
    // request fail, so both are left out here and reported as gaps in the app.
    .filter((c) => /^[A-Z]{3}$/.test(c) && c !== 'SOL' && c !== 'ESH')
    .sort();
  console.log(`  ${africa.length} African features, ${codes.length} ISO3 codes for the World Bank`);

  console.log('World Bank indicators');
  for (const ind of WB_INDICATORS) {
    await download({
      id: ind,
      url: `https://api.worldbank.org/v2/country/${codes.join(';')}/indicator/${ind}?format=json&per_page=20000&date=${WB_YEARS}`,
      file: `worldbank/${ind}.json`,
      kind: 'world-bank',
      note: `WDI ${ind}`,
    });
  }
  console.log('World Bank indicator metadata');
  for (const ind of WB_INDICATORS) {
    await download({
      id: 'meta-' + ind,
      url: `https://api.worldbank.org/v2/indicator/${ind}?format=json`,
      file: `worldbank/meta-${ind}.json`,
      kind: 'world-bank',
      note: `Indicator name, definition and source organisation for ${ind}`,
    });
  }

  console.log('Wikidata labels');
  const values = codes.map((c) => `"${c}"`).join(' ');
  const langs = LANGS.map((l) => `"${l}"`).join(' ');
  await sparql(
    `SELECT ?iso3 ?lang ?label WHERE {
       VALUES ?iso3 { ${values} }
       VALUES ?lang { ${langs} }
       ?c wdt:P298 ?iso3 .
       ?c rdfs:label ?label . FILTER(LANG(?label) = ?lang)
     }`,
    'wikidata-country-labels', 'wikidata/country-labels.json',
    'Country names in the 11 app languages',
  );
  await sparql(
    `SELECT ?iso3 ?cap ?lang ?label WHERE {
       VALUES ?iso3 { ${values} }
       VALUES ?lang { ${langs} }
       ?c wdt:P298 ?iso3 ; wdt:P36 ?cap .
       BIND(STRAFTER(STR(?cap), "entity/") AS ?capq)
       ?cap rdfs:label ?label . FILTER(LANG(?label) = ?lang)
     }`,
    'wikidata-capital-labels', 'wikidata/capital-labels.json',
    'Capital-city names in the 11 app languages',
  );

  // city QIDs come from the Natural Earth places file, so the label query only
  // asks Wikidata about the places the app actually draws
  const places = JSON.parse(neBuffers.ne_10m_populated_places.toString('utf8'));
  const isoSet = new Set(codes);
  const afPlaces = places.features.filter((f) => {
    const p = f.properties;
    return isoSet.has(p.ADM0_A3) || isoSet.has(p.SOV_A3);
  }).filter((f) => {
    const p = f.properties;
    return (p.ADM0CAP === 1 || (p.POP_MAX || 0) >= 500000) && /^Q\d+$/.test(p.WIKIDATAID || '');
  });
  const qids = [...new Set(afPlaces.map((f) => f.properties.WIKIDATAID))];
  console.log(`  ${qids.length} city QIDs from Natural Earth`);
  await sparql(
    `SELECT ?c ?lang ?label WHERE {
       VALUES ?c { ${qids.map((q) => 'wd:' + q).join(' ')} }
       VALUES ?lang { ${langs} }
       ?c rdfs:label ?label . FILTER(LANG(?label) = ?lang)
     }`,
    'wikidata-city-labels', 'wikidata/city-labels.json',
    'City names in the 11 app languages',
  );

  // Somaliland and Western Sahara are drawn but have no ISO 3166-1 alpha-3 code
  // in the Natural Earth file, so they are looked up by Wikidata item instead.
  await sparql(
    `SELECT ?c ?lang ?label WHERE {
       VALUES ?c { wd:Q34754 wd:Q6250 }
       VALUES ?lang { ${langs} }
       ?c rdfs:label ?label . FILTER(LANG(?label) = ?lang)
     }`,
    'wikidata-territory-labels', 'wikidata/territory-labels.json',
    'Names for Somaliland and Western Sahara in the 11 app languages',
  );

  await sparql(
    `SELECT ?c ?cap ?lang ?label WHERE {
       VALUES ?c { wd:Q34754 wd:Q6250 }
       VALUES ?lang { ${langs} }
       ?c wdt:P36 ?cap .
       BIND(STRAFTER(STR(?cap), "entity/") AS ?capq)
       ?cap rdfs:label ?label . FILTER(LANG(?label) = ?lang)
     }`,
    'wikidata-territory-capitals', 'wikidata/territory-capitals.json',
    'Capital names for Somaliland and Western Sahara in the 11 app languages',
  );

  await writeFile(join(RAW, 'manifest.json'), JSON.stringify({
    fetched_at: new Date().toISOString(),
    langs: LANGS,
    worldbank_indicators: WB_INDICATORS,
    worldbank_years: WB_YEARS,
    worldbank_countries: codes,
    files: manifest,
  }, null, 2));

  const bytes = manifest.reduce((s, m) => s + m.bytes, 0);
  console.log(`\n${manifest.length} files, ${(bytes / 1048576).toFixed(1)} MB → data/raw/`);
  console.log('manifest: data/raw/manifest.json');
}

main().catch((e) => { console.error(e); process.exit(1); });
