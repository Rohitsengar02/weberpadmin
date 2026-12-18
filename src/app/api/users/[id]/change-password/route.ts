import { accountManagementRole, officeManagedRoles } from "@/lib/users";
import { NextResponse } from "next/server";
import { query } from "@/lib/postgres";
import bcrypt from "bcryptjs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const manager = await accountManagementRole();
    if (!manager) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const resolvedParams = await params;
    const body = await req.json();
    
    if (!body.newPassword) {
      return NextResponse.json({ error: "New password is required" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(body.newPassword, 10);
    const { rowCount } = await query(
      "UPDATE users SET password = $2, updated_at = now() WHERE id = $1 AND ($3::text = 'admin' OR role = ANY($4::text[]))",
      [resolvedParams.id, hashedPassword, manager, officeManagedRoles]
    );
    if (!rowCount) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    console.error("Change Password Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
