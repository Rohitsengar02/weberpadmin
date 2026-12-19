import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { readQuery as query } from "./postgres";
import { delCache, delCachePattern } from "./redis";

export const userFields = `id AS "_id", id, email, role, first_name AS "firstName",
  last_name AS "lastName", phone, address, dob, gender, employee_id AS "employeeId",
  status, profile_photo AS "profilePhoto", department, designation, created_at AS "createdAt"`;

export async function invalidateUsers() {
  await Promise.all([
    delCachePattern("users:*"),
    delCache("fee:bundle:master", "dashboard:reports:summary")
  ]);
}

export async function accountManagementRole(): Promise<"admin" | "office" | null> {
  const token = (await cookies()).get("auth_token")?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (typeof claims === "string" || !claims.id) return null;
    const { rows } = await query(
      "SELECT lower(role) AS role FROM users WHERE id = $1 AND lower(coalesce(status, 'active')) = 'active'",
      [claims.id]
    );
    const role = rows[0]?.role;
    if (role === "admin" || role === "super admin") return "admin";
    return role === "office" ? "office" : null;
  } catch {
    return null;
  }
}

// Office staff can manage the non-administrative roles offered by the Office portal.
export const officeManagedRoles = ["Staff", "Faculty", "Library", "Lab", "Lab Assistant"];
