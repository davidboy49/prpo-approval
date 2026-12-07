'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { decideAction } from '@/app/actions'
import { Button, Label, Select, Textarea } from '@/components/ui'
import { cn, money } from '@/lib/utils'
import type { DecideResult } from '@/server/decide'

type D = { draftKey: number; docNum: string; title: string; total: number }

const REASONS = ['Price too high, please requote', 'Wrong budget or cost centre', 'Missing quotation or spec', 'Duplicate request', 'Not needed now', 'Other']

export function DecisionDialog({ docs, answer, onClose }: { docs: D[]; answer: 'Approve' | 'Reject'; onClose: (done: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const [reason, setReason] = useState('')
  const [remark, setRemark] = useState('')
  const [error, setError] = useState('')
  const [results, setResults] = useState<DecideResult[] | null>(null)
  const [pending, start] = useTransition()
  const reject = answer === 'Reject'
  const total = docs.reduce((s, d) => s + d.total, 0)
  const fullRemark = reason && remark.trim() ? `${reason}: ${remark.trim()}` : reason || remark.trim()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  function submit() {
    if (reject && !remark.trim()) return setError('Add a remark so the requester knows what to fix.')
    setError('')
    start(async () => {
      try {
        const r = await decideAction({
          draftKeys: docs.map((d) => d.draftKey),
          answer,
          remark: fullRemark.slice(0, 254),
        })
        // Refresh only when the dialog closes: refreshing now could unmount this dialog
        // (the document stops waiting for you) before you read the result.
        setResults(r)
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (results) router.refresh()
        onClose(!!results)
      }}
      className="m-auto w-[min(560px,calc(100vw-32px))] rounded-xl bg-card p-0 text-foreground shadow-2xl"
    >
      <div className="grid gap-4 p-5">
        <h2 className="text-lg font-semibold">{results ? 'Result' : `${reject ? 'Reject' : 'Approve'} ${docs.length > 1 ? `${docs.length} documents` : docs[0].docNum}`}</h2>
        {results ? (
          <ul className="grid gap-2 text-sm">
            {results.map((r) => (
              <li key={r.draftKey} className={cn('rounded-md px-3 py-2', r.ok ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')}>
                <span className="font-mono font-medium">{r.docNum ?? r.draftKey}</span>: {r.message}
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="text-sm">
              {docs.length > 1 ? (
                <div className="grid gap-1">
                  {docs.map((d) => (
                    <div key={d.draftKey} className="flex justify-between gap-3">
                      <span className="font-mono">{d.docNum}</span>
                      <span className="tabular">{money(d.total)}</span>
                    </div>
                  ))}
                  <div className="mt-1 flex justify-between border-t pt-1 font-semibold">
                    <span>Total</span>
                    <span className="tabular">{money(total)}</span>
                  </div>
                </div>
              ) : (
                <p>
                  <span className="text-muted-foreground">{docs[0].title} · </span>
                  <b className="tabular">{money(total)}</b>
                </p>
              )}
            </div>
            {reject && (
              <Label htmlFor="reason">
                Reason
                <Select id="reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                  <option value="">Choose a reason</option>
                  {REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              </Label>
            )}
            <Label htmlFor="remark">
              Remark {reject ? '(required, the requester sees this)' : '(optional)'}
              <Textarea id="remark" value={remark} maxLength={200} onChange={(e) => setRemark(e.target.value)} placeholder={reject ? 'Tell the requester what to change' : 'Add a note for the requester'} autoFocus />
            </Label>
            <p className="text-xs text-muted-foreground">The app re-checks SAP first. If someone already answered, nothing is sent.</p>
          </>
        )}
        {error && (
          <p className="text-sm text-bad" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {results ? (
            <Button onClick={() => ref.current?.close()}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => ref.current?.close()} disabled={pending}>
                Cancel
              </Button>
              <Button variant={reject ? 'destructiveSolid' : 'approve'} onClick={submit} disabled={pending}>
                {pending ? 'Sending to SAP…' : `${reject ? 'Reject' : 'Approve'}${docs.length > 1 ? ` ${docs.length}` : ''}`}
              </Button>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
