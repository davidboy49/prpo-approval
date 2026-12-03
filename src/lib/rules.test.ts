import { describe, expect, it } from 'vitest'
import { answerDateNow, applyAnswer, evaluate, isPendingFor, whoDecided, type Step } from './rules'

const ap = (approverId: number, status = 'W') => ({ approverId, name: `A${approverId}`, status, updateDate: null })
const twoStep: Step[] = [
  { stepCode: 3, sortId: 1, approvers: [ap(22)] },
  { stepCode: 8, sortId: 2, approvers: [ap(1)] },
]

describe('evaluate', () => {
  it('waits on the first incomplete step', () => {
    expect(evaluate(twoStep)).toMatchObject({ status: 'W', current: { stepCode: 3 } })
  })
  it('moves on when a step has its approval', () => {
    const s = [{ ...twoStep[0], approvers: [ap(22, 'Y')] }, twoStep[1]]
    expect(evaluate(s).current?.stepCode).toBe(8)
  })
  it('is approved when every step is approved', () => {
    expect(evaluate(twoStep.map((s) => ({ ...s, approvers: s.approvers.map((a) => ({ ...a, status: 'Y' })) }))).status).toBe('Y')
  })
  it('is rejected on any rejection', () => {
    expect(evaluate([{ ...twoStep[0], approvers: [ap(22, 'N')] }, twoStep[1]]).status).toBe('N')
  })
  it('one of several approvers is enough', () => {
    const s: Step[] = [{ stepCode: 2, sortId: 1, approvers: [ap(1), ap(30, 'Y'), ap(31)] }]
    expect(evaluate(s).status).toBe('Y')
  })
  it('canceled documents are rejected', () => {
    expect(evaluate(twoStep, 'W', true).status).toBe('N')
  })
})

describe('isPendingFor', () => {
  it('only the current step approver can answer', () => {
    expect(isPendingFor(twoStep, 22)).toBe(true)
    expect(isPendingFor(twoStep, 1)).toBe(false)
    expect(isPendingFor(twoStep, null)).toBe(false)
  })
  it('a parallel approver loses the turn once another approves', () => {
    const s: Step[] = [{ stepCode: 2, sortId: 1, approvers: [ap(1), ap(30, 'Y')] }]
    expect(isPendingFor(s, 1)).toBe(false)
    expect(whoDecided(s, 1)?.approverId).toBe(30)
  })
})

describe('applyAnswer', () => {
  it('marks the approver on the current step', () => {
    const s = applyAnswer(twoStep, 22, 'Approve', '2026-08-11')
    expect(s[0].approvers[0].status).toBe('Y')
    expect(s[1].approvers[0].status).toBe('W')
  })
})

describe('answerDateNow', () => {
  it('is Cambodia time without zone', () => {
    expect(answerDateNow(new Date('2026-08-07T03:00:00Z'))).toBe('2026-08-07T10:00:00')
  })
})
