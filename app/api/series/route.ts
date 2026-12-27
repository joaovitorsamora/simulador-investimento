import { NextRequest, NextResponse } from "next/server";
import { CATALOG } from "@/lib/catalog";
import { getMany } from "@/lib/providers";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("tickers") || "";
  const wanted = raw.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean).slice(0, 90);
  const assets = wanted.length ? CATALOG.filter((a) => wanted.includes(a.ticker.toUpperCase())) : CATALOG;
  const results = await getMany(assets);
  return NextResponse.json({ results }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
