import { domainError } from "@/lib/domainError";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/adminSession";
import { createNotice, listNotices } from "@/lib/notices";

export async function GET() {
    try {
        const user = await currentAccount();
        if (!user || !["Admin", "Super Admin", "Office"].includes(user.role)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
        const adminId = user.id;
        const notices = await listNotices();
        const inboxNotices: any[] = [];
        const sentNotices: any[] = [];

        for (const n of notices) {
            if (n.author?._id?.toString() === adminId) {
                sentNotices.push(n);
            } else {
                inboxNotices.push(n);
            }
        }

        return NextResponse.json({ notices, inboxNotices, sentNotices });
    } catch (error) {
        return domainError(error);
    }
}

export async function POST(req: Request) {
    try {
        const user = await currentAccount();
        if (!user || !["Admin", "Super Admin", "Office"].includes(user.role)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
        return await createNotice(req, user.id, "All");
    } catch (error) {
        return domainError(error);
    }
}
