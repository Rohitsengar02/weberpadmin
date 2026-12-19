import { readQuery } from "@/lib/postgres";
import { cachedOrFetch } from "@/lib/redis";

export function getStaffDirectory() {
  return cachedOrFetch("users:staff:pg:v1", async () => {
    const { rows } = await readQuery(
      `SELECT id AS "_id", id, first_name AS "firstName", last_name AS "lastName",
              email, role, employee_id AS "employeeId"
       FROM users
       WHERE status = 'Active' AND role = ANY($1::text[])
       ORDER BY first_name, last_name, id`,
      [["Staff", "Faculty", "Accountant", "Librarian", "HOD", "Principal"]]
    );
    return rows;
  }, 30);
}
