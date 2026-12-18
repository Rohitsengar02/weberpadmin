import { accountManagementRole } from "@/lib/users";
import { query } from "@/lib/postgres";
import { examFields, listExams } from "@/lib/exams";
import { domainError } from "@/lib/domainError";
import { NextResponse } from "next/server";


export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");
    const courseId = searchParams.get("courseId");

    const exams = await listExams(branchId, courseId);
    return NextResponse.json(exams);
  } catch (error) {
    return domainError(error);
  }
}

export async function POST(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const body = await req.json();
    
    if (!body.branchId || !body.courseId || !body.examName || !body.dateSheet) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { rows: [exam] } = await query(
      `INSERT INTO exams(id,branch_id,course_id,exam_name,date_sheet,status,created_at,updated_at)
       VALUES(gen_random_uuid()::text,$1,$2,$3,$4::jsonb,'Published',now(),now()) RETURNING ${examFields}`,
      [body.branchId,body.courseId,body.examName,JSON.stringify(body.dateSheet)]
    );
    return NextResponse.json(exam, { status: 201 });
  } catch (error) {
    return domainError(error);
  }
}

export async function PUT(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Exam ID required" }, { status: 400 });

    const body = await req.json();
    const { rows: [updated] } = await query(
      `UPDATE exams SET branch_id=coalesce($2,branch_id), course_id=coalesce($3,course_id),
         exam_name=coalesce($4,exam_name), date_sheet=coalesce($5::jsonb,date_sheet),
         status=coalesce($6,status), updated_at=now() WHERE id=$1 RETURNING ${examFields}`,
      [id,body.branchId,body.courseId,body.examName,body.dateSheet && JSON.stringify(body.dateSheet),body.status]
    );
    if (!updated) return NextResponse.json({error:"Exam not found"}, {status:404});
    
    return NextResponse.json(updated);
  } catch (error) {
    return domainError(error);
  }
}

export async function DELETE(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Exam ID required" }, { status: 400 });

    await query("DELETE FROM exams WHERE id=$1", [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return domainError(error);
  }
}
