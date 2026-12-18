import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { accountManagementRole } from "@/lib/users";
import { domainError } from "@/lib/domainError";
import { query } from "@/lib/postgres";

export async function DELETE(req: Request) {
  if (!await accountManagementRole()) return NextResponse.json({error:"Access denied"}, {status:403});
  const params = new URL(req.url).searchParams;
  const [branch, course, start, end] = ["branchId","courseId","startDate","endDate"].map(key => params.get(key));
  if (!branch || !course || !start || !end || start > end) {
    return NextResponse.json({error:"A branch, course and valid date range are required"}, {status:400});
  }
  const batch = randomUUID();
  try {
    const { rowCount } = await query(
      `WITH removed AS (
         DELETE FROM attendance a USING students s WHERE s.id=a.student_id
           AND s.selected_branch=$1 AND s.selected_program=$2 AND a.date BETWEEN $3::date AND $4::date
         RETURNING a.*
       ) INSERT INTO attendance_archive(id,original_id,reset_batch,student_id,student_roll,student_name,
         date,status,is_late,department,course,section,subject,subject_code,created_at,updated_at,deleted_at,reset_reason)
       SELECT gen_random_uuid()::text,id,$5,student_id,student_roll,student_name,date,status,is_late,
         department,course,section,subject,subject_code,created_at,updated_at,now(),$6 FROM removed`,
      [branch,course,start,end,batch,params.get("reason") || "Reset by user"]
    );
    return NextResponse.json({success:true,count:rowCount,batchId:batch});
  } catch (error) { return domainError(error); }
}
