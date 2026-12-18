import { userFields, invalidateUsers, accountManagementRole, officeManagedRoles } from "@/lib/users";
import { NextResponse } from "next/server";
import { query as pgQuery } from "@/lib/postgres";
import bcrypt from "bcryptjs";

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const { id } = await params;

    const pgRes = await pgQuery(`
      SELECT ${userFields}
      FROM users WHERE id = $1 OR email = $1 LIMIT 1
    `, [id]);
    if (!pgRes.rows.length) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json(pgRes.rows[0]);
  } catch (error) {
    console.error("User GET Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const { id } = await params;
    const body = await req.json();
    if (manager === "office" && body.role !== undefined && !officeManagedRoles.includes(body.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    const columns = {
      email: "email", role: "role", firstName: "first_name", lastName: "last_name",
      phone: "phone", address: "address", dob: "dob", gender: "gender", employeeId: "employee_id",
      status: "status", profilePhoto: "profile_photo", department: "department", designation: "designation"
    };
    const assignments: string[] = [];
    const values: unknown[] = [id, manager, officeManagedRoles];
    for (const [field, column] of Object.entries(columns)) {
      if (body[field] === undefined) continue;
      values.push(field === "email" ? body.email.trim().toLowerCase() : body[field]);
      assignments.push(`${column} = $${values.length}`);
    }
    if (body.password) {
      values.push(await bcrypt.hash(body.password, 10));
      assignments.push(`password = $${values.length}`);
    }
    assignments.push("updated_at = now()");
    const { rows } = await pgQuery(
      `UPDATE users SET ${assignments.join(", ")} WHERE id = $1 AND ($2::text = 'admin' OR role = ANY($3::text[])) RETURNING ${userFields}`, values
    );
    if (!rows.length) return NextResponse.json({ error: "User not found" }, { status: 404 });
    await invalidateUsers();
    return NextResponse.json(rows[0]);
  } catch (error: any) {
    console.error("User PUT Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const { id } = await params;
    const { rowCount } = await pgQuery("DELETE FROM users WHERE id = $1 AND ($2::text = 'admin' OR role = ANY($3::text[]))", [id, manager, officeManagedRoles]);
    if (!rowCount) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    await invalidateUsers();
    return NextResponse.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("User DELETE Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

