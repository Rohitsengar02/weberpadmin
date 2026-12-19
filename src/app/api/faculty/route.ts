import { NextResponse } from "next/server";
import { readQuery } from "@/lib/postgres";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { rows: faculty } = await readQuery(
      `SELECT id AS "_id", first_name AS "firstName", last_name AS "lastName", email
       FROM users WHERE role IN ('Faculty', 'Staff') ORDER BY first_name, last_name, id`
    );
    return NextResponse.json(faculty);
  } catch (error) {
    console.error("GET /api/faculty error:", error);
    return NextResponse.json({ error: "Failed to fetch faculty" }, { status: 500 });
  }
}
