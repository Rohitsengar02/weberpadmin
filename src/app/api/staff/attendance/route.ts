import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { query } from "@/lib/postgres";

async function staffId() {
  const token = (await cookies()).get("auth_token")?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof claims !== "string" && typeof claims.id === "string" ? claims.id : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const id = await staffId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const date = new URL(req.url).searchParams.get("date");
  try {
    const { rows } = await query(
      `SELECT coalesce(slot->>'_id', concat(t.id, '-', d->>'day', '-', pos)) AS id,
              slot->>'subject' AS name, concat_ws(' - ', c.name, b.name) AS "className",
              concat_ws(' - ', slot->>'startTime', slot->>'endTime') AS time,
              slot->>'location' AS room, t.course_id AS "courseId", t.branch_id AS "branchId",
              slot->>'subject' AS "subjectCode", marks.total > 0 AS completed, marks.present
       FROM timetables t JOIN courses c ON c.id = t.course_id JOIN branches b ON b.id = t.branch_id
       CROSS JOIN LATERAL jsonb_array_elements(t.schedule) d
       CROSS JOIN LATERAL jsonb_array_elements(d->'slots') WITH ORDINALITY AS slots(slot, pos)
       LEFT JOIN LATERAL (
         SELECT count(*) AS total, count(*) FILTER (WHERE a.status = 'Present')::int AS present
         FROM attendance a JOIN students s ON s.id = a.student_id
         WHERE a.date = coalesce($2::date, current_date) AND a.subject = slot->>'subject'
           AND s.selected_program = t.course_id AND s.selected_branch = t.branch_id
           AND (t.semester IS NULL OR s.selected_semester = t.semester)
           AND (t.section IS NULL OR s.selected_section = t.section)
       ) marks ON true
       WHERE t.target_type = 'Class' AND slot->>'facultyUserId' = $1
         AND d->>'day' = to_char(coalesce($2::date, current_date), 'FMDay')
       ORDER BY slot->>'startTime', t.id, pos`, [id, date]
    );
    return NextResponse.json({ classes: rows });
  } catch {
    return NextResponse.json({ error: "Unable to load attendance" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const id = await staffId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { date, subject, course, department, attendanceRecords } = await req.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !subject || !course || !department ||
        !Array.isArray(attendanceRecords) || !attendanceRecords.length ||
        attendanceRecords.some(r => typeof r?.studentId !== "string" || !["Present","Absent","Late","Not Marked"].includes(r.status)) ||
        new Set(attendanceRecords.map(r => r.studentId)).size !== attendanceRecords.length) {
      return NextResponse.json({ error: "Invalid attendance submission" }, { status: 400 });
    }
    const { rows } = await query(
      `WITH input AS (
         SELECT * FROM jsonb_to_recordset($1::jsonb) AS r("studentId" text, status text)
       ), roster AS (
         SELECT s.*, i.status AS mark FROM input i JOIN students s ON s.id = i."studentId"
         WHERE s.selected_program = $2 AND s.selected_branch = $3
           AND EXISTS (SELECT 1 FROM timetables t
             CROSS JOIN LATERAL jsonb_array_elements(t.schedule) d
             CROSS JOIN LATERAL jsonb_array_elements(d->'slots') slot
             WHERE t.course_id = s.selected_program AND t.branch_id = s.selected_branch
               AND t.target_type = 'Class' AND (t.semester IS NULL OR t.semester = s.selected_semester)
               AND (t.section IS NULL OR t.section = s.selected_section)
               AND d->>'day' = to_char($4::date, 'FMDay')
               AND slot->>'facultyUserId' = $5 AND slot->>'subject' = $6)
       )
       INSERT INTO attendance (id, student_id, student_roll, student_name, date, status, is_late,
         department, course, section, subject, subject_code, created_at, updated_at)
       SELECT gen_random_uuid()::text, id, coalesce(enrollment_number, student_id),
              concat_ws(' ', first_name, last_name), $4::date, mark, mark = 'Late',
              $3, $2, selected_section, $6, $6, now(), now()
       FROM roster WHERE (SELECT count(*) FROM roster) = (SELECT count(*) FROM input)
         AND $4::date BETWEEN current_date - 2 AND current_date
       ON CONFLICT (student_id, date, subject_code) DO UPDATE SET
         status = excluded.status, is_late = excluded.is_late, updated_at = now()
       RETURNING id`,
      [JSON.stringify(attendanceRecords), course, department, date, id, subject]
    );
    if (!rows.length) return NextResponse.json({ error: "Check the selected class, date and roster" }, { status: 400 });
    return NextResponse.json({ message: "Attendance marked successfully" });
  } catch {
    return NextResponse.json({ error: "Unable to save attendance" }, { status: 500 });
  }
}
