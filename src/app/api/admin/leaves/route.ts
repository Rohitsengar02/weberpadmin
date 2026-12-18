import { domainError } from "@/lib/domainError";
import { accountManagementRole } from "@/lib/users";
import { leaveFields } from "@/lib/leaves";
import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {

        
        if (await accountManagementRole() !== "admin") {
            return NextResponse.json({ error: "Access denied" }, { status: 403 });
        }

        const { rows: leaves } = await query(
            `SELECT l.id AS "_id", l.leave_type AS "leaveType", l.start_date AS "startDate",
                    l.end_date AS "endDate", l.reason, l.status, l.applied_at AS "appliedAt",
                    l.created_at AS "createdAt", l.updated_at AS "updatedAt",
                    jsonb_build_object('_id',u.id,'firstName',u.first_name,'lastName',u.last_name,
                      'email',u.email,'role',u.role,'profilePhoto',u.profile_photo) AS "userId"
             FROM leave_requests l JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC, l.id`
        );
        return NextResponse.json({ leaves });
    } catch (error) {
        return domainError(error);
    }
}

export async function PATCH(req: Request) {
    try {

        if (await accountManagementRole() !== "admin") {
            return NextResponse.json({ error: "Access denied" }, { status: 403 });
        }
        
        const body = await req.json();
        const { leaveId, status } = body;

        if (!leaveId || !['Approved', 'Rejected', 'Pending'].includes(status)) {
            return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
        }

        const { rows: [leave] } = await query(
            `UPDATE leave_requests SET status=$2, updated_at=now() WHERE id=$1 RETURNING ${leaveFields}`, [leaveId, status]
        );
        
        if (!leave) {
            return NextResponse.json({ error: "Leave not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true, leave });
    } catch (error) {
        return domainError(error);
    }
}
