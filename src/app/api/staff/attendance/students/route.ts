import { NextResponse } from "next/server";
import { query } from "@/lib/postgres";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        const cookieStore = await cookies();
        const tokenCookie = cookieStore.get('auth_token');
        
        if (!tokenCookie || !tokenCookie.value) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const courseId = searchParams.get('courseId');
        const branchId = searchParams.get('branchId');
        const dateStr = searchParams.get('date');
        const subject = searchParams.get('subject');

        if (!courseId || !branchId || !dateStr || !subject) {
            return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
        }

        const actor = jwt.verify(tokenCookie.value, process.env.JWT_SECRET || 'fallback_secret');
        if (typeof actor === 'string' || !actor.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        const { rows: responseStudents } = await query(
            `SELECT s.id, concat_ws(' ', s.first_name, s.last_name) AS name,
                    coalesce(nullif(s.enrollment_number, ''), s.student_id, 'N/A') AS "enrollmentNumber",
                    coalesce(a.status, 'Not Marked') AS status
             FROM students s
             LEFT JOIN LATERAL (
                 SELECT status FROM attendance
                 WHERE student_id = s.id AND date >= $3::date AND date < $3::date + 1
                   AND subject = $4 ORDER BY updated_at DESC, id LIMIT 1
             ) a ON true
             WHERE s.selected_program = $1 AND s.selected_branch = $2
               AND EXISTS (SELECT 1 FROM timetables t WHERE t.target_type = 'Class'
                 AND t.course_id = s.selected_program AND t.branch_id = s.selected_branch
                 AND (t.semester IS NULL OR t.semester = s.selected_semester)
                 AND (t.section IS NULL OR t.section = s.selected_section)
                 AND t.schedule @> jsonb_build_array(jsonb_build_object('slots',
                      jsonb_build_array(jsonb_build_object('facultyUserId', $5::text, 'subject', $4::text)))))
             ORDER BY s.first_name, s.last_name, s.id`,
            [courseId, branchId, dateStr, subject, actor.id]
        );
        return NextResponse.json({ students: responseStudents });
    } catch (error) {
        console.error("Attendance Students API Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
