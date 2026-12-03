import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { prisma } from './db'
import { readSession, SESSION_COOKIE } from '@/lib/session-token'

export type CurrentUser = {
  id: string
  username: string
  name: string
  role: string
  sapUserCode: string | null
  sapApproverId: number | null
}

export async function currentUser(): Promise<CurrentUser | null> {
  const c = await readSession((await cookies()).get(SESSION_COOKIE)?.value)
  if (!c) return null
  const u = await prisma.user.findUnique({ where: { id: c.sub } })
  if (!u || !u.active) return null
  return { id: u.id, username: u.username, name: u.name, role: u.role, sapUserCode: u.sapUserCode, sapApproverId: u.sapApproverId }
}

export async function requireUser(): Promise<CurrentUser> {
  const u = await currentUser()
  if (!u) redirect('/login')
  return u
}

export async function requireAdmin(): Promise<CurrentUser> {
  const u = await requireUser()
  if (u.role !== 'ADMIN') redirect('/')
  return u
}

async function clientIp(): Promise<string | null> {
  try {
    const h = await headers()
    return h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? null
  } catch {
    return null // called outside a request (worker)
  }
}

export async function audit(e: { userId?: string | null; action: string; draftKey?: number; docNum?: string | null; detail?: string }) {
  await prisma.auditLog.create({ data: { ...e, docNum: e.docNum ?? null, ip: await clientIp() } })
}
