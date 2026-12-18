import jwt from "jsonwebtoken";
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function verifySession(token: string | undefined) {
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof claims === "object" && typeof claims.role === "string" && typeof claims.id === "string"
      ? { role: claims.role }
      : null;
  } catch {
    return null;
  }
}

function getDesignatedPortal(role: string): string {
  const r = (role || '').toLowerCase().trim();
  if (r === 'admin' || r === 'super admin') return '/dashboard';
  if (r === 'staff' || r === 'faculty') return '/staff';
  if (r === 'office' || r === 'accountant') return '/office';
  if (r === 'library' || r === 'librarian') return '/library';
  if (r === 'lab' || r === 'lab assistant') return '/lab';
  if (r === 'student') return '/student';
  return '/dashboard';
}

function isPortalAllowed(role: string, pathname: string): boolean {
  const r = (role || '').toLowerCase().trim();
  const isAdmin = r === 'admin' || r === 'super admin';

  // Admins can access all portals
  if (isAdmin) return true;

  if (pathname.startsWith('/dashboard')) {
    return false; // Only Admin can access main dashboard & user management
  }

  if (pathname.startsWith('/staff')) {
    return r === 'staff' || r === 'faculty';
  }

  if (pathname.startsWith('/library')) {
    return r === 'library' || r === 'librarian';
  }

  if (pathname.startsWith('/lab')) {
    return r === 'lab' || r === 'lab assistant';
  }

  if (pathname.startsWith('/office')) {
    return r === 'office' || r === 'accountant';
  }

  if (pathname.startsWith('/student')) {
    return r === 'student';
  }

  return true;
}

function getLoginRoleForPath(pathname: string): string {
  if (pathname.startsWith('/dashboard')) return 'Admin';
  if (pathname.startsWith('/staff')) return 'Staff';
  if (pathname.startsWith('/library')) return 'Librarian';
  if (pathname.startsWith('/lab')) return 'Lab';
  if (pathname.startsWith('/office')) return 'Office';
  if (pathname.startsWith('/student')) return 'Student';
  return 'Admin';
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const session = verifySession(request.cookies.get("auth_token")?.value);
  const restrictedDeployment = process.env.WEBADMIN_ADMIN_ONLY === "1";
  const isAdmin = ["admin", "super admin"].includes(session?.role.toLowerCase() || "");
  if (restrictedDeployment && pathname.startsWith("/backups/") && !isAdmin) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  if (pathname.startsWith('/api/')) {
    const readRequest = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    const sessionRequest = request.method === 'POST' &&
      ['/api/auth/login', '/api/auth/logout'].includes(pathname);
    if (restrictedDeployment && !sessionRequest && !isAdmin) {
      return NextResponse.json({ error: "Administrator access required" }, { status: session ? 403 : 401 });
    }
    if (process.env.POSTGRES_READ_ONLY === '1' && !readRequest && !sessionRequest) {
      return NextResponse.json({ error: 'This production-data preview is read-only.' }, { status: 403 });
    }
    return NextResponse.next();
  }

  const userPayload = session;

  // If not logged in or token is invalid/expired
  if (!userPayload) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('role', getLoginRoleForPath(pathname));
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Check if role is authorized to access the requested portal
  if (!isPortalAllowed(userPayload.role, pathname)) {
    // Redirect user to their own portal
    const targetPortal = getDesignatedPortal(userPayload.role);
    const redirectUrl = new URL(targetPortal, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/:path*',
    '/backups/:path*',
    '/dashboard/:path*',
    '/staff/:path*',
    '/library/:path*',
    '/lab/:path*',
    '/office/:path*',
    '/student/:path*',
  ],
};
