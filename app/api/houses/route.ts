import { getHouses } from "@/lib/umbral";
import { badRequest, CACHE_HEADERS, parseRegion, upstreamFailure } from "@/lib/params";

export async function GET(req: Request) {
  const region = parseRegion(new URL(req.url).searchParams.get("region"));
  if (!region) return badRequest("region must be eu or us");
  try {
    return Response.json({ sets: await getHouses(region) }, { headers: CACHE_HEADERS });
  } catch (err) {
    return upstreamFailure(err);
  }
}
