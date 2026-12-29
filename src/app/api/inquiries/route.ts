import { domainError } from "@/lib/domainError";
import { inquiryFields, inquiryStatuses } from "@/lib/inquiries";
import { accountManagementRole } from "@/lib/users";
import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";
import { compressedJson } from "@/lib/compressedJson";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

        const { rows: inquiries } = await query(`SELECT ${inquiryFields} FROM inquiries ORDER BY created_at DESC, id`);
        return compressedJson(request, inquiries);
    } catch (error: any) {
        return domainError(error);
    }
}

export async function POST(req: Request) {
    try {
        if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

        const inquiryData = await req.json();
        
        // Handle avatar if not provided (same as UI avatars)
        if (!inquiryData.avatar && inquiryData.name) {
            inquiryData.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(inquiryData.name)}&background=random`;
        }

        const { name, phone, course, city, source, email, note, avatar, status = "New" } = inquiryData;
        if (![name, phone, course, city, source].every(value => typeof value === "string" && value.trim()) ||
            !inquiryStatuses.includes(status)) {
            return NextResponse.json({ message: "Invalid inquiry details" }, { status: 400 });
        }
        const { rows: [inquiry] } = await query(
            `INSERT INTO inquiries(id,name,phone,course,city,source,email,note,avatar,status,created_at)
             VALUES(gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,$7,$8,$9,now()) RETURNING ${inquiryFields}`,
            [name,phone,course,city,source,email,note,avatar,status]
        );
        
        return NextResponse.json(inquiry, { status: 201 });
    } catch (error: any) {
        return domainError(error);
    }
}
