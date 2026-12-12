import { getQuote } from "@/lib/umbral";
import { badRequest, CACHE_HEADERS, parseId, parseRegion, upstreamFailure } from "@/lib/params";

/** GET /api/quotes?region=eu&house=113&ids=4306,4305 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const region = parseRegion(params.get("region"));
  const house = parseId(params.get("house"));
  const ids = (params.get("ids") ?? "").split(",").map(parseId);
  if (!region) return badRequest("region must be eu or us");
  if (house == null) return badRequest("house must be a house id");
  if (ids.length === 0 || ids.length > 8 || ids.some((id) => id == null)) {
    return badRequest("ids must be 1 to 8 item ids");
  }
  try {
    const quotes = await Promise.all(ids.map((id) => getQuote(id!, region, house)));
    return Response.json({ quotes }, { headers: CACHE_HEADERS });
  } catch (err) {
    return upstreamFailure(err);
  }
}
