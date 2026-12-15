// ─────────────────────────────────────────────────────────────────────────────
// Builds us-zip-coordinates.json for locator-embed.html.
//
// Source: US Census Bureau Gazetteer, ZCTA national file (public domain).
//   https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html
//   e.g. https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_zcta_national.zip
//
// Usage (after unzipping the download):
//   node project-embeds/data/build-zip-coordinates.mjs path/to/2025_Gaz_zcta_national.txt
//
// Output: { "00601": [18.181, -66.75], ... } — zip → [lat, lng], 3 decimals (~100 m).
// ZCTAs cover nearly every residential zip; PO-box-only and some military /
// single-building zips are not included.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node build-zip-coordinates.mjs <Gaz_zcta_national.txt>');
  process.exit(1);
}

const lines = readFileSync(input, 'utf8').trim().split(/\r?\n/);
const header = lines.shift().split('|').map((h) => h.trim());
const col = (name) => {
  const index = header.indexOf(name);
  if (index === -1) throw new Error(`Column ${name} not found in ${input}`);
  return index;
};
const ZIP = col('GEOID');
const LAT = col('INTPTLAT');
const LNG = col('INTPTLONG');

const round = (n) => Math.round(n * 1000) / 1000;
const zips = {};
for (const line of lines) {
  const cells = line.split('|');
  const zip = cells[ZIP].trim();
  const lat = parseFloat(cells[LAT]);
  const lng = parseFloat(cells[LNG]);
  if (!/^\d{5}$/.test(zip) || isNaN(lat) || isNaN(lng)) continue;
  zips[zip] = [round(lat), round(lng)];
}

const out = join(dirname(fileURLToPath(import.meta.url)), 'us-zip-coordinates.json');
writeFileSync(out, JSON.stringify(zips));
console.log(`Wrote ${Object.keys(zips).length} zips to ${out}`);
