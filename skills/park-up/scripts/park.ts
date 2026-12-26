#!/usr/bin/env bun
// Live lookups for the park-up skill. No dependencies: runs under bun, or node 23.6+.
//   park.ts find <"place name" | lat,lon> [--km 10] [--limit 12]
//   park.ts reviews <park4night id> [<id> ...]   (5 at most)
//   park.ts look <lat,lon> [<lat,lon> ...] [--from <"place name" | lat,lon>] [--out dir]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

type P = { lat: number; lon: number };
type El = { type: string; id: number; lat?: number; lon?: number; center?: P; geometry?: P[]; members?: { role: string; geometry?: P[] }[]; tags?: Record<string, string> };

const HEADERS = { "User-Agent": "park-up-skill/1.0", Accept: "*/*" };
const HOME = join(homedir(), ".claude/park-up");
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer";
const QLD = "https://spatial-img.information.qld.gov.au/arcgis/rest/services";
const NSW = "https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer";
const SIGNS = "https://data.brisbane.qld.gov.au/api/explore/v2.1/catalog/datasets/parking-sign-locations/records";
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const P4N = "https://guest.park4night.com/services/V4.1";
const HOMES = /^(house|detached|semidetached_house|terrace|residential|apartments|bungalow|dormitory|farm|static_caravan|cabin|houseboat)$/;

const warnings: string[] = [];
const fail = (what: string) => (e: unknown) => { warnings.push(`${what}: ${e instanceof Error ? e.message : e}`); return null; };

async function get(url: string, params: Record<string, string | number> = {}, seconds = 15): Promise<Response> {
  const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  let last: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(q ? `${url}?${q}` : url, { headers: HEADERS, signal: AbortSignal.timeout(seconds * 1000) });
      if (res.ok) return res;
      last = new Error(`HTTP ${res.status}`);
    } catch (e) { last = e; }
  }
  throw last;
}
const json = async (url: string, params?: Record<string, string | number>): Promise<any> => (await get(url, params)).json();

/** Overpass servers are often busy, so each mirror joins the race 6 s after the last, and the first good answer wins. */
async function overpass(query: string): Promise<El[]> {
  const race = new AbortController();
  const ask = async (url: string, wait: number) => {
    await new Promise((r) => setTimeout(r, wait));
    race.signal.throwIfAborted();
    const res = await fetch(url, { method: "POST", headers: HEADERS, body: new URLSearchParams({ data: query }), signal: AbortSignal.any([race.signal, AbortSignal.timeout(35_000)]) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json() as { remark?: string; elements: El[] };
    if (/error/i.test(body.remark ?? "")) throw new Error(body.remark);
    return body.elements;
  };
  try { return await Promise.any(OVERPASS.map((url, i) => ask(url, i * 6000))); }
  catch (e) { throw new Error(`Overpass: ${(e as AggregateError).errors.map((x) => x.message ?? x).join("; ")}`); }
  finally { race.abort(); }
}

// --- geometry, on a flat plane around a point: fine at these distances ---

const RAD = Math.PI / 180;
const xy = (p: P, o: P): [number, number] => [(p.lon - o.lon) * 111_320 * Math.cos(o.lat * RAD), (p.lat - o.lat) * 110_574];
export const metres = (a: P, b: P) => Math.hypot(...xy(a, b));
export function toShape(p: P, shape: P[]): number {
  if (shape.length === 1) return metres(p, shape[0]!);
  let best = Infinity;
  for (let i = 1; i < shape.length; i++) {
    const [ax, ay] = xy(shape[i - 1]!, p), [bx, by] = xy(shape[i]!, p), dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
/** An area as its boundary lines (a multipolygon has several, in any order), with its bounds for skipping far ones. */
export type Area = { lines: P[][]; s: number; w: number; n: number; e: number };
export function area(lines: P[][]): Area {
  const a = { lines, s: Infinity, w: Infinity, n: -Infinity, e: -Infinity };
  for (const l of lines) for (const p of l) { a.s = Math.min(a.s, p.lat); a.n = Math.max(a.n, p.lat); a.w = Math.min(a.w, p.lon); a.e = Math.max(a.e, p.lon); }
  return a;
}
/** Counts boundary crossings over every line, so holes and split outlines need no joining up. */
export function inside(p: P, a: Area): boolean {
  if (p.lat < a.s || p.lat > a.n || p.lon < a.w || p.lon > a.e) return false;
  let hit = false;
  for (const l of a.lines) for (let i = 1; i < l.length; i++) {
    const u = l[i - 1]!, v = l[i]!;
    if ((u.lat > p.lat) !== (v.lat > p.lat) && p.lon < (v.lon - u.lon) * (p.lat - u.lat) / (v.lat - u.lat) + u.lon) hit = !hit;
  }
  return hit;
}
/** Metres to the nearest of these areas, 0 inside one, or `cap` if none is nearer. */
export function toAreas(p: P, areas: Area[], cap: number): number {
  let best = cap;
  for (const a of areas) {
    const box = { lat: Math.max(a.s, Math.min(a.n, p.lat)), lon: Math.max(a.w, Math.min(a.e, p.lon)) };
    if (metres(p, box) >= best) continue;
    if (inside(p, a)) return 0;
    for (const l of a.lines) best = Math.min(best, toShape(p, l));
  }
  return best;
}
const middle = (e: El): P => e.lat != null ? { lat: e.lat, lon: e.lon! } : e.center ?? (() => {
  const g = e.geometry!;
  // A closed outline's middle is its centroid; a road's is the vertex halfway along, which is on the road.
  const closed = g.length > 2 && g[0]!.lat === g.at(-1)!.lat && g[0]!.lon === g.at(-1)!.lon;
  return closed ? { lat: g.reduce((s, x) => s + x.lat, 0) / g.length, lon: g.reduce((s, x) => s + x.lon, 0) / g.length } : g[Math.floor(g.length / 2)]!;
})();
const shapeOf = (e: El): P[] => e.geometry ?? [middle(e)];
const round = (p: P) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
const links = (p: P) => ({
  maps: `https://www.google.com/maps/search/?api=1&query=${round(p)}`,
  streetview: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${round(p)}`,
});
const KEEP = ["access", "fee", "surface", "maxstay", "opening_hours", "caravans", "motorhome", "tents", "toilets", "shower", "drinking_water", "website", "description", "operator", "lit", "capacity", "maxheight", "maxlength", "locked", "motor_vehicle", "sanitary_dump_station"];
const facts = (t: Record<string, string> = {}) => Object.fromEntries(Object.entries(t).filter(([k]) => KEEP.includes(k)));

// --- find ---

async function locate(where: string): Promise<P & { name?: string }> {
  const m = where.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) {
    const p = { lat: Number(m[1]), lon: Number(m[2]) };
    if (Math.abs(p.lat) > 90) throw new Error("coordinates go lat,lon");
    return p;
  }
  const [hit] = await json("https://nominatim.openstreetmap.org/search", { q: where, format: "jsonv2", limit: 1, countrycodes: "au" });
  if (!hit) throw new Error(`no place found for "${where}"`);
  return { lat: Number(hit.lat), lon: Number(hit.lon), name: hit.display_name };
}

/** The next nights, 6 pm to 6 am: a calendar day's minimum is the wrong night's for half of them. */
async function nights(p: P) {
  const f = await json("https://api.open-meteo.com/v1/forecast", {
    latitude: p.lat.toFixed(2), longitude: p.lon.toFixed(2), timezone: "auto", forecast_days: 7,
    hourly: "temperature_2m,relative_humidity_2m,precipitation,wind_gusts_10m,wind_direction_10m", daily: "sunrise,sunset",
  });
  const h = f.hourly;
  return f.daily.time.slice(0, -1).map((date: string, i: number) => {
    const span = (key: string) => (h[key] as number[]).slice(i * 24 + 18, i * 24 + 31), at9 = i * 24 + 21;
    return {
      night_of: date, sunset: f.daily.sunset[i].slice(11), next_sunrise: f.daily.sunrise[i + 1].slice(11),
      at_9pm: { c: h.temperature_2m[at9], humidity_pct: h.relative_humidity_2m[at9], wind_from_deg: h.wind_direction_10m[at9] },
      low_c: Math.min(...span("temperature_2m")), rain_mm: +span("precipitation").reduce((a, b) => a + b, 0).toFixed(1), gust_kmh: Math.max(...span("wind_gusts_10m")),
    };
  });
}

/** Free-flow drive time from one place to each of these, in one request. */
async function drives(from: P, to: P[]): Promise<{ minutes: number; km: number }[]> {
  const at = [from, ...to].map((p) => `${p.lon},${p.lat}`).join(";");
  const r = await json(`https://router.project-osrm.org/table/v1/driving/${at}`, { sources: 0, annotations: "duration,distance" });
  return to.map((_, i) => ({ minutes: Math.round(r.durations[0][i + 1] / 60), km: +(r.distances[0][i + 1] / 1000).toFixed(1) }));
}

async function saved(o: P, km: number) {
  let text: string;
  try { text = await readFile(join(HOME, "places.jsonl"), "utf8"); } catch { warnings.push(`no saved places at ${HOME}/places.jsonl`); return []; }
  return text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l))
    .map((x) => ({ ...x, km: +(metres(o, x) / 1000).toFixed(1) })).filter((x) => x.km <= km).sort((a, b) => a.km - b.km);
}

// --- park4night: its app's own feed, unofficial. One search a run, reviews for a few places, nothing stored. ---

/** Types someone can sleep at. The rest are day parking, service points and the like. */
const SLEEP: Record<string, string> = {
  PN: "surrounded by nature", P: "parking, day and night", AR: "rest area", APN: "picnic area", OR: "off-road (4x4)", PSS: "motorhome parking, no services",
  ACC_G: "free motorhome area", ACC_P: "paid motorhome area", ACC_PR: "private car park for campers", F: "farm", C: "camping", EP: "homestay",
};

/** The 100 or so nearest places. */
async function park4night(o: P): Promise<any[]> {
  const r = await json(`${P4N}/lieuxGetFilter.php`, { latitude: o.lat.toFixed(4), longitude: o.lon.toFixed(4) });
  if (!Array.isArray(r.lieux)) throw new Error("unexpected answer");
  return r.lieux.map((x: any) => {
    const p = { lat: Number(x.latitude), lon: Number(x.longitude) }, set = (v: string) => v && Number(v) !== 0 ? v : undefined;
    return {
      id: Number(x.id), title: [x.titre, x.name].filter(Boolean).join(" / "), type: SLEEP[x.code] ?? (x.code === "PJ" ? "day only" : x.code), sleep: x.code in SLEEP,
      at: round(p), km: +(metres(o, p) / 1000).toFixed(1), rating: set(x.note_moyenne) && Number(x.note_moyenne), reviews: Number(x.nb_commentaires ?? 0),
      free: x.prix_stationnement ? /gratuit|free|^0\b/i.test(x.prix_stationnement) : /^(PN|P|AR|APN|OR|PSS|ACC_G)$/.test(x.code), cost: x.prix_stationnement || undefined, max_height_m: set(x.hauteur_limite), spaces: set(x.nb_places), toilet: x.wc_public === "1" || undefined, water: x.point_eau === "1" || undefined,
      added: x.date_creation?.slice(0, 10), description: x.description_en || x.description_fr || undefined, url: `https://park4night.com/en/place/${x.id}`,
    };
  });
}

async function reviews(id: string) {
  const r = await json(`${P4N}/commGet.php`, { lieu_id: id });
  return {
    id: Number(id), url: `https://park4night.com/en/place/${id}`,
    reviews: (r.commentaires ?? []).map((c: any) => ({ date: c.date_creation?.slice(0, 10), rating: Number(c.note), vehicle: c.type_vehicule === "NC" ? undefined : c.type_vehicule, text: c.commentaire }))
      .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).slice(0, 15),
  };
}

/** A rating pulled towards 3 until enough people agree, so one lone 5 doesn't beat a 4.5 from thirty. */
export const trusted = (rating: number | undefined, count: number) => ((rating ?? 3) * count + 3 * 3) / (count + 3);

async function find(where: string, km: number, limit: number) {
  const o = await locate(where), at = `(around:${km * 1000},${o.lat},${o.lon})`;
  // Kerbs and land use are only searched close in: they are dense, and a wide search times out.
  const closeKm = Math.min(km, 5), near = `(around:${closeKm * 1000},${o.lat},${o.lon})`;
  const [places, mine, weather, p4n] = await Promise.all([
    overpass(`[out:json][timeout:50];(nwr[tourism~"^(camp_site|caravan_site)$"]${at};nwr[highway=rest_area]${at};nwr[amenity=parking]${at};` +
      `nwr[amenity~"^(toilets|shower|drinking_water)$"]${at};);out tags center;`),
    saved(o, Math.max(km, 25)), nights(o).catch(fail("forecast")), park4night(o).catch(fail("park4night (send the user to the app instead)")),
  ]);
  const land = await overpass(`[out:json][timeout:50];(wr[landuse~"^(residential|industrial|commercial|retail)$"]${near};wr[leisure~"^(park|nature_reserve)$"]${near};wr[natural=wood]${near};` +
    `way[highway~"^(residential|unclassified|tertiary)$"][name]${near};);out tags geom;`).catch(fail("land use and kerbs")) ?? [];

  const areas = (test: (t: Record<string, string>) => unknown) => land.filter((e) => e.tags && test(e.tags))
    .map((e) => area(e.members ? e.members.flatMap((m) => m.geometry ? [m.geometry] : []) : [e.geometry ?? []]));
  const residential = areas((t) => t.landuse === "residential"), industrial = areas((t) => t.landuse === "industrial");
  const shops = areas((t) => /^(commercial|retail)$/.test(t.landuse ?? "")), green = areas((t) => t.leisure || t.natural);
  const within = (p: P, all: Area[]) => all.some((a) => inside(p, a));
  const amenities = places.filter((e) => /^(toilets|shower|drinking_water)$/.test(e.tags?.amenity ?? "") && !/^(private|customers|no)$/.test(e.tags?.access ?? ""));
  const nearest = (p: P, kind: string) => {
    const d = Math.min(...amenities.filter((a) => a.tags!.amenity === kind).map((a) => metres(p, middle(a))));
    return d < 3000 ? Math.round(d / 10) * 10 : null;
  };
  /** The park4night entry at a spot, day-only ones included: its reviews say whether people get moved on. */
  const listed = (p: P) => {
    const hits = (p4n ?? []).map((x) => { const [lat, lon] = x.at.split(",").map(Number); return { x, m: Math.round(metres(p, { lat, lon })) }; }).filter((h) => h.m <= 150).sort((a, b) => a.m - b.m);
    return hits.length ? { id: hits[0]!.x.id, type: hits[0]!.x.type, rating: hits[0]!.x.rating, reviews: hits[0]!.x.reviews, metres: hits[0]!.m } : undefined;
  };
  const describe = (e: El, extra: object = {}) => {
    const p = middle(e), d = metres(o, p), known = land.length > 0 && d <= closeKm * 1000;
    return {
      name: e.tags?.name ?? null, also: [e.tags?.alt_name, e.tags?.official_name, e.tags?.old_name].filter((n): n is string => !!n), at: round(p), km: +(d / 1000).toFixed(1), toilet_m: nearest(p, "toilets"), ...facts(e.tags),
      // Null when land use is unknown, past the close-in search or if it failed: that isn't the same as no homes.
      residential_m: known ? Math.round(toAreas(p, residential, 500)) : null, in_shops: known && within(p, shops) || null, park4night: listed(p), ...extra,
    };
  };
  const closest = (a: { km: number }, b: { km: number }) => a.km - b.km;
  /** The first of each cluster: OSM often maps one place as several. */
  const distinct = <T extends { at: string; name: string | null; also?: string[] }>(all: T[], apart: number) => {
    const kept: { x: T; p: P }[] = [];
    for (const x of all) {
      const [lat, lon] = x.at.split(",").map(Number) as [number, number], p = { lat, lon };
      const same = kept.find((k) => metres(k.p, p) < apart)?.x;
      if (!same) kept.push({ x, p });
      else if (!same.name) same.name = x.name;
      else if (x.name && x.name !== same.name && !same.also?.includes(x.name)) same.also = [...same.also ?? [], x.name];
    }
    return kept.map((k) => k.x);
  };
  const top = <T,>(all: T[], n = limit) => ({ total: all.length, shown: Math.min(all.length, n), items: all.slice(0, n) });

  const worth = (x: any) => trusted(x.rating, x.reviews) - x.km / 25;
  const slept = (p4n ?? []).filter((x) => x.sleep && x.km <= Math.max(km, 25)).sort((a, b) => worth(b) - worth(a));

  const open = (e: El) => !/^(private|customers|no|permit|residents)$/.test(e.tags?.access ?? "");
  const stays = places.filter((e) => e.tags?.tourism || e.tags?.highway).filter(open).map((e) => describe(e, { kind: e.tags!.tourism ?? "rest_area" })).sort(closest);
  const parking = places.filter((e) => e.tags?.amenity === "parking" && open(e) && !/underground|multi-storey|rooftop/.test(e.tags.parking ?? "")).map((e) => describe(e));
  const kerbs = new Map<string, any>();
  for (const e of land) {
    if (!e.tags?.highway || !e.geometry) continue;
    const p = middle(e), key = e.tags.name!;
    if (within(p, residential) || within(p, shops)) continue;
    const facing = within(p, industrial) ? "industrial"
      : toAreas(p, green, 25) < 25 ? "park or bush" : null;
    if (facing && !kerbs.has(key)) kerbs.set(key, describe(e, { facing, road: e.tags.highway }));
  }
  // Seclusion first, as distance from homes; then how near it is to where they want to be.
  // Homes line most roads tagged residential even where the land isn't mapped as such.
  const score = (x: any) => (x.road === "residential" && x.facing !== "industrial" ? 300 : 0) + (x.in_shops ? 1000 : 0) + (x.fee === "yes" || x.maxstay ? 1000 : 0) - (x.residential_m ?? 150) + x.km * 20;
  const ranked = (all: any[]) => distinct(all.sort((a, b) => score(a) - score(b)), 100);
  return {
    centre: { name: o.name, at: round(o) }, searched_km: km, kerbs_searched_km: closeKm, nights: weather,
    saved_places: mine.map((x) => ({ ...x, park4night: listed(x) })),
    park4night: p4n && { free: top(slept.filter((x) => x.free)), paid: top(slept.filter((x) => !x.free), 6) },
    stays: top(distinct(stays, 200), limit * 2), parking: top(ranked(parking)), kerbs: top(ranked([...kerbs.values()])),
    warnings,
  };
}

// --- look ---

const merc = (p: P): [number, number] => [p.lon * 20037508.34 / 180, Math.log(Math.tan((90 + p.lat) * RAD / 2)) / Math.PI * 20037508.34];

async function image(url: string, p: P, across: number, file: string, px = 1000): Promise<string | null> {
  const [x, y] = merc(p), r = across / 2 / Math.cos(p.lat * RAD);
  const res = await get(url, { bbox: [x - r, y - r, x + r, y + r].join(","), bboxSR: 3857, imageSR: 3857, size: `${px},${px}`, format: "jpg", f: "image" });
  const body = Buffer.from(await res.arrayBuffer());
  if (!res.headers.get("content-type")?.startsWith("image/")) throw new Error("no image returned");
  // Outside its coverage a service returns a flat blank, which compresses to almost nothing.
  if (body.length < px * 25) throw new Error("no coverage here");
  await writeFile(file, body);
  return file;
}

/** Esri has no finest-zoom tiles in places and answers 500 there; asking for fewer pixels uses a coarser zoom. */
const esri = (p: P, across: number, file: string) => image(`${ESRI}/export`, p, across, file)
  .catch(() => image(`${ESRI}/export`, p, across, file, 500)).catch(() => image(`${ESRI}/export`, p, across, file, 300));

async function captured(p: P): Promise<string | null> {
  const r = await json(`${ESRI}/identify`, {
    geometry: `${p.lon},${p.lat}`, geometryType: "esriGeometryPoint", sr: 4326, layers: "all", tolerance: 1, returnGeometry: "false",
    mapExtent: [p.lon - .001, p.lat - .001, p.lon + .001, p.lat + .001].join(","), imageDisplay: "1000,1000,96", f: "json",
  });
  const dates = (r.results ?? []).map((x: any) => String(x.attributes["DATE (YYYYMMDD)"] ?? x.attributes.SRC_DATE ?? "")).filter((d: string) => /^\d{8}$/.test(d)).sort();
  const d = dates.at(-1);
  return d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : null;
}

async function slope(p: P) {
  const step = 10 / 111_320, k = 1 / Math.cos(p.lat * RAD);
  const points = [[p.lon, p.lat], [p.lon - step * k, p.lat], [p.lon + step * k, p.lat], [p.lon, p.lat - step], [p.lon, p.lat + step]];
  const r = await json(`${QLD}/Elevation/QldDem/ImageServer/getSamples`, {
    geometry: JSON.stringify({ points, spatialReference: { wkid: 4326 } }), geometryType: "esriGeometryMultipoint", returnFirstValueOnly: "true", f: "json",
  });
  const v: number[] = [];
  for (const s of r.samples ?? []) v[s.locationId] = Number(s.value);
  if (v.filter(Number.isFinite).length < 5) return null;
  const pct = (a: number, b: number) => +(Math.abs(a - b) / 20 * 100).toFixed(1);
  return { elevation_m: +v[0]!.toFixed(1), east_west_pct: pct(v[1]!, v[2]!), north_south_pct: pct(v[3]!, v[4]!) };
}

async function signs(p: P) {
  const { results } = await json(SIGNS, { where: `within_distance(geo_point_2d, geom'POINT(${p.lon} ${p.lat})', 80m)`, limit: 40 });
  return (results as any[]).map((r) => ({
    street: r.street, restriction: r.parkingrestrictiontype, when: r.parkingrestrictiondaysandtimes, text: r.parkingrestrictiondescription,
    arrow: r.signdirection, metres: Math.round(metres(p, r.geo_point_2d)),
  })).sort((a, b) => a.metres - b.metres);
}

const REACH = 150;

/** Everything mapped around all the spots in one request: a request each gets the later ones refused. */
function surroundings(spots: P[]): Promise<El[]> {
  const around = spots.map((p) => {
    const a = `(around:${REACH},${p.lat},${p.lon})`;
    return `way[building]${a};nwr[barrier~"gate|bollard|chain|block|height_restrictor"]${a};way[highway]${a};nwr[amenity~"^(parking|toilets|school|kindergarten|childcare|pub|bar)$"]${a};` +
      `nwr[tourism]${a};way[railway=rail]${a};way[waterway]${a};`;
  }).join("");
  return overpass(`[out:json][timeout:40];(${around});out tags geom;`);
}

async function look(p: P, out: string, mapped: Promise<El[] | null>, drive: { minutes: number; km: number } | undefined) {
  const dir = join(out, `spot_${round(p).replace(",", "_")}`), warnings: string[] = [];
  const fail = (what: string) => (e: unknown) => { warnings.push(`${what}: ${e instanceof Error ? e.message : e}`); return null; };
  await mkdir(dir, { recursive: true });
  // The state border runs along about -28.2 at the coast and -29 inland.
  const inQld = p.lat > (p.lon > 152 ? -28.3 : -29.2) && p.lon > 138, inNsw = p.lat < -28.1 && p.lat > -37.6 && p.lon > 141;
  const inBrisbane = p.lat > -27.7 && p.lat < -27.0 && p.lon > 152.65 && p.lon < 153.5;
  const [wide, close, qld, nsw, date, ground, plates, els] = await Promise.all([
    esri(p, 500, join(dir, "wide.jpg")).catch(fail("wide image")),
    esri(p, 160, join(dir, "close.jpg")).catch(fail("close image")),
    inQld ? image(`${QLD}/Basemaps/LatestStateProgram_AllUsers/ImageServer/exportImage`, p, 160, join(dir, "close-qld.jpg")).catch(fail("QLD aerial")) : null,
    inNsw ? image(`${NSW}/export`, p, 160, join(dir, "close-nsw.jpg")).catch(fail("NSW aerial")) : null,
    captured(p).catch(fail("image date")),
    inQld ? slope(p).catch(fail("slope")) : null,
    inBrisbane ? signs(p).catch(fail("Brisbane signs")) : null,
    mapped,
  ]);
  const near = (test: (t: Record<string, string>) => unknown, pick: (t: Record<string, string>) => object, n = 8) => els === null ? null : els
    .filter((e) => e.tags && test(e.tags) && (e.lat != null || e.geometry)).map((e) => ({ ...pick(e.tags!), metres: Math.round(e.tags!.building && inside(p, area([shapeOf(e)])) ? 0 : toShape(p, shapeOf(e))) }))
    .filter((x) => x.metres <= REACH).sort((x, y) => x.metres - y.metres).slice(0, n);
  return {
    at: round(p), drive, ...links(p),
    images: { note: "The pin is the exact centre of every image; north is up.", wide_500m: wide, close_160m: close, qld_160m: qld, nsw_160m: nsw, esri_captured: date },
    homes: near((t) => HOMES.test(t.building ?? ""), (t) => ({ building: t.building })),
    other_buildings: near((t) => t.building && !HOMES.test(t.building), (t) => ({ building: t.building, name: t.name })),
    roads: near((t) => t.highway && !/footway|path|steps|cycleway/.test(t.highway), (t) => ({ highway: t.highway, name: t.name, oneway: t.oneway, surface: t.surface, access: t.access, maxspeed: t.maxspeed, maxheight: t.maxheight })),
    barriers: near((t) => t.barrier, (t) => ({ barrier: t.barrier, maxheight: t.maxheight, locked: t.locked, access: t.access })),
    around: near((t) => t.amenity || t.tourism || t.railway || t.waterway, (t) => ({ what: t.amenity ?? t.tourism ?? t.railway ?? t.waterway, name: t.name, ...facts(t) })),
    slope: ground, brisbane_signs_80m: plates, warnings,
  };
}

// --- command line ---

async function main(argv: string[]) {
  const opt = (name: string, fallback: string) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1] ?? fallback; };
  const km = Number(opt("km", "10")), limit = Number(opt("limit", "12")), out = opt("out", join(tmpdir(), "park-up"));
  const from = opt("from", ""), [command, ...rest] = argv;
  if (!/^(find|look|reviews)$/.test(command ?? "") || !rest.length || (command === "reviews" && (rest.length > 5 || !rest.every((x) => /^\d+$/.test(x)))) || !(km > 0) || !(limit > 0)) {
    console.error('usage: park.ts find <"place" | lat,lon> [--km 10] [--limit 12]\n       park.ts reviews <park4night id> [... up to 5]\n       park.ts look <lat,lon> [<lat,lon> ...] [--from <"place" | lat,lon>] [--out dir]');
    process.exit(2);
  }
  let answer: unknown;
  if (command === "find") answer = await find(rest.join(" "), km, limit);
  else if (command === "reviews") answer = await Promise.all(rest.map(reviews));
  else {
    const spots = await Promise.all(rest.map(locate));
    const mapped = surroundings(spots).catch(fail("OSM surroundings (homes, roads and barriers unknown)"));
    const driven = from ? await locate(from).then((o) => drives(o, spots)).catch(fail("drive times")) : null;
    answer = { spots: await Promise.all(spots.map((p, i) => look(p, out, mapped, driven?.[i]))), warnings };
  }
  console.log(JSON.stringify(answer, (key, v) => (key === "also" && !v?.length) || (key === "drive" && !v) ? undefined : v, 1));
}
if (process.argv[1]?.endsWith("park.ts")) await main(process.argv.slice(2));
