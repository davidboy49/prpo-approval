import 'server-only'
import { prisma } from './db'
import type { CurrentUser } from './auth'
import { evaluate, isPendingFor, type Step } from '@/lib/rules'
import type { Document } from '@/generated/prisma/client'

export type Box = 'inbox' | 'outbox' | 'all'

export type Row = {
  d: Document
  status: 'W' | 'Y' | 'N'
  mine: boolean
  answeredByMe: boolean
  myAnswerAt: Date | null
  dueSoon: boolean
}

/** Every document with what it means for this user. */
export async function loadRows(me: CurrentUser): Promise<Row[]> {
  const [docs, myAnswers] = await Promise.all([
    prisma.document.findMany({ orderBy: [{ submittedAt: 'desc' }, { draftKey: 'desc' }] }),
    prisma.answer.findMany({ where: { userId: me.id, status: 'SENT' }, select: { draftKey: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
  ])
  const answered = new Map<number, Date>()
  for (const a of myAnswers) if (!answered.has(a.draftKey)) answered.set(a.draftKey, a.createdAt)
  const soon = Date.now() + 3 * 864e5
  return docs.map((d) => {
    const steps = d.steps as unknown as Step[]
    const e = evaluate(steps, d.approvalStatus, d.canceled)
    const mine = isPendingFor(steps, me.sapApproverId, d.approvalStatus, d.canceled)
    const inSap = steps.some((s) => s.approvers.some((a) => a.approverId === me.sapApproverId && a.status !== 'W'))
    return {
      d,
      status: e.status,
      mine,
      answeredByMe: answered.has(d.draftKey) || (me.sapApproverId != null && inSap),
      myAnswerAt: answered.get(d.draftKey) ?? null,
      dueSoon: mine && !!d.reqDate && d.reqDate.getTime() < soon,
    }
  })
}

export function inBox(r: Row, box: Box) {
  return box === 'inbox' ? r.mine : box === 'outbox' ? r.answeredByMe : true
}

/** Chip categories: document type, then branch. */
export function categories(rows: Row[]) {
  const cats: { key: string; label: string; count: number }[] = [
    { key: 'PR', label: 'Purchase Requests', count: rows.filter((r) => r.d.type === 'PR').length },
    { key: 'PO', label: 'Purchase Orders', count: rows.filter((r) => r.d.type === 'PO').length },
  ]
  const branches = new Map<string, number>()
  for (const r of rows) if (r.d.bplName) branches.set(r.d.bplName, (branches.get(r.d.bplName) ?? 0) + 1)
  for (const [b, n] of [...branches].sort()) cats.push({ key: `b:${b}`, label: b, count: n })
  return cats.filter((c) => c.count > 0)
}

export function inCategory(r: Row, cat: string | undefined) {
  if (!cat) return true
  if (cat === 'PR' || cat === 'PO') return r.d.type === cat
  if (cat.startsWith('b:')) return r.d.bplName === cat.slice(2)
  return true
}

export function matches(r: Row, q: string) {
  if (!q) return true
  return [r.d.docNum, r.d.cardName, r.d.requester, r.d.ownerName, r.d.purposeName, r.d.bplName, String(r.d.draftKey)].join(' ').toLowerCase().includes(q.toLowerCase())
}
