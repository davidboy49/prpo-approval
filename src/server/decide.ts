import 'server-only'
import { AnajakError, anajak } from './anajak'
import { audit, type CurrentUser } from './auth'
import { prisma } from './db'
import { refreshApproval } from './sync'
import { answerDateNow, applyAnswer, evaluate, isPendingFor, whoDecided, type Step } from '@/lib/rules'
import type { Prisma } from '@/generated/prisma/client'

export type DecideResult = { draftKey: number; docNum: string | null; ok: boolean; message: string }

/**
 * Approve or reject one document:
 * 1. lock the document so two people in this app cannot answer it at once,
 * 2. re-read its approval route from SAP,
 * 3. check this user is a pending approver on the current step,
 * 4. POST ApprovalAnswer and record the result.
 */
export async function decide(user: CurrentUser, draftKey: number, answer: 'Approve' | 'Reject', remark: string): Promise<DecideResult> {
  if (!user.sapUserCode || user.sapApproverId == null) {
    return { draftKey, docNum: null, ok: false, message: 'Your account is not linked to an SAP approver. Ask an admin to set your SAP user code and approver ID.' }
  }
  if (answer === 'Reject' && !remark.trim()) return { draftKey, docNum: null, ok: false, message: 'A remark is required to reject.' }

  return prisma.$transaction(
    async (tx) => {
      // Transaction-scoped lock on this draft key
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${draftKey}::bigint)`
      const doc = await tx.document.findUnique({ where: { draftKey } })
      if (!doc) return { draftKey, docNum: null, ok: false, message: 'Document not found. It may have been removed in SAP.' }

      let fresh = doc
      try {
        fresh = (await refreshApproval(draftKey, doc.type as 'PR' | 'PO')) ?? doc
      } catch (e) {
        return { draftKey, docNum: doc.docNum, ok: false, message: `Could not check SAP before answering: ${(e as Error).message}` }
      }
      const steps = fresh.steps as unknown as Step[]
      const current = evaluate(steps, fresh.approvalStatus, fresh.canceled).current

      if (!isPendingFor(steps, user.sapApproverId, fresh.approvalStatus, fresh.canceled)) {
        const by = whoDecided(steps, user.sapApproverId!)
        const message = by
          ? `Already ${by.status === 'N' ? 'rejected' : 'approved'} in SAP by ${by.name}${by.updateDate ? ` on ${by.updateDate.slice(0, 10)}` : ''}. Nothing was sent.`
          : 'This document is no longer waiting for you. Nothing was sent.'
        await tx.answer.create({
          data: { draftKey, stepCode: current?.stepCode ?? 0, userId: user.id, sapUserCode: user.sapUserCode!, answer, remark, answerDate: answerDateNow(), status: 'CONFLICT', error: message },
        })
        await audit({ userId: user.id, action: `tried to ${answer.toLowerCase()}`, draftKey, docNum: doc.docNum, detail: message })
        return { draftKey, docNum: doc.docNum, ok: false, message }
      }

      const item = { draftkey: draftKey, approvalID: user.sapUserCode!, answer, remark, answerDate: answerDateNow() }
      try {
        const res = await anajak.approvalAnswer([item])
        const newSteps = applyAnswer(steps, user.sapApproverId!, answer, item.answerDate)
        const status = evaluate(newSteps, fresh.approvalStatus).status
        await tx.document.update({ where: { draftKey }, data: { steps: newSteps as unknown as Prisma.InputJsonValue, approvalStatus: status } })
        await tx.answer.create({
          data: { draftKey, stepCode: current!.stepCode, userId: user.id, sapUserCode: item.approvalID, answer, remark, answerDate: item.answerDate, status: 'SENT', sentAt: new Date(), response: res as unknown as Prisma.InputJsonValue },
        })
        await audit({ userId: user.id, action: answer === 'Approve' ? 'approved' : 'rejected', draftKey, docNum: doc.docNum, detail: remark || undefined })
        return { draftKey, docNum: doc.docNum, ok: true, message: answer === 'Approve' ? 'Approved in SAP.' : 'Rejected in SAP.' }
      } catch (e) {
        const message = e instanceof AnajakError ? e.message : (e as Error).message
        await tx.answer.create({
          data: { draftKey, stepCode: current!.stepCode, userId: user.id, sapUserCode: item.approvalID, answer, remark, answerDate: item.answerDate, status: 'FAILED', error: message, response: (e as AnajakError).body as Prisma.InputJsonValue | undefined },
        })
        await audit({ userId: user.id, action: `failed to ${answer.toLowerCase()}`, draftKey, docNum: doc.docNum, detail: message })
        return { draftKey, docNum: doc.docNum, ok: false, message: `SAP did not accept the answer: ${message}` }
      }
    },
    { timeout: 60_000, maxWait: 15_000 },
  )
}
