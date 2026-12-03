import 'server-only'
// Server-side client for the Anajak Mobile Approval API. Credentials never reach the browser.
import type { ApiEnvelope, ApprovalAnswerItem, ApprovalHeader, ApprovalLine, DocLine } from '@/lib/anajak-types'

const PAGE = 100

function base() {
  return (process.env.ANAJAK_BASE_URL ?? 'http://localhost:3000/mock-anajak').replace(/\/$/, '')
}

/**
 * ASSUMPTION: the manual's section 01 (authentication) is missing. Its error codes
 * (401 "Username and password are required", 402 "Invalid username or password")
 * suggest credentials on each call; we send them as HTTP Basic auth and as
 * username/password headers until the vendor confirms.
 */
function authHeaders(): Record<string, string> {
  const u = process.env.ANAJAK_USERNAME ?? ''
  const p = process.env.ANAJAK_PASSWORD ?? ''
  return { Authorization: 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64'), username: u, password: p }
}

export class AnajakError extends Error {
  constructor(
    message: string,
    public code?: number,
    public body?: unknown,
  ) {
    super(message)
  }
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<ApiEnvelope<T>> {
  let res: Response
  try {
    res = await fetch(base() + path, {
      method,
      headers: { ...authHeaders(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
  } catch (e) {
    throw new AnajakError(`Cannot reach the Anajak API at ${base()}: ${(e as Error).message}`)
  }
  let json: ApiEnvelope<T>
  try {
    json = (await res.json()) as ApiEnvelope<T>
  } catch {
    throw new AnajakError(`Anajak API returned HTTP ${res.status} without JSON`, res.status)
  }
  if (!res.ok || (json.code && json.code !== 200)) {
    const detail = json.errors?.map((e) => `${e.field}: ${e.error}`).join('; ')
    throw new AnajakError(`${json.message ?? 'Anajak API error'}${detail ? ` (${detail})` : ''}`, json.code ?? res.status, json)
  }
  return json
}

/** Reads every page of an endpoint that takes Offset/limit. */
async function getAll<T>(path: string, paged: boolean): Promise<T[]> {
  if (!paged) return (await call<T>('GET', path)).data ?? []
  const out: T[] = []
  for (let offset = 0; offset < 100_000; offset += PAGE) {
    const page = (await call<T>('GET', `${path}?Offset=${offset}&limit=${PAGE}`)).data ?? []
    out.push(...page)
    if (page.length < PAGE) break
  }
  return out
}

export const anajak = {
  prHeaders: () => getAll<unknown>('/Api/PRheader', true),
  prLines: () => getAll<DocLine>('/Api/PRline', false),
  prApprovalHeaders: () => getAll<ApprovalHeader>('/Api/PRApproveheader', false),
  prApprovalLines: () => getAll<ApprovalLine>('/Api/PRApproveline', false),
  poHeaders: () => getAll<unknown>('/Api/POheader', true),
  // Spelled "PODetial" in the manual
  poLines: () => getAll<DocLine>('/Api/PODetial', false),
  poApprovalHeaders: () => getAll<ApprovalHeader>('/Api/POApproveheader', false),
  poApprovalLines: () => getAll<ApprovalLine>('/Api/POApproveline', false),
  approvalAnswer: (items: ApprovalAnswerItem[]) => call<never>('POST', '/Api/ApprovalAnswer', items),
}
