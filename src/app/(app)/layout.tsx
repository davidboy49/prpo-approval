import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { logout } from '@/app/actions'
import { fmtDateTime } from '@/lib/utils'
import { SyncButton } from '@/components/sync-button'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser()
  const last = await prisma.syncRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { startedAt: 'desc' } })
  const initials = me.name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-primary text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-3">
            <img src="/logo-light.svg" alt="Hanuman" className="h-7" />
            <span className="hidden h-6 w-px bg-white/30 sm:block" />
            <span className="font-semibold">PR/PO Approval</span>
          </Link>
          <nav className="flex gap-1 text-sm">
            <Link href="/" className="rounded px-2 py-1 hover:bg-white/10">Inbox</Link>
            <Link href="/log" className="rounded px-2 py-1 hover:bg-white/10">Activity</Link>
            {me.role === 'ADMIN' && <Link href="/admin" className="rounded px-2 py-1 hover:bg-white/10">Admin</Link>}
          </nav>
          <div className="flex-1" />
          <div className="flex items-center gap-2 text-xs text-white/85">
            <span className={`inline-block h-2 w-2 rounded-full ${last?.ok ? 'bg-emerald-400' : last ? 'bg-red-400' : 'bg-slate-400'}`} />
            <span className="hidden md:inline">{last ? (last.ok ? `Synced with SAP ${fmtDateTime(last.finishedAt)}` : 'Last SAP sync failed') : 'Not synced yet'}</span>
            <SyncButton />
          </div>
          <details className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-bold text-primary">{initials}</span>
              <span className="hidden leading-tight sm:block">
                {me.name}
                <span className="block text-[11px] text-white/75">{me.sapUserCode ? `SAP ${me.sapUserCode} · approver ${me.sapApproverId}` : 'Not linked to SAP'}</span>
              </span>
            </summary>
            <div className="absolute right-0 mt-2 grid w-48 gap-1 rounded-md border bg-card p-1 text-sm text-foreground shadow-lg">
              <Link href="/account" className="rounded px-3 py-2 hover:bg-muted">Change password</Link>
              <form action={logout}>
                <button className="w-full rounded px-3 py-2 text-left hover:bg-muted">Sign out</button>
              </form>
            </div>
          </details>
        </div>
      </header>
      {last && !last.ok && (
        <div className="bg-warn-soft px-4 py-2 text-sm text-warn">
          The last sync with SAP failed: {last.error}. You may be looking at old data.
        </div>
      )}
      <div className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-4">{children}</div>
    </div>
  )
}
