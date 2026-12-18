import { NextResponse } from "next/server";
import { accountManagementRole } from "@/lib/users";
import { domainError } from "@/lib/domainError";
import { query } from "@/lib/postgres";

export async function POST(req: Request) {
  if (!await accountManagementRole()) return NextResponse.json({error:"Access denied"}, {status:403});
  const { batchId } = await req.json();
  if (!batchId) return NextResponse.json({error:"Select a reset batch to restore"}, {status:400});
  try {
    const { rowCount } = await query(
      `WITH archived AS (
         DELETE FROM attendance_archive WHERE reset_batch=$1 RETURNING *
       ) INSERT INTO attendance(id,student_id,student_roll,student_name,date,status,is_late,
           department,course,section,subject,subject_code,created_at,updated_at)
       SELECT original_id,student_id,student_roll,student_name,date,status,is_late,
           department,course,section,subject,subject_code,created_at,updated_at FROM archived`, [batchId]
    );
    if (!rowCount) return NextResponse.json({error:"Reset batch unavailable"}, {status:404});
    return NextResponse.json({success:true,count:rowCount});
  } catch (error) {
    if ((error as {code?:string}).code === "23505") {
      return NextResponse.json({error:"Existing attendance conflicts with this batch. The archive is intact."}, {status:409});
    }
    return domainError(error);
  }
}
