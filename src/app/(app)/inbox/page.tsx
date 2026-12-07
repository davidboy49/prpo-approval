import Link from 'next/link'
import { ChevronLeft, History, MailOpen, Search } from 'lucide-react'
import { requireUser } from '@/server/auth'
import { syncIfStale } from '@/server/sync'
import { categories, inBox, inCategory, loadRows, matches, type Box } from '@/server/inbox'
import { DocList, type ListDoc } from '@/components/doc-list'
import { DocDetail } from '@/components/doc-detail'
import { SyncButton } from '@/components/sync-button'
import { cn } from '@/lib/utils'

type SP = Promise<{ box?: string; cat?: string; q?: string; d?: string; tab?: string; due?: string }>
const TITLES: Record<Box, string> = { inbox: 'Inbox', outbox: 'Outbox', all: 'All documents' }

export default async function InboxPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser()
  await syncIfStale()
  const sp = await searchParams
  const box: Box = sp.box === 'outbox' || sp.box === 'all' ? sp.box : 'inbox'
  const q = (sp.q ?? '').trim()
  const due = sp.due === '1'

  const allRows = await loadRows(me)
  const rows = allRows.filter((r) => inBox(r, box) && (!due || r.dueSoon))
  const searched = rows.filter((r) => matches(r, q))
  const cats = categories(searched)
  const shown = searched.filter((r) => inCategory(r, sp.cat))

  const url = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const all = { box: box === 'inbox' ? undefined : box, due: due ? '1' : undefined, cat: sp.cat, q: q || undefined, ...extra }
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v)
    const s = p.toString()
    return `/inbox${s ? `?${s}` : ''}`
  }

  const list: ListDoc[] = shown.map(({ d, status, mine, dueSoon, myAnswerAt }) => ({
    draftKey: d.draftKey,
    type: d.type,
    docNum: d.docNum ?? `Draft ${d.draftKey}`,
    title: (d.type === 'PO' ? d.cardName : d.purposeName) ?? '-',
    who: d.ownerName && d.ownerName !== '-' ? d.ownerName : (d.requester ?? ''),
    branch: d.bplName ?? '',
    when: ((box === 'outbox' ? myAnswerAt : null) ?? d.submittedAt ?? d.docDate)?.toISOString() ?? null,
    reqDate: d.reqDate?.toISOString() ?? null,
    total: d.docTotal,
    status,
    canAnswer: mine,
    dueSoon,
    href: url({ d: String(d.draftKey) }),
  }))
  const selected = sp.d ? Number(sp.d) : undefined
  const selDoc = selected ? shown.find((r) => r.d.draftKey === selected)?.d ?? allRows.find((r) => r.d.draftKey === selected)?.d : undefined

  return (
    <div className="flex h-[calc(100dvh-4rem-4rem)] flex-col md:h-[calc(100dvh-4rem)]">
      {/* Title bar */}
      <div className={cn('flex flex-wrap items-center gap-3 border-b bg-card px-4 py-3 md:px-6', selDoc && 'hidden lg:flex')}>
        <Link href="/" className="grid h-8 w-8 place-items-center rounded-md text-primary hover:bg-muted" aria-label="Back to dashboard">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-semibold text-primary">
          {TITLES[box]}
          {due && <span className="ml-2 text-sm font-normal text-warn">due within 3 days</span>}
        </h1>
        <div className="flex-1" />
        <Link href="/log" className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted" title="Activity" aria-label="Activity">
          <History className="h-5 w-5" />
        </Link>
        <SyncButton />
        <form action="/inbox" className="relative w-full sm:w-64">
          {box !== 'inbox' && <input type="hidden" name="box" value={box} />}
          {due && <input type="hidden" name="due" value="1" />}
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" defaultValue={q} placeholder="Search…" aria-label="Search documents" className="h-9 w-full rounded-lg border bg-card pr-3 pl-9 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
        </form>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_1fr]">
        <section className={cn('flex min-h-0 flex-col border-r bg-muted/40', selDoc && 'hidden lg:flex')}>
          <DocList
            docs={list}
            selected={selected}
            chips={[
              { href: url({ cat: undefined }), label: 'All', count: searched.length, active: !sp.cat },
              ...cats.map((c) => ({ href: url({ cat: c.key }), label: c.key.startsWith('b:') ? c.label : c.key, count: c.count, active: sp.cat === c.key })),
            ]}
            emptyText={box === 'inbox' ? (me.sapApproverId == null ? 'Your account is not linked to an SAP approver yet.' : 'Nothing is waiting for you.') : 'No documents match.'}
          />
        </section>
        <section className={cn('min-h-0 overflow-y-auto bg-card', !selDoc && 'hidden lg:block')}>
          {selDoc ? (
            <DocDetail doc={selDoc} me={me} backHref={url({})} tab={sp.tab} tabHref={(t) => url({ d: String(selDoc.draftKey), tab: t })} />
          ) : (
            <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
              <div className="grid justify-items-center gap-3">
                <MailOpen className="h-12 w-12 text-accent-foreground/60" strokeWidth={1.25} />
                Select an item to read
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
