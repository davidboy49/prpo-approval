'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Badge, Button } from '@/components/ui'
import { DecisionDialog } from './decision-dialog'
import { cn, fmtDate, money, STATUS_LABEL } from '@/lib/utils'

export type ListDoc = {
  draftKey: number
  type: string
  docNum: string
  title: string
  who: string
  branch: string
  submitted: string | null
  reqDate: string | null
  total: number
  lines: number
  status: 'W' | 'Y' | 'N'
  canAnswer: boolean
}

const soon = (d: ListDoc) => d.status === 'W' && d.reqDate && new Date(d.reqDate).getTime() - Date.now() < 3 * 864e5

export function DocList({ docs, selected, hrefBase, emptyText }: { docs: ListDoc[]; selected?: number; hrefBase: string; emptyText: string }) {
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState(false)
  const pickedDocs = docs.filter((d) => picked.has(d.draftKey))
  const sum = pickedDocs.reduce((s, d) => s + d.total, 0)
  const answerable = docs.filter((d) => d.canAnswer)
  const href = (k: number) => `${hrefBase}${hrefBase.includes('?') ? '&' : '?'}d=${k}`

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!docs.length && <p className="p-6 text-sm text-muted-foreground">{emptyText}</p>}
        {docs.map((d) => (
          <div key={d.draftKey} className={cn('grid grid-cols-[20px_1fr_auto] items-start gap-3 border-b px-3 py-3 hover:bg-muted', selected === d.draftKey && 'bg-accent hover:bg-accent')}>
            <input
              type="checkbox"
              className="mt-1"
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
            <Link href={href(d.draftKey)} className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={d.type === 'PO' ? 'po' : 'pr'}>{d.type}</Badge>
                <span className="font-mono text-[12.5px] font-medium">{d.docNum}</span>
                {soon(d) && <Badge variant="urgent">Needed {fmtDate(d.reqDate).slice(0, 6)}</Badge>}
                {!d.canAnswer && <Badge variant={d.status}>{STATUS_LABEL[d.status]}</Badge>}
              </div>
              <div className="mt-0.5 truncate font-medium">{d.title}</div>
              <div className="truncate text-xs text-muted-foreground">
                {d.who} · {d.branch} · {fmtDate(d.submitted)}
              </div>
            </Link>
            <Link href={href(d.draftKey)} className="text-right">
              <div className="tabular font-semibold">{money(d.total)}</div>
              <div className="text-[11px] text-muted-foreground">
                {d.lines} line{d.lines === 1 ? '' : 's'}
              </div>
            </Link>
          </div>
        ))}
      </div>
      {answerable.length > 0 && (
        <div className="flex items-center gap-2 border-t bg-muted px-3 py-2.5">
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
          docs={pickedDocs.map((d) => ({ draftKey: d.draftKey, docNum: d.docNum, title: d.title, total: d.total }))}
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
