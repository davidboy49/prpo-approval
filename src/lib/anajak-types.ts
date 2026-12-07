// Shapes from "Anajak Mobile Approval API Developer Manual V2".
// Only fields the app uses are typed; everything else is kept in Document.header.

export type ApiEnvelope<T> = {
  code: number
  status: string
  message: string
  data?: T[]
  errors?: { field: string; error: string }[]
}

export type DocHeader = {
  draftKey: number
  officialKey: number | null
  draftDocNum: number | null
  officialDocNum: string | null
  docType: 'I' | 'S' | string
  canceled: 'Y' | 'N' | string
  docStatus: 'O' | 'C' | string
  docDate: string | null
  docDueDate?: string | null
  taxDate?: string | null
  reqDate?: string | null
  requester?: string | null
  departmentName?: string | null
  u_MainProject?: string | null
  bplId?: number | null
  bplName?: string | null
  u_DocNum?: string | null
  ownerName?: string | null
  comments?: string | null
  docTotal: number
  vatSum: number
  cardCode?: string | null
  cardName?: string | null
  slpName?: string | null
  purposeName?: string | null
  objType: string // "1470000113" = Purchase Request, "22" = Purchase Order
  [k: string]: unknown
}

export type DocLine = {
  docEntry: number
  lineNum: number
  itemCode: string | null
  dscription: string | null
  quantity: number
  price: number
  discPrcnt: number
  lineTotal: number
  whsName?: string | null
  uomCode?: string | null
  acctCode?: string | null
  vatPrcnt?: number | null
  ocrCode?: string | null
  ocrCode2?: string | null
  ocrCode3?: string | null
  ocrCode4?: string | null
  ocrCode5?: string | null
  u_ShareExpTo?: string | null
  pqtReqDate?: string | null
  lineVendor?: string | null
  u_CC_Dscr?: string | null
  u_WorkType?: string | null
}

export type ApprovalHeader = {
  wddCode: number
  wtmCode: number
  requesterID: number
  requesterName: string
  userCode: string
  documentType: 'PR' | 'PO' | string
  draftEntry: number
  docDate: string | null
  statusCode: 'W' | 'Y' | 'N' | string
  docStatus: string
  remarks: string | null
  createDate: string | null
  createTime: number | null
  isDraft: string
}

export type ApprovalLine = {
  wddCode: number
  stepCode: number
  sortId: number
  approverID: number
  /** Despite the name, this is the approver's name. */
  requesterName: string
  statusCode: 'W' | 'Y' | 'N' | string
  approvalStatus: string
  updateDate: string | null
  updateTime: number | null
}

export type ApprovalAnswerItem = {
  draftkey: number
  approvalID: string
  answer: 'Approve' | 'Reject'
  remark: string
  answerDate: string
}

export const OBJ_TYPE_PR = '1470000113'
export const OBJ_TYPE_PO = '22'
