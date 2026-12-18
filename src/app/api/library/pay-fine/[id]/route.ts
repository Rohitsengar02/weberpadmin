import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
export function PUT(req: Request,{params}:{params:Promise<{id:string}>}) {
  return libraryRequest(async () => {
    const {id}=await params;
    const {rows:[loan]}=await query(`UPDATE book_loans SET status='Active',fine=0,updated_at=now(),
      due_date=now()+coalesce((SELECT issue_duration_days FROM library_settings LIMIT 1),14)*interval '1 day'
      WHERE id=$1 AND status IN ('Active','Overdue') RETURNING due_date AS "newDueDate"`,[id]);
    return loan ? NextResponse.json({message:"Fine paid and book loan renewed successfully",...loan})
      : NextResponse.json({message:"No active loan found"},{status:404});
  });
}
