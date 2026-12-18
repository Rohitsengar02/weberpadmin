import { NextResponse } from "next/server";

export function domainError(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "42P01") {
    return NextResponse.json({ error: "This feature is awaiting PostgreSQL migration." }, { status: 503 });
  }
  return NextResponse.json({ error: "Unable to complete this request." }, { status: 500 });
}
