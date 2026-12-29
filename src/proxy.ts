import { permitsApi, portalFor } from "@/lib/portals";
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
  if (pathname.startsWith("/backups/") && !isAdmin) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  if (pathname.startsWith('/api/')) {
    const readRequest = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    const sessionRequest = request.method === 'POST' &&
      ['/api/auth/login', '/api/auth/logout'].includes(pathname);
    // Logout also accepts GET, and must work after a session expires.
    const publicRequest = sessionRequest || pathname === '/api/auth/logout';
    if (!publicRequest && (!session || !permitsApi(session.role, request.nextUrl, request.method) || (restrictedDeployment && !isAdmin))) {
      return NextResponse.json({ error: "Access denied" }, { status: session ? 403 : 401 });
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
  const portal = portalFor(userPayload.role);
  if (!portal || (restrictedDeployment && !isAdmin)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  const section = pathname.split('/')[1];
  if (!isAdmin && section !== portal && !(portal === 'office' && section === 'admissions')) {
    return NextResponse.redirect(new URL('/' + portal, request.url));
  }
  if (userPayload.role.trim().toLowerCase() === 'accountant' &&
      !['/office', '/office/finance', '/office/reports', '/office/settings'].includes(pathname)) {
    return NextResponse.redirect(new URL('/office/finance', request.url));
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
    '/academics/:path*',
    '/admissions/:path*',
  ],
};
