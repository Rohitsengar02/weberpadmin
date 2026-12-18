import { domainError } from "@/lib/domainError";
import { accountManagementRole } from "@/lib/users";
import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

        const { id } = await params;
        
        const { rowCount } = await query("DELETE FROM inquiries WHERE id = $1", [id]);
        if (!rowCount) {
            return NextResponse.json({ message: "Inquiry not found" }, { status: 404 });
        }
        
        return NextResponse.json({ message: "Inquiry deleted successfully" }, { status: 200 });
    } catch (error: any) {
        return domainError(error);
    }
}
