import { getRecipesUsing } from "@/lib/umbral";
import { badRequest, CACHE_HEADERS, parseId, upstreamFailure } from "@/lib/params";

export async function GET(req: Request) {
  const reagent = parseId(new URL(req.url).searchParams.get("reagent"));
  if (reagent == null) return badRequest("reagent must be an item id");
  try {
    return Response.json({ recipes: await getRecipesUsing(reagent) }, { headers: CACHE_HEADERS });
  } catch (err) {
    return upstreamFailure(err);
  }
}
