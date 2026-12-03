import { describe, expect, it } from 'vitest'
import { buildDocuments, flattenHeaders, submittedAt } from './mapping'

// Rows copied from the API manual examples
const prHeaderManual = [
  {
    header: { draftKey: 4692, officialKey: null, draftDocNum: 1176, officialDocNum: null, docType: 'I', canceled: 'N', docStatus: 'O', docDate: '2026-05-20T00:00:00', reqDate: '2026-05-25T00:00:00', requester: 'finan06', u_DocNum: 'ANJ-PR-01-2608-001', docTotal: 54, vatSum: 0, objType: '1470000113' },
    1: { draftKey: 4684, officialKey: 1200, draftDocNum: 1174, officialDocNum: 'ANJ-PR-08-2605-001', docType: 'I', canceled: 'N', docStatus: 'C', docDate: '2026-05-20T00:00:00', docTotal: 0, vatSum: 0, objType: '1470000113' },
  },
]

describe('flattenHeaders', () => {
  it('reads the nested shape from the manual', () => {
    expect(flattenHeaders(prHeaderManual).map((h) => h.draftKey)).toEqual([4692, 4684])
  })
  it('reads a flat list', () => {
    expect(flattenHeaders([{ draftKey: 1, objType: '22' }]).length).toBe(1)
  })
})

describe('buildDocuments', () => {
  it('joins header, lines and approval route by draft key and wddCode', () => {
    const docs = buildDocuments({
      prHeaders: prHeaderManual,
      poHeaders: [],
      prLines: [
        { docEntry: 4692, lineNum: 2, itemCode: 'B', dscription: 'Star Key Set', quantity: 3, price: 9, discPrcnt: 10, lineTotal: 27 },
        { docEntry: 4692, lineNum: 1, itemCode: 'A', dscription: 'Combination Wrench Set', quantity: 3, price: 9, discPrcnt: 10, lineTotal: 27 },
      ],
      poLines: [],
      prApprHeaders: [{ wddCode: 11977, wtmCode: 14, requesterID: 1, requesterName: 'x', userCode: 'manager', documentType: 'PR', draftEntry: 4692, docDate: null, statusCode: 'W', docStatus: 'Pending', remarks: 'pls bong', createDate: '2026-08-11T00:00:00', createTime: 1655, isDraft: 'Y' }],
      poApprHeaders: [],
      prApprLines: [
        { wddCode: 11977, stepCode: 8, sortId: 1, approverID: 1, requesterName: 'Accounting & Finance Manager', statusCode: 'W', approvalStatus: 'Pending', updateDate: null, updateTime: null },
        { wddCode: 99999, stepCode: 1, sortId: 1, approverID: 5, requesterName: 'other doc', statusCode: 'W', approvalStatus: 'Pending', updateDate: null, updateTime: null },
      ],
      poApprLines: [],
    })
    const d = docs.find((x) => x.draftKey === 4692)!
    expect(d.type).toBe('PR')
    expect(d.lines.map((l) => l.itemCode)).toEqual(['A', 'B'])
    expect(d.steps).toHaveLength(1)
    expect(d.steps[0].approvers[0]).toMatchObject({ approverId: 1, status: 'W' })
    expect(d.remarks).toBe('pls bong')
    const closed = docs.find((x) => x.draftKey === 4684)!
    expect(closed.approvalStatus).toBe('Y')
    expect(closed.steps).toEqual([])
  })
})

describe('submittedAt', () => {
  it('reads HHMM integers', () => {
    expect(submittedAt('2026-08-11T00:00:00', 1655)?.toISOString()).toBe('2026-08-11T09:55:00.000Z')
  })
})
