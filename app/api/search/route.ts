import { searchItems } from "@/lib/umbral";
import { badRequest, CACHE_HEADERS, upstreamFailure } from "@/lib/params";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 60) return badRequest("q must be 2 to 60 characters");
  try {
    return Response.json({ items: await searchItems(q) }, { headers: CACHE_HEADERS });
  } catch (err) {
    return upstreamFailure(err);
  }
}
