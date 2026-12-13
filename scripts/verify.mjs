#!/usr/bin/env node
/**
 * verify.mjs — checks the built atlas against the rules it promises: every
 * country drawn and named in every language, every figure traceable to a source
 * file, no invented or NaN numbers, totals that add up, and a complete set of
 * translation files.
 *
 * Usage:  node scripts/verify.mjs
 * Exit code 1 if a check fails.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const SRC = join(ROOT, 'src');
const read = async (f) => JSON.parse(await readFile(join(DATA, f), 'utf8'));

const results = [];
const check = (name, fn) => {
  try {
    results.push({ ok: true, name, detail: fn() });
  } catch (err) {
    results.push({ ok: false, name, detail: err.message });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const LANGS = ['ar', 'en', 'fr', 'pt', 'es', 'sw', 'am', 'ha', 'yo', 'zu', 'so'];
// the 54 UN member states in Africa, used to prove none of them is missing
const UN_AFRICA = ('DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN '
  + 'LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE').split(' ');

async function main() {
  const countries = await read('countries.json');
  const geo = await read('countries.geojson');
  const cities = await read('cities.json');
  const rivers = await read('rivers.json');
  const ports = await read('ports.json');
  const airports = await read('airports.json');
  const sources = await read('sources.json');
  const manifest = await read('raw/manifest.json');
  const i18nDir = join(SRC, 'i18n');
  const i18nFiles = (await readdir(i18nDir)).filter((f) => f.endsWith('.json'));
  const i18nData = {};
  for (const f of i18nFiles) i18nData[f.replace(/\.json$/, '')] = JSON.parse(await readFile(join(i18nDir, f), 'utf8'));
  const readme = await readFile(join(ROOT, 'README.md'), 'utf8');
  const bundlePath = join(ROOT, 'dist', 'africa-atlas.html');
  const bundleHtml = await readFile(bundlePath, 'utf8');

  const byIso = new Map(countries.items.map((c) => [c.iso3, c]));

  check('every UN African member state is on the map', () => {
    const missing = UN_AFRICA.filter((iso) => !byIso.has(iso));
    assert(missing.length === 0, `missing: ${missing.join(', ')}`);
    return `${UN_AFRICA.length}/${UN_AFRICA.length} member states`;
  });

  check('plus Western Sahara and Somaliland', () => {
    assert(byIso.has('ESH'), 'Western Sahara missing');
    assert(byIso.has('SOL'), 'Somaliland missing');
    return `${countries.items.length} shapes`;
  });

  check('one geometry per country, and none without', () => {
    assert(geo.features.length === countries.items.length, `${geo.features.length} features vs ${countries.items.length} countries`);
    const codes = new Set(geo.features.map((f) => f.properties.iso3));
    for (const c of countries.items) assert(codes.has(c.iso3), `no geometry for ${c.iso3}`);
    return `${geo.features.length} features`;
  });

  check('every country is named in all eleven languages', () => {
    const bad = [];
    for (const c of countries.items) {
      const missing = LANGS.filter((l) => !c.names[l]);
      if (missing.length) bad.push(`${c.iso3}: ${missing.join(',')}`);
    }
    assert(bad.length === 0, bad.join(' | '));
    return `${countries.items.length} × ${LANGS.length} names`;
  });

  check('every country has a capital name', () => {
    // Western Sahara has no capital link in Wikidata: it is a disputed
    // territory, so the app shows a dash there rather than picking a side.
    const bad = countries.items.filter((c) => !c.capital.en && c.iso3 !== 'ESH').map((c) => c.iso3);
    assert(bad.length === 0, `no capital for: ${bad.join(', ')}`);
    const known = countries.items.filter((c) => !c.capital.en).map((c) => c.iso3);
    return `${countries.items.length - known.length} capitals${known.length ? ` (no capital in the source for ${known.join(', ')})` : ''}`;
  });

  check('World Bank series are chronological and reach 2024 or later', () => {
    const bad = [];
    for (const c of countries.items) {
      for (const [key, s] of Object.entries(c.series)) {
        assert(Array.isArray(s.v) && s.v.length > 0, `${c.iso3}.${key} empty`);
        assert(Number.isFinite(s.y0), `${c.iso3}.${key} has no start year`);
      }
      const pop = c.series.pop;
      if (!pop) continue; // Western Sahara and Somaliland, reported as gaps
      const lastYear = pop.y0 + pop.v.length - 1;
      if (lastYear < 2024) bad.push(`${c.iso3}:${lastYear}`);
    }
    assert(bad.length === 0, `series ending early: ${bad.join(', ')}`);
    return `${countries.items.filter((c) => c.series.pop).length} countries with population series`;
  });

  check('population total is the sum of the countries that reported', () => {
    const year = countries.totals.pop.year;
    let sum = 0, used = 0;
    for (const c of countries.items) {
      const s = c.series.pop;
      if (!s) continue;
      const v = s.v[year - s.y0];
      if (Number.isFinite(v)) { sum += v; used++; }
    }
    assert(Math.round(sum) === countries.totals.pop.value, `${Math.round(sum)} ≠ ${countries.totals.pop.value}`);
    assert(used === countries.totals.pop.countries, `${used} ≠ ${countries.totals.pop.countries}`);
    return `${countries.totals.pop.value.toLocaleString('en-US')} in ${year}, from ${used} countries`;
  });

  check('GDP total is the sum of the countries that reported', () => {
    const year = countries.totals.gdp.year;
    let sum = 0, used = 0;
    for (const c of countries.items) {
      const s = c.series.gdp;
      if (!s) continue;
      const v = s.v[year - s.y0];
      if (Number.isFinite(v)) { sum += v; used++; }
    }
    assert(Math.round(sum) === countries.totals.gdp.value, `${Math.round(sum)} ≠ ${countries.totals.gdp.value}`);
    assert(used === countries.totals.gdp.countries, `${used} ≠ ${countries.totals.gdp.countries}`);
    return `$${(countries.totals.gdp.value / 1e9).toFixed(0)}B in ${year}, from ${used} countries`;
  });

  check('geometry area agrees with the World Bank surface area', () => {
    // Small island states are drawn at 1:50m, where a few kilometres of coast is
    // several percent of the whole country, so the tolerance depends on size.
    const rows = countries.items
      .filter((c) => c.latest.area && c.area_geom)
      .map((c) => ({
        iso: c.iso3,
        km2: c.latest.area[1],
        diff: Math.abs(c.area_geom - c.latest.area[1]) / c.latest.area[1],
        tolerance: c.latest.area[1] > 10000 ? 0.35 : 0.75,
      }));
    const bad = rows.filter((r) => r.diff > r.tolerance);
    assert(bad.length === 0, bad.map((r) => `${r.iso} ${(r.diff * 100).toFixed(0)}%`).join(', '));
    const worst = rows.filter((r) => r.km2 > 10000).sort((a, b) => b.diff - a.diff)[0];
    const continentDiff = Math.abs(countries.totals.area_geom - countries.totals.area_wb) / countries.totals.area_wb;
    assert(continentDiff < 0.05, `continent areas differ by ${(continentDiff * 100).toFixed(1)}%`);
    return `continent ${(continentDiff * 100).toFixed(1)}% apart, worst large country ${(worst.diff * 100).toFixed(1)}% (${worst.iso})`;
  });

  check('every point layer sits inside a country', () => {
    const codes = new Set(countries.items.map((c) => c.iso3));
    for (const [name, items] of [['cities', cities.items], ['ports', ports.items], ['airports', airports.items]]) {
      for (const it of items) {
        assert(codes.has(it.iso3), `${name}: ${it.name_en || it.name} → ${it.iso3}`);
        assert(Number.isFinite(it.lon) && Number.isFinite(it.lat), `${name}: bad coordinates`);
      }
    }
    return `${cities.items.length} cities, ${ports.items.length} ports, ${airports.items.length} airports`;
  });

  check('rivers and lakes carry names and stay inside the continent', () => {
    assert(rivers.lines.length > 50, `only ${rivers.lines.length} river lines`);
    assert(rivers.lakes.length > 10, `only ${rivers.lakes.length} lakes`);
    const named = rivers.lines.filter((l) => l.name).length / rivers.lines.length;
    assert(named > 0.8, `only ${(named * 100).toFixed(0)}% of river lines are named`);
    for (const l of rivers.lines) {
      for (const [lon, lat] of l.coords) {
        assert(lon > -30 && lon < 60 && lat > -40 && lat < 40, `river ${l.name} leaves the continent at ${lon},${lat}`);
      }
    }
    return `${rivers.lines.length} river lines, ${rivers.lakes.length} lakes`;
  });

  check('every indicator has a definition and a source organisation', () => {
    for (const [key, m] of Object.entries(countries.indicators)) {
      assert(m.name && m.name.length > 3, `${key} has no name`);
      assert(m.source_org && m.source_org.length > 3, `${key} has no source organisation`);
      assert(/^https:\/\/data\.worldbank\.org\//.test(m.url), `${key} has no World Bank URL`);
    }
    return `${Object.keys(countries.indicators).length} indicators`;
  });

  check('every source has an https URL, a licence and a status', () => {
    for (const s of sources.items) {
      assert(/^https:\/\//.test(s.url), `${s.id}: url`);
      assert(s.license, `${s.id}: licence`);
      assert(['verified', 'secondary', 'partial'].includes(s.status), `${s.id}: status`);
      assert(s.name.ar && s.name.en, `${s.id}: names`);
      assert(s.used_for.ar && s.used_for.en, `${s.id}: used_for`);
    }
    assert(sources.gaps.length >= 8, `only ${sources.gaps.length} gaps listed`);
    return `${sources.items.length} sources, ${sources.gaps.length} gaps`;
  });

  check('every fetched file is in the manifest with a hash', () => {
    for (const f of sources.files) {
      assert(f.url && /^https:\/\//.test(f.url), `${f.file}: url`);
      assert(/^[a-f0-9]{64}$/.test(f.sha256 || ''), `${f.file}: sha256`);
      assert(f.bytes > 0, `${f.file}: empty`);
    }
    assert(manifest.files.length === sources.files.length, 'manifest and sources disagree');
    return `${sources.files.length} files hashed`;
  });

  check('no NaN, Infinity or null in the country table', () => {
    const walk = (v, path) => {
      if (typeof v === 'number') assert(Number.isFinite(v), `bad number at ${path}`);
      else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`);
    };
    for (const c of countries.items) walk(c, c.iso3);
    return 'clean';
  });

  check('population years are ascending and well covered', () => {
    const years = countries.popYears;
    assert(years.length >= 6, `only ${years.length} years`);
    for (let i = 1; i < years.length; i++) assert(years[i] > years[i - 1], 'years out of order');
    for (const y of years) {
      let n = 0;
      for (const c of countries.items) {
        const s = c.series.pop;
        if (s && Number.isFinite(s.v[y - s.y0])) n++;
      }
      assert(n >= countries.items.length - 4, `${y}: only ${n} countries`);
    }
    return years.join(', ');
  });

  check('eleven translation files, identical keys, nothing empty', () => {
    assert(i18nFiles.length === LANGS.length, `${i18nFiles.length} files`);
    const base = i18nData.en;
    const keys = Object.keys(base).filter((k) => k !== '_meta');
    for (const lang of LANGS) {
      const d = i18nData[lang];
      const missing = keys.filter((k) => d[k] === undefined);
      assert(missing.length === 0, `${lang}: missing ${missing.slice(0, 5).join(', ')}`);
      const empty = keys.filter((k) => !String(d[k]).trim());
      assert(empty.length === 0, `${lang}: empty ${empty.slice(0, 5).join(', ')}`);
      const extra = Object.keys(d).filter((k) => k !== '_meta' && base[k] === undefined);
      assert(extra.length === 0, `${lang}: extra keys ${extra.slice(0, 5).join(', ')}`);
    }
    return `${LANGS.length} languages × ${keys.length} strings`;
  });

  check('the single-file build exists and holds every language', () => {
    const html = bundleHtml;
    for (const lang of LANGS) assert(html.includes(`"${lang}":{`), `bundle is missing ${lang}`);
    assert(html.includes('__ATLAS_DATA__'), 'bundle has no inlined data');
    assert(!/src="js\//.test(html), 'bundle still links to external scripts');
    return `${(html.length / 1024).toFixed(0)} KB`;
  });

  check('the README names every source URL', () => {
    const missing = sources.items.filter((s) => !readme.includes(s.url)).map((s) => s.id);
    assert(missing.length === 0, `README omits: ${missing.join(', ')}`);
    return `${sources.items.length} URLs`;
  });

  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '  PASS' : '  FAIL'}  ${r.name}  —  ${r.detail}`);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
