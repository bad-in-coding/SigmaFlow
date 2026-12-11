import { readSeriesQuery } from "@/domain/access";
import { currentClerkUserId } from "@/server/auth";
import { readEntitlement } from "@/server/billing";
import { jsonError, jsonOk } from "@/server/http";
import { sampleSeries } from "@/server/series-stub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await currentClerkUserId();
  if (!userId) return jsonError("unauthenticated", 401);

  const query = readSeriesQuery(new URL(request.url).searchParams);
  if (!query) return jsonError("invalid_request", 400);

  const entitlement = await readEntitlement(userId);
  if (!entitlement.chart) return jsonError("not_entitled", 403);

  try {
    return jsonOk(sampleSeries(query));
  } catch {
    return jsonError("unavailable", 500);
  }
}
