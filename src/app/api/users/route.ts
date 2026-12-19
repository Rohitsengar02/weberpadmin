import { randomBytes } from "node:crypto";
import { userFields, invalidateUsers, accountManagementRole, officeManagedRoles } from "@/lib/users";
import { NextResponse } from "next/server";
import { readQuery, query as pgQuery } from "@/lib/postgres";
import bcrypt from "bcryptjs";

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const pgRes = await readQuery(`
      SELECT ${userFields}
      FROM users
      ORDER BY created_at DESC
    `);
    return NextResponse.json(pgRes.rows);
  } catch (error: any) {
    console.error("Users GET Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const body = await req.json();
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const role = (body.role || "Staff").trim();
    const firstName = (body.firstName || "").trim();
    const lastName = (body.lastName || "").trim();
    const phone = (body.phone || body.mobile || "").trim();
    const address = (body.address || "").trim();
    const dob = (body.dob || "").trim();
    const gender = (body.gender || "").trim();
    const employeeId = (body.employeeId || "").trim();
    const status = body.status || "Active";
    const profilePhoto = body.profilePhoto || "";
    const department = (body.department || "").trim();
    const designation = (body.designation || role).trim();

    if (!email) {
      return NextResponse.json({ error: "Email address is required" }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
    }

    const validRoles = ['Admin', 'Super Admin', 'Staff', 'Faculty', 'Accountant', 'Librarian',
      'Library', 'HOD', 'Principal', 'Office', 'Lab', 'Lab Assistant', 'Student'];
    if (manager === "office" && !officeManagedRoles.includes(role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (!validRoles.includes(role)) {
      return NextResponse.json({ error: "Unknown account role" }, { status: 400 });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const { rows } = await pgQuery(
      `INSERT INTO users (id, email, password, role, first_name, last_name, phone, address,
         dob, gender, employee_id, status, profile_photo, department, designation, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now(),now())
       ON CONFLICT (email) DO NOTHING RETURNING ${userFields}`,
      [randomBytes(12).toString('hex'), email, hashedPassword, role, firstName, lastName, phone,
        address, dob, gender, employeeId, status, profilePhoto, department, designation]
    );
    if (!rows.length) {
      return NextResponse.json({ error: "A user with this email already exists" }, { status: 400 });
    }
    await invalidateUsers();
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error: any) {
    console.error("Users POST Error:", error);
    return NextResponse.json({ error: error.message || "Failed to create user" }, { status: 500 });
  }
}

