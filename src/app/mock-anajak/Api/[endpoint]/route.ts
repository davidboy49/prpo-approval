// Built-in mock of the Anajak Mobile Approval API (manual V2), backed by the MockDraft table.
// Point ANAJAK_BASE_URL at the real server to stop using it.
import { NextResponse, type NextRequest } from 'next/server'
import { answerOnDraft } from '@/mock/data'
import { loadDrafts, saveDraft, sapUserByCode } from '@/mock/store'

export const dynamic = 'force-dynamic'

const ok = (data: unknown[]) => NextResponse.json({ code: 200, status: 'Success', message: 'Synced successfully.', data })
const err = (code: number, message: string, errors?: { field: string; error: string }[]) =>
  NextResponse.json({ code, status: 'Error', message, ...(errors ? { errors } : {}) }, { status: code === 401 || code === 402 ? 401 : 400 })

function checkAuth(req: NextRequest) {
  let u = req.headers.get('username')
  let p = req.headers.get('password')
  const basic = req.headers.get('authorization')
  if (basic?.startsWith('Basic ')) [u, p] = Buffer.from(basic.slice(6), 'base64').toString().split(':')
  if (!u || !p) return err(401, 'Username and password are required')
  if (u !== (process.env.MOCK_ANAJAK_USERNAME ?? 'anajak') || p !== (process.env.MOCK_ANAJAK_PASSWORD ?? 'anajak')) return err(402, 'Invalid username or password')
  return null
}

function page<T>(req: NextRequest, rows: T[]) {
  const offset = Number(req.nextUrl.searchParams.get('Offset') ?? req.nextUrl.searchParams.get('offset') ?? 0)
  const limit = Number(req.nextUrl.searchParams.get('limit') ?? 10)
  return rows.slice(offset, offset + limit)
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ endpoint: string }> }) {
  const denied = checkAuth(req)
  if (denied) return denied
  const ep = (await ctx.params).endpoint.toLowerCase()
  const type = ep.startsWith('pr') ? 'PR' : ep.startsWith('po') ? 'PO' : null
  if (!type) return err(400, `Unknown endpoint ${ep}`)
  const drafts = await loadDrafts(type)
  switch (ep) {
    case 'prheader':
    case 'poheader':
      return ok(page(req, drafts.map((d) => d.header)))
    case 'prline':
    case 'podetial':
    case 'podetail':
      return ok(drafts.flatMap((d) => d.lines))
    case 'prapproveheader':
    case 'poapproveheader':
      return ok(drafts.map((d) => d.apprHeader))
    case 'prapproveline':
    case 'poapproveline':
      return ok(drafts.flatMap((d) => d.apprLines))
  }
  return err(400, `Unknown endpoint ${ep}`)
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ endpoint: string }> }) {
  const denied = checkAuth(req)
  if (denied) return denied
  if ((await ctx.params).endpoint.toLowerCase() !== 'approvalanswer') return err(400, 'Unknown endpoint')
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err(400, 'Some fields failed to process.', [{ field: 'body', error: 'Body must be a JSON array.' }])
  }
  if (!Array.isArray(body) || !body.length) return err(400, 'Some fields failed to process.', [{ field: 'body', error: 'Body must be a non-empty JSON array.' }])

  const drafts = await loadDrafts()
  const errors: { field: string; error: string }[] = []
  const touched = new Set<number>()
  for (const [i, item] of body.entries()) {
    const it = item as Record<string, unknown>
    const at = `[${i}]`
    if (!it.answer) errors.push({ field: `${at}Answer`, error: 'The Answer field is required.' })
    else if (it.answer !== 'Approve' && it.answer !== 'Reject') errors.push({ field: `${at}Answer`, error: 'Answer must be Approve or Reject.' })
    if (typeof it.answerDate !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(it.answerDate)) errors.push({ field: `${at}answerDate`, error: 'answerDate has an invalid date format.' })
    const user = typeof it.approvalID === 'string' ? sapUserByCode(it.approvalID) : undefined
    if (!user) errors.push({ field: `${at}approvalID`, error: 'Unknown SAP user.' })
    const d = drafts.find((x) => x.draftKey === Number(it.draftkey))
    if (!d) errors.push({ field: `${at}draftkey`, error: 'Draft not found.' })
    if (errors.length || !d || !user) continue
    const problem = answerOnDraft(d, user.approverId, it.answer as 'Approve' | 'Reject', it.answerDate as string)
    if (problem) errors.push({ field: `${at}draftkey`, error: problem })
    else touched.add(d.draftKey)
  }
  if (errors.length) return err(400, 'Some fields failed to process.', errors)
  for (const d of drafts) if (touched.has(d.draftKey)) await saveDraft(d)
  return NextResponse.json({ code: 200, status: 'Success', message: 'Approval answer saved successfully.' })
}
