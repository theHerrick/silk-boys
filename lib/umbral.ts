import "server-only";
import { cacheLife } from "next/cache";

/**
 * Server-side client for the Umbral Market WoW Forever price API.
 * Terms: https://umbralmarket.com/forever/developers#terms
 * - show "Data by Umbral Market" wherever prices appear
 * - link item names to https://umbralmarket.com/forever/item/{id}
 * - be gentle: Blizzard publishes each house about once an hour
 *
 * Every request goes through a 'use cache' reader, so all visitors share one
 * upstream request per item and house instead of each hitting Umbral.
 */

const BASE = "https://umbralmarket.com/api/forever/v1";
const USER_AGENT = "SilkBoys/0.1 (WoW Forever crafting profit calculator)";

export type Region = "eu" | "us";
export type Faction = "alliance" | "horde" | "neutral";

export class UpstreamError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function fetchJson<T>(path: string): Promise<T> {
  console.info(`[umbral] GET ${path}`);
  const res = await fetch(`${BASE}${path}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!res.ok) {
    throw new UpstreamError(`Umbral Market answered ${res.status} for ${path}`, res.status);
  }
  return (await res.json()) as T;
}

// Cached readers. Errors are thrown, so failures are never cached.
// 'use cache: remote' keeps one shared copy across all server instances
// (Vercel's runtime cache); plain 'use cache' would be per-instance memory,
// and every cold serverless instance would call Umbral again.

const HOUR = 3600;
/** Time Umbral needs after Blizzard publishes before it serves the new scan. */
const PUBLISH_MARGIN = 5 * 60;
/** Retry interval when the next scan is late. */
const LATE_RETRY = 10 * 60;

/** Latest Blizzard publish time (unix seconds) found in an Umbral answer. */
function publishedAt(data: unknown): number | null {
  const d = data as {
    sets?: { updated?: number }[];
    prices?: { ts?: number }[];
    points?: (number | null)[][];
  };
  const times = [
    ...(d.sets ?? []).map((s) => s.updated),
    ...(d.prices ?? []).map((p) => p.ts),
    d.points?.at(-1)?.[0],
  ].filter((t): t is number => typeof t === "number");
  return times.length ? Math.max(...times) : null;
}

/**
 * Auction data. Blizzard publishes each house about once an hour, so keep
 * an answer until just after the next scan is due: about one upstream
 * request per URL per hour, as Umbral's terms ask.
 */
async function getPriceData<T>(path: string): Promise<T> {
  "use cache: remote";
  const data = await fetchJson<T>(path);
  const published = publishedAt(data);
  const now = Math.floor(Date.now() / 1000);
  const untilNextScan = published == null ? HOUR : published + HOUR + PUBLISH_MARGIN - now;
  const revalidate = untilNextScan < 120 ? LATE_RETRY : Math.min(untilNextScan, HOUR + PUBLISH_MARGIN);
  cacheLife({ stale: 300, revalidate, expire: revalidate + HOUR });
  return data;
}

/** Recipes and item search: change only with game patches. */
async function getDailyData<T>(path: string): Promise<T> {
  "use cache: remote";
  cacheLife("days");
  return fetchJson<T>(path);
}

/** Vendor prices: effectively fixed. */
async function getStaticData<T>(path: string): Promise<T> {
  "use cache: remote";
  cacheLife("weeks");
  return fetchJson<T>(path);
}

// ---------- houses ----------

interface RawHouseSet {
  set: string;
  ruleset: string | null;
  label: string;
  empty: boolean;
  houses: Record<Faction, number>;
  scanned: Record<Faction, number>;
  updated: number;
}

export interface HouseSet {
  set: string;
  ruleset: string;
  label: string;
  houses: Record<Faction, number>;
}

export async function getHouses(region: Region): Promise<HouseSet[]> {
  const data = await getPriceData<{ sets: RawHouseSet[] }>(`/houses?region=${region}`);
  return data.sets
    .filter((s) => !s.empty && s.ruleset)
    .map((s) => ({ set: s.set, ruleset: s.ruleset!, label: s.label, houses: s.houses }));
}

// ---------- search ----------

export interface SearchItem {
  id: number;
  name: string;
  q: number;
}

export async function searchItems(q: string): Promise<SearchItem[]> {
  const data = await getDailyData<{ items: SearchItem[] }>(
    `/search?q=${encodeURIComponent(q)}&limit=12`,
  );
  return data.items.map(({ id, name, q }) => ({ id, name, q }));
}

// ---------- recipes ----------

export interface Recipe {
  recipe: number | null;
  spell: number;
  name: string;
  profession: string;
  product: number;
  qty: number;
  reagents: [number, number][];
}

export async function getRecipesUsing(reagent: number): Promise<Recipe[]> {
  const data = await getDailyData<{ recipes: (Recipe & { product: number | null })[] }>(
    `/recipes?reagent=${reagent}`,
  );
  return data.recipes
    .filter((r): r is Recipe => r.product != null)
    .map(({ recipe, spell, name, profession, product, qty, reagents }) => ({
      recipe,
      spell,
      name,
      profession,
      product,
      qty,
      reagents,
    }));
}

// ---------- item prices ----------

interface RawItemPrice {
  house: number;
  bkey: string;
  ts: number;
  scanned: number;
  minp: number;
  mkt: number;
  med: number;
  qty: number;
}

interface RawItem {
  item: { id: number; name: string; q: number; icon: string };
  prices: RawItemPrice[];
}

export interface PriceMetrics {
  minp: number;
  mkt: number;
  med: number;
}

export interface ItemQuote {
  id: number;
  name: string;
  quality: number;
  icon: string;
  /** null when the item has no listings in this house */
  current: (PriceMetrics & { qty: number; ts: number; scanned: number }) | null;
  /** 7-day average of the hourly scans, per metric; null without history */
  weekAvg: PriceMetrics | null;
  /** vendor sell price per unit in copper (drives the deposit); null if unknown */
  vendorPrice: number | null;
}

async function getItem(id: number, region: Region) {
  return getPriceData<RawItem>(`/item/${id}?region=${region}`);
}

async function getVendorPrice(id: number): Promise<number | null> {
  try {
    const data = await getStaticData<{ lines: { k?: string; m?: number }[] }>(
      `/item/${id}/tooltip`,
    );
    const money = data.lines.find((l) => l.k === "money");
    return money?.m ?? 0; // no sell-price line: vendors won't buy it
  } catch {
    return null;
  }
}

async function getWeekAverage(
  id: number,
  region: Region,
  house: number,
): Promise<PriceMetrics | null> {
  try {
    const data = await getPriceData<{ fields: string[]; points: (number | null)[][] }>(
      `/history/${id}?region=${region}&house=${house}&period=7d`,
    );
    const idx = (f: string) => data.fields.indexOf(f);
    const avg = (f: string) => {
      const i = idx(f);
      const vals = data.points.map((p) => p[i]).filter((v): v is number => typeof v === "number" && v > 0);
      return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
    };
    const minp = avg("minp");
    const mkt = avg("mkt");
    const med = avg("med");
    if (minp == null || mkt == null || med == null) return null;
    return { minp, mkt, med };
  } catch {
    return null;
  }
}

export async function getQuote(id: number, region: Region, house: number): Promise<ItemQuote> {
  const [item, vendorPrice, weekAvg] = await Promise.all([
    getItem(id, region),
    getVendorPrice(id),
    getWeekAverage(id, region, house),
  ]);
  const row = item.prices.find((p) => p.house === house && p.bkey === "");
  return {
    id: item.item.id,
    name: item.item.name,
    quality: item.item.q,
    icon: item.item.icon,
    current: row
      ? { minp: row.minp, mkt: row.mkt, med: row.med, qty: row.qty, ts: row.ts, scanned: row.scanned }
      : null,
    weekAvg,
    vendorPrice,
  };
}
