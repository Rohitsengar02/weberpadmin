import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
export function GET() {
  return libraryRequest(async () => {
    const {rows} = await query(`SELECT student,count(*) FILTER(WHERE status IN ('Active','Overdue'))::int AS "activeBorrows",
      sum(fine) AS "totalFines", jsonb_agg(jsonb_build_object('book',book->>'title','issueDate',"createdAt",
        'dueDate',"dueDate",'status',status,'fine',fine) ORDER BY "createdAt" DESC,"_id") AS history
      FROM library_circulation WHERE "isVerified" GROUP BY student ORDER BY student->>'firstName'`);
    return NextResponse.json(rows);
  });
}
