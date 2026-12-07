import Link from 'next/link'
import { Suspense } from 'react'
import { Bell, LogOut, KeyRound } from 'lucide-react'
import { requireUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { logout } from '@/app/actions'
import { fmtDateTime, initials } from '@/lib/utils'
import { isPendingFor, type Step } from '@/lib/rules'
import { SyncButton } from '@/components/sync-button'
import { MobileNav, Sidebar } from '@/components/sidebar'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser()
  const [last, docs] = await Promise.all([
    prisma.syncRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { startedAt: 'desc' } }),
    prisma.document.findMany({ where: { approvalStatus: 'W' }, select: { steps: true, approvalStatus: true, canceled: true } }),
  ])
  const inboxCount = docs.filter((d) => isPendingFor(d.steps as unknown as Step[], me.sapApproverId, d.approvalStatus, d.canceled)).length

  return (
    <div className="flex min-h-dvh">
      <Suspense>
        <Sidebar isAdmin={me.role === 'ADMIN'} inboxCount={inboxCount} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        <header className="sticky top-0 z-20 border-b bg-card">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <Link href="/" className="flex items-center gap-3">
              <img src="/logo-dark.svg" alt="Hanuman" className="h-8 dark:hidden" />
              <img src="/logo-light.svg" alt="Hanuman" className="hidden h-8 dark:block" />
            </Link>
            <span className="hidden text-sm text-muted-foreground lg:inline">PR / PO Approval</span>
            <div className="flex-1" />
            <span className="hidden items-center gap-2 text-xs text-muted-foreground md:flex" title={last?.error ?? undefined}>
              <span className={`inline-block h-2 w-2 rounded-full ${last?.ok ? 'bg-ok' : last ? 'bg-bad' : 'bg-muted-foreground'}`} />
              {last ? (last.ok ? `SAP synced ${fmtDateTime(last.finishedAt)}` : 'SAP sync failed') : 'Not synced yet'}
            </span>
            <SyncButton />
            <Link href="/inbox" className="relative grid h-10 w-10 place-items-center rounded-full bg-muted text-primary hover:bg-accent" aria-label={`${inboxCount} waiting for you`}>
              <Bell className="h-5 w-5" />
              {inboxCount > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-white">{inboxCount}</span>}
            </Link>
            <details className="relative">
              <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-primary text-xs font-bold text-white" aria-label="Account menu">
                {initials(me.name)}
              </summary>
              <div className="absolute right-0 mt-2 grid w-64 gap-1 rounded-lg border bg-card p-2 text-sm shadow-lg">
                <div className="border-b px-2 pb-2">
                  <div className="font-semibold">{me.name}</div>
                  <div className="text-xs text-muted-foreground">{me.sapUserCode ? `SAP ${me.sapUserCode} · approver ${me.sapApproverId}` : 'Not linked to SAP'}</div>
                </div>
                <Link href="/account" className="flex items-center gap-2 rounded px-2 py-2 hover:bg-muted">
                  <KeyRound className="h-4 w-4" /> Change password
                </Link>
                <form action={logout}>
                  <button className="flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-muted">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>
        {last && !last.ok && <div className="bg-warn-soft px-4 py-2 text-sm text-warn md:px-8">The last sync with SAP failed: {last.error}. You may be looking at old data.</div>}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <Suspense>
        <MobileNav inboxCount={inboxCount} />
      </Suspense>
    </div>
  )
}
