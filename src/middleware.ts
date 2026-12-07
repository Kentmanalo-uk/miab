import { NextRequest, NextResponse } from 'next/server';

type Bucket = { started: number; count: number };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60_000;
const LIMITS: Record<string, number> = {
  spotifySearch: 30,
  spotifyFeatured: 20,
  writes: 60,
};

function clientKey(request: NextRequest, scope: string) {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  return `${scope}:${ip}`;
}

function allow(key: string, limit: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now - current.started >= WINDOW_MS) {
    buckets.set(key, { started: now, count: 1 });
    return { ok: true, retryAfter: 60 };
  }
  current.count += 1;
  if (current.count <= limit) return { ok: true, retryAfter: 60 };
  return { ok: false, retryAfter: Math.max(1, Math.ceil((WINDOW_MS - (now - current.started)) / 1000)) };
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let scope: string | null = null;
  let limit = 0;

  if (pathname === '/api/spotify/search') {
    scope = 'spotifySearch';
    limit = LIMITS.spotifySearch;
  } else if (pathname === '/api/spotify/featured') {
    scope = 'spotifyFeatured';
    limit = LIMITS.spotifyFeatured;
  } else if (request.method === 'POST' && (pathname === '/' || pathname === '/browse')) {
    scope = 'writes';
    limit = LIMITS.writes;
  }

  if (!scope) return NextResponse.next();

  const result = allow(clientKey(request, scope), limit);
  if (!result.ok) {
    const response = NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429 }
    );
    response.headers.set('Retry-After', String(result.retryAfter));
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/spotify/:path*', '/', '/browse'],
};
