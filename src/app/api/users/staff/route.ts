import { NextResponse } from "next/server";
import { getStaffDirectory } from "@/lib/staffDirectory";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getStaffDirectory());
  } catch (error) {
    console.error("Staff GET Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

