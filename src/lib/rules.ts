// Pure approval rules. No database, no network: unit tested in rules.test.ts.

export type StepApprover = {
  approverId: number
  name: string
  status: string // W | Y | N
  updateDate: string | null
}
export type Step = { stepCode: number; sortId: number; approvers: StepApprover[] }

/**
 * Approvals needed per step. The API does not return the template's
 * "required approvals" count yet, so one approval completes a step and
 * one rejection rejects the document (SAP B1 defaults).
 */
export const APPROVALS_NEEDED = 1
export const REJECTIONS_TO_REJECT = 1

export type Evaluation = {
  status: 'W' | 'Y' | 'N'
  current: Step | null
}

export function evaluate(steps: Step[], headerStatus = 'W', canceled = false): Evaluation {
  if (canceled) return { status: 'N', current: null }
  if (headerStatus === 'N') return { status: 'N', current: null }
  const ordered = [...steps].sort((a, b) => a.sortId - b.sortId || a.stepCode - b.stepCode)
  for (const s of ordered) {
    const no = s.approvers.filter((a) => a.status === 'N').length
    if (no >= REJECTIONS_TO_REJECT) return { status: 'N', current: null }
    const yes = s.approvers.filter((a) => a.status === 'Y').length
    if (yes < APPROVALS_NEEDED) return { status: 'W', current: s }
  }
  if (!ordered.length) return { status: (['W', 'Y', 'N'].includes(headerStatus) ? headerStatus : 'W') as Evaluation['status'], current: null }
  return { status: 'Y', current: null }
}

/** True when this SAP approver can answer the document right now. */
export function isPendingFor(steps: Step[], approverId: number | null | undefined, headerStatus = 'W', canceled = false): boolean {
  if (approverId == null) return false
  const e = evaluate(steps, headerStatus, canceled)
  return e.status === 'W' && !!e.current?.approvers.some((a) => a.approverId === approverId && a.status === 'W')
}

/** Who already decided the step this approver was waiting on, for the "already decided" message. */
export function whoDecided(steps: Step[], approverId: number): StepApprover | null {
  for (const s of steps) {
    if (!s.approvers.some((a) => a.approverId === approverId)) continue
    const d = s.approvers.find((a) => a.status !== 'W')
    if (d) return d
  }
  return null
}

/** Apply an answer locally (after SAP accepted it) so the screen updates before the next sync. */
export function applyAnswer(steps: Step[], approverId: number, answer: 'Approve' | 'Reject', at: string): Step[] {
  const e = evaluate(steps)
  return steps.map((s) =>
    s.stepCode === e.current?.stepCode && s.sortId === e.current?.sortId
      ? { ...s, approvers: s.approvers.map((a) => (a.approverId === approverId ? { ...a, status: answer === 'Approve' ? 'Y' : 'N', updateDate: at } : a)) }
      : s,
  )
}

/** answerDate in Cambodia time (UTC+7) without a zone suffix, like the manual's example. */
export function answerDateNow(now = new Date()): string {
  const t = new Date(now.getTime() + 7 * 3600_000)
  return t.toISOString().slice(0, 19)
}
