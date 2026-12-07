// Mock SAP Business One drafts for the built-in Anajak API mock.
// Deterministic (seeded) so every reset gives the same documents.
// All names, vendors and amounts are invented sample data.
import type { ApprovalHeader, ApprovalLine, DocHeader, DocLine } from '@/lib/anajak-types'

export type MockDraftData = {
  draftKey: number
  type: 'PR' | 'PO'
  header: DocHeader
  lines: DocLine[]
  apprHeader: ApprovalHeader
  apprLines: ApprovalLine[]
}

/** SAP users known to the mock. approvalID (user code) -> approverID. */
export const MOCK_SAP_USERS: { code: string; approverId: number; name: string }[] = [
  { code: 'manager', approverId: 1, name: 'Accounting & Finance Manager' },
  { code: 'manager01', approverId: 30, name: 'manager 01' },
  { code: 'chanpiseth', approverId: 31, name: 'Chanpiseth RETH' },
  { code: 'procmgr', approverId: 22, name: 'Procurement Manager' },
  { code: 'sitemgr', approverId: 45, name: 'Site Manager' },
]
const U = Object.fromEntries(MOCK_SAP_USERS.map((u) => [u.approverId, u]))

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const BRANCHES = [
  { id: 13, name: 'The Anajak-Project', prefix: 'ANJ', project: 'HAE-0001' },
  { id: 1, name: 'Hanuman Estate HQ', prefix: 'HQ', project: 'HAE-0000' },
]
const PURPOSES = [
  { code: '01', name: 'Centralize - Housekeeping & Stationary' },
  { code: '03', name: 'Centralize - IT Equipment' },
  { code: '05', name: 'ANJ - Construction Material' },
  { code: '08', name: 'ANJ - Temporary Work Service' },
  { code: '09', name: 'ANJ - Furniture & Fit-out' },
]
const ITEMS: Record<string, { code: string; d: string; uom: string; price: number; acct: string; type?: 'S' }[]> = {
  '01': [
    { code: 'I-400-01-0001', d: 'Combination Wrench Set', uom: 'Set', price: 9, acct: '1301601' },
    { code: 'I-400-01-0002', d: 'Star Key Set', uom: 'Set', price: 9, acct: '1301601' },
    { code: 'I-410-02-0003', d: 'A4 paper 80gsm, box of 5 reams', uom: 'Box', price: 18.5, acct: '6101020' },
    { code: 'I-410-02-0007', d: 'Floor cleaner 5L', uom: 'Can', price: 6.2, acct: '6101030' },
  ],
  '03': [
    { code: 'I-610-01-0004', d: 'Laptop 14 in, i5, 16 GB RAM, 512 GB SSD', uom: 'Unit', price: 820, acct: '1201610' },
    { code: 'I-610-01-0011', d: '24 in monitor, IPS', uom: 'Unit', price: 145, acct: '1201610' },
    { code: 'I-610-03-0002', d: 'Network switch 24-port PoE', uom: 'Unit', price: 410, acct: '1201610' },
  ],
  '05': [
    { code: 'I-210-02-0012', d: 'Deformed rebar D16, 12m', uom: 'Ton', price: 840, acct: '1301210' },
    { code: 'I-210-02-0010', d: 'Deformed rebar D12, 12m', uom: 'Ton', price: 810, acct: '1301210' },
    { code: 'I-220-01-0001', d: 'Portland cement 50kg', uom: 'Bag', price: 6.8, acct: '1301220' },
    { code: 'I-230-04-0005', d: 'Ready-mix concrete C30', uom: 'm3', price: 78, acct: '1301230' },
  ],
  '08': [
    { code: 'S-900-01-0003', d: 'General labour, per worker-day', uom: 'Day', price: 25, acct: '5201003', type: 'S' },
    { code: 'S-900-01-0001', d: 'Site cleaning service', uom: 'Lot', price: 620, acct: '5201001', type: 'S' },
  ],
  '09': [
    { code: 'I-128-01-0001', d: 'Lower Kitchen Cabinet, Plywood 6mm, L:3.2m x W:0.6m x H:0.9m, incl. marble and accessories', uom: 'Set', price: 480, acct: '1301128' },
    { code: 'I-128-01-0002', d: 'Upper Kitchen Cabinet, MC 6mm, L:3.2m x W:0.35m x H:0.7m', uom: 'Set', price: 310, acct: '1301128' },
  ],
}
const VENDORS = [
  { code: 'V0100004', name: '7 GATES SYSTEM CO., LTD.' },
  { code: 'V0100212', name: 'Sample Steel Supply Co., Ltd.' },
  { code: 'V0100301', name: 'Sample Paint & Coating Trading' },
  { code: 'V0100385', name: 'Sample Furniture Works' },
  { code: 'V0100150', name: 'Sample IT Distribution Co., Ltd.' },
  { code: 'V0100090', name: 'Sample Labour Services' },
]
const REQUESTERS = [
  { code: 'finan06', owner: 'BOU SREYPOV', dept: 'Finance' },
  { code: 'logis01', owner: 'KEO DALIN', dept: 'Logistics' },
  { code: 'proc02', owner: 'SOK DARA', dept: 'Procurement' },
  { code: 'site03', owner: 'CHEA VANNAK', dept: 'Site Operations' },
  { code: 'it01', owner: 'LIM SOPHAL', dept: 'IT' },
]
const NOTES = ['pls bong', 'urgent, needed on site this week', 'as per quotation attached', 'replacement for damaged items', '', 'budget approved in monthly plan', 'please approve before Friday']

const iso = (d: Date) => d.toISOString().slice(0, 10) + 'T00:00:00'

/**
 * Approval template (mock): which SAP approvers sign at each step.
 * PR under $1,000: Finance. PR $1,000+: Procurement then Finance.
 * PO: any one of three managers. PO over $10,000: plus Finance.
 * Site service PRs: Site Manager first.
 */
export function routeFor(type: 'PR' | 'PO', total: number, purpose: string): { stepCode: number; approvers: number[] }[] {
  if (type === 'PO') return total > 10_000 ? [{ stepCode: 2, approvers: [30, 31] }, { stepCode: 5, approvers: [1] }] : [{ stepCode: 2, approvers: [1, 30, 31] }]
  const steps: { stepCode: number; approvers: number[] }[] = []
  if (purpose === '08') steps.push({ stepCode: 4, approvers: [45] })
  if (total >= 1000) steps.push({ stepCode: 3, approvers: [22] })
  steps.push({ stepCode: 8, approvers: [1] })
  return steps
}

export function makeDraft(o: {
  draftKey: number
  type: 'PR' | 'PO'
  seq: number
  date: Date
  r: () => number
  progress?: 'pending' | 'firstDone' | 'approved' | 'rejected'
}): MockDraftData {
  const { r, type, draftKey } = o
  const branch = BRANCHES[r() < 0.75 ? 0 : 1]
  const purpose = type === 'PO' ? PURPOSES[[2, 4, 1][Math.floor(r() * 3)]] : PURPOSES[Math.floor(r() * PURPOSES.length)]
  const catalog = ITEMS[purpose.code]
  const nLines = 1 + Math.floor(r() * Math.min(3, catalog.length))
  const picked = [...catalog].sort(() => r() - 0.5).slice(0, nLines)
  const vendor = purpose.code === '03' ? VENDORS[4] : purpose.code === '05' ? VENDORS[1 + Math.floor(r() * 2)] : purpose.code === '09' ? VENDORS[3] : purpose.code === '08' ? VENDORS[5] : VENDORS[0]
  const reqr = purpose.code === '03' ? REQUESTERS[4] : purpose.code === '08' || purpose.code === '05' ? REQUESTERS[2 + Math.floor(r() * 2)] : REQUESTERS[Math.floor(r() * 2)]
  const qtyBase = purpose.code === '05' ? 8 : purpose.code === '08' ? 40 : 5
  const lines: DocLine[] = picked.map((it, i) => {
    const quantity = Math.max(1, Math.round(qtyBase * (0.5 + r() * 1.5)))
    const disc = r() < 0.3 ? [2, 5, 10][Math.floor(r() * 3)] : 0
    const lineTotal = Math.round(quantity * it.price * (1 - disc / 100) * 100) / 100
    return {
      docEntry: draftKey,
      lineNum: i,
      itemCode: it.code,
      dscription: it.d,
      quantity,
      price: it.price,
      discPrcnt: disc,
      lineTotal,
      whsName: branch.id === 13 ? 'Anajak Project' : 'HQ Store',
      uomCode: it.uom,
      acctCode: it.acct,
      vatPrcnt: type === 'PO' ? 10 : 0,
      ocrCode: branch.project,
      ocrCode2: branch.id === 13 ? 'EXP-0000' : 'A001',
      ocrCode3: branch.id === 13 ? 'HAE-0101' : 'HQ01',
      ocrCode4: 'H-000000',
      ocrCode5: `DPT-00${10 + Math.floor(r() * 20)}`,
      u_ShareExpTo: null,
      pqtReqDate: iso(new Date(o.date.getTime() + 10 * 864e5)),
      lineVendor: vendor.code,
      u_CC_Dscr: branch.id === 13 ? `PROJECT; ${['Block A1', 'Block B', 'Drainage', 'Facade'][Math.floor(r() * 4)]}; THE ANAJAK; PHASE 1` : `GENERAL; HQ; GENERAL; ${reqr.dept}`,
      u_WorkType: null,
    }
  })
  const net = Math.round(lines.reduce((s, l) => s + l.lineTotal, 0) * 100) / 100
  const vatSum = type === 'PO' ? Math.round(net * 0.1 * 100) / 100 : 0
  const docTotal = Math.round((net + vatSum) * 100) / 100
  const ym = `${String(o.date.getFullYear()).slice(2)}${String(o.date.getMonth() + 1).padStart(2, '0')}`
  const docNum = type === 'PR' ? `${branch.prefix}-PR-${purpose.code}-${ym}-${String(o.seq).padStart(3, '0')}` : `${branch.prefix}-PO-${ym}-${String(o.seq).padStart(4, '0')}`
  const reqDate = new Date(o.date.getTime() + (2 + Math.floor(r() * 20)) * 864e5)
  const header: DocHeader = {
    draftKey,
    officialKey: null,
    draftDocNum: 1100 + o.seq,
    officialDocNum: null,
    docType: catalog[0].type ?? 'I',
    canceled: 'N',
    docStatus: 'O',
    docDate: iso(o.date),
    docDueDate: iso(new Date(o.date.getTime() + 30 * 864e5)),
    taxDate: iso(o.date),
    reqDate: iso(reqDate),
    vatRegNum: branch.prefix,
    reqType: 12,
    requester: reqr.code,
    department: -2,
    departmentName: reqr.dept,
    u_MainProject: branch.project,
    bplId: branch.id,
    bplName: branch.name,
    u_DocNum: docNum,
    ownerCode: 1,
    ownerName: reqr.owner,
    comments: NOTES[Math.floor(r() * NOTES.length)] || null,
    docTotal,
    vatSum,
    cardCode: type === 'PO' ? vendor.code : undefined,
    cardName: type === 'PO' ? vendor.name : undefined,
    slpCode: type === 'PO' ? -1 : undefined,
    slpName: type === 'PO' ? '-No Sales Employee-' : undefined,
    u_ShareExpense: 'I',
    u_TempType: 'IN',
    u_Purpose: purpose.code,
    purposeName: purpose.name,
    objType: type === 'PO' ? '22' : '1470000113',
  }
  const wddCode = 11000 + draftKey - 4000
  const route = routeFor(type, docTotal, purpose.code)
  const apprLines: ApprovalLine[] = []
  route.forEach((s, i) => {
    for (const id of s.approvers)
      apprLines.push({ wddCode, stepCode: s.stepCode, sortId: i + 1, approverID: id, requesterName: U[id].name, statusCode: 'W', approvalStatus: 'Pending', updateDate: iso(o.date), updateTime: null })
  })
  const created = 800 + Math.floor(r() * 9) * 100 + Math.floor(r() * 6) * 10
  const apprHeader: ApprovalHeader = {
    wddCode,
    wtmCode: type === 'PO' ? 13 : 14,
    requesterID: 1,
    requesterName: reqr.owner,
    userCode: reqr.code,
    documentType: type,
    draftEntry: draftKey,
    docDate: iso(o.date),
    statusCode: 'W',
    docStatus: 'Pending',
    remarks: NOTES[Math.floor(r() * NOTES.length)] || null,
    createDate: iso(o.date),
    createTime: created,
    isDraft: 'Y',
  }
  const d: MockDraftData = { draftKey, type, header, lines, apprHeader, apprLines }
  const p = o.progress ?? 'pending'
  if (p === 'firstDone' && route.length > 1) answerOnDraft(d, route[0].approvers[0], 'Approve', iso(new Date(o.date.getTime() + 864e5)))
  if (p === 'approved') for (const s of route) answerOnDraft(d, s.approvers[0], 'Approve', iso(new Date(o.date.getTime() + 864e5)))
  if (p === 'rejected') answerOnDraft(d, route[0].approvers[0], 'Reject', iso(new Date(o.date.getTime() + 864e5)))
  return d
}

/**
 * What SAP does when an approver answers: mark the line, move the document on,
 * and on final approval turn the draft into an official document.
 * Returns an error message when the answer is not allowed.
 */
export function answerOnDraft(d: MockDraftData, approverId: number, answer: 'Approve' | 'Reject', when: string): string | null {
  if (d.apprHeader.statusCode !== 'W') return `Document is already ${d.apprHeader.statusCode === 'Y' ? 'approved' : 'not approved'}.`
  const sorts = [...new Set(d.apprLines.map((l) => l.sortId))].sort((a, b) => a - b)
  const current = sorts.find((s) => !d.apprLines.some((l) => l.sortId === s && l.statusCode === 'Y'))
  if (current == null) return 'Document has no pending stage.'
  const line = d.apprLines.find((l) => l.sortId === current && l.approverID === approverId)
  if (!line) return 'This user is not an approver at the current stage.'
  if (line.statusCode !== 'W') return 'This user already answered.'
  line.statusCode = answer === 'Approve' ? 'Y' : 'N'
  line.approvalStatus = answer === 'Approve' ? 'Approved' : 'Not Approved'
  line.updateDate = when
  if (answer === 'Reject') {
    d.apprHeader.statusCode = 'N'
    d.apprHeader.docStatus = 'Not Approved'
    return null
  }
  const left = sorts.filter((s) => !d.apprLines.some((l) => l.sortId === s && l.statusCode === 'Y'))
  if (!left.length) {
    d.apprHeader.statusCode = 'Y'
    d.apprHeader.docStatus = 'Approved'
    d.header.officialKey = 1000 + d.draftKey
    d.header.officialDocNum = d.header.u_DocNum ?? null
    d.header.docStatus = 'C'
  }
  return null
}

/** The mock's starting data set: ~30 drafts over the last month. */
export function initialDrafts(today = new Date()): MockDraftData[] {
  const r = rng(49)
  const out: MockDraftData[] = []
  const plan: ('pending' | 'firstDone' | 'approved' | 'rejected')[] = []
  for (let i = 0; i < 30; i++) plan.push(i < 18 ? (i % 4 === 3 ? 'firstDone' : 'pending') : i < 25 ? 'approved' : i < 28 ? 'rejected' : 'pending')
  let pr = 1
  let po = 1
  plan.forEach((progress, i) => {
    const type: 'PR' | 'PO' = i % 3 === 1 ? 'PO' : 'PR'
    const daysAgo = progress === 'pending' || progress === 'firstDone' ? 1 + Math.floor(i / 3) : 8 + i
    const date = new Date(today.getTime() - daysAgo * 864e5)
    out.push(makeDraft({ draftKey: 4700 + i, type, seq: type === 'PR' ? pr++ : po++, date, r, progress }))
  })
  return out
}
