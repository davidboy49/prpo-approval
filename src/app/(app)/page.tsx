import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { syncIfStale } from '@/server/sync'
import { evaluate, isPendingFor, type Step } from '@/lib/rules'
import { DocList, type ListDoc } from '@/components/doc-list'
import { DocDetail } from '@/components/doc-detail'
import { Input, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

type SP = Promise<{ tab?: string; q?: string; type?: string; branch?: string; d?: string }>

const TABS = [
  { key: 'mine', label: 'Waiting for me' },
  { key: 'decided', label: 'Decided by me' },
  { key: 'all', label: 'All documents' },
]

export default async function Inbox({ searchParams }: { searchParams: SP }) {
  const me = await requireUser()
  await syncIfStale()
  const sp = await searchParams
  const tab = TABS.some((t) => t.key === sp.tab) ? sp.tab! : 'mine'
  const q = (sp.q ?? '').trim().toLowerCase()

  const docs = await prisma.document.findMany({ orderBy: [{ submittedAt: 'desc' }, { draftKey: 'desc' }] })
  const myAnswers = await prisma.answer.findMany({ where: { userId: me.id, status: 'SENT' }, select: { draftKey: true } })
  const answered = new Set(myAnswers.map((a) => a.draftKey))

  const rows = docs.map((d) => {
    const steps = d.steps as unknown as Step[]
    const e = evaluate(steps, d.approvalStatus, d.canceled)
    const mine = isPendingFor(steps, me.sapApproverId, d.approvalStatus, d.canceled)
    const decidedByMe = answered.has(d.draftKey) || steps.some((s) => s.approvers.some((a) => a.approverId === me.sapApproverId && a.status !== 'W'))
    return { d, status: e.status, mine, decidedByMe }
  })
  const counts = { mine: rows.filter((r) => r.mine).length }
  const branches = [...new Set(docs.map((d) => d.bplName).filter(Boolean))] as string[]

  const shown = rows.filter(
    (r) =>
      (tab === 'mine' ? r.mine : tab === 'decided' ? r.decidedByMe : true) &&
      (!sp.type || r.d.type === sp.type) &&
      (!sp.branch || r.d.bplName === sp.branch) &&
      (!q || [r.d.docNum, r.d.cardName, r.d.requester, r.d.ownerName, r.d.purposeName, String(r.d.draftKey)].join(' ').toLowerCase().includes(q)),
  )

  const list: ListDoc[] = shown.map(({ d, status, mine }) => ({
    draftKey: d.draftKey,
    type: d.type,
    docNum: d.docNum ?? `Draft ${d.draftKey}`,
    title: (d.type === 'PO' ? d.cardName : d.purposeName) ?? '-',
    who: d.ownerName && d.ownerName !== '-' ? d.ownerName : (d.requester ?? ''),
    branch: d.bplName ?? '',
    submitted: (d.submittedAt ?? d.docDate)?.toISOString() ?? null,
    reqDate: d.reqDate?.toISOString() ?? null,
    total: d.docTotal,
    lines: Array.isArray(d.lines) ? d.lines.length : 0,
    status,
    canAnswer: mine,
  }))

  const selected = sp.d ? Number(sp.d) : tab === 'mine' ? list[0]?.draftKey : undefined
  const selDoc = selected ? docs.find((d) => d.draftKey === selected) : undefined
  const params = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const all = { tab, q: sp.q, type: sp.type, branch: sp.branch, ...extra }
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v)
    return `/?${p}`
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(340px,420px)_1fr]">
      <section className={cn('flex min-w-0 flex-col rounded-lg border bg-card lg:h-[calc(100dvh-7rem)]', sp.d && 'hidden lg:flex')}>
        <nav className="flex gap-1 overflow-x-auto border-b px-3 pt-2" aria-label="Views">
          {TABS.map((t) => (
            <Link key={t.key} href={params({ tab: t.key, d: undefined })} className={cn('border-b-2 px-2.5 py-2 text-sm font-medium whitespace-nowrap', tab === t.key ? 'border-accent-foreground text-accent-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t.label}
              {t.key === 'mine' && <span className="ml-1.5 rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{counts.mine}</span>}
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap gap-2 border-b p-3" action="/">
          <input type="hidden" name="tab" value={tab} />
          <Input name="q" defaultValue={sp.q} placeholder="Search doc no., vendor, requester" className="min-w-40 flex-1" aria-label="Search" />
          <Select name="type" defaultValue={sp.type ?? ''} aria-label="Document type">
            <option value="">PR + PO</option>
            <option value="PR">PR only</option>
            <option value="PO">PO only</option>
          </Select>
          <Select name="branch" defaultValue={sp.branch ?? ''} aria-label="Branch">
            <option value="">All branches</option>
            {branches.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Select>
          <button className="h-9 rounded-md border px-3 text-sm hover:bg-muted">Filter</button>
        </form>
        {me.sapApproverId == null && tab === 'mine' ? (
          <p className="p-6 text-sm text-muted-foreground">Your account is not linked to an SAP approver yet, so nothing can wait for you. Ask an admin to set your SAP user code and approver ID.</p>
        ) : (
          <DocList docs={list} selected={selected} hrefBase={params({})} emptyText={tab === 'mine' ? 'Nothing is waiting for you.' : 'No documents match.'} />
        )}
      </section>
      <section className={cn('min-w-0', !sp.d && 'hidden lg:block')}>
        {selDoc ? (
          <DocDetail doc={selDoc} me={me} backHref={params({ d: undefined })} />
        ) : (
          <div className="grid h-64 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">Select a document to see its lines and approval route.</div>
        )}
      </section>
    </div>
  )
}
