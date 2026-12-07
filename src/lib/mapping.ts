// Pure: turns raw Anajak API rows into the app's Document shape. Unit tested.
import type { ApprovalHeader, ApprovalLine, DocHeader, DocLine } from './anajak-types'
import { OBJ_TYPE_PO } from './anajak-types'
import type { Step } from './rules'

/** The manual's PRheader example nests rows as {header:{...}}; accept both shapes. */
export function flattenHeaders(rows: unknown[]): DocHeader[] {
  const out: DocHeader[] = []
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (o.header && typeof o.header === 'object') {
      out.push(o.header as DocHeader)
      for (const [k, v] of Object.entries(o)) if (k !== 'header' && v && typeof v === 'object' && 'draftKey' in (v as object)) out.push(v as DocHeader)
    } else if ('draftKey' in o) out.push(o as unknown as DocHeader)
  }
  return out
}

export function buildSteps(lines: ApprovalLine[], wddCode: number): Step[] {
  const mine = lines.filter((l) => Number(l.wddCode) === Number(wddCode))
  const byStep = new Map<string, Step>()
  for (const l of mine) {
    const key = `${l.sortId}:${l.stepCode}`
    let s = byStep.get(key)
    if (!s) byStep.set(key, (s = { stepCode: Number(l.stepCode), sortId: Number(l.sortId), approvers: [] }))
    if (s.approvers.some((a) => a.approverId === Number(l.approverID))) continue
    s.approvers.push({ approverId: Number(l.approverID), name: l.requesterName ?? `Approver ${l.approverID}`, status: l.statusCode ?? 'W', updateDate: l.updateDate ?? null })
  }
  return [...byStep.values()].sort((a, b) => a.sortId - b.sortId || a.stepCode - b.stepCode)
}

const d = (s: string | null | undefined) => (s ? new Date(String(s).slice(0, 10) + 'T00:00:00+07:00') : null)

/** createDate + createTime (HHMM integer, e.g. 1655) in Cambodia time. */
export function submittedAt(date: string | null | undefined, time: number | null | undefined): Date | null {
  if (!date) return null
  const t = String(time ?? 0).padStart(4, '0')
  return new Date(`${String(date).slice(0, 10)}T${t.slice(0, 2)}:${t.slice(2)}:00+07:00`)
}

export type DocumentRow = {
  draftKey: number
  type: 'PR' | 'PO'
  docNum: string | null
  draftDocNum: number | null
  officialDocNum: string | null
  docType: string | null
  canceled: boolean
  docDate: Date | null
  reqDate: Date | null
  requester: string | null
  ownerName: string | null
  departmentName: string | null
  purposeName: string | null
  cardCode: string | null
  cardName: string | null
  bplName: string | null
  mainProject: string | null
  comments: string | null
  docTotal: number
  vatSum: number
  header: DocHeader
  lines: DocLine[]
  wddCode: number | null
  wtmCode: number | null
  approvalStatus: string
  remarks: string | null
  submittedAt: Date | null
  steps: Step[]
}

export function buildDocuments(input: {
  prHeaders: unknown[]
  poHeaders: unknown[]
  prLines: DocLine[]
  poLines: DocLine[]
  prApprHeaders: ApprovalHeader[]
  poApprHeaders: ApprovalHeader[]
  prApprLines: ApprovalLine[]
  poApprLines: ApprovalLine[]
}): DocumentRow[] {
  const out: DocumentRow[] = []
  const sets = [
    { type: 'PR' as const, headers: flattenHeaders(input.prHeaders), lines: input.prLines, ah: input.prApprHeaders, al: input.prApprLines },
    { type: 'PO' as const, headers: flattenHeaders(input.poHeaders), lines: input.poLines, ah: input.poApprHeaders, al: input.poApprLines },
  ]
  for (const set of sets) {
    for (const h of set.headers) {
      const type = String(h.objType) === OBJ_TYPE_PO ? 'PO' : set.type
      const appr = set.ah.find((a) => Number(a.draftEntry) === Number(h.draftKey) && (!a.documentType || a.documentType === type))
      out.push({
        draftKey: Number(h.draftKey),
        type,
        docNum: h.u_DocNum ?? h.officialDocNum ?? null,
        draftDocNum: h.draftDocNum ?? null,
        officialDocNum: h.officialDocNum ?? null,
        docType: h.docType ?? null,
        canceled: h.canceled === 'Y',
        docDate: d(h.docDate),
        reqDate: d(h.reqDate ?? h.docDueDate ?? null),
        requester: h.requester ?? null,
        ownerName: h.ownerName ?? null,
        departmentName: h.departmentName ?? null,
        purposeName: h.purposeName ?? null,
        cardCode: h.cardCode ?? null,
        cardName: h.cardName ?? null,
        bplName: h.bplName ?? null,
        mainProject: h.u_MainProject ?? null,
        comments: h.comments ?? null,
        docTotal: Number(h.docTotal ?? 0),
        vatSum: Number(h.vatSum ?? 0),
        header: h,
        lines: set.lines.filter((l) => Number(l.docEntry) === Number(h.draftKey)).sort((a, b) => a.lineNum - b.lineNum),
        wddCode: appr?.wddCode ?? null,
        wtmCode: appr?.wtmCode ?? null,
        approvalStatus: appr?.statusCode ?? (h.officialDocNum ? 'Y' : 'W'),
        remarks: appr?.remarks ?? null,
        submittedAt: submittedAt(appr?.createDate, appr?.createTime),
        steps: appr ? buildSteps(set.al, appr.wddCode) : [],
      })
    }
  }
  return out
}
