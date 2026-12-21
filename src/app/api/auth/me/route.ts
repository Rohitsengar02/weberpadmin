import { portalFor } from "@/lib/portals";
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { readQuery as pgQuery } from '@/lib/postgres';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string, email?: string, role?: string };
    
    const result = await pgQuery(
      `SELECT id, id AS "_id", email, role, first_name as "firstName", last_name as "lastName", phone, address, dob, gender, employee_id as "employeeId", status, profile_photo as "profilePhoto", department, designation FROM users WHERE id = $1 OR email = $2 LIMIT 1`,
      [decoded.id, decoded.email || '']
    );
    const userObj = result.rows[0];

    if (!userObj) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const portal = '/' + portalFor(userObj.role);
    const fullName = `${userObj.firstName || ''} ${userObj.lastName || ''}`.trim() || userObj.name || "User";

    return NextResponse.json({
      ...userObj,
      name: fullName,
      portal
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ error: 'Unauthorized or session expired' }, { status: 401 });
  }
}

