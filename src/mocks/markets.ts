import { jobs } from "./jobs";
import { marketCoords } from "./market-coords";

export interface Market {
  slug: string;
  name: string; // display label, e.g. "Lakewood, NJ"
  city: string;
  state: string; // 2-letter state
  zips: string[];
  whatsappGroup: string; // internal only — never shown to employers
  lat: number;
  lng: number;
}

const raw = `Airmont, NY|Atlanta, GA|Aventura, FL|Bala Cynwyd, PA|Baltimore, MD|Belle Harbor, NY|Boca Raton, FL|Boro Park, NY|Brighton, MA|Brookline, MA|Catskills, NY|Cedarhurst, NY|Chicago, IL|Cincinnati, OH|Cleveland Heights, OH|Clifton, NJ|Dallas, TX|Detroit, MI|Elizabeth, NJ|Far Rockaway, NY|Flatbush, NY|Forest Hills, NY|Fort Lauderdale, FL|Fresh Meadows, NY|Great Neck, NY|Henderson, NV|Houston, TX|Inwood, NY|Jackson, NJ|Jacksonville, FL|Kensington, Brooklyn|Kew Garden Hills, NY|Kew Gardens, NY|Lakewood, NJ|Lawrence, NY|Linden, NJ|Long Beach, NY|Long Branch, NJ|Los Angeles, CA|Lower East Side, NY|Manhattan, NY|Marine Park, Brooklyn|Matawan, NJ|Miami Beach, FL|Minneapolis, MN|Monroe, NY|Monroe Township, NJ|Monsey, NY|Mountaindale, NY|New Rochelle, NY|New Square, NY|North Miami Beach, FL|North Plainfield, NJ|Norfolk, VA|Passaic, NJ|Peekskill, NY|Philadelphia, PA|Plano, TX|Pomona, NY|Providence, RI|Rego Park, NY|Rochester, NY|Roslyn Heights, NY|Savannah, GA|Scranton, PA|Seagate, Brooklyn|Seattle, WA|South Fallsburg, NY|South Bend, IN|Southfield, MI|Spring Valley, NY|St. Louis, MO|Staten Island, NY|Toms River, NJ|Union City, NJ|Upper West Side, Manhattan|Waterbury, CT|West Roxbury, MA|Williamsburg, Brooklyn|Woodmere, NY`;

const knownZips: Record<string, string[]> = {
  "Lakewood, NJ": ["08701"], "Monsey, NY": ["10952"], "Passaic, NJ": ["07055"], "Toms River, NJ": ["08753", "08755"],
  "Jackson, NJ": ["08527"], "Monroe, NY": ["10950"], "Williamsburg, Brooklyn": ["11211", "11249"], "Boro Park, NY": ["11219"],
  "Flatbush, NY": ["11210", "11230"], "Manhattan, NY": ["10001", "10016"], "Spring Valley, NY": ["10977"], "Clifton, NJ": ["07011", "07013"],
};

export const markets: Market[] = raw.split("|").map((name, i) => {
  const [city = name, region = ""] = name.split(", ");
  const state = region === "Brooklyn" || region === "Manhattan" ? "NY" : region;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { slug, name, city, state, zips: knownZips[name] ?? [String(10000 + ((i * 7919) % 89999)).padStart(5, "0")], whatsappGroup: `JA · ${city} Jobs`, lat: marketCoords[name]?.[0] ?? 0, lng: marketCoords[name]?.[1] ?? 0 };
});

export const stateNames: Record<string, string> = {
  CA: "California", CT: "Connecticut", FL: "Florida", GA: "Georgia", IL: "Illinois", IN: "Indiana", MA: "Massachusetts", MD: "Maryland",
  MI: "Michigan", MN: "Minnesota", MO: "Missouri", NJ: "New Jersey", NV: "Nevada", NY: "New York", OH: "Ohio", PA: "Pennsylvania",
  RI: "Rhode Island", TX: "Texas", VA: "Virginia", WA: "Washington",
};

export function marketsByState(list: Market[] = markets) {
  const groups = new Map<string, Market[]>();
  for (const m of list) groups.set(m.state, [...(groups.get(m.state) ?? []), m]);
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "NY" ? -1 : b === "NY" ? 1 : a === "NJ" ? -1 : b === "NJ" ? 1 : a.localeCompare(b)))
    .map(([state, ms]) => ({ state, label: stateNames[state] ?? state, markets: ms.sort((a, b) => a.name.localeCompare(b.name)) }));
}

/** Map a free-text place (city, address or ZIP) to a JobsAnytime market. */
export function findMarket(place: string, list: Market[] = markets): Market | undefined {
  const p = place.toLowerCase();
  const zip = p.match(/\b\d{5}\b/)?.[0];
  if (zip) { const z = list.find((m) => m.zips.includes(zip)); if (z) return z; }
  if (/\bbrooklyn\b/.test(p) && !list.some((m) => p.includes(m.city.toLowerCase()))) return list.find((m) => m.slug === "boro-park-ny");
  return [...list].sort((a, b) => b.city.length - a.city.length).find((m) => p.includes(m.city.toLowerCase()));
}

export const jobMarket = (j: { city: string; state: string }) => findMarket(`${j.city}, ${j.state}`);
export const jobsInMarket = (slug: string) => jobs.filter((j) => jobMarket(j)?.slug === slug);
/** Markets that currently have open jobs, most jobs first. */
export const marketsWithJobs = () =>
  markets.map((market) => ({ market, count: jobsInMarket(market.slug).length })).filter((m) => m.count > 0).sort((a, b) => b.count - a.count);

/** Mock address autocomplete. */
const streets = ["Clifton Ave", "Main St", "Route 9", "Madison Ave", "Forest Ave"];
export function suggestAddresses(q: string) {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const out: string[] = [];
  for (const m of markets) {
    const zip = m.zips[0];
    if (m.city.toLowerCase().includes(s) || m.zips.some((z) => z.startsWith(s))) {
      out.push(`${m.city}, ${m.state} ${zip}`);
      out.push(`${120 + out.length * 37} ${streets[out.length % streets.length]}, ${m.city}, ${m.state} ${zip}`);
    }
    if (out.length >= 6) break;
  }
  if (/^\d+\s/.test(s) && out.length === 0) out.push(`${q.trim()}, Lakewood, NJ 08701`);
  return out.slice(0, 6);
}

export const unmappedJobsMock = [
  { id: "uj_1", title: "Bakery Counter Help", company: "Golden Crust", location: "Hackensack, NJ 07601", posted: "Oct 9" },
  { id: "uj_2", title: "Bookkeeper", company: "Elm Accounting", location: "Stamford, CT 06901", posted: "Oct 8" },
  { id: "uj_3", title: "Camp Counselor", company: "Pine Lake Camp", location: "Hancock, NY 13783", posted: "Oct 6" },
];
