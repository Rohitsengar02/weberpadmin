import { query } from "@/lib/postgres";
import { NextResponse } from "next/server";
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

        const decoded = jwt.verify(tokenCookie.value, process.env.JWT_SECRET || 'fallback_secret') as any;
        const staffId = decoded.id;

        const { rows: groupedStudents } = await query(
            `SELECT concat(coalesce(c.name, 'Unknown'),
                          CASE WHEN b.name IS NULL THEN '' ELSE ' - ' || b.name END,
                          ' (Sem ', coalesce(t.semester, 1), ')') AS "className",
                    concat_ws('_', t.course_id, t.branch_id, t.semester) AS "classId",
                    coalesce(jsonb_agg(jsonb_build_object(
                      '_id', s.id, 'firstName', s.first_name, 'lastName', s.last_name,
                      'studentId', s.student_id, 'profilePhoto', s.applicant_photo,
                      'selectedSemester', s.selected_semester
                    ) ORDER BY s.first_name, s.last_name, s.id) FILTER (WHERE s.id IS NOT NULL),
                    '[]'::jsonb) AS students
             FROM timetables t
             LEFT JOIN courses c ON c.id = t.course_id
             LEFT JOIN branches b ON b.id = t.branch_id
             LEFT JOIN students s ON s.selected_program = t.course_id AND s.selected_branch = t.branch_id
               AND (t.semester IS NULL OR s.selected_semester = t.semester)
               AND s.selected_section = coalesce(nullif(t.section, ''), 'Section A')
             WHERE t.target_type = 'Class' AND t.schedule @> jsonb_build_array(
               jsonb_build_object('slots', jsonb_build_array(jsonb_build_object('facultyUserId', $1::text))))
             GROUP BY t.id, t.course_id, t.branch_id, t.semester, c.name, b.name
             ORDER BY c.name, b.name, t.semester, t.id`,
            [staffId]
        );
        return NextResponse.json({ groupedStudents });
    } catch (error) {
        console.error("GET /api/staff/my-students error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
