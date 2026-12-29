import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { NextResponse } from "next/server";

const compress = promisify(gzip);
const SMALL = 2_000; // characters

/**
 * NextResponse.json for large lists. Next does not compress route responses, and
 * these shrink to about a tenth of their size, which is most of the wait on a slow line.
 */
export async function compressedJson(request: Request, data: unknown, init: { headers?: Record<string, string> } = {}) {
  const body = JSON.stringify(data);
  if (body.length < SMALL || !request.headers.get("accept-encoding")?.includes("gzip")) {
    return new NextResponse(body, { headers: { ...init.headers, "Content-Type": "application/json", Vary: "Accept-Encoding" } });
  }
  return new NextResponse(new Uint8Array(await compress(body, { level: 5 })), {
    headers: { ...init.headers, "Content-Type": "application/json", "Content-Encoding": "gzip", Vary: "Accept-Encoding" }
  });
}
