'use client'
// Collapsible left menu, like the HE Portal: an icon rail that expands to labels.
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Activity, CircleUser, Files, Inbox, LayoutGrid, PanelLeftClose, PanelLeftOpen, Send, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

type Item = {
  href: string
  label: string
  icon: typeof Inbox
  match: (p: string, box: string | null) => boolean
  count?: number
}

export function Sidebar({ isAdmin, inboxCount }: { isAdmin: boolean; inboxCount: number }) {
  const path = usePathname()
  const box = useSearchParams().get('box')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try {
      setOpen(localStorage.getItem('prpo-sidebar') === 'open')
    } catch {}
  }, [])
  const toggle = () => {
    setOpen((o) => {
      try {
        localStorage.setItem('prpo-sidebar', o ? 'closed' : 'open')
      } catch {}
      return !o
    })
  }
  const items: Item[] = [
    {
      href: '/',
      label: 'Dashboard',
      icon: LayoutGrid,
      match: (p) => p === '/',
    },
    {
      href: '/inbox',
      label: 'Inbox',
      icon: Inbox,
      match: (p, b) => p === '/inbox' && (!b || b === 'inbox'),
      count: inboxCount,
    },
    {
      href: '/inbox?box=outbox',
      label: 'Outbox',
      icon: Send,
      match: (p, b) => p === '/inbox' && b === 'outbox',
    },
    {
      href: '/inbox?box=all',
      label: 'All documents',
      icon: Files,
      match: (p, b) => p === '/inbox' && b === 'all',
    },
    {
      href: '/log',
      label: 'Activity',
      icon: Activity,
      match: (p) => p.startsWith('/log'),
    },
    ...(isAdmin
      ? [
          {
            href: '/admin',
            label: 'Admin',
            icon: Settings,
            match: (p: string) => p.startsWith('/admin'),
          },
        ]
      : []),
    {
      href: '/account',
      label: 'My account',
      icon: CircleUser,
      match: (p) => p.startsWith('/account'),
    },
  ]
  return (
    <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-card transition-[width] md:flex', open ? 'w-60' : 'w-[68px]')}>
      <div className={cn('flex h-16 items-center border-b', open ? 'justify-between px-4' : 'justify-center')}>
        {open && <span className="text-sm font-bold tracking-wide text-primary">PR / PO</span>}
        <button onClick={toggle} className="grid h-9 w-9 place-items-center rounded-md text-primary hover:bg-muted" aria-label={open ? 'Collapse menu' : 'Expand menu'}>
          {open ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
        </button>
      </div>
      <nav className="grid gap-1 p-2 pt-4">
        {items.map((it) => {
          const active = it.match(path, box)
          return (
            <Link
              key={it.href}
              href={it.href}
              title={it.label}
              className={cn('relative flex h-11 items-center gap-3 rounded-lg text-sm text-primary hover:bg-muted', open ? 'px-3' : 'justify-center', active && 'bg-accent font-semibold')}
            >
              <it.icon className="h-5 w-5 shrink-0" />
              {open && <span className="flex-1">{it.label}</span>}
              {!!it.count && <span className={cn('rounded-full bg-primary text-[10px] font-bold text-white', open ? 'px-2 py-0.5' : 'absolute top-1.5 right-2 grid h-4 min-w-4 place-items-center px-1')}>{it.count}</span>}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}

/** Bottom tab bar on phones, where the sidebar is hidden. */
export function MobileNav({ inboxCount }: { inboxCount: number }) {
  const path = usePathname()
  const box = useSearchParams().get('box')
  const tabs = [
    { href: '/', label: 'Home', icon: LayoutGrid, active: path === '/' },
    {
      href: '/inbox',
      label: 'Inbox',
      icon: Inbox,
      active: path === '/inbox' && box !== 'outbox' && box !== 'all',
      count: inboxCount,
    },
    {
      href: '/inbox?box=outbox',
      label: 'Outbox',
      icon: Send,
      active: path === '/inbox' && box === 'outbox',
    },
    {
      href: '/log',
      label: 'Activity',
      icon: Activity,
      active: path.startsWith('/log'),
    },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className={cn('relative grid place-items-center gap-0.5 py-2 text-[11px]', t.active ? 'font-semibold text-primary' : 'text-muted-foreground')}>
          <t.icon className="h-5 w-5" />
          {t.label}
          {!!t.count && <span className="absolute top-1 left-1/2 ml-2 rounded-full bg-primary px-1.5 text-[10px] font-bold text-white">{t.count}</span>}
        </Link>
      ))}
    </nav>
  )
}
