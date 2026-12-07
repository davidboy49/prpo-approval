'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/server/db'
import { audit, requireAdmin, requireUser } from '@/server/auth'
import { decide, type DecideResult } from '@/server/decide'
import { syncAll } from '@/server/sync'
import { hashPassword, verifyPassword } from '@/lib/password'
import { SESSION_COOKIE, SESSION_HOURS, signSession } from '@/lib/session-token'
import { resetMock, simulateNewDraft, simulateSapApproval } from '@/mock/store'

/* ---------- auth ---------- */

// Simple in-memory throttle: 5 failed tries per username per 10 minutes (single instance).
const failures = new Map<string, { n: number; until: number }>()

export async function login(_: unknown, form: FormData): Promise<{ error?: string; username?: string }> {
  const username = String(form.get('username') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  const f = failures.get(username)
  if (f && f.n >= 5 && f.until > Date.now()) return { error: 'Too many attempts. Try again in 10 minutes.', username }
  const u = await prisma.user.findUnique({ where: { username } })
  if (!u || !u.active || !(await verifyPassword(password, u.passwordHash))) {
    failures.set(username, { n: (f && f.until > Date.now() ? f.n : 0) + 1, until: Date.now() + 10 * 60_000 })
    return { error: 'Wrong username or password.', username }
  }
  failures.delete(username)
  const token = await signSession({ sub: u.id, role: u.role })
  ;(await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true', path: '/', maxAge: SESSION_HOURS * 3600 })
  await audit({ userId: u.id, action: 'signed in' })
  redirect('/')
}

export async function logout() {
  ;(await cookies()).delete(SESSION_COOKIE)
  redirect('/login')
}

export async function changePassword(_: unknown, form: FormData): Promise<{ error?: string; ok?: string }> {
  const me = await requireUser()
  const current = String(form.get('current') ?? '')
  const next = String(form.get('next') ?? '')
  if (next.length < 8) return { error: 'New password must be at least 8 characters.' }
  const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id } })
  if (!(await verifyPassword(current, u.passwordHash))) return { error: 'Current password is wrong.' }
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next) } })
  await audit({ userId: me.id, action: 'changed their password' })
  return { ok: 'Password changed.' }
}

/* ---------- approvals ---------- */

const decideSchema = z.object({
  draftKeys: z.array(z.number().int()).min(1).max(50),
  answer: z.enum(['Approve', 'Reject']),
  remark: z.string().max(254),
})

export async function decideAction(input: z.infer<typeof decideSchema>): Promise<DecideResult[]> {
  const me = await requireUser()
  const { draftKeys, answer, remark } = decideSchema.parse(input)
  const out: DecideResult[] = []
  // One POST per document, so one failure doesn't hide the others' results.
  for (const k of draftKeys) out.push(await decide(me, k, answer, remark))
  revalidatePath('/', 'layout')
  return out
}

export async function syncNow() {
  const me = await requireUser()
  const r = await syncAll()
  await audit({ userId: me.id, action: 'synced from SAP', detail: r.ok ? `${r.documents} documents` : r.error })
  revalidatePath('/', 'layout')
  return r
}

/* ---------- admin ---------- */

const userSchema = z.object({
  id: z.string().optional(),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/, 'Username: 3-32 letters, digits, dot, dash or underscore'),
  name: z.string().trim().min(1, 'Name is required').max(80),
  role: z.enum(['ADMIN', 'APPROVER']),
  sapUserCode: z.string().trim().max(50).optional(),
  sapApproverId: z.string().trim().regex(/^\d*$/, 'SAP approver ID must be a number').optional(),
  password: z.string().optional(),
  active: z.string().optional(),
})

export async function saveUser(_: unknown, form: FormData): Promise<{ error?: string; ok?: string }> {
  const me = await requireAdmin()
  const p = userSchema.safeParse(Object.fromEntries(form))
  if (!p.success) return { error: p.error.issues[0].message }
  const v = p.data
  const data = {
    username: v.username,
    name: v.name,
    role: v.role,
    sapUserCode: v.sapUserCode || null,
    sapApproverId: v.sapApproverId ? Number(v.sapApproverId) : null,
    active: v.active !== 'false',
  }
  if (data.sapApproverId != null) {
    const clash = await prisma.user.findFirst({ where: { sapApproverId: data.sapApproverId, NOT: { id: v.id ?? '' } } })
    if (clash) return { error: `SAP approver ${data.sapApproverId} is already linked to ${clash.username}.` }
  }
  if (v.id) {
    if (v.id === me.id && (data.role !== 'ADMIN' || !data.active)) return { error: 'You cannot remove your own admin access.' }
    await prisma.user.update({ where: { id: v.id }, data: { ...data, ...(v.password ? { passwordHash: await hashPassword(v.password) } : {}) } })
    await audit({ userId: me.id, action: 'updated user', detail: `${data.username}${v.password ? ' (password reset)' : ''}` })
  } else {
    if (!v.password || v.password.length < 8) return { error: 'Set a starting password of at least 8 characters.' }
    if (await prisma.user.findUnique({ where: { username: data.username } })) return { error: 'That username is taken.' }
    await prisma.user.create({ data: { ...data, passwordHash: await hashPassword(v.password) } })
    await audit({ userId: me.id, action: 'created user', detail: data.username })
  }
  revalidatePath('/admin')
  return { ok: 'Saved.' }
}

export async function mockAction(kind: 'reset' | 'sapApprove' | 'newPR' | 'newPO') {
  const me = await requireAdmin()
  let msg: string
  if (kind === 'reset') {
    await resetMock()
    await prisma.answer.deleteMany()
    await prisma.document.deleteMany()
    msg = 'Mock SAP data reset.'
  } else if (kind === 'sapApprove') msg = await simulateSapApproval(me.sapApproverId ?? 1)
  else msg = await simulateNewDraft(kind === 'newPR' ? 'PR' : 'PO')
  await audit({ userId: me.id, action: 'mock SAP', detail: msg })
  const r = await syncAll()
  revalidatePath('/', 'layout')
  return `${msg} ${r.ok ? `Synced ${r.documents} documents.` : `Sync failed: ${r.error}`}`
}
