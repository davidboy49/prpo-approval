// Signed session cookie (HS256 JWT). Edge-safe: used by middleware and server code.
import { jwtVerify, SignJWT } from 'jose'

export const SESSION_COOKIE = 'prpo_session'
export const SESSION_HOURS = 12

function key() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET must be at least 32 characters')
    return new TextEncoder().encode('dev-only-secret-dev-only-secret-dev-only')
  }
  return new TextEncoder().encode(s)
}

export type SessionClaims = { sub: string; role: string }

export async function signSession(c: SessionClaims): Promise<string> {
  return new SignJWT({ role: c.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(c.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key())
}

export async function readSession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] })
    return payload.sub ? { sub: payload.sub, role: String(payload.role ?? 'APPROVER') } : null
  } catch {
    return null
  }
}
