import { NextResponse } from "next/server";

// The legacy endpoint performed a bulk deletion on GET and has no Web Admin callers.
export function GET() {
  return NextResponse.json({ error: "The legacy timetable cleanup endpoint is retired." }, { status: 410 });
}
