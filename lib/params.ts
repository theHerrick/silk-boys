import type { Region } from "./umbral";

export function parseRegion(v: string | null): Region | null {
  return v === "eu" || v === "us" ? v : null;
}

export function parseId(v: string | null): number | null {
  if (!v || !/^\d{1,7}$/.test(v)) return null;
  return Number(v);
}

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export function upstreamFailure(err: unknown) {
  console.error(err);
  return Response.json(
    { error: "Prices are unavailable right now. Umbral Market did not answer; try again in a minute." },
    { status: 502 },
  );
}

/** Let browsers and Vercel's CDN reuse an answer for a few minutes. */
export const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};
