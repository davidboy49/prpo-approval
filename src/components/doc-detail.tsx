import Link from 'next/link'
import type { Document } from '@/generated/prisma/client'
import type { CurrentUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { evaluate, isPendingFor, type Step } from '@/lib/rules'
import type { DocLine } from '@/lib/anajak-types'
import { Badge, Card, CardTitle, Table, Td, Th } from '@/components/ui'
import { DecisionButtons } from './decision-buttons'
import { cn, fmtDate, fmtDateTime, money, STATUS_LABEL } from '@/lib/utils'

export async function DocDetail({ doc, me, backHref }: { doc: Document; me: CurrentUser; backHref: string }) {
  const steps = doc.steps as unknown as Step[]
  const lines = doc.lines as unknown as DocLine[]
  const e = evaluate(steps, doc.approvalStatus, doc.canceled)
  const can = isPendingFor(steps, me.sapApproverId, doc.approvalStatus, doc.canceled)
  const answers = await prisma.answer.findMany({ where: { draftKey: doc.draftKey }, include: { user: { select: { name: true } } }, orderBy: { createdAt: 'asc' } })
  const net = doc.docTotal - doc.vatSum
  const field = (k: string, v: React.ReactNode) => (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="font-medium break-words">{v || '-'}</dd>
    </div>
  )

  return (
    <div className="grid gap-4">
      <div className="sticky top-[52px] z-10 -mx-4 grid gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:rounded-lg lg:border lg:bg-card">
        <Link href={backHref} className="text-sm font-medium text-accent-foreground lg:hidden">
          ‹ Back to list
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={doc.type === 'PO' ? 'po' : 'pr'}>{doc.type === 'PR' ? 'Purchase Request' : 'Purchase Order'}</Badge>
          <h1 className="font-mono text-lg font-semibold">{doc.docNum ?? `Draft ${doc.draftKey}`}</h1>
          <Badge variant={e.status}>{STATUS_LABEL[e.status]}</Badge>
          <div className="ml-auto">
            {/* Always mounted so its result dialog survives the refresh after answering */}
            <DecisionButtons canAnswer={can} draftKey={doc.draftKey} docNum={doc.docNum ?? String(doc.draftKey)} title={(doc.type === 'PO' ? doc.cardName : doc.purposeName) ?? ''} total={doc.docTotal} />
          </div>
        </div>
        {!can && e.status === 'W' && e.current && (
          <p className="text-sm text-muted-foreground">Waiting for {e.current.approvers.filter((a) => a.status === 'W').map((a) => a.name).join(' or ')}.</p>
        )}
        {!can && e.status === 'W' && me.sapApproverId == null && <p className="text-sm text-warn">Your account is not linked to an SAP approver.</p>}
      </div>

      <Card>
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <div>
            <div className="text-xs text-muted-foreground">Document total</div>
            <div className="tabular text-2xl font-bold">{money(doc.docTotal)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Before VAT</div>
            <div className="tabular font-semibold">{money(net)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">VAT</div>
            <div className="tabular font-semibold">{money(doc.vatSum)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Currency</div>
            <div className="font-semibold">USD <span className="text-xs font-normal text-muted-foreground">(not in API, assumed)</span></div>
          </div>
        </div>
        {(doc.remarks || doc.comments) && (
          <p className="mt-3 rounded-md bg-accent px-3 py-2 text-sm">
            {doc.remarks && (
              <>
                <b>Requester note:</b> {doc.remarks}
              </>
            )}
            {doc.remarks && doc.comments && ' · '}
            {doc.comments && (
              <>
                <b>Comments:</b> {doc.comments}
              </>
            )}
          </p>
        )}
      </Card>

      <Card>
        <CardTitle>Header</CardTitle>
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-5 gap-y-3 text-sm">
          {doc.type === 'PO' && field('Vendor', <>{doc.cardName}<div className="font-mono text-xs text-muted-foreground">{doc.cardCode}</div></>)}
          {field('Requester', doc.requester)}
          {field('Owner', doc.ownerName)}
          {field('Department', doc.departmentName)}
          {doc.type === 'PR' && field('Purpose', doc.purposeName)}
          {field('Branch', doc.bplName)}
          {field('Main project', <span className="font-mono">{doc.mainProject}</span>)}
          {field('Posting date', fmtDate(doc.docDate))}
          {field('Required by', fmtDate(doc.reqDate))}
          {field('Type', doc.docType === 'S' ? 'Service' : 'Item')}
          {field('SAP draft', <span className="font-mono">{doc.draftKey}{doc.draftDocNum ? ` / #${doc.draftDocNum}` : ''}</span>)}
          {field('Official no.', doc.officialDocNum ? <span className="font-mono">{doc.officialDocNum}</span> : 'After final approval')}
          {field('Approval', <span className="font-mono text-xs">wdd {doc.wddCode ?? '-'} · template {doc.wtmCode ?? '-'}</span>)}
        </dl>
      </Card>

      <Card>
        <CardTitle>Lines</CardTitle>
        {lines.length ? (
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
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-muted-foreground">No lines returned by SAP for this draft.</p>
        )}
      </Card>

      <Card>
        <CardTitle>Approval route</CardTitle>
        <ol className="grid">
          <Stage done="Y" mark="✓" title="Submitted" sub={`${doc.requester ?? ''} · ${fmtDateTime(doc.submittedAt)}`} />
          {steps.map((s) => {
            const st = s.approvers.some((a) => a.status === 'N') ? 'N' : s.approvers.some((a) => a.status === 'Y') ? 'Y' : e.current === s || (e.current && e.current.stepCode === s.stepCode && e.current.sortId === s.sortId) ? 'W' : ''
            return (
              <Stage key={`${s.sortId}:${s.stepCode}`} done={st} mark={st === 'Y' ? '✓' : st === 'N' ? '✕' : String(s.stepCode)} title={`Step ${s.stepCode}`} sub={s.approvers.length > 1 ? `Any 1 of ${s.approvers.length} approvers` : '1 approver'}>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {s.approvers.map((a) => (
                    <span key={a.approverId} className={cn('rounded-full border px-2 py-0.5 text-xs', a.approverId === me.sapApproverId && 'border-accent-foreground font-semibold text-accent-foreground')}>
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
        {answers.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <h4 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Answers from this app</h4>
            <ul className="grid gap-1.5 text-sm">
              {answers.map((a) => (
                <li key={a.id} className="flex flex-wrap gap-x-2">
                  <span className="text-muted-foreground tabular">{fmtDateTime(a.createdAt)}</span>
                  <b>{a.user.name}</b>
                  <span>{a.answer === 'Approve' ? 'approved' : 'rejected'}</span>
                  <Badge variant={a.status === 'SENT' ? 'Y' : a.status === 'CONFLICT' ? 'W' : 'N'}>{a.status === 'SENT' ? 'sent to SAP' : a.status === 'CONFLICT' ? 'already decided' : 'failed'}</Badge>
                  {a.remark && <span className="w-full text-muted-foreground">“{a.remark}”</span>}
                  {a.error && a.status !== 'SENT' && <span className="w-full text-xs text-bad">{a.error}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Attachments</CardTitle>
        <p className="text-sm text-muted-foreground">The Anajak API has no attachment endpoint yet, so quotations and specs can’t be shown here.</p>
      </Card>
    </div>
  )
}

function Stage({ done, mark, title, sub, children, last }: { done: string; mark: string; title: string; sub?: string; children?: React.ReactNode; last?: boolean }) {
  const dot = done === 'Y' ? 'border-ok bg-ok-soft text-ok' : done === 'N' ? 'border-bad bg-bad-soft text-bad' : done === 'W' ? 'border-warn bg-warn-soft text-warn' : 'text-muted-foreground'
  return (
    <li className="relative grid grid-cols-[28px_1fr] gap-3 pb-4">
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
