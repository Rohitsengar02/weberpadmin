import { portalFor } from "@/lib/portals";
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readQuery as pgQuery } from '@/lib/postgres';

export async function POST(request: Request) {
  try {
    const { email, password, role: requestedRole } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email/Username and password are required' },
        { status: 400 }
      );
    }

    const cleanInput = (email || '').trim();
    const cleanLower = cleanInput.toLowerCase();

    const start = performance.now();
    let user;
    try {
      const result = await pgQuery(
        `SELECT id, email, password, role, first_name AS "firstName", last_name AS "lastName",
                phone, employee_id AS "employeeId", profile_photo AS "profilePhoto", department, status
         FROM users WHERE lower(email) = $1 OR employee_id = $2 LIMIT 1`,
        [cleanLower, cleanInput]
      );
      user = result.rows[0];
    } catch {
      return NextResponse.json({ error: 'Sign-in is temporarily unavailable.' }, { status: 503 });
    }

    const queried = performance.now();
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials. User not found.' },
        { status: 401 }
      );
    }

    // Check account status
    if (user.status && user.status.toLowerCase() === 'inactive') {
      return NextResponse.json(
        { error: 'Your account is deactivated. Please contact the administrator.' },
        { status: 403 }
      );
    }

    // Role Enforcement: check if user's role permits access to the requested role portal
    if (!portalFor(user.role) || (requestedRole && requestedRole !== 'All' && portalFor(requestedRole) !== portalFor(user.role)) ||
        (process.env.WEBADMIN_ADMIN_ONLY === '1' && portalFor(user.role) !== 'dashboard')) {
      return NextResponse.json(
        { error: `Access denied: Your account is designated as '${user.role}' and cannot access the '${requestedRole}' gateway.` },
        { status: 403 }
      );
    }

    // Password verification: safely handle null / non-string stored passwords
    if (!user.password || typeof user.password !== 'string') {
      return NextResponse.json(
        { error: 'Invalid credentials. Password not configured.' },
        { status: 401 }
      );
    }

    const isHash = /^\$2[aby]\$/.test(user.password);
    const isMatch = isHash
      ? await bcrypt.compare(password, user.password)
      : password === user.password;

    if (!isMatch) {
      return NextResponse.json(
        { error: 'Invalid password. Please check your credentials.' },
        { status: 401 }
      );
    }

    const portal = '/' + portalFor(user.role);
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || "User";

    // Sign JWT
    const token = jwt.sign(
      { 
        id: user.id,
        email: user.email, 
        role: user.role,
        portal,
        name: fullName,
        employeeId: user.employeeId || ''
      },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    const userDetails = {
      id: user.id,
      email: user.email,
      role: user.role,
      portal,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      name: fullName,
      phone: user.phone || '',
      employeeId: user.employeeId || '',
      profilePhoto: user.profilePhoto || '',
      department: user.department || '',
      status: user.status || 'Active'
    };

    const response = NextResponse.json(
      { 
        message: 'Login successful', 
        user: userDetails 
      },
      { status: 200 }
    );

    response.headers.set('Server-Timing',
      `db;dur=${(queried - start).toFixed(1)}, verify;dur=${(performance.now() - queried).toFixed(1)}`);
    response.headers.set('Cache-Control', 'private, no-store');

    // Set HTTP-only auth_token cookie
    response.cookies.set({
      name: 'auth_token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
