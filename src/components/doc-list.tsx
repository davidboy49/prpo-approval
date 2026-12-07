'use client'
// Inbox list in the HE Portal style: select-all + chips row, then one row per document.
import Link from 'next/link'
import { useState } from 'react'
import { ListFilter } from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { DecisionDialog } from './decision-dialog'
import { cn, fmtDate, fmtDateTime, initials, money, relTime, STATUS_LABEL } from '@/lib/utils'

export type ListDoc = {
  draftKey: number
  type: string
  docNum: string
  title: string
  who: string
  branch: string
  when: string | null
  reqDate: string | null
  total: number
  status: 'W' | 'Y' | 'N'
  canAnswer: boolean
  dueSoon: boolean
  href: string
}
type Chip = { href: string; label: string; count: number; active: boolean }

export function DocList({ docs, selected, chips, emptyText }: { docs: ListDoc[]; selected?: number; chips: Chip[]; emptyText: string }) {
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState(false)
  const answerable = docs.filter((d) => d.canAnswer)
  const pickedDocs = docs.filter((d) => picked.has(d.draftKey))
  const sum = pickedDocs.reduce((s, d) => s + d.total, 0)
  const allPicked = answerable.length > 0 && answerable.every((d) => picked.has(d.draftKey))

  return (
    <>
      <div className="flex items-center gap-2 overflow-x-auto border-b bg-card px-3 py-2.5">
        <input
          type="checkbox"
          className="h-4 w-4 shrink-0"
          aria-label="Select all I can approve"
          title="Select all I can approve"
          disabled={!answerable.length}
          checked={allPicked}
          onChange={(e) => setPicked(e.target.checked ? new Set(answerable.map((d) => d.draftKey)) : new Set())}
        />
        <ListFilter className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        {chips.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className={cn('flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap', c.active ? 'border-primary bg-primary text-white' : 'bg-card hover:bg-muted')}
          >
            {c.label}
            <span className={cn('rounded-full px-1.5 text-[10px]', c.active ? 'bg-white/25' : 'bg-muted text-muted-foreground')}>{c.count}</span>
          </Link>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!docs.length && <p className="p-6 text-sm text-muted-foreground">{emptyText}</p>}
        {docs.map((d) => {
          const active = selected === d.draftKey
          return (
            <div key={d.draftKey} className={cn('relative grid grid-cols-[auto_1fr_auto] items-start gap-3 border-b bg-card px-3 py-3 hover:bg-muted', active && 'bg-accent hover:bg-accent')}>
              {active && <span className="absolute inset-y-0 left-0 w-1 bg-primary" />}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className={cn('h-4 w-4', !d.canAnswer && 'invisible')}
                  aria-label={`Select ${d.docNum}`}
                  disabled={!d.canAnswer}
                  checked={picked.has(d.draftKey)}
                  onChange={(e) => {
                    const n = new Set(picked)
                    if (e.target.checked) n.add(d.draftKey)
                    else n.delete(d.draftKey)
                    setPicked(n)
                  }}
                />
                <Link href={d.href} tabIndex={-1} aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-primary/90 text-xs font-bold text-white">
                  {initials(d.who)}
                </Link>
              </div>
              <Link href={d.href} className="min-w-0">
                <div className={cn('flex flex-wrap items-center gap-1.5 text-sm', active ? 'font-semibold text-primary' : 'font-medium')}>
                  {d.type === 'PO' ? 'Purchase Order' : 'Purchase Request'}
                  <span className="font-mono text-xs font-normal text-muted-foreground">{d.docNum}</span>
                </div>
                <div className="truncate text-[13px]">
                  {d.who} <span className="text-muted-foreground">· {d.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{fmtDateTime(d.when)}</span>
                  <span>{relTime(d.when)}</span>
                  {d.dueSoon && <Badge variant="urgent">Needed {fmtDate(d.reqDate).slice(0, 6)}</Badge>}
                  {!d.canAnswer && <Badge variant={d.status}>{STATUS_LABEL[d.status]}</Badge>}
                </div>
              </Link>
              <Link href={d.href} tabIndex={-1} className="tabular pt-0.5 text-right text-sm font-semibold">
                {money(d.total)}
              </Link>
            </div>
          )
        })}
      </div>

      {answerable.length > 0 && (
        <div className="flex items-center gap-2 border-t bg-card px-3 py-2.5">
          <span className="flex-1 text-xs text-muted-foreground">{picked.size ? `${picked.size} selected · ${money(sum)}` : 'Tick documents to approve several at once'}</span>
          {picked.size > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
              Clear
            </Button>
          )}
          <Button variant="approve" size="sm" disabled={!picked.size} onClick={() => setOpen(true)}>
            Approve {picked.size || ''}
          </Button>
        </div>
      )}
      {open && (
        <DecisionDialog
          docs={pickedDocs.map((d) => ({
            draftKey: d.draftKey,
            docNum: d.docNum,
            title: d.title,
            total: d.total,
          }))}
          answer="Approve"
          onClose={(done) => {
            setOpen(false)
            if (done) setPicked(new Set())
          }}
        />
      )}
    </>
  )
}
