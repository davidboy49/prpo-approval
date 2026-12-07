// Reading pane in the HE Portal style: small navy title, then Overview / Lines / Workflow / History tabs.
import Link from 'next/link'
import { ChevronLeft, Paperclip } from 'lucide-react'
import type { Document } from '@/generated/prisma/client'
import type { CurrentUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { evaluate, isPendingFor, type Step } from '@/lib/rules'
import type { DocLine } from '@/lib/anajak-types'
import { Badge, Table, Td, Th } from '@/components/ui'
import { DecisionButtons } from './decision-buttons'
import { cn, fmtDate, fmtDateTime, initials, money, relTime, STATUS_LABEL } from '@/lib/utils'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'lines', label: 'Lines' },
  { key: 'workflow', label: 'Workflow' },
  { key: 'history', label: 'History' },
] as const

export async function DocDetail({ doc, me, backHref, tab, tabHref }: { doc: Document; me: CurrentUser; backHref: string; tab?: string; tabHref: (t: string) => string }) {
  const current = TABS.some((t) => t.key === tab) ? tab! : 'overview'
  const steps = doc.steps as unknown as Step[]
  const lines = doc.lines as unknown as DocLine[]
  const e = evaluate(steps, doc.approvalStatus, doc.canceled)
  const can = isPendingFor(steps, me.sapApproverId, doc.approvalStatus, doc.canceled)
  const answers = await prisma.answer.findMany({
    where: { draftKey: doc.draftKey },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  })
  const owner = doc.ownerName && doc.ownerName !== '-' ? doc.ownerName : doc.requester
  const counts: Record<string, number | undefined> = {
    lines: lines.length,
    history: answers.length || undefined,
  }

  return (
    <article className="min-h-full">
      <header className="sticky top-0 z-10 grid gap-3 border-b bg-card px-4 pt-4 md:px-6">
        <Link href={backHref} className="flex items-center gap-1 text-sm font-medium text-primary lg:hidden">
          <ChevronLeft className="h-4 w-4" /> Back to list
        </Link>
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{initials(owner)}</span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-primary">
              {doc.type === 'PO' ? 'Purchase Order' : 'Purchase Request'} <span className="font-mono">#{doc.docNum ?? doc.draftKey}</span>
            </div>
            <div className="text-sm">
              {owner}{' '}
              <span className="text-muted-foreground">
                · {fmtDateTime(doc.submittedAt)} · {relTime(doc.submittedAt)}
              </span>
            </div>
          </div>
          <Badge variant={e.status} className="mt-1">
            {STATUS_LABEL[e.status]}
          </Badge>
          {/* Always mounted so its result dialog survives the refresh after answering */}
          <DecisionButtons canAnswer={can} draftKey={doc.draftKey} docNum={doc.docNum ?? String(doc.draftKey)} title={(doc.type === 'PO' ? doc.cardName : doc.purposeName) ?? ''} total={doc.docTotal} />
        </div>
        {!can && e.status === 'W' && e.current && (
          <p className="text-xs text-muted-foreground">
            Waiting for{' '}
            {e.current.approvers
              .filter((a) => a.status === 'W')
              .map((a) => a.name)
              .join(' or ')}
            .
          </p>
        )}
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Document sections">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={tabHref(t.key)}
              scroll={false}
              className={cn('border-b-2 px-4 py-2.5 text-sm whitespace-nowrap', current === t.key ? 'border-primary font-semibold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}
            >
              {t.label}
              {counts[t.key] ? <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">{counts[t.key]}</span> : null}
            </Link>
          ))}
        </nav>
      </header>

      <div className="px-4 py-5 md:px-6">
        {current === 'overview' && <Overview doc={doc} />}
        {current === 'lines' && <Lines doc={doc} lines={lines} />}
        {current === 'workflow' && <Workflow doc={doc} steps={steps} e={e} me={me} />}
        {current === 'history' && <HistoryTab answers={answers} />}
      </div>
    </article>
  )
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(120px,38%)_1fr] gap-4 border-b py-2.5 text-sm last:border-0">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children || '-'}</dd>
    </div>
  )
}

function Overview({ doc }: { doc: Document }) {
  const net = doc.docTotal - doc.vatSum
  return (
    <div className="grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <div className="text-xs text-muted-foreground">Document total</div>
          <div className="tabular text-3xl font-medium">{money(doc.docTotal)}</div>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">Before VAT</span> <b className="tabular">{money(net)}</b>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">VAT</span> <b className="tabular">{money(doc.vatSum)}</b>
        </div>
        <div className="text-xs text-muted-foreground">USD (assumed, not in the API)</div>
      </div>
      <dl>
        {doc.type === 'PO' && (
          <Row k="Vendor">
            {doc.cardName} <span className="font-mono text-xs text-muted-foreground">{doc.cardCode}</span>
          </Row>
        )}
        {doc.type === 'PR' && <Row k="Purpose">{doc.purposeName}</Row>}
        <Row k="Requester">{doc.requester}</Row>
        <Row k="Department">{doc.departmentName}</Row>
        <Row k="Branch">{doc.bplName}</Row>
        <Row k="Main project">
          <span className="font-mono">{doc.mainProject}</span>
        </Row>
        <Row k="Posting date">{fmtDate(doc.docDate)}</Row>
        <Row k="Required by">{fmtDate(doc.reqDate)}</Row>
        <Row k="Type">{doc.docType === 'S' ? 'Service' : 'Item'}</Row>
        <Row k="SAP draft">
          <span className="font-mono">
            {doc.draftKey}
            {doc.draftDocNum ? ` / #${doc.draftDocNum}` : ''}
          </span>
        </Row>
        <Row k="Official number">{doc.officialDocNum ? <span className="font-mono">{doc.officialDocNum}</span> : 'After final approval'}</Row>
      </dl>
      {(doc.remarks || doc.comments) && (
        <div className="grid gap-1">
          <div className="text-sm text-muted-foreground">Remark</div>
          <p className="text-sm">{[doc.remarks, doc.comments].filter(Boolean).join(' · ')}</p>
        </div>
      )}
      <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        <Paperclip className="h-4 w-4" /> Attachments are not available yet: the Anajak API has no attachment endpoint.
      </div>
    </div>
  )
}

function Lines({ doc, lines }: { doc: Document; lines: DocLine[] }) {
  if (!lines.length) return <p className="text-sm text-muted-foreground">No lines returned by SAP for this draft.</p>
  return (
    <Table>
      <thead>
        <tr>
          <Th>#</Th>
          <Th>Item</Th>
          <Th className="text-right">Qty</Th>
          <Th className="text-right">Price</Th>
          <Th className="text-right">Disc %</Th>
          <Th className="text-right">Total</Th>
          <Th>Account / cost centre</Th>
          {doc.type === 'PR' && <Th>Vendor</Th>}
        </tr>
      </thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={l.lineNum}>
            <Td className="tabular">{i + 1}</Td>
            <Td className="min-w-52">
              {l.dscription}
              <div className="font-mono text-xs text-muted-foreground">{l.itemCode}</div>
            </Td>
            <Td className="tabular text-right whitespace-nowrap">
              {Number(l.quantity)} <span className="text-xs text-muted-foreground">{l.uomCode}</span>
            </Td>
            <Td className="tabular text-right">{money(l.price)}</Td>
            <Td className="tabular text-right">{Number(l.discPrcnt ?? 0)}</Td>
            <Td className="tabular text-right font-semibold">{money(l.lineTotal)}</Td>
            <Td className="min-w-48">
              <span className="font-mono">{l.acctCode}</span>
              <div className="text-xs text-muted-foreground">{l.u_CC_Dscr}</div>
              <div className="font-mono text-[11px] text-muted-foreground">{[l.ocrCode, l.ocrCode2, l.ocrCode3, l.ocrCode4, l.ocrCode5].filter(Boolean).join(' · ')}</div>
            </Td>
            {doc.type === 'PR' && <Td className="font-mono text-xs">{l.lineVendor}</Td>}
          </tr>
        ))}
        <tr>
          <Td colSpan={5} className="text-right text-muted-foreground">
            Total
          </Td>
          <Td className="tabular text-right font-bold">{money(lines.reduce((s, l) => s + Number(l.lineTotal), 0))}</Td>
          <Td colSpan={doc.type === 'PR' ? 2 : 1} />
        </tr>
      </tbody>
    </Table>
  )
}

function Workflow({ doc, steps, e, me }: { doc: Document; steps: Step[]; e: ReturnType<typeof evaluate>; me: CurrentUser }) {
  return (
    <ol className="grid max-w-3xl">
      <Stage done="Y" mark="✓" title="Submitted" sub={`${doc.requester ?? ''} · ${fmtDateTime(doc.submittedAt)}`} />
      {steps.map((s) => {
        const isCur = e.current?.stepCode === s.stepCode && e.current?.sortId === s.sortId
        const st = s.approvers.some((a) => a.status === 'N') ? 'N' : s.approvers.some((a) => a.status === 'Y') ? 'Y' : isCur ? 'W' : ''
        return (
          <Stage
            key={`${s.sortId}:${s.stepCode}`}
            done={st}
            mark={st === 'Y' ? '✓' : st === 'N' ? '✕' : String(s.sortId)}
            title={`Level ${s.sortId} · SAP step ${s.stepCode}`}
            sub={s.approvers.length > 1 ? `Any 1 of ${s.approvers.length} approvers` : '1 approver'}
          >
            <div className="mt-2 flex flex-wrap gap-1.5">
              {s.approvers.map((a) => (
                <span key={a.approverId} className={cn('rounded-full border px-2.5 py-0.5 text-xs', a.approverId === me.sapApproverId && 'border-primary font-semibold text-primary')}>
                  {a.name}
                  {a.approverId === me.sapApproverId ? ' (you)' : ''} · {STATUS_LABEL[a.status] ?? a.status}
                  {a.status !== 'W' && a.updateDate ? ` ${fmtDate(a.updateDate)}` : ''}
                </span>
              ))}
            </div>
          </Stage>
        )
      })}
      <Stage done={e.status === 'Y' ? 'Y' : ''} mark={e.status === 'Y' ? '✓' : '⎘'} title={`${doc.type} created in SAP`} sub={doc.officialDocNum ?? 'After final approval the draft becomes an official document'} last />
    </ol>
  )
}

function HistoryTab({
  answers,
}: {
  answers: {
    id: string
    createdAt: Date
    answer: string
    status: string
    remark: string
    error: string | null
    user: { name: string }
  }[]
}) {
  if (!answers.length) return <p className="text-sm text-muted-foreground">No one has answered this document in this app yet.</p>
  return (
    <ul className="grid max-w-3xl gap-4">
      {answers.map((a) => (
        <li key={a.id} className="grid grid-cols-[auto_1fr] gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-muted text-xs font-bold text-primary">{initials(a.user.name)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <b>{a.user.name}</b>
              <span>{a.answer === 'Approve' ? 'approved' : 'rejected'}</span>
              <Badge variant={a.status === 'SENT' ? 'Y' : a.status === 'CONFLICT' ? 'W' : 'N'}>{a.status === 'SENT' ? 'sent to SAP' : a.status === 'CONFLICT' ? 'already decided' : 'failed'}</Badge>
              <span className="text-xs text-muted-foreground">{fmtDateTime(a.createdAt)}</span>
            </div>
            {a.remark && <p className="mt-1 rounded-lg bg-muted px-3 py-2 text-sm">{a.remark}</p>}
            {a.error && a.status !== 'SENT' && <p className="mt-1 text-xs text-bad">{a.error}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Stage({ done, mark, title, sub, children, last }: { done: string; mark: string; title: string; sub?: string; children?: React.ReactNode; last?: boolean }) {
  const dot = done === 'Y' ? 'border-ok bg-ok-soft text-ok' : done === 'N' ? 'border-bad bg-bad-soft text-bad' : done === 'W' ? 'border-warn bg-warn-soft text-warn' : 'text-muted-foreground'
  return (
    <li className="relative grid grid-cols-[28px_1fr] gap-3 pb-5">
      {!last && <span className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-border" />}
      <span className={cn('grid h-7 w-7 place-items-center rounded-full border-2 bg-card text-xs font-bold', dot)}>{mark}</span>
      <div className="min-w-0">
        <div className="font-semibold">{title}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
        {children}
      </div>
    </li>
  )
}
