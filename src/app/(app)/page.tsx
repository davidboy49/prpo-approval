import Link from 'next/link'
import { AlarmClock, FileText, History, Inbox, LayoutGrid, Send, ShoppingCart, Building2 } from 'lucide-react'
import { requireUser } from '@/server/auth'
import { syncIfStale } from '@/server/sync'
import { categories, inCategory, loadRows } from '@/server/inbox'
import { Badge } from '@/components/ui'
import { cn, fmtDate, money, relTime } from '@/lib/utils'

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const me = await requireUser()
  await syncIfStale()
  const { cat } = await searchParams
  const rows = await loadRows(me)
  const mine = rows.filter((r) => r.mine)
  const answered = rows.filter((r) => r.answeredByMe)
  const due = mine.filter((r) => r.dueSoon)
  const cats = categories(mine)
  const shown = mine.filter((r) => inCategory(r, cat))
  const recent = answered.filter((r) => r.myAnswerAt).sort((a, b) => b.myAnswerAt!.getTime() - a.myAnswerAt!.getTime()).slice(0, 6)

  return (
    <div className="mx-auto grid max-w-[1500px] gap-8 px-4 py-6 md:px-8">
      {me.sapApproverId == null && (
        <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">Your account is not linked to an SAP approver yet, so nothing can wait for you. Ask an admin to set your SAP user code and approver ID.</p>
      )}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Summary">
        <StatCard href="/inbox" tone="navy" pill="Requires Action" value={mine.length} caption="Inbox" icon={Inbox} />
        <StatCard href="/inbox?box=outbox" tone="blue" pill="Answered by You" value={answered.length} caption="Outbox" icon={Send} />
        <StatCard href="/inbox?due=1" tone="amber" pill="Needed Within 3 Days" value={due.length} caption="Due soon" icon={AlarmClock} />
      </section>

      <section className="grid gap-4">
        <nav className="flex flex-wrap gap-2" aria-label="Categories">
          <Chip href="/" active={!cat} icon={LayoutGrid} label="All" count={mine.length} />
          {cats.map((c) => (
            <Chip key={c.key} href={`/?cat=${encodeURIComponent(c.key)}`} active={cat === c.key} icon={c.key === 'PR' ? FileText : c.key === 'PO' ? ShoppingCart : Building2} label={c.label} count={c.count} />
          ))}
        </nav>

        <SectionTitle title="Waiting for You" count={shown.length} unit="DOCUMENTS" href={`/inbox${cat ? `?cat=${encodeURIComponent(cat)}` : ''}`} />
        {shown.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {shown.slice(0, 12).map((r) => (
              <DocTile key={r.d.draftKey} href={`/inbox?d=${r.d.draftKey}`} r={r} />
            ))}
          </div>
        ) : (
          <Empty text={me.sapApproverId == null ? 'Link your account to an SAP approver to see your queue.' : 'Nothing is waiting for you. New documents appear after the next SAP sync.'} />
        )}
        {shown.length > 12 && (
          <Link href={`/inbox${cat ? `?cat=${encodeURIComponent(cat)}` : ''}`} className="justify-self-start text-sm font-medium text-accent-foreground hover:underline">
            See all {shown.length} in the inbox ›
          </Link>
        )}
      </section>

      <section className="grid gap-4">
        <SectionTitle title="Recently Answered" count={recent.length} unit="DOCUMENTS" href="/inbox?box=outbox" />
        {recent.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {recent.map((r) => (
              <DocTile key={r.d.draftKey} href={`/inbox?box=outbox&d=${r.d.draftKey}`} r={r} showStatus />
            ))}
          </div>
        ) : (
          <Empty text="Documents you approve or reject here will show up in this list." />
        )}
      </section>
    </div>
  )
}

const TONES = {
  navy: { bar: 'bg-primary', pill: 'bg-accent text-primary', tile: 'bg-accent text-primary' },
  blue: { bar: 'bg-blue-600', pill: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300', tile: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  amber: { bar: 'bg-warn', pill: 'bg-warn-soft text-warn', tile: 'bg-warn-soft text-warn' },
}

function StatCard({ href, tone, pill, value, caption, icon: Icon }: { href: string; tone: keyof typeof TONES; pill: string; value: number; caption: string; icon: typeof Inbox }) {
  const t = TONES[tone]
  return (
    <Link href={href} className="group relative flex min-h-48 flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <span className={cn('absolute inset-x-0 top-0 h-1', t.bar)} />
      <div className="flex items-start justify-between">
        <span className={cn('rounded-md px-2.5 py-1 text-xs font-medium', t.pill)}>{pill}</span>
        <History className="h-4 w-4 text-muted-foreground" aria-hidden />
      </div>
      <div className="mt-auto flex items-end justify-between">
        <div>
          <div className="tabular text-4xl font-medium text-foreground">{value}</div>
          <div className="text-sm text-muted-foreground">{caption}</div>
        </div>
        <span className={cn('grid h-11 w-11 place-items-center rounded-xl transition-transform group-hover:scale-105', t.tile)}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </Link>
  )
}

function Chip({ href, active, icon: Icon, label, count }: { href: string; active: boolean; icon: typeof Inbox; label: string; count: number }) {
  return (
    <Link href={href} className={cn('flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors', active ? 'border-primary bg-primary text-white' : 'bg-card text-foreground hover:bg-muted')}>
      <Icon className="h-4 w-4" />
      {label}
      <span className={cn('rounded-full px-2 text-xs', active ? 'bg-white/20' : 'bg-muted text-muted-foreground')}>{count}</span>
    </Link>
  )
}

function SectionTitle({ title, count, unit, href }: { title: string; count: number; unit: string; href: string }) {
  return (
    <div className="mt-2 flex items-center gap-3">
      <h2 className="text-xl">{title}</h2>
      <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-muted-foreground">
        {count} {unit}
      </span>
      <Link href={href} className="ml-auto text-sm text-accent-foreground hover:underline">
        Open list ›
      </Link>
    </div>
  )
}

function DocTile({ href, r, showStatus }: { href: string; r: Awaited<ReturnType<typeof loadRows>>[number]; showStatus?: boolean }) {
  const d = r.d
  const Icon = d.type === 'PO' ? ShoppingCart : FileText
  return (
    <Link href={href} className="flex gap-3 rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md">
      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl border', d.type === 'PO' ? 'text-violet-600' : 'text-primary')}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{d.type === 'PO' ? 'Purchase Order' : 'Purchase Request'}</span>
          <Badge variant={d.type === 'PO' ? 'po' : 'pr'} className="font-mono font-medium">{d.docNum}</Badge>
          {showStatus ? <Badge variant={r.status}>{r.status === 'Y' ? 'Approved' : r.status === 'N' ? 'Rejected' : 'Pending'}</Badge> : r.dueSoon && <Badge variant="urgent">Needed {fmtDate(d.reqDate).slice(0, 6)}</Badge>}
        </div>
        <div className="truncate text-sm text-muted-foreground">{(d.type === 'PO' ? d.cardName : d.purposeName) ?? '-'}</div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {d.ownerName && d.ownerName !== '-' ? d.ownerName : d.requester} · {relTime(showStatus ? r.myAnswerAt : d.submittedAt)}
          </span>
          <span className="tabular text-sm font-semibold text-foreground">{money(d.docTotal)}</span>
        </div>
      </div>
    </Link>
  )
}

function Empty({ text }: { text: string }) {
  return <div className="grid min-h-28 place-items-center rounded-2xl border border-dashed bg-card px-4 text-center text-sm text-muted-foreground">{text}</div>
}
