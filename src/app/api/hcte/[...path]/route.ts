import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIP } from '@/lib/rate-limiter';

const WP_API_URL = process.env.WP_API_URL || 'http://hcte2026local.local/wp-json/hcte/v1';
const HCTE_API_SECRET = process.env.HCTE_API_SECRET || '';
const AUTH_COOKIE_ACCESS = 'hcte_access_token';
const AUTH_COOKIE_REFRESH = 'hcte_refresh_token';
const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

// Rate limit configurations by endpoint sensitivity
const RATE_LIMITS = {
  // Auth / OTP endpoints — very strict
  auth: { windowMs: 60_000, maxRequests: 5 },
  registration: { windowMs: 60_000, maxRequests: 5 },
  // Document upload — moderate
  documents: { windowMs: 60_000, maxRequests: 10 },
  // Default — generous but protective
  default: { windowMs: 60_000, maxRequests: 100 },
};

function getRateLimitForPath(wpPath: string) {
  if (wpPath.startsWith('auth/') || wpPath.startsWith('registration/')) {
    return RATE_LIMITS.auth;
  }
  if (wpPath.startsWith('documents')) {
    return RATE_LIMITS.documents;
  }
  return RATE_LIMITS.default;
}

function inferDownloadContentType(contentDisposition: string | null): string {
  const match = contentDisposition?.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || '';
  const ext = filename.split('.').pop()?.toLowerCase();
  const mimeMap: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain; charset=utf-8',
    csv: 'text/csv; charset=utf-8',
  };

  return ext ? (mimeMap[ext] || 'application/octet-stream') : 'application/octet-stream';
}

function authCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}

function clearAuthCookies(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_ACCESS, '', { ...authCookieOptions(0), maxAge: 0 });
  response.cookies.set(AUTH_COOKIE_REFRESH, '', { ...authCookieOptions(0), maxAge: 0 });
}

function persistAuthCookies(response: NextResponse, payload: Record<string, unknown>) {
  const accessToken = typeof payload.access_token === 'string' ? payload.access_token : '';
  const refreshToken = typeof payload.refresh_token === 'string' ? payload.refresh_token : '';

  if (accessToken) {
    response.cookies.set(AUTH_COOKIE_ACCESS, accessToken, authCookieOptions(ACCESS_TOKEN_MAX_AGE));
  }
  if (refreshToken) {
    response.cookies.set(AUTH_COOKIE_REFRESH, refreshToken, authCookieOptions(REFRESH_TOKEN_MAX_AGE));
  }
}

/**
 * H6 — recursively remove any credential-bearing field from a response payload
 * before it reaches the browser. The old code only scrubbed the three hardcoded
 * keys on three hardcoded auth paths, so any other endpoint that happened to
 * echo an access_token / refresh_token / *_token field leaked it to the client
 * (and into browser devtools / proxies). We strip every key matching /_token$/
 * plus `token_type`, at any nesting depth.
 */
function deepStripTokens(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(deepStripTokens);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'token_type' || /_token$/.test(k)) continue;
      out[k] = deepStripTokens(v);
    }
    return out;
  }
  return value;
}

// Allowed API route prefixes (whitelist to prevent SSRF)
// NOTE: webhook/ is intentionally excluded. Webhooks receive their own
// ingress (e.g. direct Cloudflare → WordPress) so they do not need to be
// exposed through the public Next.js proxy.
const ALLOWED_PATHS = [
  'auth/', 'registration/', 'profile', 'elections', 'candidature',
  'candidates/', 'census/', 'constituencies', 'countries', 'stats',
  'documents', 'downloads', 'newsletter/', 'guides', 'settings/', 'blog', 'pages/', 'menu',
];

async function proxyToWordPress(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Extract the path after /api/hcte/
  const wpPath = pathname.replace(/^\/api\/hcte\/?/, '');

  if (!HCTE_API_SECRET) {
    console.error('[HCTE API Proxy] HCTE_API_SECRET is not configured. Blocking proxy request.');
    return Response.json(
      { success: false, message: 'API secret is not configured' },
      { status: 503 }
    );
  }

  // SSRF protection: only allow known HCTE API paths
  if (!ALLOWED_PATHS.some(prefix => wpPath.startsWith(prefix) || wpPath === prefix.replace(/\/$/, ''))) {
    return Response.json(
      { success: false, message: 'Endpoint not allowed' },
      { status: 403 }
    );
  }

  // Block path traversal
  if (wpPath.includes('..') || wpPath.includes('//')) {
    return Response.json(
      { success: false, message: 'Invalid path' },
      { status: 400 }
    );
  }

  // Rate limiting
  const clientIP = getClientIP(request);
  const rateLimit = getRateLimitForPath(wpPath);
  const rateLimitResult = checkRateLimit(clientIP, { ...rateLimit, keyPrefix: 'api' });

  if (!rateLimitResult.allowed) {
    return Response.json(
      { success: false, message: 'Too many requests. Please try again later.' },
      { status: 429, headers: {
        'X-RateLimit-Limit': String(rateLimit.maxRequests),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(rateLimitResult.resetAt / 1000)),
      }}
    );
  }

  const targetUrl = `${WP_API_URL}/${wpPath}${search}`;

  // Build headers — forward auth but add our secret
  const headers = new Headers();
  const incomingContentType = request.headers.get('Content-Type');
  if (incomingContentType) {
    headers.set('Content-Type', incomingContentType);
  }
  headers.set('X-HCTE-API-Key', HCTE_API_SECRET);

  const cfCountry = request.headers.get('CF-IPCountry');
  if (cfCountry) {
    headers.set('CF-IPCountry', cfCountry);
  }

  const cookieAccessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value || '';
  if (cookieAccessToken) {
    headers.set('Authorization', `Bearer ${cookieAccessToken}`);
  }

  // Forward the request to WordPress
  const init: RequestInit = {
    method: request.method,
    headers,
  };

  // Forward body for non-GET/HEAD requests
  if (wpPath === 'auth/refresh' || wpPath === 'auth/logout') {
    // M6 — refresh and logout both need the refresh token from the HttpOnly
    // cookie (never the client body). Logout forwards it so WordPress can
    // revoke the token server-side; clearing cookies alone left the 7-day
    // refresh token valid.
    const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value || '';
    if (!refreshToken) {
      const response = NextResponse.json(
        { success: false, message: 'Session expirée.' },
        { status: 401 }
      );
      clearAuthCookies(response);
      return response;
    }

    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify({ refresh_token: refreshToken });
  } else if (request.method !== 'GET' && request.method !== 'HEAD') {
    // Use arrayBuffer to preserve binary data (multipart file uploads)
    init.body = Buffer.from(await request.arrayBuffer());
  }

  try {
    const wpResponse = await fetch(targetUrl, init);

    // Forward the WordPress response back to the client
    const responseHeaders = new Headers();
    const contentDisposition = wpResponse.headers.get('Content-Disposition');
    let contentType = wpResponse.headers.get('Content-Type');
    if (wpPath.startsWith('downloads/file/') && (!contentType || contentType.includes('application/json'))) {
      contentType = inferDownloadContentType(contentDisposition);
    }

    // M12 — do NOT forward X-HCTE-Storage: it leaks the MinIO backend and
    // object keys to the public client. Content-Disposition is kept only because
    // WP sanitizes it to a basename filename (no storage keys) for downloads.
    const forwardHeaders = [
      'Cache-Control',
      'Content-Disposition',
      'Content-Length',
      'Content-Type',
      'X-Content-Type-Options',
    ];

    for (const header of forwardHeaders) {
      const value = header === 'Content-Type' ? contentType : wpResponse.headers.get(header);
      if (value) {
        responseHeaders.set(header, value);
      }
    }
    if (wpPath.startsWith('downloads/file/')) {
      responseHeaders.set('content-type', inferDownloadContentType(responseHeaders.get('content-disposition')));
    }

    const body = await wpResponse.arrayBuffer();
    const isJson = contentType?.includes('application/json');

    // H6 — every JSON response is deep-scrubbed of credential fields, not just
    // the three hardcoded auth paths. Auth paths additionally persist/clear
    // cookies from the ORIGINAL (unscrubbed) payload.
    if (isJson) {
      try {
        const payload = JSON.parse(Buffer.from(body).toString('utf8')) as Record<string, unknown>;
        const cleaned = deepStripTokens(payload) as Record<string, unknown>;
        // The scrubbed body length differs from WP's original; let the framework
        // recompute Content-Length rather than forwarding a now-incorrect value.
        responseHeaders.delete('Content-Length');
        const jsonResponse = NextResponse.json(cleaned, {
          status: wpResponse.status,
          statusText: wpResponse.statusText,
          headers: responseHeaders,
        });

        const isAuthResponse = wpPath === 'auth/verify-otp'
          || wpPath === 'auth/refresh'
          || wpPath === 'candidature/verify';

        if (isAuthResponse && payload.success) {
          persistAuthCookies(jsonResponse, payload);
        } else if (wpPath === 'auth/logout') {
          // M6 — always clear client cookies on logout; server-side revocation
          // happened in WordPress via the forwarded refresh token.
          clearAuthCookies(jsonResponse);
        } else if (isAuthResponse && (wpPath === 'auth/refresh' || wpResponse.status === 401)) {
          clearAuthCookies(jsonResponse);
        } else if (wpResponse.status === 401 && (wpPath.startsWith('profile') || wpPath.startsWith('elections'))) {
          clearAuthCookies(jsonResponse);
        }

        return jsonResponse;
      } catch {
        // Not valid JSON — fall through to the raw response below.
      }
    }

    const response = new NextResponse(body, {
      status: wpResponse.status,
      statusText: wpResponse.statusText,
      headers: responseHeaders,
    });

    if (wpResponse.status === 401 && (wpPath.startsWith('profile') || wpPath.startsWith('elections'))) {
      clearAuthCookies(response);
    }

    return response;
  } catch (error) {
    console.error('[HCTE API Proxy] Error:', error);
    return Response.json(
      { success: false, message: 'API service unavailable' },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  return proxyToWordPress(request);
}

export async function POST(request: NextRequest) {
  return proxyToWordPress(request);
}

export async function PUT(request: NextRequest) {
  return proxyToWordPress(request);
}

export async function PATCH(request: NextRequest) {
  return proxyToWordPress(request);
}

export async function DELETE(request: NextRequest) {
  return proxyToWordPress(request);
}
