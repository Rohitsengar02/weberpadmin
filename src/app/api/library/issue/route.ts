import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
export function POST(req: Request) {
  return libraryRequest(async () => {
    const {studentId,bookId,dueDate} = await req.json();
    if (!studentId || !bookId) return NextResponse.json({message:"Book and student IDs required"},{status:400});
    const {rows:[loan]} = await query(`WITH stock AS (
       UPDATE books SET available=available-1,updated_at=now() WHERE id=$1 AND available>0 RETURNING id
     ) INSERT INTO book_loans(id,student_id,book_id,issue_date,due_date,status,is_verified,created_at,updated_at)
       SELECT gen_random_uuid()::text,$2,id,now(),coalesce($3::timestamptz,now()+interval '14 days'),'Active',true,now(),now()
       FROM stock RETURNING id`,[bookId,studentId,dueDate]);
    if (!loan) return NextResponse.json({message:"Book unavailable"},{status:409});
    const {rows:[issue]} = await query('SELECT * FROM library_circulation WHERE "_id"=$1',[loan.id]);
    return NextResponse.json({success:true,message:"Book issued successfully",issue},{status:201});
  });
}
