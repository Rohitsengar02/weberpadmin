import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
type Context = { params: Promise<{id:string}> };

export function PUT(req: Request,{params}: Context) {
  return libraryRequest(async () => {
    const {id} = await params;
    const {action="return",fine,days=14} = await req.json().catch(()=>({}));
    if (!["return","lost","renew"].includes(action) || !Number.isInteger(days) || days<=0 ||
        (fine!=null && (!Number.isFinite(Number(fine)) || Number(fine)<0))) {
      return NextResponse.json({message:"Invalid circulation action"},{status:400});
    }
    const {rows:[result]} = await query(
      `WITH changed AS (
        UPDATE book_loans SET status=CASE $2 WHEN 'return' THEN 'Returned' WHEN 'lost' THEN 'Lost' ELSE 'Active' END,
         return_date=CASE WHEN $2='return' THEN now() ELSE return_date END,
         due_date=CASE WHEN $2='renew' THEN now()+$4::int*interval '1 day' ELSE due_date END,
         fine=CASE WHEN $2='renew' THEN 0 WHEN $2='lost' THEN coalesce($3::numeric,500) ELSE coalesce($3,fine) END,
         updated_at=now() WHERE id=$1 AND is_verified AND (status IN ('Active','Overdue') OR (status='Lost' AND $2='return'))
         RETURNING id,book_id
       ), restocked AS (UPDATE books SET available=least(total,available+1),updated_at=now()
         FROM changed WHERE books.id=changed.book_id AND $2='return')
       SELECT id FROM changed`,[id,action,fine,days]);
    if (!result) return NextResponse.json({message:"Loan unavailable for this action"},{status:409});
    const {rows:[issue]}=await query('SELECT * FROM library_circulation WHERE "_id"=$1',[id]);
    return NextResponse.json({success:true,message:"Circulation record updated",issue});
  });
}

export function DELETE(req: Request,{params}: Context) {
  return libraryRequest(async () => {
    const {id}=await params;
    const {rowCount}=await query("DELETE FROM book_loans WHERE id=$1 AND (status='Returned' OR NOT is_verified)",[id]);
    return rowCount ? NextResponse.json({success:true,message:"Record removed"})
      : NextResponse.json({message:"Only returned or unverified records can be removed"},{status:409});
  });
}
