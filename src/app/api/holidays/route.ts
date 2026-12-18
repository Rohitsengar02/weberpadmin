import { accountManagementRole } from "@/lib/users";
import { query } from "@/lib/postgres";
const fields = `id AS "_id", branch_id AS "branchId", date, day, name, type, created_at AS "createdAt", updated_at AS "updatedAt"`;
import { domainError } from "@/lib/domainError";
import { NextResponse } from "next/server";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const branchId = searchParams.get("branchId");

    const { rows: holidays } = await query(
      `SELECT ${fields} FROM holidays WHERE ($1::text IS NULL OR branch_id=$1)
       AND ($2::date IS NULL OR $3::date IS NULL OR date BETWEEN $2 AND $3) ORDER BY date, id`,
      [branchId,startDate,endDate]
    );
    return NextResponse.json(holidays);
  } catch (error) {
    return domainError(error);
  }
}

export async function POST(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const body = await req.json();
    const { date, name, type, branchId } = body;

    if (!date || !name || !branchId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { rows: [holiday] } = await query(
      `INSERT INTO holidays(id,branch_id,date,day,name,type,created_at,updated_at)
       VALUES(gen_random_uuid()::text,$1,$2::date,to_char($2::date,'FMDay'),$3,$4,now(),now())
       ON CONFLICT(branch_id,date) DO UPDATE SET name=excluded.name,type=excluded.type,updated_at=now()
       RETURNING ${fields}`, [branchId,date,name,type || "Other"]
    );
    return NextResponse.json(holiday, { status: 201 });
  } catch (error: any) {
    return domainError(error);
  }
}

export async function DELETE(req: Request) {
  try {
    if (!await accountManagementRole()) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing holiday ID" }, { status: 400 });
    }

    await query("DELETE FROM holidays WHERE id=$1", [id]);
    return NextResponse.json({ message: "Holiday deleted successfully" });
  } catch (error) {
    return domainError(error);
  }
}
