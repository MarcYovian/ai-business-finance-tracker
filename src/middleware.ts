import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_DOCS_PATHS = new Set([
  '/api/openapi.json',
  '/api-docs',
  '/llms.txt',
  '/llms-full.txt',
]);

export async function middleware(request: NextRequest) {
  // SEC-10: Block TRACE method to prevent cross-site tracing (XST)
  if (request.method === 'TRACE') {
    return new NextResponse('Method Not Allowed', { status: 405 });
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (PUBLIC_DOCS_PATHS.has(request.nextUrl.pathname)) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isProtectedRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/accounts') ||
    pathname.startsWith('/transactions') ||
    pathname.startsWith('/budget') ||
    pathname.startsWith('/categories') ||
    pathname.startsWith('/ai-assistant') ||
    pathname.startsWith('/settings');

  const isAuthRoute = pathname === '/auth' || pathname === '/login';

  // If trying to access protected route without user, redirect to /auth
  if (isProtectedRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  // If already logged in and accessing /auth, redirect to /dashboard
  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/mcp|api/openapi\\.json|api-docs|llms\\.txt|llms-full\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
