import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";
export function POST(req: Request) {
  return libraryRequest(async () => {
    const {issueId,otp} = await req.json();
    if (!issueId || typeof otp!=="string" || !otp) return NextResponse.json({message:"Issue ID and OTP required"},{status:400});
    const {rowCount} = await query(`WITH pending AS MATERIALIZED (
      SELECT id,book_id FROM book_loans WHERE id=$1 AND otp=$2 AND NOT is_verified AND status='Active' FOR UPDATE
    ), stock AS (UPDATE books SET available=available-1,updated_at=now() FROM pending
      WHERE books.id=pending.book_id AND available>0 RETURNING pending.id)
    UPDATE book_loans SET is_verified=true,otp=NULL,updated_at=now() FROM stock WHERE book_loans.id=stock.id`,[issueId,otp]);
    return rowCount ? NextResponse.json({message:"Book issued successfully and verified"})
      : NextResponse.json({message:"Unable to verify this issuance"},{status:400});
  });
}
