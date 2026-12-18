import { currentAccount } from "@/lib/adminSession";
import { listExams } from "@/lib/exams";
import { domainError } from "@/lib/domainError";
import { NextResponse } from "next/server";


export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {


        if (!await currentAccount()) return NextResponse.json({error:"Unauthorized"}, {status:401});
        const exams = await listExams(null,null);
        return NextResponse.json({ exams });
    } catch (error) {
        return domainError(error);
    }
}
