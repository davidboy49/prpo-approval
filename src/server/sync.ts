import 'server-only'
import { anajak } from './anajak'
import { prisma } from './db'
import { buildDocuments, buildSteps, type DocumentRow } from '@/lib/mapping'
import type { Prisma } from '@/generated/prisma/client'

const intervalMs = () => Number(process.env.SYNC_INTERVAL_MINUTES ?? 2) * 60_000

function toData(d: DocumentRow) {
  const { header, lines, steps, ...rest } = d
  return {
    ...rest,
    header: header as unknown as Prisma.InputJsonValue,
    lines: lines as unknown as Prisma.InputJsonValue,
    steps: steps as unknown as Prisma.InputJsonValue,
    syncedAt: new Date(),
  }
}

/** Pulls all 8 GET endpoints and upserts every document. */
export async function syncAll(): Promise<{ ok: boolean; documents: number; error?: string }> {
  const run = await prisma.syncRun.create({ data: {} })
  try {
    const [prHeaders, prLines, prApprHeaders, prApprLines, poHeaders, poLines, poApprHeaders, poApprLines] = await Promise.all([
      anajak.prHeaders(),
      anajak.prLines(),
      anajak.prApprovalHeaders(),
      anajak.prApprovalLines(),
      anajak.poHeaders(),
      anajak.poLines(),
      anajak.poApprovalHeaders(),
      anajak.poApprovalLines(),
    ])
    const docs = buildDocuments({ prHeaders, poHeaders, prLines, poLines, prApprHeaders, poApprHeaders, prApprLines, poApprLines })
    for (const d of docs) {
      const data = toData(d)
      await prisma.document.upsert({ where: { draftKey: d.draftKey }, create: data, update: data })
    }
    await prisma.syncRun.update({ where: { id: run.id }, data: { ok: true, documents: docs.length, finishedAt: new Date() } })
    return { ok: true, documents: docs.length }
  } catch (e) {
    const error = (e as Error).message
    await prisma.syncRun.update({ where: { id: run.id }, data: { ok: false, error, finishedAt: new Date() } })
    return { ok: false, documents: 0, error }
  }
}

/** Sync if the last successful sync is older than the interval. Used on page views. */
export async function syncIfStale(): Promise<void> {
  const last = await prisma.syncRun.findFirst({ where: { ok: true }, orderBy: { startedAt: 'desc' } })
  const running = await prisma.syncRun.findFirst({ where: { finishedAt: null, startedAt: { gt: new Date(Date.now() - 60_000) } } })
  if (running) return
  if (!last || Date.now() - last.startedAt.getTime() > intervalMs()) await syncAll()
}

/**
 * Re-reads the approval route of one document straight from the API, just
 * before an answer is sent, so a decision made in the SAP client a minute ago
 * is seen. The API has no per-document filter, so this reads the whole list.
 */
export async function refreshApproval(draftKey: number, type: 'PR' | 'PO') {
  const [headers, lines] =
    type === 'PR'
      ? await Promise.all([anajak.prApprovalHeaders(), anajak.prApprovalLines()])
      : await Promise.all([anajak.poApprovalHeaders(), anajak.poApprovalLines()])
  const h = headers.find((x) => Number(x.draftEntry) === draftKey && (!x.documentType || x.documentType === type))
  if (!h) return null
  const steps = buildSteps(lines, h.wddCode)
  return prisma.document.update({
    where: { draftKey },
    data: { approvalStatus: h.statusCode, remarks: h.remarks, wddCode: h.wddCode, wtmCode: h.wtmCode, steps: steps as unknown as Prisma.InputJsonValue, syncedAt: new Date() },
  })
}
