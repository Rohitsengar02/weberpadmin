import { query } from "./postgres";
import { NextResponse } from "next/server";

export async function listNotices() {
  const { rows } = await query(
    `SELECT n.id AS "_id", n.title, n.description, n.target_class AS "targetClass",
            n.course_id AS "courseId", n.branch_id AS "branchId", n.student_id AS "studentId",
            n.views, n.is_scheduled AS "isScheduled", n.scheduled_for AS "scheduledFor",
            n.attached_file AS "attachedFile", n.created_at AS "createdAt", n.updated_at AS "updatedAt",
            jsonb_build_object('_id',u.id,'firstName',u.first_name,'lastName',u.last_name,
                               'profilePhoto',u.profile_photo,'role',u.role) AS author
     FROM notices n JOIN users u ON u.id = n.author_id ORDER BY n.created_at DESC, n.id`
  );
  return rows;
}

export async function createNotice(req: Request, author: string, defaultTarget: string) {
  const { title, description, targetClass, courseId, branchId } = await req.json();
  if (!title?.trim() || !description?.trim()) {
    return NextResponse.json({ error: "Title and description are required" }, { status: 400 });
  }
  const { rows: [notice] } = await query(
    `INSERT INTO notices (id, author_id, title, description, target_class, course_id,
       branch_id, created_at, updated_at) VALUES (gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,now(),now())
     RETURNING id AS "_id", author_id AS author, title, description, target_class AS "targetClass",
               course_id AS "courseId", branch_id AS "branchId", created_at AS "createdAt"`,
    [author,title,description,targetClass || defaultTarget,courseId || null,branchId || null]
  );
  return NextResponse.json({ success: true, notice }, { status: 201 });
}
