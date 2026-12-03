// Called by the background worker. Protected by the session secret, not a user login.
import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { syncAll } from '@/server/sync'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const given = Buffer.from(req.headers.get('x-sync-secret') ?? '')
  const want = Buffer.from(process.env.SESSION_SECRET ?? '')
  if (!want.length || given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ ok: false }, { status: 401 })
  return NextResponse.json(await syncAll())
}
