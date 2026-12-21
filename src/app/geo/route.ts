/**
 * The visitor's approximate country and city, from the headers Vercel adds for every request
 * (derived from the IP). The AI assistant uses them for local dates and times, and its chat log
 * records them so the owner can see where questions come from. The IP itself is never read or
 * passed on.
 */
import { type NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function decode(value: string | null) {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function countryName(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "T1") return "";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? "";
  } catch {
    return "";
  }
}

export function GET(req: NextRequest) {
  const h = req.headers;
  const raw = (h.get("x-vercel-ip-country") || h.get("cf-ipcountry") || "").toUpperCase();
  const country = countryName(raw);
  return NextResponse.json(
    { country, country_code: country ? raw : "", city: decode(h.get("x-vercel-ip-city")).slice(0, 80) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
