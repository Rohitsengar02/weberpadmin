import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/adminSession";
import { readQuery } from "@/lib/postgres";
import { readSnapshot } from "@/lib/redis";
import { directoryFees } from "@/lib/directoryFees";

const pageSize = 48;

export async function GET(request: Request) {
  const user = await currentAccount();
  if (!user || !["admin", "super admin"].includes(user.role?.toLowerCase())) {
    return NextResponse.json({ error: "Admin access required" }, { status: user ? 403 : 401 });
  }
  const start = performance.now();
  const params = new URL(request.url).searchParams;
  const refresh = params.get("refresh") === "true";
  params.delete("refresh");
  params.delete("bust");
  try {
    // Only the unfiltered first page has a shared cache entry. Never retain
    // search terms, per-user filters or an unbounded set of page keys.
    const { data, source } = params.size === 0
      ? await readSnapshot("students:list:directory", () => directory(params), refresh)
      : { data: await directory(params), source: "postgres" };
    return NextResponse.json(data, { headers: {
      "Cache-Control": "private, no-store",
      "X-Cache-Source": source,
      "Server-Timing": `directory;dur=${Math.round(performance.now() - start)}`
    } });
  } catch (error) {
    console.error("Student directory query failed", error);
    return NextResponse.json({ error: "Unable to load student records" }, { status: 500 });
  }
}

async function directory(params: URLSearchParams) {
  const offset = Math.max(0, Math.trunc(Number(params.get("offset"))) || 0);
  const fee = params.get("fee");
  const grouped = params.has("grouped");
  const expanded = params.getAll("expand");
  const filters: string[] = [];
  const values: unknown[] = [];
  function bind(value: unknown) {
    values.push(value);
    return "$" + values.length;
  }
  if (params.has("status")) {
    const status = bind(params.get("status"));
    filters.push(`(coalesce(nullif(student_status, ''), 'Active') = ${status} OR status = ${status})`);
  }
  if (params.has("branch")) filters.push(`selected_branch = ${bind(params.get("branch"))}`);
  if (params.has("course")) filters.push(`selected_program = ${bind(params.get("course"))}`);
  if (params.has("sem")) filters.push(`coalesce(nullif(selected_semester, 0), 1) = ${bind(Number(params.get("sem")))}`);
  if (params.has("sec")) {
    filters.push(params.get("sec") === "None" ? "coalesce(selected_section, '') = ''"
      : `selected_section = ${bind(params.get("sec"))}`);
  }
  if (params.has("year")) {
    const year = bind(params.get("year")?.trim());
    filters.push(`(starts_with(trim(batch), ${year}) OR starts_with(trim(session_year), ${year})
      OR starts_with(trim(admission_year), ${year}) OR substring(admission_year from '20[0-9]{2}') = ${year})`);
  }
  const search = params.get("q")?.trim().toLowerCase();
  if (search) {
    const term = bind(search);
    filters.push(`strpos(lower(concat_ws(' ', first_name, last_name, student_id, admission_number, mobile, email)), ${term}) > 0`);
  }

  // Reconcile legacy fee structures in the same function as the UI before
  // pagination when filtering by fee. Ordinary pages only read 48 fee records.
  let selection = "";
  if (!fee) {
    selection = grouped ? `WHERE selected_program = ANY(${bind(expanded)}::text[])`
      : `ORDER BY created_at DESC, id LIMIT ${pageSize} OFFSET ${bind(offset)}`;
  }
  const { rows: [result] } = await readQuery(`
    WITH matches AS MATERIALIZED (
      SELECT id, created_at, selected_program FROM students
      ${filters.length ? "WHERE " + filters.join(" AND ") : ""}
    ), page AS MATERIALIZED (
      SELECT id FROM matches ${selection}
    ), payments AS (
      SELECT student_id, sum(amount) AS paid FROM fee_transactions
      JOIN page ON page.id = student_id WHERE status = 'Completed' GROUP BY student_id
    )
    SELECT
      (SELECT count(*)::int FROM matches) AS matched,
      (SELECT json_object_agg(program, n) FROM (
        SELECT selected_program AS program, count(*) AS n FROM matches
        WHERE selected_program IS NOT NULL GROUP BY selected_program
      ) counts) AS groups,
      (SELECT row_to_json(t) FROM (
        SELECT count(*) AS total,
          count(*) FILTER (WHERE coalesce(nullif(student_status, ''), 'Active') = 'Active' OR status = 'Active') AS active,
          count(*) FILTER (WHERE student_status = 'Inactive' OR status = 'Inactive') AS inactive,
          count(*) FILTER (WHERE student_status = 'Suspended' OR status = 'Suspended') AS suspended
        FROM students
      ) t) AS stats,
      ARRAY(SELECT row_to_json(t) FROM (
        SELECT DISTINCT selected_program AS "selectedProgram", selected_branch AS "selectedBranch",
          coalesce(nullif(selected_semester, 0), 1) AS "selectedSemester", batch,
          admission_year AS "admissionYear", session_year AS "sessionYear"
        FROM students
      ) t) AS options,
      ARRAY(SELECT row_to_json(t) FROM (
        SELECT id AS "_id", name, code, dean_name AS "deanName" FROM branches ORDER BY created_at DESC
      ) t) AS branches,
      ARRAY(SELECT row_to_json(t) FROM (
        SELECT id AS "_id", id, name, code, branch_id AS "branchId", duration,
               tuition_fee AS "tuitionFee", total_semesters AS "totalSemesters", semester_fees AS "semesterFees"
        FROM courses ORDER BY created_at DESC
      ) t) AS courses,
      ARRAY(SELECT row_to_json(t) FROM (
        SELECT s.id AS "_id", s.first_name AS "firstName",
          CASE WHEN lower(trim(s.last_name)) = 'student' THEN '' ELSE trim(s.last_name) END AS "lastName",
          s.student_id AS "studentId", s.admission_number AS "admissionNumber",
          s.selected_branch AS "selectedBranch", s.selected_program AS "selectedProgram",
          coalesce(nullif(s.selected_semester, 0), 1) AS "selectedSemester",
          coalesce(nullif(s.student_status, ''), 'Active') AS "studentStatus", s.status,
          s.documents->>'studentPhoto' AS "profilePhoto", s.fees, s.total_fee AS "totalFee",
          s.course_code AS "courseCode", s.fee_status AS "feeStatus",
          greatest(coalesce(s.paid_fee, 0), coalesce(p.paid, 0)) AS "paidFee",
          s.tuition_paid AS "tuitionPaid", s.exam_paid AS "examPaid",
          s.transport_paid AS "transportPaid", s.other_paid AS "otherPaid"
        FROM page JOIN students s ON s.id = page.id LEFT JOIN payments p ON p.student_id = s.id
        ORDER BY s.created_at DESC, s.id
      ) t) AS students
  `, values);
  for (const course of result.courses) {
    if (typeof course.semesterFees === "string") course.semesterFees = JSON.parse(course.semesterFees);
  }
  for (const student of result.students) {
    if (typeof student.fees === "string") student.fees = JSON.parse(student.fees);
  }
  if (fee) {
    const matches = result.students.filter((student: object) => directoryFees(student, result.courses).status === fee);
    result.matched = matches.length;
    result.groups = Object.create(null);
    for (const { selectedProgram } of matches) {
      result.groups[selectedProgram] = (result.groups[selectedProgram] ?? 0) + 1;
    }
    result.students = grouped
      ? matches.filter((s: { selectedProgram: string }) => expanded.includes(s.selectedProgram))
      : matches.slice(offset, offset + pageSize);
  }
  return result;
}
