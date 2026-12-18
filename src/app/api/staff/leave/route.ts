import { domainError } from "@/lib/domainError";
import { currentAccount } from "@/lib/adminSession";
import { leaveFields } from "@/lib/leaves";
import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";


export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {

        
        const user = await currentAccount();
        if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const { rows: leaves } = await query(
            `SELECT ${leaveFields} FROM leave_requests WHERE user_id = $1 ORDER BY created_at DESC, id`, [user.id]
        );

        return NextResponse.json({ leaves });
    } catch (error) {
        return domainError(error);
    }
}

export async function POST(req: Request) {
    try {

        const user = await currentAccount();
        if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const { leaveType, startDate, endDate, reason } = await req.json();
        if (!leaveType || !reason || !Number.isFinite(Date.parse(startDate)) ||
            !Number.isFinite(Date.parse(endDate)) || Date.parse(endDate) < Date.parse(startDate)) {
            return NextResponse.json({ error: "Invalid leave request" }, { status: 400 });
        }
        const { rows: [newLeave] } = await query(
            `INSERT INTO leave_requests(id,user_id,leave_type,start_date,end_date,reason,status,applied_at,created_at,updated_at)
             VALUES(gen_random_uuid()::text,$1,$2,$3,$4,$5,'Pending',now(),now(),now()) RETURNING ${leaveFields}`,
            [user.id,leaveType,startDate,endDate,reason]
        );
        return NextResponse.json(newLeave, { status: 201 });
    } catch (error) {
        return domainError(error);
    }
}
