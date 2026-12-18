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

        const actor = jwt.verify(tokenCookie.value, process.env.JWT_SECRET || 'fallback_secret');
        if (typeof actor === 'string' || !actor.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        const { searchParams } = new URL(req.url);
        const studentId = searchParams.get('studentId');
        const subject = searchParams.get('subject'); // Optional, to filter by current subject

        if (!studentId) {
            return NextResponse.json({ error: "Missing student ID" }, { status: 400 });
        }

        const { rows: history } = await query(
            `SELECT id AS "_id", student_id AS student, student_roll AS "studentId",
                    student_name AS "studentName", date, status, is_late AS "isLate",
                    department, course, section, subject, subject_code AS "subjectCode",
                    created_at AS "createdAt", updated_at AS "updatedAt"
             FROM attendance a WHERE student_id = $1 AND date >= now() - interval '30 days'
               AND ($2::text IS NULL OR subject = $2)
               AND EXISTS (SELECT 1 FROM students s JOIN timetables t
                 ON t.course_id = s.selected_program AND t.branch_id = s.selected_branch
                 WHERE s.id = a.student_id AND t.target_type = 'Class'
                   AND (t.semester IS NULL OR t.semester = s.selected_semester)
                   AND (t.section IS NULL OR t.section = s.selected_section)
                   AND t.schedule @> jsonb_build_array(jsonb_build_object('slots',
                     jsonb_build_array(jsonb_build_object('facultyUserId', $3::text, 'subject', a.subject)))))
             ORDER BY date DESC, id`,
            [studentId, subject || null, actor.id]
        );
        return NextResponse.json({ history });
    } catch (error) {
        console.error("Attendance History API Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
