import { domainError } from "@/lib/domainError";
import { inquiryFields, inquiryStatuses } from "@/lib/inquiries";
import { accountManagementRole } from "@/lib/users";
import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

        const { id } = await params;
        const body = await req.json();
        const { status } = body;
        
        if (!inquiryStatuses.includes(status)) return NextResponse.json({ message: "Invalid status" }, { status: 400 });
        const { rows: [inquiry] } = await query(
            `UPDATE inquiries SET status = $2 WHERE id = $1 RETURNING ${inquiryFields}`, [id, status]
        );
        if (!inquiry) {
            return NextResponse.json({ message: "Inquiry not found" }, { status: 404 });
        }
        
        return NextResponse.json(inquiry, { status: 200 });
    } catch (error: any) {
        return domainError(error);
    }
}
