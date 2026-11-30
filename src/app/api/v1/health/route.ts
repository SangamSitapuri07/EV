import { ensureDatabaseReady } from "@/db";
import { ok } from "@/lib/api-response";
import { searchFacilities } from "@/features/search/search.service";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const checkSearch = url.searchParams.get("search") === "1";
  const format = url.searchParams.get("format");

  try {
    const state = await ensureDatabaseReady();
    const rows = await state.rawQuery<{ now: string }>("SELECT NOW()::text AS now");
    let searchCount: number | null = null;
    let availSpaces: number | null = null;
    if (checkSearch) {
      const res = await searchFacilities({ sortBy: "suitability", page: 1, pageSize: 20, radiusKm: 25 });
      searchCount = res.items.length;
      if (res.items[0]) {
        const { getFacilityAvailability } = await import("@/features/availability/availability.service");
        const avail = await getFacilityAvailability({ facilityId: res.items[0].id });
        availSpaces = avail.spaces.length;
      }
    }
    const payload = {
      status: "healthy",
      service: "smart-parking-ev-finder",
      version: "1.0.0",
      database: {
        mode: state.mode,
        postgisEnabled: state.hasPostgis,
        serverTime: rows[0]?.now ?? new Date().toISOString(),
      },
      ...(searchCount !== null ? { searchCount, availSpaces } : {}),
      paymentGatewayMode: process.env.PAYMENT_GATEWAY_MODE || "sandbox",
      timestamp: new Date().toISOString(),
    };
    if (format === "html") {
      return new Response(`<pre>${JSON.stringify(payload, null, 2)}</pre>`, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    return ok(payload);
  } catch (err) {
    const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    const code = (err as { code?: string })?.code ?? null;
    if (format === "html") {
      return new Response(`<pre>ERROR: ${msg} (code=${code})</pre>`, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    return new Response(JSON.stringify({ ok: false, error: msg, code }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}
