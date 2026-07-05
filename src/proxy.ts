import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Block direct access to /wp-admin — return 404
  if (pathname.startsWith('/wp-admin') || pathname.startsWith('/wp-login')) {
    return new NextResponse('Not Found', { status: 404 });
  }

  // Block direct access to /wp-json — must go through /api/hcte
  if (pathname.startsWith('/wp-json')) {
    return new NextResponse('Not Found', { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/wp-admin/:path*',
    '/wp-login.php',
    '/wp-login/:path*',
    '/wp-json/:path*',
  ],
};
