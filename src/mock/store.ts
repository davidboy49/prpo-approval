import 'server-only'
import { prisma } from '@/server/db'
import type { Prisma } from '@/generated/prisma/client'
import { answerOnDraft, initialDrafts, makeDraft, MOCK_SAP_USERS, type MockDraftData } from './data'

const json = (v: unknown) => v as Prisma.InputJsonValue

export async function loadDrafts(type?: 'PR' | 'PO'): Promise<MockDraftData[]> {
  const rows = await prisma.mockDraft.findMany({ where: type ? { type } : undefined, orderBy: { draftKey: 'desc' } })
  return rows.map((r) => ({ draftKey: r.draftKey, type: r.type as 'PR' | 'PO', header: r.header as never, lines: r.lines as never, apprHeader: r.apprHeader as never, apprLines: r.apprLines as never }))
}

export async function saveDraft(d: MockDraftData) {
  const data = { type: d.type, header: json(d.header), lines: json(d.lines), apprHeader: json(d.apprHeader), apprLines: json(d.apprLines) }
  await prisma.mockDraft.upsert({ where: { draftKey: d.draftKey }, create: { draftKey: d.draftKey, ...data }, update: data })
}

export async function resetMock() {
  await prisma.mockDraft.deleteMany()
  for (const d of initialDrafts()) await saveDraft(d)
}

/** Simulates someone answering in the SAP client: approves the oldest pending draft as another approver. */
export async function simulateSapApproval(excludeApproverId?: number | null): Promise<string> {
  const drafts = (await loadDrafts()).filter((d) => d.apprHeader.statusCode === 'W').reverse()
  for (const d of drafts) {
    const sorts = [...new Set(d.apprLines.map((l) => l.sortId))].sort((a, b) => a - b)
    const cur = sorts.find((s) => !d.apprLines.some((l) => l.sortId === s && l.statusCode === 'Y'))
    const candidates = d.apprLines.filter((l) => l.sortId === cur && l.statusCode === 'W')
    // prefer a stage where another approver shares the step with the excluded one, to show the conflict case
    const other = candidates.find((l) => l.approverID !== excludeApproverId && candidates.some((c) => c.approverID === excludeApproverId))
    if (!other) continue
    answerOnDraft(d, other.approverID, 'Approve', new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19))
    await saveDraft(d)
    return `${other.requesterName} approved ${d.header.u_DocNum} in SAP.`
  }
  return 'No shared step found to approve.'
}

/** Simulates a requester submitting a new draft in SAP. */
export async function simulateNewDraft(type: 'PR' | 'PO'): Promise<string> {
  const max = await prisma.mockDraft.aggregate({ _max: { draftKey: true } })
  const draftKey = (max._max.draftKey ?? 4700) + 1
  let seed = draftKey
  const r = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
  const d = makeDraft({ draftKey, type, seq: draftKey - 4600, date: new Date(), r })
  await saveDraft(d)
  return `New ${type} ${d.header.u_DocNum} submitted in SAP.`
}

export function sapUserByCode(code: string) {
  return MOCK_SAP_USERS.find((u) => u.code.toLowerCase() === code.toLowerCase())
}
