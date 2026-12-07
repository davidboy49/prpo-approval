import { NextResponse, type NextRequest } from 'next/server'
import { readSession, SESSION_COOKIE } from '@/lib/session-token'

export async function middleware(req: NextRequest) {
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  // Everything except the login page, the mock SAP API, health check and static files
  matcher: ['/((?!login|mock-anajak|api/health|api/sync|_next|favicon.ico|logo-light.svg|logo-dark.svg).*)'],
}
