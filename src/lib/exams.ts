import { query } from "./postgres";

export const examFields = `id AS "_id", branch_id AS "branchId", course_id AS "courseId",
  exam_name AS "examName", date_sheet AS "dateSheet", status, created_at AS "createdAt",
  updated_at AS "updatedAt"`;

export async function listExams(branch: string | null, course: string | null) {
  const { rows } = await query(
    `SELECT e.id AS "_id", e.exam_name AS "examName", e.date_sheet AS "dateSheet", e.status,
            e.created_at AS "createdAt", e.updated_at AS "updatedAt",
            jsonb_build_object('_id',b.id,'name',b.name) AS "branchId",
            jsonb_build_object('_id',c.id,'name',c.name) AS "courseId"
     FROM exams e JOIN branches b ON b.id=e.branch_id JOIN courses c ON c.id=e.course_id
     WHERE ($1::text IS NULL OR b.id=$1) AND ($2::text IS NULL OR c.id=$2)
     ORDER BY e.created_at DESC, e.id`, [branch,course]
  );
  return rows;
}
