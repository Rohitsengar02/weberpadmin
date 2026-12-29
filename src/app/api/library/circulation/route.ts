import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
import { compressedJson } from "@/lib/compressedJson";
export function GET(req: Request) {
  return libraryRequest(async () => {
    const status = new URL(req.url).searchParams.get("status");
    const {rows} = await query(`SELECT * FROM library_circulation WHERE $1::text IS NULL OR $1='all' OR status=$1
      ORDER BY "createdAt" DESC,"_id"`,[status]);
    return compressedJson(req, rows);
  });
}
