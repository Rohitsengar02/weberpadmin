import { domainError } from "@/lib/domainError";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/adminSession";
import { createNotice, listNotices } from "@/lib/notices";

export async function GET() {
    try {
        const user = await currentAccount();
        if (!user || !["Staff","Faculty","HOD","Admin","Super Admin","Office"].includes(user.role)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
        const staffId = user.id;
        const allNotices = await listNotices();
        const inboxNotices: any[] = [];
        const sentNotices: any[] = [];

        for (const n of allNotices) {
            // Only put it in 'sentNotices' if the user actually sent it AS a Staff member
            // (If an Admin tests the staff page, their Admin notices should appear in the inbox, not sent)
            if (n.author?._id?.toString() === staffId && n.author?.role !== 'Admin' && n.author?.role !== 'Super Admin' && n.author?.role !== 'Office') {
                sentNotices.push(n);
            } else {
                // If it's sent by admin, office, super admin, or targeted to Staff/All
                if (n.author?.role === 'Admin' || n.author?.role === 'Super Admin' || n.author?.role === 'Office' || ['Staff', 'All Staff', 'All'].includes(n.targetClass || 'All')) {
                    inboxNotices.push(n);
                }
            }
        }

        return NextResponse.json({ inboxNotices, sentNotices });
    } catch (error) {
        return domainError(error);
    }
}

export async function POST(req: Request) {
    try {
        const user = await currentAccount();
        if (!user || !["Staff","Faculty","HOD","Admin","Super Admin","Office"].includes(user.role)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
        return await createNotice(req, user.id, "My Class");
    } catch (error) {
        return domainError(error);
    }
}
