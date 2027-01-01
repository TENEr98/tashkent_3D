// Downloads raw OpenStreetMap data and settlement history for Tashkent into data-cache/, two files per grid cell.
// Cells already on disk are skipped: delete data-cache/ to refresh the city.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';

const [south, west, north, east] = [41.16, 69.11, 41.43, 69.42];
const GRID = 4;
// The main server refuses clients that ask too much; OVERPASS_URL switches to a mirror.
const HOST = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const OUT = new URL('../../data-cache/', import.meta.url);

const query = (bbox: string, what: string) => `[out:json][timeout:170][maxsize:1000000000][bbox:${bbox}];
(${what});
out geom qt;`;

const CITY = `
  wr[building]; wr["building:part"];
  way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)(_link)?$"];
  way[railway~"^(rail|light_rail)$"];
  way[waterway~"^(river|canal|stream)$"];
  wr[natural~"^(water|wood|scrub)$"];
  wr[leisure~"^(park|garden|pitch|golf_course)$"];
  wr[landuse~"^(grass|forest|cemetery|recreation_ground|orchard)$"];
  node[natural=tree];
  nwr[name][~"^(amenity|shop|tourism|railway|leisure|historic|place|office)$"~"."];
`;
const STREET = `
  way[highway~"^(footway|path|steps|cycleway)$"];
  node[highway=crossing];
`;

const METRO = `
  relation[route=subway];
  node[station=subway];
  node[railway=subway_entrance];
`;

const PLACES = `
  nwr[amenity=place_of_worship];
  nwr[building~"^(mosque|church|cathedral|chapel|synagogue|temple)$"];
  nwr[historic~"^(monument|memorial|statue|mausoleum|tomb|castle|madrasa|building)$"];
  nwr[tourism=artwork]; nwr[man_made=obelisk]; nwr[memorial];
  nwr[amenity~"^(fountain|bench|waste_basket)$"];
  nwr[leisure~"^(playground|park|garden)$"];
  nwr[attraction]; nwr[tourism~"^(theme_park|zoo|attraction)$"];
  node[barrier=gate];
  way[natural=tree_row]; way[barrier=hedge]; nwr[landuse=flowerbed];
  way[highway~"^(pedestrian|footway)$"][area=yes];
`;
const PARKS = `
  nwr[leisure~"^(swimming_pool|swimming_area|water_park|miniature_golf|bandstand|fitness_station|marina)$"];
  nwr[attraction]; way[roller_coaster]; way[aerialway];
  way[railway~"^(miniature|narrow_gauge|monorail)$"];
  nwr[tourism~"^(theme_park|zoo|aquarium)$"];
  nwr[amenity~"^(theatre|boat_rental)$"];
`;
const TRANSPORT = `
  relation[route=bus];
  node[highway=bus_stop];
  way[aeroway~"^(runway|taxiway|apron)$"];
`;

mkdirSync(OUT, { recursive: true });
const jobs: { file: string; bbox: string; what: string }[] = [{ file: 'metro.json', bbox: [south, west, north, east].join(), what: METRO }, { file: 'places.json', bbox: [south, west, north, east].join(), what: PLACES }, { file: 'fun.json', bbox: [south, west, north, east].join(), what: 'nwr[attraction];nwr[advertising];nwr[tourism=theme_park];way["roller_coaster"];' }, { file: 'parks.json', bbox: [south, west, north, east].join(), what: PARKS }, { file: 'signals.json', bbox: [south, west, north, east].join(), what: 'node[highway=traffic_signals];' }, { file: 'transport.json', bbox: [south, west, north, east].join(), what: TRANSPORT }];
for (let row = 0; row < GRID; row++) {
  for (let col = 0; col < GRID; col++) {
    const lat = (i: number) => (south + ((north - south) * i) / GRID).toFixed(5);
    const lon = (i: number) => (west + ((east - west) * i) / GRID).toFixed(5);
    const bbox = [lat(row), lon(col), lat(row + 1), lon(col + 1)].join();
    jobs.push({ file: `${row}_${col}.json`, bbox, what: CITY }, { file: `${row}_${col}.street.json`, bbox, what: STREET });
  }
}

// Year each place was first built up, 1985-2015: WSF Evolution, DLR, CC BY 4.0.
const WSF = new URL('wsf/evolution.tif', OUT);
if (!existsSync(WSF)) {
  const res = await fetch('https://download.geoservice.dlr.de/WSF_EVO/files/WSFevolution_v1_68_40.tif');
  if (!res.ok) throw new Error(`WSF: HTTP ${res.status}`);
  mkdirSync(new URL('wsf/', OUT), { recursive: true });
  writeFileSync(WSF, Buffer.from(await res.arrayBuffer()));
}

async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const target = new URL(job.file, OUT);
    if (existsSync(target)) continue;
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(HOST, {
          method: 'POST',
          headers: { 'User-Agent': 'city-model-builder/1.0' },
          body: new URLSearchParams({ data: query(job.bbox, job.what) }),
          signal: AbortSignal.timeout(200_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const data = JSON.parse(text);
        // Overpass reports a timeout or memory limit as a 200 with a remark and partial data.
        if (data.remark) throw new Error(data.remark);
        writeFileSync(new URL(`${job.file}.tmp`, OUT), text);
        renameSync(new URL(`${job.file}.tmp`, OUT), target);
        console.log(job.file, data.elements.length, 'elements', (text.length / 1e6).toFixed(1), 'MB');
        break;
      } catch (error) {
        console.log(job.file, 'attempt', attempt, String(error));
        if (attempt === 6) throw error;
        await new Promise(r => setTimeout(r, attempt * 8000));
      }
    }
  }
}
// Two parallel requests is what the public server allows one client.
await Promise.all([worker(), worker()]);
